"""Génère les avatars 3D et la garde-robe de la cabine d'essayage avec Blender.

Usage (Blender en module Python, `pip install bpy`) :
    python pipeline/build.py [--only female] [--garments id1,id2]

Étapes, pour chaque silhouette (« shape ») :
 1. corps MakeHuman + morphs (genre, âge, proportions, taille) ;
 2. squelette « default » + poids de peau, vêtements ajustés (.mhclo) ;
 3. pose de défilé (bras le long du corps) appliquée par Blender ;
 4. export glTF : un .glb par avatar (corps découpé en zones masquables,
    yeux, sourcils, cils, cheveux) et un .glb par vêtement ;
 5. manifest.json : zones du corps à masquer pour chaque vêtement.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
import mh  # noqa: E402
from config import AVATARS, GARMENTS, SHAPES  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
OUT = os.path.join(ROOT, "pipeline", "out")
TEX_CACHE = os.path.join(mh.TOOLS, "texcache")
BASE = mh.base_mesh()
GROUPS = mh.vertex_groups()
BODY_VERTS = GROUPS["body"]
N_BODY = int(BODY_VERTS.max()) + 1
BODY_FACES = [i for i, g in enumerate(BASE.face_groups) if g == "body"]
RIG = mh.rig()
WEIGHTS = mh.skin_weights()
BONES = list(RIG.keys())
_W = None


def weight_matrix() -> np.ndarray:
    """Poids de peau denses (sommets × os) du maillage de base complet."""
    global _W
    if _W is None:
        _W = np.zeros((len(BASE.v), len(BONES)), dtype=np.float32)
        for j, b in enumerate(BONES):
            for i, w in WEIGHTS.get(b, []):
                _W[int(i), j] = w
    return _W


# ------------------------------------------------------------------ textures
def prep_texture(src: str, max_side: int) -> tuple[str, bool]:
    """Redimensionne une texture (cache) ; renvoie (chemin, a_de_la_transparence)."""
    os.makedirs(TEX_CACHE, exist_ok=True)
    key = hashlib.md5(f"{src}:{max_side}".encode()).hexdigest()[:12]
    im = Image.open(src)
    has_alpha = im.mode in ("RGBA", "LA", "P") and im.convert("RGBA").getchannel("A").getextrema()[0] < 250
    ext = "png" if has_alpha else "jpg"
    out = os.path.join(TEX_CACHE, f"{os.path.splitext(os.path.basename(src))[0]}_{key}.{ext}")
    if not os.path.exists(out):
        im = im.convert("RGBA" if has_alpha else "RGB")
        im.thumbnail((max_side, max_side), Image.LANCZOS)
        im.save(out, quality=88) if ext == "jpg" else im.save(out, optimize=True)
    return out, has_alpha


PRINTS_DIR = os.path.join(os.path.dirname(__file__), "prints")


def printed_texture(original: str | None, print_spec: dict, size: int = 1024) -> str:
    """Remplace le motif d'un vêtement par un imprimé en gardant son relief.

    Le relief (plis, coutures, ombres peintes) est extrait de la luminance de la
    texture d'origine : rapport entre la luminance et sa version floutée. Il module
    l'imprimé répété `tiles` fois sur l'espace UV du patron.
    """
    from PIL import ImageFilter, ImageOps
    os.makedirs(TEX_CACHE, exist_ok=True)
    pat_file = os.path.join(PRINTS_DIR, print_spec["file"] + ".jpg")
    stamp = os.path.getmtime(pat_file)
    key = hashlib.md5(f"{original}:{json.dumps(print_spec, sort_keys=True)}:{size}:{stamp}".encode()).hexdigest()[:12]
    out = os.path.join(TEX_CACHE, f"print_{print_spec['file']}_{key}.png")
    if os.path.exists(out):
        return out
    tiles = print_spec.get("tiles", 4)
    pat = Image.open(os.path.join(PRINTS_DIR, print_spec["file"] + ".jpg")).convert("RGB")
    if print_spec.get("rotate"):
        pat = pat.rotate(print_spec["rotate"], expand=True)
    pat = pat.resize((size // tiles, size // tiles), Image.LANCZOS)
    tiled = Image.new("RGB", (size, size))
    for i in range(tiles):
        for j in range(tiles):
            tiled.paste(pat, (i * (size // tiles), j * (size // tiles)))
    alpha = None
    if original:
        src = Image.open(original)
        if src.mode in ("RGBA", "LA", "P"):
            a = src.convert("RGBA").getchannel("A").resize((size, size))
            alpha = a if a.getextrema()[0] < 250 else None
        lum = ImageOps.grayscale(src.convert("RGB")).resize((size, size), Image.LANCZOS)
        L = np.asarray(lum, dtype=np.float32) + 8
        blur = np.asarray(lum.filter(ImageFilter.GaussianBlur(14)), dtype=np.float32) + 8
        detail = np.clip(L / blur, 0.6, 1.35)                     # coutures, plis fins
        ao = np.clip(blur / np.median(blur), 0.72, 1.08)           # ombres larges peintes
        # « relief » < 1 : atténue la texture d'origine quand elle porte elle-même un motif
        relief = print_spec.get("relief", 1.0)
        shade = (1 + (detail * ao - 1) * relief)[..., None]
    else:
        shade = np.ones((size, size, 1), dtype=np.float32)
    rgb = np.clip(np.asarray(tiled, dtype=np.float32) * shade, 0, 255).astype(np.uint8)
    im = Image.fromarray(rgb)
    if alpha is not None:
        im.putalpha(alpha)
    im.save(out, optimize=True)
    return out


def tinted_texture(src: str, tint: str, max_side: int) -> tuple[str, bool]:
    """Recolore une texture (cheveux) : luminance × teinte, transparence conservée."""
    from PIL import ImageOps
    path, alpha = prep_texture(src, max_side)
    out = path.rsplit(".", 1)[0] + f"_t{tint.strip('#')}.png"
    if not os.path.exists(out):
        im = Image.open(path)
        a = im.convert("RGBA").getchannel("A")
        lum = np.asarray(ImageOps.grayscale(im.convert("RGB")), dtype=np.float32) / 255.0
        lum = np.clip((lum - lum.mean()) * 1.4 + 0.5, 0, 1)  # garde les reflets, contraste accru
        rgb = np.array([int(tint[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float32)
        col = np.clip(rgb[None, None, :] * (0.55 + lum[..., None] * 1.3), 0, 255).astype(np.uint8)
        res = Image.fromarray(col)
        res.putalpha(a)
        res.save(out, optimize=True)
    return out, alpha


def bearded_skin(skin_png: str, coords: np.ndarray, color: str = "#120c09", size: int = 2048) -> str:
    """Peint une barbe courte et dense sur une texture de peau.

    La zone (mâchoire, menton, lèvre supérieure, bas des joues, dessous du menton) est
    choisie en 3D sur le maillage puis projetée dans l'espace UV ; les lèvres sont exclues
    grâce aux poids des os « oris ».
    """
    from PIL import ImageDraw, ImageFilter
    out = os.path.join(TEX_CACHE, f"beard_{hashlib.md5((skin_png + color).encode()).hexdigest()[:10]}.png")
    if os.path.exists(out):
        return out
    W = weight_matrix()
    head = W[:, [BONES.index(b) for b in BONES if b in HEAD_BONES]].sum(axis=1)
    lips = W[:, [BONES.index(b) for b in BONES if b.startswith("oris")]].sum(axis=1)
    jaw = W[:, BONES.index("jaw")]
    hv = np.nonzero((head > 0.6) & (np.arange(len(coords)) < N_BODY))[0]
    tip = hv[np.argmax(coords[hv, 2])]                       # bout du nez (Z avant)
    ny, nz = coords[tip, 1], coords[tip, 2]
    y, z = coords[:, 1], coords[:, 2]
    beard = ((head > 0.6) | (jaw > 0.2)) & (y < ny - 0.12) & (y > ny - 1.55) & (z > nz - 1.15) & (lips < 0.45)
    beard[N_BODY:] = False
    mask = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(mask)
    for vi, ti in BASE.faces:
        if all(beard[v] for v in vi) and all(t >= 0 for t in ti):
            d.polygon([(BASE.vt[t][0] * size, (1 - BASE.vt[t][1]) * size) for t in ti], fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(size / 140))  # bords fondus (dégradé naturel)
    skin = Image.open(skin_png).convert("RGB").resize((size, size))
    rnd = np.random.default_rng(7)
    grain = (rnd.random((size, size)) ** 0.6).astype(np.float32)     # poils : bruit dense
    m = np.asarray(mask, np.float32)[..., None] / 255.0 * (0.45 + 0.45 * grain[..., None])
    rgb = np.array([int(color[i:i + 2], 16) for i in (1, 3, 5)], np.float32)
    res = np.asarray(skin, np.float32) * (1 - 0.88 * m) + rgb * 0.88 * m
    Image.fromarray(np.clip(res, 0, 255).astype(np.uint8)).save(out, quality=92)
    return out


def make_material(name: str, mhmat_path: str | None, *, max_tex=1024, roughness=0.85, force_alpha=False,
                  print_spec: dict | None = None, tint: str | None = None,
                  diffuse_override: str | None = None) -> bpy.types.Material:
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = roughness
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.25
    m = mh.load_mhmat(mhmat_path) if mhmat_path else {"_dir": ""}
    base = mh.color(m, "diffuseColor")
    bsdf.inputs["Base Color"].default_value = (*base, 1.0)
    diffuse = diffuse_override or mh.mat_file(m, "diffuseTexture")
    if print_spec:
        path = printed_texture(diffuse, print_spec, max_tex)
        bsdf.inputs["Base Color"].default_value = (1.0, 1.0, 1.0, 1.0)
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(path)
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        if Image.open(path).mode == "RGBA" and not print_spec.get("opaque"):
            nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
            mat.surface_render_method = "BLENDED"
        diffuse = None
    if diffuse:
        path, alpha = tinted_texture(diffuse, tint, max_tex) if tint else prep_texture(diffuse, max_tex)
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(path)
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        if alpha or force_alpha:
            nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
            mat.surface_render_method = "BLENDED"
    normal = mh.mat_file(m, "normalmapTexture")
    if normal:
        path, _ = prep_texture(normal, max_tex)
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(path)
        tex.image.colorspace_settings.name = "Non-Color"
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nt.links.new(tex.outputs["Color"], nm.inputs["Color"])
        nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


# ------------------------------------------------------------------ maillages
def build_mesh(name: str, coords_bl: np.ndarray, faces: list[list[int]], uvs: list[list[tuple[float, float]]] | None,
               normals: np.ndarray | None = None) -> bpy.types.Object:
    me = bpy.data.meshes.new(name)
    me.from_pydata(coords_bl.tolist(), [], faces)
    if uvs is not None:
        layer = me.uv_layers.new(name="UVMap")
        flat = [uv for face in uvs for uv in face]
        layer.data.foreach_set("uv", np.array(flat, dtype=np.float32).ravel())
    me.shade_smooth() if hasattr(me, "shade_smooth") else None
    if normals is not None:
        me.normals_split_custom_set_from_vertices(normals.tolist())
    me.validate(clean_customdata=False)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def subdivide(ob: bpy.types.Object, levels: int = 1) -> None:
    """Lissage Catmull-Clark appliqué à l'export (export_apply). Les bordures sont
    subdivisées de façon identique de part et d'autre : pas de fissure entre zones."""
    mod = ob.modifiers.new("Subdivision", "SUBSURF")
    mod.levels = mod.render_levels = levels
    mod.uv_smooth = "PRESERVE_BOUNDARIES"
    if hasattr(mod, "use_custom_normals"):
        mod.use_custom_normals = True


