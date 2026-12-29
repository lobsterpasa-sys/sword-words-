extends SceneTree
# Слои людей → сжатые для видеокарты: godot --headless --path cpp/game --script <полный путь>/folkpack.gd -- <папка с .rgba> <куда> [имена…]
func _init():
	var w = OS.get_cmdline_user_args(); var names = w.slice(2) if w.size() > 2 else ["skin", "pore", "mark", "fold", "fab", "hair"]
	for nm in names:
		var t0 = Time.get_ticks_msec(); var f = FileAccess.open("%s/%s.rgba" % [w[0], nm], FileAccess.READ); var n = f.get_32(); var W = f.get_32(); var H = f.get_32(); var size = (f.get_length() - 12) / n; var list: Array[Image] = []; list.resize(n); var raws = []
		for i in n: raws.append(f.get_buffer(size))
		var id = WorkerThreadPool.add_group_task(func(i):
			var im = Image.create_from_data(W, H, true, Image.FORMAT_RGBA8, raws[i])
			if nm == "hair": im.convert(Image.FORMAT_RG8); im.compress_from_channels(Image.COMPRESS_S3TC, Image.USED_CHANNELS_RG)
			else: im.compress(Image.COMPRESS_BPTC, Image.COMPRESS_SOURCE_SRGB if nm == "skin" else Image.COMPRESS_SOURCE_GENERIC)
			list[i] = im, n)
		WorkerThreadPool.wait_for_group_task_completion(id); var raw = PackedByteArray(); for im in list: raw.append_array(im.get_data())
		var o = FileAccess.open("%s/folk_%s.pkt" % [w[1], nm], FileAccess.WRITE); o.store_buffer("PKT1".to_ascii_buffer()); for v in [n, W, H, list[0].get_format(), raw.size() / n]: o.store_32(v)
		o.store_buffer(raw.compress(FileAccess.COMPRESSION_ZSTD)); o.close(); print(nm, ": слоёв ", n, ", формат ", list[0].get_format(), ", ", raw.size() / 1048576, " МБ, ", Time.get_ticks_msec() - t0, " мс")
	quit()
