#pragma once
#include "life.h"
#include <list>

// Все жители вокруг героя: чьё место рядом, у кого есть тело, кто что делает руками и лицом.

namespace five {

class People {
public:
	World *w = nullptr; Body *body = nullptr; Mind mind; int cap = 44; float R = 78, far_d = 26; int day_was = -1;
	std::vector<std::shared_ptr<Life>> list; std::vector<std::pair<Life *, Man *>> shown; // от ближних к дальним
	void setup(World *w, Body *b, const String &data); void on_town(Town &t, bool on); String tally() const; void limits(int most, float seen, float close); /* сколько людей рисовать, докуда и где кончаются подробные */ void clear();
	void update(float dt, const Camera3D *cam, bool skip = false); bool ready() const; Life *here() const; void reset() { for (auto &l : list) l->jump = true; }
	void talk_to(Life &l, Man &p, const String &text, float sec, float mood = 0); std::function<void(Town &, Door &, bool)> on_door; std::function<void(Life &, Man &, const char *)> on_work; // удар молота, взмах метлы
	std::vector<std::string> stage; int stage_from = 0; // проверка поз: какие дела показать в ряд
	int calm = 0; // столько кадров подряд можно не спешить с показом (экран закрыт)
	double clock = 0; int count = 0; float cost = 0, part[2] = { 0, 0 };
private:
	String data; void begin(const std::shared_ptr<Life> &l); void pose(Life &l, Man &p, float dt); void wear(Life &l, Man &p); void change(Life &l, Man &p, bool gown); void gear(Life &l, Man &p); int thing(const char *n); std::map<std::string, int> known; Who who(const Life &l, const Man &p, bool gown) const; struct Old { const Life *l; int i; std::shared_ptr<Built> b; Look k; bool gown = false; }; std::list<Old> old; Vector3 eye, head;
};

} // namespace five