def split_subdivided(co, faces, uvs, normals, face_zone, zones):
    """Subdivise un maillage d'un seul tenant puis le découpe selon l'attribut de zone.

    Renvoie, par zone : (index, nom, sommets, faces, uvs par coin, normales par coin).
    """
    full = build_mesh("body_full", co, faces, uvs, normals)
    attr = full.data.attributes.new("zone", "INT", "FACE")
    attr.data.foreach_set("value", face_zone)
    subdivide(full)
    deps = bpy.context.evaluated_depsgraph_get()
    ev = full.evaluated_get(deps)
    me = ev.to_mesh()
    nv, np_, nl = len(me.vertices), len(me.polygons), len(me.loops)
    V = np.empty(nv * 3, np.float32); me.vertices.foreach_get("co", V); V = V.reshape(-1, 3)
    start = np.empty(np_, np.int32); me.polygons.foreach_get("loop_start", start)
    total = np.empty(np_, np.int32); me.polygons.foreach_get("loop_total", total)
    lv = np.empty(nl, np.int32); me.loops.foreach_get("vertex_index", lv)
    luv = np.empty(nl * 2, np.float32); me.uv_layers.active.data.foreach_get("uv", luv); luv = luv.reshape(-1, 2)
    ln = np.empty(nl * 3, np.float32); me.corner_normals.foreach_get("vector", ln); ln = ln.reshape(-1, 3)
    pz = np.empty(np_, np.int32); me.attributes["zone"].data.foreach_get("value", pz)
    ev.to_mesh_clear()
    bpy.data.objects.remove(full)
    out = []
    for zi, zone in enumerate(zones):
        polys = np.nonzero(pz == zi)[0]
        if len(polys) == 0:
            continue
        loops = [np.arange(start[p], start[p] + total[p]) for p in polys]
        used = np.unique(np.concatenate([lv[l] for l in loops]))
        remap = {int(v): i for i, v in enumerate(used)}
        zf = [[remap[int(v)] for v in lv[l]] for l in loops]
        zuv = [[tuple(luv[i]) for i in l] for l in loops]
        znr = np.concatenate([ln[l] for l in loops])
        out.append((zi, zone, V[used], zf, zuv, znr))
    return out


