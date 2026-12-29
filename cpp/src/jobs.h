#pragma once
#include "common.h"
#include "crew.h"
#include <condition_variable>
#include <deque>

// Работа в несколько потоков: тяжёлое считают помощники, готовое забирает главный поток понемногу за кадр.

namespace five {

class Jobs {
	struct Job { std::function<void()> work, done; float order; };
	std::vector<Worker> crew;
	std::deque<Job> wait, ready;
	std::mutex m;
	std::condition_variable cv, idle;
	bool stop = false;
	int busy = 0;

public:
	void start(int n) {
		for (int i = 0; i < n; i++) crew.emplace_back([this] {
			std::unique_lock<std::mutex> l(m);
			for (;;) {
				cv.wait(l, [this] { return stop || !wait.empty(); }); if (stop) return;
				auto it = std::min_element(wait.begin(), wait.end(), [](const Job &a, const Job &b) { return a.order < b.order; }); Job j = std::move(*it); wait.erase(it); busy++;
				l.unlock(); if (j.work) j.work(); l.lock(); busy--; ready.push_back(std::move(j)); idle.notify_all();
			}
		});
	}
	/** order — чем меньше, тем раньше. */
	void add(std::function<void()> work, std::function<void()> done, float order = 0.f) { { std::lock_guard<std::mutex> l(m); wait.push_back({ std::move(work), std::move(done), order }); } cv.notify_one(); }
	int left() { std::lock_guard<std::mutex> l(m); return int(wait.size() + ready.size()) + busy; }
	/** Забрать готовое; не дольше ms миллисекунд. */
	void pump(double ms) {
		const auto t0 = std::chrono::steady_clock::now();
		for (;;) {
			Job j; { std::lock_guard<std::mutex> l(m); if (ready.empty()) return; j = std::move(ready.front()); ready.pop_front(); } if (j.done) j.done();
			if (std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count() > ms) return;
		}
	}
	/** Дождаться всего (загрузочный экран, съёмка). */
	void flush() { for (;;) { pump(1e9); std::unique_lock<std::mutex> l(m); if (wait.empty() && ready.empty() && !busy) return; idle.wait_for(l, std::chrono::milliseconds(20), [this] { return !ready.empty() || (wait.empty() && !busy); }); } }
	/** Остановить помощников: зовётся раньше, чем исчезнет то, чем они пользуются. */
	void halt() { { std::lock_guard<std::mutex> l(m); stop = true; wait.clear(); } cv.notify_all(); for (auto &t : crew) t.join(); crew.clear(); ready.clear(); }
	~Jobs() { halt(); }
};

} // namespace five
