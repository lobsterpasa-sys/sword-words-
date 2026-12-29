extends SceneTree
# Слои материалов → файл со сжатыми для видеокарты слоями:
# godot --headless --path cpp/game --script <полный путь>/texpack.gd -- <папка слоёв> <solid|ground> <a|b> [bptc|s3tc|astc|etc2|raw] [куда]
func _init():
	var w = OS.get_cmdline_user_args(); var dir: String = w[0]; var kind: String = w[1]; var ch: String = w[2]; var how: String = w[3] if w.size() > 3 else "bptc"
	var n = JSON.parse_string(FileAccess.get_file_as_string(dir + "/" + kind + ".json")).size(); var list: Array[Image] = []; var t0 = Time.get_ticks_msec(); list.resize(n)
	var id = WorkerThreadPool.add_group_task(func(i):
		var im = Image.load_from_file("%s/%s_%02d_%s.png" % [dir, kind, i, ch]); im.convert(Image.FORMAT_RGBA8); im.generate_mipmaps()
		if how != "raw": im.compress({"bptc": Image.COMPRESS_BPTC, "s3tc": Image.COMPRESS_S3TC, "astc": Image.COMPRESS_ASTC, "etc2": Image.COMPRESS_ETC2}[how], Image.COMPRESS_SOURCE_GENERIC)
		list[i] = im, n)
	WorkerThreadPool.wait_for_group_task_completion(id)
	var to: String = w[4] if w.size() > 4 else "res://tex"; DirAccess.make_dir_recursive_absolute(to); var f = FileAccess.open("%s/%s_%s.pkt" % [to, kind, ch], FileAccess.WRITE); var raw = PackedByteArray(); for im in list: raw.append_array(im.get_data())
	f.store_buffer("PKT1".to_ascii_buffer()); for v in [n, list[0].get_width(), list[0].get_height(), list[0].get_format(), raw.size() / n]: f.store_32(v)
	f.store_buffer(raw.compress(FileAccess.COMPRESSION_ZSTD)); f.close()
	print(kind, " ", ch, ": слоёв ", n, ", формат ", list[0].get_format(), ", ", raw.size() / 1048576, " МБ, ", Time.get_ticks_msec() - t0, " мс"); quit()