def faces_with_uv(obj: mh.Obj, face_ids, vmap=None):
    faces, uvs = [], []
    for fi in face_ids:
        vi, ti = obj.faces[fi]
        faces.append([vmap[i] for i in vi] if vmap is not None else list(vi))
        uvs.append([tuple(obj.vt[t]) if t >= 0 else (0.0, 0.0) for t in ti])
    return faces, uvs


def add_skin_weights(ob: bpy.types.Object, w: np.ndarray, arm: bpy.types.Object) -> None:
    for j, bone in enumerate(BONES):
        col = w[:, j]
        idx = np.nonzero(col > 1e-3)[0]
        if len(idx) == 0:
            continue
        vg = ob.vertex_groups.new(name=bone)
        for i in idx:
            vg.add([int(i)], float(col[i]), "REPLACE")
    mod = ob.modifiers.new("Armature", "ARMATURE")
    mod.object = arm


# ------------------------------------------------------------------ silhouette
def shape_coords(shape: dict, race: dict[str, float] | None = None, face: dict[str, float] | None = None) -> np.ndarray:
    c = BASE.v.copy()
    for target, weight in shape["targets"].items():
        mh.apply_target(c, target, weight)
    if race:
        # Traits du visage : limités à la tête pour que la garde-robe reste commune à la silhouette
        head = weight_matrix()[:, [BONES.index(b) for b in BONES if b in HEAD_BONES]].sum(axis=1)
        mask = np.clip((head - 0.2) / 0.6, 0, 1)
        morphed = c.copy()
        for target, weight in race.items():
            mh.apply_target(morphed, target, weight)
        delta = morphed - c
        delta -= delta[mask > 0.95].mean(axis=0)  # garde la tête en place : seuls les traits changent
        c += delta * mask[:, None]
    for target, weight in (face or {}).items():  # traits du visage (morphs locaux à la tête)
        mh.apply_target(c, target, weight)
    return c


