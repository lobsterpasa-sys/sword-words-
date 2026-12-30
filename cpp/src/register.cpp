#include "bagview.h"
#include "game.h"
#include "guildview.h"
#include "touch.h"
#include <gdextension_interface.h>
#include <godot_cpp/core/class_db.hpp>
#include <godot_cpp/core/defs.hpp>
#include <godot_cpp/godot.hpp>

using namespace godot;
static void init(ModuleInitializationLevel l) { if (l != MODULE_INITIALIZATION_LEVEL_SCENE) return; GDREGISTER_CLASS(five::World); GDREGISTER_CLASS(five::Tap); GDREGISTER_CLASS(five::Dial); GDREGISTER_CLASS(five::Atlas); GDREGISTER_CLASS(five::Tags); GDREGISTER_CLASS(five::Ui); GDREGISTER_CLASS(five::Belt); GDREGISTER_CLASS(five::Touch); GDREGISTER_CLASS(five::Over); GDREGISTER_CLASS(five::GuildView); GDREGISTER_CLASS(five::Scroll); GDREGISTER_CLASS(five::Speech); GDREGISTER_CLASS(five::ChatBox); GDREGISTER_CLASS(five::BagView); GDREGISTER_CLASS(five::Game); }
static void done(ModuleInitializationLevel) {}
extern "C" GDExtensionBool GDE_EXPORT five_init(GDExtensionInterfaceGetProcAddress get, const GDExtensionClassLibraryPtr lib, GDExtensionInitialization *i) {
	godot::GDExtensionBinding::InitObject o(get, lib, i); o.register_initializer(init); o.register_terminator(done); o.set_minimum_library_initialization_level(MODULE_INITIALIZATION_LEVEL_SCENE); return o.init();
}
