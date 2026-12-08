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
from mathutils.kdtree import KDTree
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
import mh  # noqa: E402
import custom_avatar as ca  # noqa: E402
import patrons  # noqa: E402
from config import AVATARS, CROPS, GARMENTS, SHAPES  # noqa: E402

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
CUSTOM_OVERRIDES: dict[str, dict] = {}  # --custom female=fichier.glb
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


def bearded_skin(skin_png: str, coords: np.ndarray, color: str = "#120c09", size: int = 2048, fade: bool = False) -> str:
    """Peint une barbe courte et dense sur une texture de peau.

    La zone (mâchoire, menton, lèvre supérieure, bas des joues, dessous du menton) est
    choisie en 3D sur le maillage puis projetée dans l'espace UV ; les lèvres sont exclues
    grâce aux poids des os « oris ».
    """
    from PIL import ImageDraw, ImageFilter
    sig = f"{skin_png}{color}{fade}v3{hashlib.md5(coords[:N_BODY].tobytes()).hexdigest()[:8]}"
    out = os.path.join(TEX_CACHE, f"beard_{hashlib.md5(sig.encode()).hexdigest()[:10]}.png")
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
    x = coords[:, 0]
    # Barbe pleine : mâchoire, menton, moustache, joues jusqu'aux pattes (devant les oreilles)
    beard = ((head > 0.6) | (jaw > 0.2)) & (y < ny - 0.12) & (y > ny - 1.6) & (z > nz - 1.2) & (lips < 0.4)
    side = (head > 0.6) & (np.abs(x) > 0.5) & (y < ny + 0.35) & (y >= ny - 0.12) & (z > nz - 1.15) & (z < nz - 0.8)
    beard |= side
    beard[N_BODY:] = False
    layers = [(beard, size / 400, 0.95)]
    if fade:
        # Coupe courte dégradée : cuir chevelu peint (dense en haut, fondu sur les côtés et la nuque)
        scalp = (head > 0.6) & (((y > ny + 0.6) & ((z < nz - 0.7) | (y > ny + 1.05))) | ((y > ny - 0.25) & (z < nz - 1.3)))
        scalp[N_BODY:] = False
        layers.append((scalp, size / 260, 0.9))
    acc = np.zeros((size, size), np.float32)
    for sel, blur, dens in layers:
        mask = Image.new("L", (size, size), 0)
        d = ImageDraw.Draw(mask)
        for vi, ti in BASE.faces:
            if all(sel[v] for v in vi) and all(t >= 0 for t in ti):
                d.polygon([(BASE.vt[t][0] * size, (1 - BASE.vt[t][1]) * size) for t in ti], fill=255)
        mask = mask.filter(ImageFilter.GaussianBlur(blur))  # bord net mais pas découpé
        acc = np.maximum(acc, np.asarray(mask, np.float32) / 255.0 * dens)
    skin = Image.open(skin_png).convert("RGB").resize((size, size))
    rnd = np.random.default_rng(7)
    grain = (rnd.random((size, size)) ** 0.5).astype(np.float32)     # poils : bruit dense
    m = acc[..., None] * (0.72 + 0.28 * grain[..., None])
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


ARM_BONES = [i for i, b in enumerate(BONES) if b.startswith(("upperarm", "lowerarm", "wrist", "finger", "metacarpal", "thumb"))]