HEAD_BONES = {"head", "jaw", "neck03", "eye.L", "eye.R"} | {b for b in RIG if any(
    b.startswith(p) for p in ("oculi", "orbicularis", "oris", "levator", "risorius", "temporalis", "special", "tongue"))}


def build_armature(coords: np.ndarray) -> bpy.types.Object:
    data = bpy.data.armatures.new("rig")
    arm = bpy.data.objects.new("rig", data)
    bpy.context.scene.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    for name, spec in RIG.items():
        eb = data.edit_bones.new(name)
        eb.head = Vector(mh.to_blender(mh.joint_position(spec["head"], coords, GROUPS)))
        eb.tail = Vector(mh.to_blender(mh.joint_position(spec["tail"], coords, GROUPS)))
        if (eb.tail - eb.head).length < 1e-4:
            eb.tail = eb.head + Vector((0, 0, 0.01))
        eb.roll = spec.get("roll", 0.0)
    for name, spec in RIG.items():
        if spec.get("parent"):
            data.edit_bones[name].parent = data.edit_bones[spec["parent"]]
            data.edit_bones[name].use_connect = bool(spec.get("use_connect"))
    bpy.ops.object.mode_set(mode="OBJECT")
    return arm


def rotate_bone_world(arm, name: str, axis: Vector, angle: float) -> None:
    pb = arm.pose.bones[name]
    head = pb.head.copy()
    m = Matrix.Translation(head) @ Matrix.Rotation(angle, 4, axis) @ Matrix.Translation(-head)
    pb.matrix = m @ pb.matrix
    bpy.context.view_layer.update()


