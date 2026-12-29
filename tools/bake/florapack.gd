extends SceneTree
# Слои растений с готовыми уровнями → сжатые для видеокарты: godot --headless --path cpp/game --script <полный путь>/florapack.gd -- <папка> <имя> [bptc|s3tc|astc|raw]
func _init():
	var w = OS.get_cmdline_user_args(); var how: String = w[2] if w.size() > 2 else "bptc"; var t0 = Time.get_ticks_msec(); DirAccess.make_dir_recursive_absolute("res://tex")
	for ch in ["a", "b"]:
		var f = FileAccess.open("%s/%s_%s.rgba" % [w[0], w[1], ch], FileAccess.READ); var n = f.get_32(); var W = f.get_32(); var H = f.get_32(); var size = (f.get_length() - 12) / n; var skip = W * H * 4 if w[1] == "imp" and ch == "b" else 0 # рельеф дальних деревьев — в половинном размере
		var list: Array[Image] = []; list.resize(n); var raws = []
		for i in n: raws.append(f.get_buffer(size).slice(skip))
		if skip: W /= 2; H /= 2
		var id = WorkerThreadPool.add_group_task(func(i):
			var im = Image.create_from_data(W, H, true, Image.FORMAT_RGBA8, raws[i])
			if how != "raw": im.compress({"bptc": Image.COMPRESS_BPTC, "s3tc": Image.COMPRESS_S3TC, "astc": Image.COMPRESS_ASTC, "etc2": Image.COMPRESS_ETC2}[how], Image.COMPRESS_SOURCE_GENERIC)
			list[i] = im, n)
		WorkerThreadPool.wait_for_group_task_completion(id); var raw = PackedByteArray(); for im in list: raw.append_array(im.get_data())
		var o = FileAccess.open("res://tex/%s_%s.pkt" % [w[1], ch], FileAccess.WRITE); o.store_buffer("PKT1".to_ascii_buffer()); for v in [n, W, H, list[0].get_format(), raw.size() / n]: o.store_32(v)
		o.store_buffer(raw.compress(FileAccess.COMPRESSION_ZSTD)); o.close()
		print(w[1], "_", ch, ": слоёв ", n, ", формат ", list[0].get_format(), ", ", raw.size() / 1048576, " МБ, ", Time.get_ticks_msec() - t0, " мс")
	quit()
