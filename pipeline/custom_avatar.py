"""Avatar externe (.glb : Meshy, Character Creator, artiste…) habillé par la garde-robe MakeHuman.

Les vêtements .mhclo sont accrochés au maillage MakeHuman. Pour habiller un avatar quelconque
(autre topologie), on déforme le corps MakeHuman jusqu'à épouser la surface de l'avatar :

1. import de l'avatar, mise à l'échelle et calage au sol dans le repère MakeHuman ;
2. les bras MakeHuman sont posés comme ceux de l'avatar (A-pose, T-pose…) ;
3. ajustement non rigide : chaque sommet MakeHuman est attiré vers le point le plus proche de
   l'avatar, le déplacement étant lissé sur le maillage (de très lisse à fin, en 8 passes) ;
4. skinning inverse : la forme obtenue est ramenée dans la pose de repos MakeHuman. Les
   vêtements s'y ajustent comme sur n'importe quelle silhouette ;
5. l'avatar reçoit les poids de peau du corps ajusté (sommet le plus proche) : il peut alors
   être posé pour le défilé et ses zones couvertes par les vêtements masquées.

Conseils pour l'avatar : une seule personne, pieds au sol, face caméra (+Z glTF), bras le long
du corps ou en A/T-pose, tenue de base ajustée (brassière, shorty), le corps étant le maillage
le plus dense du fichier.
"""
from __future__ import annotations

import math

import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree


def import_avatar(path: str) -> list[bpy.types.Object]:
    """Importe le .glb, applique les transformations, retire squelette et modificateurs."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == "MESH"]
    for o in meshes:
        o.modifiers.clear()
        if o.data.shape_keys:
            o.shape_key_clear()
        o.data.transform(o.matrix_world)
        o.parent = None
        o.matrix_world = Matrix.Identity(4)
    for o in new:
        if o.type != "MESH":
            bpy.data.objects.remove(o)
    return meshes


def coords_of(ob) -> np.ndarray:
    co = np.empty(len(ob.data.vertices) * 3, np.float32)
    ob.data.vertices.foreach_get("co", co)
    return co.reshape(-1, 3)


def set_coords(ob, co: np.ndarray) -> None:
    ob.data.vertices.foreach_set("co", np.ascontiguousarray(co, np.float32).ravel())
    ob.data.update()


def body_of(meshes) -> bpy.types.Object:
    return max(meshes, key=lambda o: len(o.data.vertices))


def normalize(meshes, target_height: float) -> tuple[float, np.ndarray]:
    """Échelle uniforme (taille MakeHuman) et calage : pieds à z=0, centré en x/y."""
    body = coords_of(body_of(meshes))
    lo, hi = body.min(0), body.max(0)
    s = target_height / (hi[2] - lo[2])
    t = -np.array([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2]]) * s
    for o in meshes:
        set_coords(o, coords_of(o) * s + t)
    return s, t


def hand_tips(co: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Extrémités des mains : points les plus latéraux à mi-hauteur du corps."""
    h = co[:, 2].max()
    band = co[(co[:, 2] > 0.25 * h) & (co[:, 2] < 0.7 * h)]
    return band[np.argmax(band[:, 0])], band[np.argmin(band[:, 0])]


def match_arms(arm, rotate_bone_world, tips_target, tips_current_fn) -> None:
    """Fait pivoter les bras MakeHuman (vue de face) pour rejoindre ceux de l'avatar."""
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="POSE")
    for _ in range(3):
        cur = tips_current_fn()
        for side, i, sign in (("L", 0, 1), ("R", 1, -1)):
            sh = arm.pose.bones[f"upperarm01.{side}"].head
            a_cur = math.atan2(abs(cur[i][0] - sh.x), sh.z - cur[i][2])
            a_tgt = math.atan2(abs(tips_target[i][0] - sh.x), sh.z - tips_target[i][2])
            rotate_bone_world(arm, f"upperarm01.{side}", Vector((0, 1, 0)), sign * (a_cur - a_tgt))
    bpy.ops.object.mode_set(mode="OBJECT")


def neighbours(faces: list[list[int]], n: int) -> tuple[np.ndarray, np.ndarray]:
    edges = set()
    for f in faces:
        for a, b in zip(f, f[1:] + f[:1]):
            if a < n and b < n:
                edges.add((min(a, b), max(a, b)))
    e = np.array(sorted(edges))
    return e[:, 0], e[:, 1]


def smooth(d: np.ndarray, ea, eb, n: int, iters: int) -> np.ndarray:
    deg = np.bincount(np.concatenate([ea, eb]), minlength=n).astype(np.float32)[:, None]
    deg[deg == 0] = 1
    for _ in range(iters):
        acc = np.zeros_like(d)
        np.add.at(acc, ea, d[eb])
        np.add.at(acc, eb, d[ea])
        d = 0.5 * d + 0.5 * acc / deg
    return d


def fit_surface(mh_posed: np.ndarray, faces, target_meshes) -> np.ndarray:
    """Ajustement non rigide du corps MakeHuman (posé) sur la surface de l'avatar."""
    verts, polys = [], []
    for o in target_meshes:
        off = len(verts)
        verts += [tuple(v) for v in coords_of(o)]
        polys += [[off + i for i in p.vertices] for p in o.data.polygons]
    tree = BVHTree.FromPolygons(verts, polys)
    n = len(mh_posed)
    ea, eb = neighbours(faces, n)
    p = mh_posed.copy()
    for iters in (40, 28, 18, 12, 8, 5, 3, 1):
        d = np.zeros_like(p)
        for i, v in enumerate(p):
            loc = tree.find_nearest(Vector(v.tolist()))[0]
            if loc is not None:
                d[i] = np.array(loc) - v
        p += 0.85 * smooth(d, ea, eb, n, iters)
    return p


def blended_matrices(arm, weights: np.ndarray, bones: list[str]) -> np.ndarray:
    """Matrices de skinning (LBS) par sommet pour la pose courante de l'armature."""
    mats = np.stack([np.array(arm.matrix_world @ arm.pose.bones[b].matrix @ arm.pose.bones[b].bone.matrix_local.inverted())
                     for b in bones]).astype(np.float64)
    w = weights.astype(np.float64)
    tot = w.sum(1, keepdims=True)
    w = np.where(tot > 1e-6, w / np.maximum(tot, 1e-6), 0)
    m = np.einsum("vb,bij->vij", w, mats)
    m[tot[:, 0] <= 1e-6] = np.eye(4)
    return m


def unpose(points: np.ndarray, mats: np.ndarray) -> np.ndarray:
    """Skinning inverse : ramène des points posés dans la pose de repos."""
    h = np.concatenate([points, np.ones((len(points), 1))], 1)
    return np.einsum("vij,vj->vi", np.linalg.inv(mats), h)[:, :3]


def transfer_weights(points: np.ndarray, source: np.ndarray, source_w: np.ndarray) -> np.ndarray:
    """Poids de peau du sommet source le plus proche."""
    kd = KDTree(len(source))
    for i, v in enumerate(source):
        kd.insert(v, i)
    kd.balance()
    idx = np.array([kd.find(Vector(p.tolist()))[1] for p in points])
    return source_w[idx]