def apply_pose(arm, pose: dict) -> None:
    """Pose de défilé : bras le long du corps, mains légèrement en avant des cuisses."""
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="POSE")
    for side, sign in (("L", 1), ("R", -1)):
        up = arm.pose.bones[f"upperarm01.{side}"]
        elbow = arm.pose.bones[f"lowerarm01.{side}"].head
        v = (elbow - up.head).normalized()
        current = math.atan2(abs(v.x), -v.z)  # angle par rapport à la verticale (vue de face)
        rotate_bone_world(arm, f"upperarm01.{side}", Vector((0, 1, 0)), sign * (current - pose["arm_angle"]))
        # Ramène le poignet dans le plan du corps (la pose de repos MakeHuman le place très en avant)
        for _ in range(3):
            wrist = arm.pose.bones[f"wrist.{side}"].head
            shoulder = up.head
            d = wrist - shoulder
            want_y = shoulder.y - pose.get("hand_forward", 0.05)
            angle = math.atan2(want_y - shoulder.y, -d.z) - math.atan2(d.y, -d.z)
            rotate_bone_world(arm, f"upperarm01.{side}", Vector((1, 0, 0)), angle)
        lo = arm.pose.bones[f"lowerarm01.{side}"]
        rotate_bone_world(arm, lo.name, Vector((1, 0, 0)), -pose.get("elbow_bend", 0.0))
    bpy.ops.object.mode_set(mode="OBJECT")


def evaluated(ob) -> tuple[np.ndarray, np.ndarray]:
    deps = bpy.context.evaluated_depsgraph_get()
    ev = ob.evaluated_get(deps)
    me = ev.to_mesh()
    n = len(me.vertices)
    co = np.empty(n * 3, dtype=np.float32)
    me.vertices.foreach_get("co", co)
    nr = np.empty(n * 3, dtype=np.float32)
    me.vertex_normals.foreach_get("vector", nr)
    ev.to_mesh_clear()
    return co.reshape(-1, 3), nr.reshape(-1, 3)