def clip_garment(co: np.ndarray, w: np.ndarray, faces, uvs, body: np.ndarray, rule):
    """Découpe exacte d'une combinaison le long de la ligne où `rule` s'annule (config.CROPS).

    `rule(h, x, z, arm)` est évaluée par sommet (tableaux numpy) : h = hauteur (0 = plante des pieds,
    1 = sommet du crâne), x / z = latéral / avant en fraction de la taille, arm = part du skinning
    portée par les bras ; on garde ce qui est > 0. Chaque face est rognée (Sutherland-Hodgman) :
    les nouveaux sommets sont créés sur les arêtes, avec position, poids et UV interpolés,
    d'où des ourlets nets au lieu de marches d'escalier.
    """
    b = body[:N_BODY]
    lo, H = b[:, 1].min(), b[:, 1].max() - b[:, 1].min()
    f = np.asarray(rule((co[:, 1] - lo) / H, co[:, 0] / H, co[:, 2] / H, w[:, ARM_BONES].sum(axis=1)), dtype=np.float64)
    new_co, new_w = [c for c in co], [x for x in w]
    edge_vert: dict[tuple[int, int], int] = {}

    def cut(a: int, b: int) -> tuple[int, float]:
        t = f[a] / (f[a] - f[b])
        k = (a, b) if a < b else (b, a)
        if k not in edge_vert:
            ta = t if a < b else 1 - t
            lo_, hi_ = k
            new_co.append(co[lo_] * (1 - ta) + co[hi_] * ta)
            new_w.append(w[lo_] * (1 - ta) + w[hi_] * ta)
            edge_vert[k] = len(new_co) - 1
        return edge_vert[k], t

    out_f, out_uv = [], []
    for vi, uv in zip(faces, uvs):
        inside = [f[v] > 0 for v in vi]
        if all(inside):
            out_f.append(list(vi)); out_uv.append(list(uv))
            continue
        if not any(inside):
            continue
        poly, puv = [], []
        n = len(vi)
        for k in range(n):
            a, b = vi[k], vi[(k + 1) % n]
            ua, ub = np.array(uv[k]), np.array(uv[(k + 1) % n])
            if f[a] > 0:
                poly.append(a); puv.append(tuple(ua))
            if (f[a] > 0) != (f[b] > 0):
                nv, t = cut(a, b)
                poly.append(nv); puv.append(tuple(ua * (1 - t) + ub * t))
        if len(poly) >= 3:
            for k in range(1, len(poly) - 1):  # éventail de triangles (polygone convexe)
                out_f.append([poly[0], poly[k], poly[k + 1]]); out_uv.append([puv[0], puv[k], puv[k + 1]])
    used = sorted({v for fc in out_f for v in fc})
    remap = {v: i for i, v in enumerate(used)}
    return (np.array([new_co[v] for v in used]), np.array([new_w[v] for v in used]),
            [[remap[v] for v in fc] for fc in out_f], out_uv)


def cylinder_uvs(co: np.ndarray, faces, joints: dict, period: float = 0.5):
    """UV cylindriques d'un bas : angle autour de l'axe de la jambe × rayon (en mètres).

    L'axe suit le squelette (hanche → genou → cheville). Les coutures (sauts d'angle) tombent
    à l'intérieur des jambes et au milieu devant / dos, comme sur un vrai pantalon.
    """
    def axis(side: str, zq: np.ndarray) -> np.ndarray:
        pts = [joints[f"{k}{side}"] for k in ("ankle", "knee", "hip")]  # glTF : [x, hauteur, avant]
        hz = np.array([p[1] for p in pts])
        return np.stack([np.interp(zq, hz, [p[0] for p in pts]), np.interp(zq, hz, [-p[2] for p in pts])], axis=1)

    z = co[:, 2]
    cl, cr = axis("L", z), axis("R", z)  # au-dessus de la hanche : axe prolongé (couture milieu devant / dos)
    right = co[:, 0] < 0
    c = np.where(right[:, None], cr, cl)
    d = co[:, :2] - c
    theta = np.arctan2(d[:, 1], d[:, 0] * np.where(right, -1.0, 1.0))  # 0 = extérieur ; ±π = intérieur
    radius = np.full(len(co), float(np.median(np.hypot(d[:, 0], d[:, 1]))))
    u = theta * radius / period
    v = z / period
    uvs = []
    for fc in faces:
        us = u[fc].copy()
        wrap = 2 * np.pi * radius[fc].mean() / period
        if us.max() - us.min() > wrap / 2:
            us[us < 0] += wrap
        uvs.append([(float(a), float(b)) for a, b in zip(us, v[fc])])
    return uvs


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
        if pose.get("feet_width"):
            # Jambes ramenées sous les hanches (la pose de repos MakeHuman les écarte), plantes à plat
            hip = arm.pose.bones[f"upperleg01.{side}"].head
            ankle = arm.pose.bones[f"foot.{side}"].head
            d = ankle - hip
            now = math.atan2(abs(ankle.x) - abs(hip.x), -d.z)
            want = math.atan2(pose["feet_width"] - abs(hip.x), -d.z)
            rotate_bone_world(arm, f"upperleg01.{side}", Vector((0, 1, 0)), sign * (now - want))
            rotate_bone_world(arm, f"foot.{side}", Vector((0, 1, 0)), -sign * (now - want))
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


