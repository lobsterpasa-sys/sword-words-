#pragma once
#include <functional>
#include <thread>
#ifndef _WIN32
#include <pthread.h>
#endif

// Поток с просторным стеком. На телефоне обычный поток получает около мегабайта: «уму» жителей и сборке домов этого мало.

namespace five {

class Worker {
#ifdef _WIN32
	std::thread t;

public:
	Worker() = default;
	explicit Worker(std::function<void()> f) : t(std::move(f)) {}
	bool joinable() const { return t.joinable(); }
	void join() { t.join(); }
#else
	pthread_t t{};
	bool on = false;
	static void *go(void *p) { std::function<void()> f = std::move(*static_cast<std::function<void()> *>(p)); delete static_cast<std::function<void()> *>(p); f(); return nullptr; }

public:
	Worker() = default;
	explicit Worker(std::function<void()> f) { auto *p = new std::function<void()>(std::move(f)); pthread_attr_t a; pthread_attr_init(&a); pthread_attr_setstacksize(&a, size_t(8) << 20); on = pthread_create(&t, &a, go, p) == 0; pthread_attr_destroy(&a); if (!on) delete p; }
	Worker(Worker &&o) noexcept : t(o.t), on(o.on) { o.on = false; }
	Worker &operator=(Worker &&o) noexcept { join(); t = o.t; on = o.on; o.on = false; return *this; }
	~Worker() { join(); }
	bool joinable() const { return on; }
	void join() { if (on) pthread_join(t, nullptr); on = false; }
#endif
};

} // namespace five
