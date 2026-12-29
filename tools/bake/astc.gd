extends SceneTree
# Слои для телефона: файл .pkt (BC7) → такой же .pkt, но в сжатии ASTC 4×4, которое понимают видеочипы телефонов:
# godot --headless --script <полный путь>/astc.gd -- <куда> <файл.pkt> [ещё файлы…]
func _init():
	var w = OS.get_cmdline_user_args(); DirAccess.make_dir_recursive_absolute(w[0])
	for k in range(1, w.size()):
		var t0 = Time.get_ticks_msec(); var f = FileAccess.open(w[k], FileAccess.READ); if f.get_buffer(4).get_string_from_ascii() != "PKT1": print("не PKT1: ", w[k]); continue
		var n = f.get_32(); var W = f.get_32(); var H = f.get_32(); var fmt = f.get_32(); var one = f.get_32(); var raw = f.get_buffer(f.get_length() - 24).decompress(n * one, FileAccess.COMPRESSION_ZSTD); f.close(); var list: Array[PackedByteArray] = []; list.resize(n); var worst = [0.0]
		var id = WorkerThreadPool.add_group_task(func(i):
			var im = Image.create_from_data(W, H, true, fmt, raw.slice(i * one, (i + 1) * one)); im.decompress(); im.clear_mipmaps(); im.convert(Image.FORMAT_RGBA8); im.generate_mipmaps(); var was = im.duplicate(); im.compress(Image.COMPRESS_ASTC, Image.COMPRESS_SOURCE_GENERIC, Image.COMPRESS_PROFILE_MAX_QUALITY); list[i] = im.get_data(); if i == 0: fmt = im.get_format()
			if i % 5 == 0: var b = im.duplicate(); b.decompress(); b.convert(Image.FORMAT_RGBA8); var m = was.compute_image_metrics(b, false); worst[0] = maxf(worst[0], m["root_mean_squared"]), n)
		WorkerThreadPool.wait_for_group_task_completion(id); var im0 = Image.create_empty(W, H, true, Image.FORMAT_ASTC_4x4); var out = PackedByteArray(); for q in list: out.append_array(q)
		f = FileAccess.open(w[0] + "/" + w[k].get_file(), FileAccess.WRITE); f.store_buffer("PKT1".to_ascii_buffer()); for v in [n, W, H, im0.get_format(), out.size() / n]: f.store_32(v)
		f.store_buffer(out.compress(FileAccess.COMPRESSION_ZSTD)); f.close(); print(w[k].get_file(), ": слоёв ", n, ", ", W, "×", H, ", формат ", im0.get_format(), ", сырых ", out.size() / 1048576, " МБ, ошибка до ", snappedf(worst[0], .01), ", ", Time.get_ticks_msec() - t0, " мс")
	print("конец"); quit()
