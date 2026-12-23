# UNRL STUDIO — Godot renderer: baked.glb + cam.json -> raw/f%05d.png with alpha.
# godot --path godot -- WORK [scale]
extends Node3D
const KGL := [.2, .13, .3, .3]   # software GL adds shadowed lights after tonemapping, so there it runs without shadows
func v3(a): return Vector3(a[0], a[1], a[2])
func col(a): return Color(a[0], a[1], a[2]).linear_to_srgb()   # three keeps linear colours

func _ready():
	var args = OS.get_cmdline_user_args(); var work: String = args[0]; var scale_k := float(args[1]) if args.size() > 1 else 1.0
	var meta = JSON.parse_string(FileAccess.get_file_as_string(work + "/cam.json")); var cams: Array = meta.cams
	var chroma: bool = meta.opts.get("bg", "") == "green"
	var vp := SubViewport.new(); vp.size = Vector2i(int(meta.W * scale_k), int(meta.H * scale_k)); vp.transparent_bg = true
	var rd := RenderingServer.get_rendering_device() != null   # real GPU (Forward+) or software GL
	vp.msaa_3d = Viewport.MSAA_4X if rd else Viewport.MSAA_2X; vp.own_world_3d = true; vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS; add_child(vp)
	var t00 := Time.get_ticks_msec(); var doc := GLTFDocument.new(); var st := GLTFState.new()
	if doc.append_from_file(work + "/baked.glb", st) != OK: push_error("baked.glb не читается"); get_tree().quit(1); return
	var model := doc.generate_scene(st, meta.fps); vp.add_child(model)
	print("[godot] модель загружена %.1f с, %s" % [(Time.get_ticks_msec() - t00) / 1000.0, "GPU" if rd else "OpenGL"])
	for m in model.find_children("*", "MeshInstance3D", true, false): fix(m)
	var ap: AnimationPlayer = null
	for p in model.find_children("*", "AnimationPlayer", true, false): ap = p
	if ap: ap.callback_mode_process = AnimationMixer.ANIMATION_CALLBACK_MODE_PROCESS_MANUAL; ap.play(ap.get_animation_list()[0])
	var env := Environment.new(); env.background_mode = Environment.BG_CLEAR_COLOR; env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env.ambient_light_color = col(meta.hemi[0]); env.ambient_light_energy = float(meta.hemi[2]) * .34
	env.tonemap_mode = Environment.TONE_MAPPER_ACES; env.tonemap_exposure = 1.25 * float(meta.opts.get("exposure", 1))
	var we := WorldEnvironment.new(); we.environment = env; vp.add_child(we)
	var lights := []
	for k in cams[0].L.size():
		var l := DirectionalLight3D.new(); l.light_color = col(cams[0].L[k].c); l.light_energy = float(cams[0].L[k].i) * ([.36, .2, .42, .42] if rd else KGL)[min(k, 3)]
		l.shadow_enabled = rd and k != 1; l.directional_shadow_mode = DirectionalLight3D.SHADOW_ORTHOGONAL; l.light_angular_distance = 2.0; l.directional_shadow_max_distance = 9; l.shadow_bias = .06; l.shadow_normal_bias = 1.6; vp.add_child(l); lights.append(l)
	var cam := Camera3D.new(); cam.near = .02; vp.add_child(cam); cam.current = true
	var at := CameraAttributesPractical.new(); at.dof_blur_far_enabled = not chroma; at.dof_blur_amount = .06; cam.attributes = at
	DirAccess.make_dir_recursive_absolute(work + "/raw"); var t0 := Time.get_ticks_msec()
	for k in cams.size():
		var c = cams[k]; var m = c.m
		if ap: ap.seek(k / float(meta.fps), true, true); ap.advance(0)
		cam.global_transform = Transform3D(Basis(Vector3(m[0], m[1], m[2]), Vector3(m[4], m[5], m[6]), Vector3(m[8], m[9], m[10])), Vector3(m[12], m[13], m[14]))
		cam.fov = c.fov; at.dof_blur_far_distance = c.focus + .25; at.dof_blur_far_transition = 1.2
		for i in lights.size():
			var d: Vector3 = v3(c.L[i].t) - v3(c.L[i].p); lights[i].look_at_from_position(v3(c.L[i].p), v3(c.L[i].p) + d, Vector3.UP if abs(d.normalized().y) < .98 else Vector3.RIGHT)
		for i in (3 if k == 0 else 1): await RenderingServer.frame_post_draw
		vp.get_texture().get_image().save_png(work + "/raw/f%05d.png" % int(c.i))
		if k < 3 or k % 30 == 0: print("[godot] кадр %d/%d  %.1f с" % [k + 1, cams.size(), (Time.get_ticks_msec() - t0) / 1000.0])
	get_tree().quit()

var rd_ok := RenderingServer.get_rendering_device() != null
func fix(m: MeshInstance3D):
	m.extra_cull_margin = 10
	for s in m.mesh.get_surface_count():
		var mt = m.mesh.surface_get_material(s); if not mt is BaseMaterial3D: continue
		var n: String = mt.resource_name
		if "Occlusion" in n or "Scalp" in n: m.visible = false
		elif "Cornea" in n or "Tearline" in n:
			mt.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA; mt.albedo_texture = null; mt.albedo_color = Color(1, 1, 1, .06); mt.roughness = .04; mt.metallic = 0; m.cast_shadow = 0
		elif "Eye_R" in n or "Eye_L" in n: mt.transparency = BaseMaterial3D.TRANSPARENCY_DISABLED; mt.roughness = .25
		elif "Hair" in n or n == "obj_default":
			mt.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_DEPTH_PRE_PASS; mt.cull_mode = BaseMaterial3D.CULL_DISABLED; mt.metallic = 0; mt.roughness = .5; mt.anisotropy_enabled = true; mt.anisotropy = .6
		elif "ash" in n: mt.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA; mt.cull_mode = BaseMaterial3D.CULL_DISABLED; m.cast_shadow = 0
		elif "Skin" in n:
			mt.roughness = .5; mt.metallic = 0; mt.subsurf_scatter_enabled = true; mt.subsurf_scatter_skin_mode = true; mt.subsurf_scatter_strength = .18; mt.rim_enabled = rd_ok; mt.rim = .15
		elif n == "material" or "Underwear" in n: mt.transparency = BaseMaterial3D.TRANSPARENCY_DISABLED; mt.cull_mode = BaseMaterial3D.CULL_DISABLED