def reset_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def export_glb(objs: list, path: str) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True, export_apply=True,
        export_skins=False, export_animations=False, export_morph=False,
        export_yup=True, export_texcoords=True, export_normals=True,
        export_materials="EXPORT", export_image_format="AUTO", export_extras=True,
    )


# ------------------------------------------------------------------ construction
def build_shape(shape_id: str, only_garments: set[str] | None) -> dict:
    shape = SHAPES[shape_id]
    wardrobe = [g for g in GARMENTS if g["shape"] == shape_id]
    garments = [g for g in wardrobe if not only_garments or g["id"] in only_garments]
    avatars = [a for a in AVATARS if a["shape"] == shape_id]
    W = weight_matrix()
    coords = shape_coords(shape)

    clos = {g["id"]: mh.load_mhclo(mh.find_mhclo(os.path.join(mh.ASSETS, "clothes", g["src"]))) for g in wardrobe}
    manifest_avatars, manifest_garments = [], []

    # --- pose de toute la garde-robe (et du corps nu) en une passe
    reset_scene()
    arm = build_armature(coords)
    body_faces, body_uvs = faces_with_uv(BASE, BODY_FACES)
    body = build_mesh("body", mh.to_blender(coords[:N_BODY]), body_faces, body_uvs)
    add_skin_weights(body, W[:N_BODY], arm)
    objs = {}
    for g in wardrobe:
        c = clos[g["id"]]
        obj = mh.load_obj(os.path.join(c.folder, c.obj_file))
        fitted = mh.to_blender(c.fit(coords))
        faces, uvs = faces_with_uv(obj, range(len(obj.faces)))
        ob = build_mesh(g["id"], fitted, faces, uvs)
        w = (W[c.refs] * c.weights[:, :, None]).sum(axis=1)
        add_skin_weights(ob, w, arm)
        objs[g["id"]] = (ob, obj, faces, uvs, c)
    apply_pose(arm, shape["pose"])
    posed = {gid: evaluated(o[0]) for gid, o in objs.items()}
    body_co, body_nr = evaluated(body)
    ground = float(body_co[:, 2].min())  # plante des pieds à z = 0
    joints = {}
    for key, bone in (("shoulderL", "upperarm01.L"), ("shoulderR", "upperarm01.R"), ("hipL", "upperleg01.L"),
                      ("hipR", "upperleg01.R"), ("kneeL", "lowerleg01.L"), ("kneeR", "lowerleg01.R"),
                      ("ankleL", "foot.L"), ("ankleR", "foot.R"), ("neck", "neck01"), ("head", "head")):
        h = arm.pose.bones[bone].head
        joints[key] = [round(h.x, 4), round(h.z - ground, 4), round(-h.y, 4)]  # repère glTF (Y haut)

    # Zones du corps : faces regroupées selon l'ensemble des vêtements qui les masquent.
    # Une face est masquée par un vêtement si elle figure dans ses « delete_verts » MakeHuman,
    # ou si, une fois posée, sa peau traverse le tissu (ou l'affleure à moins de 4 mm).
    signature_sets: dict[int, set[str]] = {fi: set() for fi in BODY_FACES}
    cover_cache: dict[str, np.ndarray] = {}
    for gid, c in clos.items():
        dele = set(c.delete_verts.tolist())
        src = next(g["src"] for g in wardrobe if g["id"] == gid)
        if src not in cover_cache:
            cover_cache[src] = covered(body_co, body_nr, posed[gid][0], objs[gid][2])
        inside = cover_cache[src]
        for fi in BODY_FACES:
            vi = BASE.faces[fi][0]
            if any(v in dele for v in vi) or sum(inside[v] for v in vi) >= 3:
                signature_sets[fi].add(gid)
    signature = {fi: tuple(sorted(sg)) for fi, sg in signature_sets.items()}
    sig_ids = {s: f"z{i:03d}" for i, s in enumerate(sorted(set(signature.values()), key=lambda s: (len(s), s)))}

    for g in garments:
        gid = g["id"]
        _, obj, faces, uvs, c = objs[gid]
        co, nr = posed[gid]
        co = co - np.array([0, 0, ground], dtype=np.float32)
        reset_scene()
        mat_path = os.path.join(c.folder, c.material) if c.material else None
        new = build_mesh(gid, co, faces, uvs, nr)
        new.data.materials.append(make_material(gid, mat_path if mat_path and os.path.exists(mat_path) else None,
                                                print_spec=g.get("print")))
        # Pas de subdivision des vêtements : elle rétracte leurs bords (encolure, ourlets)
        # et découvrirait les zones de peau masquées.
        export_glb([new], os.path.join(OUT, "garments", shape_id, f"{gid}.glb"))
        manifest_garments.append({
            "id": gid, "shape": shape_id, "file": f"garments/{shape_id}/{gid}.glb", "zDepth": c.z_depth,
            "hides": sorted({sig_ids[s] for s in signature.values() if gid in s}),
            "source": g["src"], "author": author_of(c.path), "license": "CC0 1.0",
            "print": (g.get("print") or {}).get("file"),
        })
        print(f"  ✓ {shape_id}/{gid}  ({len(co)} sommets)", flush=True)

    # --- avatars
    for a in avatars:
        reset_scene()
        c_av = shape_coords(shape, a.get("race"), a.get("face"))
        arm = build_armature(c_av)
        body_faces, body_uvs = faces_with_uv(BASE, BODY_FACES)
        body = build_mesh("body", mh.to_blender(c_av[:N_BODY]), body_faces, body_uvs)
        add_skin_weights(body, W[:N_BODY], arm)
        extras = []
        for kind, folder in (("eyes", "eyes/high-poly"), ("eyebrows", f"eyebrows/{a['eyebrows']}"),
                             ("eyelashes", f"eyelashes/{a['eyelashes']}"), ("hair", f"hair/{a['hair']}")):
            c = mh.load_mhclo(mh.find_mhclo(os.path.join(mh.ASSETS, folder)))
            obj = mh.load_obj(os.path.join(c.folder, c.obj_file))
            faces, uvs = faces_with_uv(obj, range(len(obj.faces)))
            ob = build_mesh(kind, mh.to_blender(c.fit(c_av)), faces, uvs)
            add_skin_weights(ob, (W[c.refs] * c.weights[:, :, None]).sum(axis=1), arm)
            mat = os.path.join(mh.ASSETS, f"eyes/materials/{a['eyes']}.mhmat") if kind == "eyes" else (
                os.path.join(c.folder, c.material) if c.material else None)
            extras.append((kind, ob, faces, uvs, mat))
        apply_pose(arm, shape["pose"])
        shift = np.array([0, 0, ground], dtype=np.float32)
        body_co, body_nr = evaluated(body)
        body_co = body_co - shift
        posed_extras = [(k, co - shift, nr, f, u, m) for k, o, f, u, m in extras for co, nr in [evaluated(o)]]

        reset_scene()
        skin_mat = os.path.join(mh.ASSETS, "skins", a["skin"], f"{a['skin']}.mhmat")
        override = None
        if a.get("beard"):
            override = bearded_skin(mh.mat_file(mh.load_mhmat(skin_mat), "diffuseTexture"), c_av, a["beard"])
        skin = make_material("skin", skin_mat, max_tex=2048, roughness=0.55, diffuse_override=override)
        out_objs = []
        by_sig: dict[str, list[int]] = {}
        for k, fi in enumerate(BODY_FACES):
            by_sig.setdefault(sig_ids[signature[fi]], []).append(k)
        # Subdivision du corps ENTIER (zones mémorisées dans un attribut de face), puis découpe :
        # subdiviser zone par zone créerait des fissures aux jonctions de trois zones.
        zones = sorted(by_sig)
        face_zone = np.zeros(len(BODY_FACES), dtype=np.int32)
        for zi, zone in enumerate(zones):
            face_zone[by_sig[zone]] = zi
        for zi, zone, co, faces, uvs, loop_nr in split_subdivided(body_co, body_faces, body_uvs, body_nr, face_zone, zones):
            ob = build_mesh(f"body_{zone}", co, faces, uvs)
            ob.data.normals_split_custom_set(loop_nr.tolist())
            ob.data.materials.append(skin)
            out_objs.append(ob)
        for kind, co, nr, faces, uvs, mat in posed_extras:
            ob = build_mesh(kind, co, faces, uvs, nr)
            ob.data.materials.append(make_material(kind, mat, max_tex=1024, roughness=0.6 if kind != "eyes" else 0.15,
                                                   force_alpha=kind in ("hair", "eyebrows", "eyelashes"),
                                                   tint=a.get("hair_tint") if kind in ("hair", "eyebrows") else None))
            out_objs.append(ob)
        export_glb(out_objs, os.path.join(OUT, "avatars", f"{a['id']}.glb"))
        manifest_avatars.append({
            "id": a["id"], "name": a["name"], "shape": shape_id, "file": f"avatars/{a['id']}.glb",
            "height": float(body_co[:, 2].max() - body_co[:, 2].min()),
        })
        print(f"  ✓ avatar {a['id']}")

    return {"avatars": manifest_avatars, "garments": manifest_garments, "joints": {shape_id: joints}}


