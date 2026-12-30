#pragma once
#include "props.h"
#include <godot_cpp/classes/canvas_item.hpp>

// Картинки вещей: каждая вещь один раз снята «в студии» на общий лист (tools: игра с --icons=<файл>), ячейки показывают его кусочки.

namespace five {

class World;

class Icons {
public:
	static constexpr int COLS = 12, PX = 128; Ref<Texture2D> tex; std::unordered_map<std::string, int> at;
	bool open(const String &path, const Props &p);
	/** Нарисовать вещь в прямоугольнике. c — цвет обложки у книг. */
	void draw(CanvasItem *to, const std::string &id, int c, const Rect2 &r, const Color &mod = Color(1, 1, 1)) const;
	/** Снять все вещи на лист (только при сборке игры). */
	static void shoot(World &w, Node *parent, const String &out, const std::string &kind = "i.");
private:
	static std::vector<int> list(const Props &p, const std::string &kind = "i.");
};

} // namespace five
