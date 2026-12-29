#include "mind.h"
#include "pack.h"
#include <godot_cpp/classes/json.hpp>
extern "C" {
#include "quickjs.h"
}

namespace five {

static JSValue js_print(JSContext *c, JSValueConst, int n, JSValueConst *a) { String s; for (int i = 0; i < n; i++) { size_t len = 0; const char *t = JS_ToCStringLen(c, &len, a[i]); if (t) { s += (i ? S(" ") : String()) + String::utf8(t, int64_t(len)); JS_FreeCString(c, t); } } UtilityFunctions::print(S("ум: ") + s); return JS_UNDEFINED; }
static void complain(JSContext *c, const char *where) { JSValue e = JS_GetException(c); String s; const char *t = JS_ToCString(c, e); if (t) { s = String::utf8(t); JS_FreeCString(c, t); } JSValue st = JS_GetPropertyStr(c, e, "stack"); if (JS_IsString(st)) { const char *u = JS_ToCString(c, st); if (u) { s += S("\n") + String::utf8(u).left(900); JS_FreeCString(c, u); } } JS_FreeValue(c, st); JS_FreeValue(c, e); oops("ум: ошибка в ", String::utf8(where), ": ", s); }

void Mind::start(const String &file) {
	stop(); PackedByteArray b = file.ends_with(".js") ? FileAccess::get_file_as_bytes(file) : load_packed(file); if (b.is_empty()) { oops("нет сценария: ", file); return; } quit = false; ok = true; std::string code(reinterpret_cast<const char *>(b.ptr()), size_t(b.size())); th = Worker([this, code = std::move(code)]() mutable { run(std::move(code)); });
}
void Mind::stop() { if (!th.joinable()) return; { std::lock_guard<std::mutex> l(m); quit = true; } cv.notify_all(); th.join(); wait.clear(); ready.clear(); ok = busy = false; }
void Mind::ask(const char *fn, const Variant &arg, std::function<void(const Variant &)> done, std::vector<float> now) { if (!ok) return; Call c; c.fn = fn; if (arg.get_type() != Variant::NIL) { const CharString u = JSON::stringify(arg).utf8(); c.arg.assign(u.get_data(), size_t(u.length())); } c.now = std::move(now); c.done = std::move(done); { std::lock_guard<std::mutex> l(m); wait.push_back(std::move(c)); } cv.notify_one(); }
void Mind::send(const char *fn, std::string json, std::function<void(const Variant &)> done) { if (!ok) return; Call c; c.fn = fn; c.arg = std::move(json); c.done = std::move(done); { std::lock_guard<std::mutex> l(m); wait.push_back(std::move(c)); } cv.notify_one(); }
void Mind::pump() { for (;;) { Call c; { std::lock_guard<std::mutex> l(m); if (ready.empty()) return; c = std::move(ready.front()); ready.pop_front(); } if (c.done) c.done(c.out); } }
void Mind::flush(double sec) { const auto t0 = std::chrono::steady_clock::now(); for (;;) { pump(); std::unique_lock<std::mutex> l(m); if (wait.empty() && ready.empty() && !busy) return; if (std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count() > sec) { oops("ум: слишком долгий ответ"); return; } idle.wait_for(l, std::chrono::milliseconds(20)); } }

void Mind::run(std::string code) {
	JSRuntime *rt = JS_NewRuntime(); JS_SetMaxStackSize(rt, 2048 * 1024) /* поток с запасом: crew.h */; JS_SetMemoryLimit(rt, size_t(600) << 20); JSContext *c = JS_NewContext(rt); JSValue g = JS_GetGlobalObject(c); JS_SetPropertyStr(c, g, "print", JS_NewCFunction(c, js_print, "print", 1)); const auto t0 = std::chrono::steady_clock::now();
	{ JSValue r = JS_Eval(c, code.c_str(), code.size(), "soul.js", JS_EVAL_TYPE_GLOBAL); if (JS_IsException(r)) complain(c, "soul.js"); JS_FreeValue(c, r); code.clear(); code.shrink_to_fit(); } JSValue five = JS_GetPropertyStr(c, g, "five"); say("ум: сценарии загружены за ", int(std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count()), " мс");
	for (;;) {
		Call q; { std::unique_lock<std::mutex> l(m); cv.wait(l, [this] { return quit || !wait.empty(); }); if (quit) break; q = std::move(wait.front()); wait.pop_front(); busy = true; }
		if (!q.now.empty()) { JSValue b = JS_NewArrayBufferCopy(c, reinterpret_cast<const uint8_t *>(q.now.data()), q.now.size() * 4); JS_SetPropertyStr(c, five, "raw", b); }
		JSValue f = JS_GetPropertyStr(c, five, q.fn.c_str()); if (!JS_IsFunction(c, f)) oops("ум: нет функции ", String::utf8(q.fn.c_str())); else { JSValue a = q.arg.empty() ? JS_UNDEFINED : JS_ParseJSON(c, q.arg.c_str(), q.arg.size(), "arg"); if (JS_IsException(a)) { complain(c, "arg"); a = JS_UNDEFINED; } JSValue r = JS_Call(c, f, five, 1, &a); if (JS_IsException(r)) complain(c, q.fn.c_str()); else if (!JS_IsUndefined(r) && !JS_IsNull(r)) { JSValue s = JS_JSONStringify(c, r, JS_UNDEFINED, JS_UNDEFINED); size_t n = 0; const char *t = JS_ToCStringLen(c, &n, s); if (t) { q.out = JSON::parse_string(String::utf8(t, int64_t(n))); JS_FreeCString(c, t); } JS_FreeValue(c, s); } JS_FreeValue(c, r); JS_FreeValue(c, a); } JS_FreeValue(c, f);
		JSContext *cc; while (JS_ExecutePendingJob(rt, &cc) > 0) {} { std::lock_guard<std::mutex> l(m); ready.push_back(std::move(q)); busy = false; } idle.notify_all();
	}
	JS_FreeValue(c, five); JS_FreeValue(c, g); JS_FreeContext(c); JS_FreeRuntime(rt);
}

} // namespace five