def export_glb(objs: list, path: str, skins: bool = False) -> None:
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format="GLB", use_selection=True, export_apply=True,
        export_skins=skins, export_animations=False, export_morph=False,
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
    custom = CUSTOM_OVERRIDES.get(shape_id) or shape.get("custom")
    cust = None
    if custom:  # avatar externe : il remplace les mannequins MakeHuman de cette silhouette
        coords, cust = fit_custom(coords, custom)
        avatars = []

    clos = {g["id"]: mh.load_mhclo(mh.find_mhclo(os.path.join(mh.ASSETS, "clothes", g["src"]))) for g in wardrobe}
    manifest_avatars, manifest_garments = [], []

    # --- pose de toute la garde-robe (et du corps nu) en une passe
    reset_scene()
    arm = build_armature(coords)
    body_faces, body_uvs = faces_with_uv(BASE, BODY_FACES)
    body = build_mesh("body", mh.to_blender(coords[:N_BODY]), body_faces, body_uvs)
    add_skin_weights(body, W[:N_BODY], arm)
    cust_meshes = load_custom(cust, arm) if cust else None
    objs = {}
    for g in wardrobe:
        c = clos[g["id"]]
        obj = mh.load_obj(os.path.join(c.folder, c.obj_file))
        fit_mh = c.fit(coords)
        fitted = mh.to_blender(fit_mh)
        w = (W[c.refs] * c.weights[:, :, None]).sum(axis=1)
        faces, uvs = faces_with_uv(obj, range(len(obj.faces)))
        if g.get("crop"):  # pièce découpée dans une combinaison près du corps (brassière, cycliste…)
            fit_mh, w, faces, uvs = clip_garment(fit_mh, w, faces, uvs, coords, CROPS[g["crop"]])
            fitted = mh.to_blender(fit_mh)
        if g.get("patron"):  # patron africain : morceaux du vêtement source retirés (pèlerine, ceinture…)
            keep = patrons.kept_faces(g["patron"], len(fitted), faces)
            used = np.unique(np.concatenate([faces[i] for i in keep]))
            remap = np.full(len(fitted), -1, dtype=np.int64)
            remap[used] = np.arange(len(used))
            faces = [remap[faces[i]].tolist() for i in keep]
            uvs = [uvs[i] for i in keep] if uvs is not None else None
            fitted, w = fitted[used], w[used]
        ob = build_mesh(g["id"], fitted, faces, uvs)
        add_skin_weights(ob, w, arm)
        objs[g["id"]] = (ob, obj, faces, uvs, c, w)
    apply_pose(arm, shape["pose"])
    posed = {gid: evaluated(o[0]) for gid, o in objs.items()}
    for g in wardrobe:  # couche extérieure (débardeur sur boxer) : décollée de quelques millimètres
        if g.get("inflate"):
            co, nr = posed[g["id"]]
            posed[g["id"]] = (co + nr * g["inflate"], nr)
    # Patrons africains (patrons.py) : redessinés dans la pose du défilé (allongés, évasés, manches en cloche)
    pat = [g for g in wardrobe if g.get("patron")]
    if pat:
        bones = arm.pose.bones
        ground0 = float(evaluated(body)[0][:, 2].min())
        hips = (bones["upperleg01.L"].head + bones["upperleg01.R"].head) / 2
        ctx = {"ground": ground0, "axis": (hips.x, hips.y), "neck": bones["neck01"].head.z,
               "arms": {int(np.sign(bones[f"upperarm01.{s}"].head.x)): (tuple(bones[f"upperarm01.{s}"].head), tuple(bones[f"wrist.{s}"].head))
                        for s in ("L", "R")}}
        for g in pat:
            co, nr = posed[g["id"]]
            w_g = objs[g["id"]][5]
            armness = w_g[:, ARM_BONES].sum(axis=1) / np.maximum(w_g.sum(axis=1), 1e-9)
            z0 = float(co[:, 2].min() - ground0)
            co = patrons.apply(g["patron"], co, nr, objs[g["id"]][2], armness, ctx)
            print(f"  patron {g['patron']} : ourlet {z0:.2f} → {float(co[:, 2].min() - ground0):.2f} m", flush=True)
            posed[g["id"]] = (co, patrons.vertex_normals(co, objs[g["id"]][2]))
    body_co, body_nr = evaluated(body)
    # Corps de référence pour les zones masquables : MakeHuman, ou l'avatar externe
    if cust:
        cbody = next(o for o in cust_meshes if o.name == cust["body"])
        ref_co, ref_nr = evaluated(cbody)
        ref_faces = [list(p.vertices) for p in cbody.data.polygons]
    else:
        ref_co, ref_nr = body_co, body_nr
        ref_faces = [BASE.faces[fi][0] for fi in BODY_FACES]
    ground = float(ref_co[:, 2].min())  # plante des pieds à z = 0
    joints = {}
    for key, bone in (("shoulderL", "upperarm01.L"), ("shoulderR", "upperarm01.R"), ("hipL", "upperleg01.L"),
                      ("hipR", "upperleg01.R"), ("kneeL", "lowerleg01.L"), ("kneeR", "lowerleg01.R"),
                      ("ankleL", "foot.L"), ("ankleR", "foot.R"), ("neck", "neck01"), ("head", "head")):
        h = arm.pose.bones[bone].head
        joints[key] = [round(h.x, 4), round(h.z - ground, 4), round(-h.y, 4)]  # repère glTF (Y haut)

    # Zones du corps : faces regroupées selon l'ensemble des vêtements qui les masquent.
    # Une face est masquée par un vêtement si elle figure dans ses « delete_verts » MakeHuman,
    # ou si, une fois posée, sa peau traverse le tissu (ou l'affleure à moins de 4 mm).
    signature_sets: list[set[str]] = [set() for _ in ref_faces]
    cover_cache: dict[str, np.ndarray] = {}
    for gid, c in clos.items():
        gspec = next(g for g in wardrobe if g["id"] == gid)
        # delete_verts : topologie MakeHuman (ignorés pour une pièce découpée : ils couvrent toute la combinaison)
        dele = set() if cust or gspec.get("crop") else set(c.delete_verts.tolist())
        src = gid if gspec.get("crop") or gspec.get("inflate") or gspec.get("patron") else gspec["src"]
        if src not in cover_cache:
            cover_cache[src] = covered(ref_co, ref_nr, posed[gid][0], objs[gid][2])
        inside = cover_cache[src]
        for k, vi in enumerate(ref_faces):
            if any(v in dele for v in vi) or sum(inside[v] for v in vi) >= min(3, len(vi)):
                signature_sets[k].add(gid)
    signature = [tuple(sorted(sg)) for sg in signature_sets]
    sig_ids = {s: f"z{i:03d}" for i, s in enumerate(sorted(set(signature), key=lambda s: (len(s), s)))}

    for g in garments:
        gid = g["id"]
        _, obj, faces, uvs, c, w_g = objs[gid]
        co, nr = posed[gid]
        co = co - np.array([0, 0, ground], dtype=np.float32)
        reset_scene()
        mat_path = os.path.join(c.folder, c.material) if c.material else None
        if (g.get("print") or {}).get("project"):
            # Imprimé projeté à plat (face / dos), 50 cm par répétition : rayures droites quel que soit
            # le découpage UV du patron d'origine (qui les ferait partir en biais)
            # « cylinder » (pantalons) : projection cylindrique autour de chaque jambe (rayures régulières,
            # une seule couture à l'intérieur de la jambe). Sinon : plan choisi par face (face / dos ou côté).
            if g["print"]["project"] == "cylinder":
                uvs = cylinder_uvs(co, faces, joints)
            else:
                uvs = []
            for fc in (faces if g["print"]["project"] != "cylinder" else []):
                p = co[fc]
                n = np.cross(p[1] - p[0], p[2] - p[0])
                axis = 1 if abs(n[0]) > abs(n[1]) else 0  # côté : profondeur (Y) ; sinon : largeur (X)
                uvs.append([(float(q[axis]) / 0.5, float(q[2]) / 0.5) for q in p])
        new = build_mesh(gid, co, faces, uvs, nr)
        new.data.materials.append(make_material(gid, mat_path if mat_path and os.path.exists(mat_path) else None,
                                                print_spec=g.get("print")))
        # Pas de subdivision des vêtements : elle rétracte leurs bords (encolure, ourlets)
        # et découvrirait les zones de peau masquées.
        export_glb([new], os.path.join(OUT, "garments", shape_id, f"{gid}.glb"))
        # Version « miroir 3D » : même maillage, articulé sur le squelette (pose du défilé = pose de repos),
        # pour être animé en direct par le suivi corporel MediaPipe. Pas pour les chaussures (souvent hors champ).
        ar_file = None
        if float(co[:, 2].max() - co[:, 2].min()) > 0.35:
            arm = build_armature(coords)
            apply_pose(arm, shape["pose"])
            bpy.context.view_layer.objects.active = arm
            bpy.ops.object.mode_set(mode="POSE")
            bpy.ops.pose.armature_apply(selected=False)  # la pose devient la pose de repos
            bpy.ops.object.mode_set(mode="OBJECT")
            arm.location.z -= ground
            bpy.ops.object.select_all(action="DESELECT")
            arm.select_set(True)
            bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)
            add_skin_weights(new, w_g, arm)
            ar_file = f"garments-ar/{shape_id}/{gid}.glb"
            export_glb([new, arm], os.path.join(OUT, ar_file), skins=True)
        manifest_garments.append({
            "id": gid, "shape": shape_id, "file": f"garments/{shape_id}/{gid}.glb", "zDepth": g.get("z_depth", c.z_depth),
            "hides": sorted({sig_ids[s] for s in signature if gid in s}),
            "source": g["src"], "author": author_of(c.path), "license": "CC0 1.0",
            "print": (g.get("print") or {}).get("file"),
            **({"ar": ar_file} if ar_file else {}),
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
            face_ids = range(len(obj.faces))
            if kind == "hair" and a.get("hair_shrink"):  # coupe plus courte : mèches plaquées vers le crâne
                c.offsets = c.offsets * a["hair_shrink"]
            fit_c = c.fit(c_av)
            if kind == "hair" and a.get("hair_top") is not None:  # garde le dessus (côtés rasés / dégradés)
                tip = c_av[:N_BODY][np.argmax(c_av[:N_BODY, 2] * (c_av[:N_BODY, 1] > c_av[:N_BODY, 1].max() - 2.5))]
                face_ids = [i for i, (vi, _) in enumerate(obj.faces) if fit_c[list(vi), 1].mean() > tip[1] + a["hair_top"]]
            faces, uvs = faces_with_uv(obj, face_ids)
            ob = build_mesh(kind, mh.to_blender(fit_c), faces, uvs)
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
            override = bearded_skin(mh.mat_file(mh.load_mhmat(skin_mat), "diffuseTexture"), c_av, a["beard"],
                                    fade=a.get("hair_fade", False))
        skin = make_material("skin", skin_mat, max_tex=2048, roughness=0.55, diffuse_override=override)
        out_objs = []
        by_sig: dict[str, list[int]] = {}
        for k, sig in enumerate(signature):
            by_sig.setdefault(sig_ids[sig], []).append(k)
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

    if cust:
        manifest_avatars.append(export_custom(cust, coords, shape, sig_ids, signature, ground, shape_id))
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


def from_blender(c: np.ndarray) -> np.ndarray:
    """Inverse de mh.to_blender (mètres, Z haut → décimètres MakeHuman, Y haut)."""
    out = np.empty_like(c)
    out[..., 0] = c[..., 0] / 0.1
    out[..., 1] = c[..., 2] / 0.1
    out[..., 2] = -c[..., 1] / 0.1
    return out


def fit_custom(coords: np.ndarray, custom: dict) -> tuple[np.ndarray, dict]:
    """Déforme le corps MakeHuman pour épouser l'avatar externe ; renvoie la silhouette de
    repos correspondante (repère MakeHuman) et l'état nécessaire à l'export de l'avatar."""
    W = weight_matrix()
    reset_scene()
    arm = build_armature(coords)
    body_faces, body_uvs = faces_with_uv(BASE, BODY_FACES)
    rest_bl = mh.to_blender(coords)
    body = build_mesh("mh_body", rest_bl[:N_BODY], body_faces, body_uvs)
    add_skin_weights(body, W[:N_BODY], arm)
    meshes = ca.import_avatar(custom["file"])
    lo, hi = rest_bl[:N_BODY].min(0), rest_bl[:N_BODY].max(0)
    s, t = ca.normalize(meshes, hi[2] - lo[2])
    offset = np.array([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]])
    for o in meshes:
        ca.set_coords(o, ca.coords_of(o) + offset)
    target = ca.body_of(meshes)
    ca.match_arms(arm, rotate_bone_world, ca.hand_tips(ca.coords_of(target)), lambda: ca.hand_tips(evaluated(body)[0]))
    posed, _ = evaluated(body)
    print("  ajustement du corps MakeHuman sur l'avatar…", flush=True)
    fitted = ca.fit_surface(posed.astype(np.float64), body_faces, [target])
    mats_body = ca.blended_matrices(arm, W[:N_BODY], BONES)
    rest_fit = ca.unpose(fitted, mats_body)
    # Géométrie d'aide (jupes, collants) : suit le déplacement du sommet de corps le plus proche
    disp = rest_fit - rest_bl[:N_BODY]
    kd = KDTree(N_BODY)
    for i, v in enumerate(rest_bl[:N_BODY]):
        kd.insert(v, i)
    kd.balance()
    new_bl = rest_bl.copy()
    new_bl[:N_BODY] = rest_fit
    for i in range(N_BODY, len(rest_bl)):
        new_bl[i] = rest_bl[i] + disp[kd.find(Vector(rest_bl[i].tolist()))[1]]
    # Avatar ramené en pose de repos, avec les poids de peau du corps ajusté
    state = {"file": custom["file"], "id": custom["id"], "name": custom["name"], "s": s, "t": t, "offset": offset,
             "rest": {}, "weights": {}, "body": target.name}
    for o in meshes:
        co = ca.coords_of(o).astype(np.float64)
        w = ca.transfer_weights(co, fitted, W[:N_BODY])
        state["weights"][o.name] = w
        state["rest"][o.name] = ca.unpose(co, ca.blended_matrices(arm, w, BONES))
    print(f"  ✓ silhouette ajustée sur {os.path.basename(custom['file'])}", flush=True)
    return from_blender(new_bl), state


def load_custom(state: dict, arm) -> list:
    """Réimporte l'avatar externe en pose de repos, prêt à être posé par l'armature."""
    meshes = ca.import_avatar(state["file"])
    for o in meshes:
        ca.set_coords(o, state["rest"][o.name])
        add_skin_weights(o, state["weights"][o.name], arm)
    return meshes


def clear_custom_normals(ob) -> None:
    bpy.context.view_layer.objects.active = ob
    try:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    except RuntimeError:
        pass


def export_custom(state: dict, coords, shape, sig_ids, signature, ground, shape_id) -> dict:
    """Pose l'avatar externe pour le défilé, le découpe en zones masquables et l'exporte."""
    import bmesh
    reset_scene()
    arm = build_armature(coords)
    meshes = load_custom(state, arm)
    apply_pose(arm, shape["pose"])
    posed = {o.name: evaluated(o)[0] for o in meshes}
    out_objs = []
    for o in meshes:
        o.modifiers.clear()
        ca.set_coords(o, posed[o.name] - np.array([0, 0, ground], np.float32))
        clear_custom_normals(o)
        if o.name == state["body"]:
            o.data.shade_smooth()  # peau : normales lissées (pas de facettes)
        if o.name != state["body"]:
            out_objs.append(o)
    body = next(o for o in meshes if o.name == state["body"])
    zones: dict[str, list[int]] = {}
    for k, sig in enumerate(signature):
        zones.setdefault(sig_ids[sig], []).append(k)
    for zone, ks in sorted(zones.items()):
        keep = set(ks)
        part = body.copy()
        part.data = body.data.copy()
        part.name = f"body_{zone}"
        bpy.context.scene.collection.objects.link(part)
        bm = bmesh.new()
        bm.from_mesh(part.data)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.index not in keep], context="FACES")
        bm.to_mesh(part.data)
        bm.free()
        out_objs.append(part)
    bpy.data.objects.remove(body)
    export_glb(out_objs, os.path.join(OUT, "avatars", f"{state['id']}.glb"))
    zs = [ca.coords_of(o)[:, 2] for o in out_objs if o.name.startswith("body_")]
    height = float(max(z.max() for z in zs) - min(z.min() for z in zs))
    print(f"  ✓ avatar externe {state['id']}", flush=True)
    return {"id": state["id"], "name": state["name"], "shape": shape_id, "file": f"avatars/{state['id']}.glb", "height": height}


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
    ap.add_argument("--custom", action="append", default=[],
                    help="avatar externe : silhouette=fichier.glb[:id:Nom] (ex. female=amara.glb:amara:Amara)")
    ap.add_argument("--out", help="dossier de sortie (défaut : pipeline/out)")
    args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:])
    only_g = set(args.garments.split(",")) if args.garments else None
    for spec in args.custom:
        shape_id, rest = spec.split("=", 1)
        path, *meta = rest.split(":")
        CUSTOM_OVERRIDES[shape_id] = {"file": os.path.abspath(path), "id": meta[0] if meta else "custom",
                                      "name": meta[1] if len(meta) > 1 else "Avatar"}
    if args.out:
        global OUT
        OUT = os.path.abspath(args.out)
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