def covered(body_co: np.ndarray, body_nr: np.ndarray, cloth_co: np.ndarray, cloth_faces: list[list[int]],
            reach: float = 0.035, inward: float = 0.02) -> np.ndarray:
    """Sommets de peau recouverts par le tissu une fois posés (lancer de rayons).

    Un rayon part de la peau vers l'extérieur (normale) : s'il touche le vêtement à moins de
    `reach`, la peau est cachée par le tissu. Un second rayon vers l'intérieur détecte la peau
    qui transperce le tissu. Au-delà d'un ourlet, les rayons ne touchent rien : pas de trou.
    """
    from mathutils.bvhtree import BVHTree
    tree = BVHTree.FromPolygons(cloth_co.tolist(), cloth_faces, all_triangles=False)
    out = np.zeros(len(body_co), dtype=bool)
    for i, (p, n) in enumerate(zip(body_co, body_nr)):
        o, d = Vector(p.tolist()), Vector(n.tolist())
        if tree.ray_cast(o, d, reach)[0] is not None or tree.ray_cast(o, -d, inward)[0] is not None:
            out[i] = True
    return out


def author_of(path: str) -> str:
    with open(path, encoding="utf-8", errors="replace") as fh:
        for line in fh:
            if line.lower().startswith("# author"):
                return line.split(None, 2)[2].strip()
    return "MakeHuman community"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", help="silhouette à construire (female, male)")
    ap.add_argument("--garments", help="ids de vêtements, séparés par des virgules")
    args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:])
    only_g = set(args.garments.split(",")) if args.garments else None
    manifest_path = os.path.join(OUT, "manifest.json")
    manifest = {"avatars": [], "garments": [], "joints": {}}
    if os.path.exists(manifest_path) and (args.only or only_g):
        manifest = json.load(open(manifest_path))
    for shape_id in SHAPES:
        if args.only and shape_id != args.only:
            continue
        print(f"Silhouette {shape_id}")
        res = build_shape(shape_id, only_g)
        done_g = {g["id"] for g in res["garments"]}
        manifest["garments"] = [g for g in manifest["garments"] if not (g["shape"] == shape_id and (only_g is None or g["id"] in done_g))]
        manifest["avatars"] = [a for a in manifest["avatars"] if a["shape"] != shape_id] + res["avatars"]
        manifest["garments"] += res["garments"]
        manifest.setdefault("joints", {}).update(res["joints"])
    os.makedirs(OUT, exist_ok=True)
    json.dump(manifest, open(manifest_path, "w"), indent=1, ensure_ascii=False)
    print("manifest :", manifest_path)


if __name__ == "__main__":
    main()
