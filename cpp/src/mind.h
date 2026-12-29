#pragma once
#include "common.h"
#include "crew.h"
#include <condition_variable>
#include <deque>

// Ум жителей: сценарии (src/soul) исполняет встроенный движок QuickJS в своём потоке, картинку это не тормозит.

namespace five {

class Mind {
public:
	~Mind() { stop(); }
	void start(const String &file);
	/** Позвать функцию сценария five.<fn>(arg). Ответ придёт в главный поток из pump(). now — кто где сейчас: числа, которые сценарий увидит в five.now. */
	void ask(const char *fn, const Variant &arg = Variant(), std::function<void(const Variant &)> done = nullptr, std::vector<float> now = {});
	/** То же, но данные уже текстом. */
	void send(const char *fn, std::string json, std::function<void(const Variant &)> done = nullptr);
	void pump();
	int left() { std::lock_guard<std::mutex> l(m); return int(wait.size() + ready.size()) + (busy ? 1 : 0); }
	/** Дождаться всех ответов (загрузка, проверки). */
	void flush(double sec = 20);
	void stop();
	bool alive() const { return ok; }
private:
	struct Call { std::string fn, arg; std::vector<float> now; std::function<void(const Variant &)> done; Variant out; };
	Worker th; std::mutex m; std::condition_variable cv, idle; std::deque<Call> wait, ready; bool quit = false, busy = false, ok = false; void run(std::string code);
};

} // namespace five
