"""Lecture des formats ouverts MakeHuman (CC0) sans dépendre d'un add-on.

- base.obj        : maillage de base hm08 (décimètres, Y vers le haut)
- *.target(.gz)   : morphs « index dx dy dz »
- *.mhclo         : vêtement/cheveux ajusté au corps (3 sommets de référence + décalage)
- *.mhmat         : matériau (textures)
- rig/weights     : squelette et poids de peau (JSON)

Toutes les coordonnées restent dans l'espace MakeHuman ; `to_blender()` convertit
en mètres, Z vers le haut (convention Blender / glTF après export).
"""
from __future__ import annotations

import gzip
import json
import os
from dataclasses import dataclass, field

import numpy as np

TOOLS = os.environ.get("OV_TOOLS", "/home/user/tools")
MPFB_DATA = os.path.join(TOOLS, "mpfb2/src/mpfb/data")
ASSETS = os.path.join(TOOLS, "mhassets/data")
TARGETS = os.path.join(MPFB_DATA, "targets")


def _open(path: str):
    return gzip.open(path, "rt") if path.endswith(".gz") else open(path, encoding="utf-8", errors="replace")


# ---------------------------------------------------------------- maillages OBJ
@dataclass
class Obj:
    v: np.ndarray                      # (n, 3)
    vt: np.ndarray                     # (m, 2)
    faces: list[tuple[list[int], list[int]]]  # (indices sommets, indices UV)
    face_groups: list[str] = field(default_factory=list)


def load_obj(path: str) -> Obj:
    v, vt, faces, groups = [], [], [], []
    group = ""
    with _open(path) as fh:
        for line in fh:
            if line.startswith("v "):
                v.append([float(x) for x in line.split()[1:4]])
            elif line.startswith("vt "):
                vt.append([float(x) for x in line.split()[1:3]])
            elif line.startswith("g "):
                group = line.split(maxsplit=1)[1].strip()
            elif line.startswith("f "):
                vi, ti = [], []
                for tok in line.split()[1:]:
                    parts = tok.split("/")
                    vi.append(int(parts[0]) - 1)
                    ti.append(int(parts[1]) - 1 if len(parts) > 1 and parts[1] else -1)
                faces.append((vi, ti))
                groups.append(group)
    return Obj(np.array(v, dtype=np.float64), np.array(vt, dtype=np.float64).reshape(-1, 2), faces, groups)


def base_mesh() -> Obj:
    return load_obj(os.path.join(MPFB_DATA, "3dobjs/base.obj"))


def vertex_groups() -> dict[str, np.ndarray]:
    raw = json.load(open(os.path.join(MPFB_DATA, "mesh_metadata/basemesh_vertex_groups.json")))
    return {k: np.concatenate([np.arange(a, b + 1) for a, b in ranges]) for k, ranges in raw.items()}


# ---------------------------------------------------------------- morphs
def apply_target(coords: np.ndarray, rel_path: str, weight: float, mask: np.ndarray | None = None) -> None:
    if not weight:
        return
    path = os.path.join(TARGETS, rel_path)
    for cand in (path, path + ".target.gz", path + ".target", path + ".gz"):
        if os.path.exists(cand):
            path = cand
            break
    idx, delta = [], []
    with _open(path) as fh:
        for line in fh:
            p = line.split()
            if len(p) == 4 and not line.startswith("#"):
                idx.append(int(p[0]))
                delta.append([float(x) for x in p[1:]])
    if not idx:  # morph vide : le maillage de base correspond déjà à cette forme
        return
    idx = np.array(idx, dtype=np.int64)
    d = np.array(delta) * weight
    if mask is not None:
        d *= mask[idx, None]
    coords[idx] += d


# ---------------------------------------------------------------- MHCLO
@dataclass
class Mhclo:
    path: str
    name: str
    obj_file: str
    material: str | None
    refs: np.ndarray        # (n, 3) int
    weights: np.ndarray     # (n, 3)
    offsets: np.ndarray     # (n, 3)
    scales: dict[str, tuple[int, int, float]]
    delete_verts: np.ndarray
    z_depth: int = 50
    tags: list[str] = field(default_factory=list)

    @property
    def folder(self) -> str:
        return os.path.dirname(self.path)

    def fit(self, base_coords: np.ndarray) -> np.ndarray:
        """Coordonnées ajustées (espace MakeHuman) du vêtement sur le corps donné."""
        s = np.ones(3)
        for axis, i in (("x", 0), ("y", 1), ("z", 2)):
            if axis in self.scales:
                a, b, den = self.scales[axis]
                s[i] = abs(base_coords[a, i] - base_coords[b, i]) / den
        c = (base_coords[self.refs] * self.weights[:, :, None]).sum(axis=1)
        return c + self.offsets * s


def load_mhclo(path: str) -> Mhclo:
    name, obj_file, material, z_depth = "", "", None, 50
    refs, weights, offsets, scales, delete, tags = [], [], [], {}, [], []
    section = None
    with _open(path) as fh:
        for raw in fh:
            line = raw.strip()
            if not line or line.startswith("#"):
                continue
            p = line.split()
            key = p[0]
            if key == "verts":
                section = "verts"
                continue
            if key == "delete_verts":
                section = "delete"
                continue
            if section == "verts" and (p[0].lstrip("-").isdigit()):
                if len(p) == 1:
                    refs.append([int(p[0])] * 3)
                    weights.append([1.0, 0.0, 0.0])
                    offsets.append([0.0, 0.0, 0.0])
                else:
                    refs.append([int(x) for x in p[0:3]])
                    weights.append([float(x) for x in p[3:6]])
                    offsets.append([float(x) for x in p[6:9]])
                continue
            if section == "delete" and (p[0].isdigit() or p[0] == "-"):
                i = 0
                while i < len(p):
                    if i + 2 < len(p) and p[i + 1] == "-":
                        delete.extend(range(int(p[i]), int(p[i + 2]) + 1))
                        i += 3
                    else:
                        delete.append(int(p[i]))
                        i += 1
                continue
            # mot-clé : la section en cours (verts / delete_verts) reste active pour les lignes numériques suivantes
            if key == "name":
                name = " ".join(p[1:])
            elif key == "obj_file":
                obj_file = p[1]
            elif key == "material":
                material = p[1]
            elif key in ("x_scale", "y_scale", "z_scale"):
                scales[key[0]] = (int(p[1]), int(p[2]), float(p[3]))
            elif key == "z_depth":
                z_depth = int(p[1])
            elif key == "tag":
                tags.append(" ".join(p[1:]).lower())
    return Mhclo(path, name, obj_file, material, np.array(refs), np.array(weights), np.array(offsets),
                 scales, np.array(sorted(set(delete)), dtype=np.int64), z_depth, tags)


def find_mhclo(folder: str) -> str:
    for f in sorted(os.listdir(folder)):
        if f.endswith(".mhclo"):
            return os.path.join(folder, f)
    raise FileNotFoundError(folder)


# ---------------------------------------------------------------- MHMAT
def load_mhmat(path: str) -> dict:
    mat: dict = {"_dir": os.path.dirname(path)}
    with _open(path) as fh:
        for line in fh:
            p = line.strip().split(maxsplit=1)
            if len(p) == 2 and not p[0].startswith("#"):
                mat[p[0]] = p[1].strip()
    return mat


def mat_file(mat: dict, key: str) -> str | None:
    """Résout le chemin d'une texture référencée par un .mhmat."""
    val = mat.get(key)
    if not val:
        return None
    for cand in (os.path.join(mat["_dir"], val), os.path.join(mat["_dir"], os.path.basename(val)),
                 os.path.join(ASSETS, val), os.path.join(ASSETS, val.replace("data/", "", 1))):
        if os.path.exists(cand):
            return cand
    return None


def color(mat: dict, key: str, default=(1.0, 1.0, 1.0)) -> tuple[float, float, float]:
    try:
        return tuple(float(x) for x in mat[key].split()[:3])  # type: ignore[return-value]
    except (KeyError, ValueError):
        return default


# ---------------------------------------------------------------- squelette
def rig() -> dict:
    return json.load(open(os.path.join(MPFB_DATA, "rigs/standard/rig.default.json")))


def skin_weights() -> dict[str, list[list[float]]]:
    return json.load(open(os.path.join(MPFB_DATA, "rigs/standard/weights.default.json")))["weights"]


def joint_position(spec: dict, coords: np.ndarray, groups: dict[str, np.ndarray]) -> np.ndarray:
    st = spec["strategy"]
    if st == "CUBE":
        return coords[groups[spec["cube_name"]]].mean(axis=0)
    if st == "VERTEX":
        return coords[spec["vertex_index"]]
    if st == "MEAN":
        return coords[spec["vertex_indices"]].mean(axis=0)
    raise ValueError(st)


def to_blender(c: np.ndarray) -> np.ndarray:
    """Espace MakeHuman (dm, Y haut, Z avant) → Blender (m, Z haut, -Y avant)."""
    out = np.empty_like(c)
    out[..., 0] = c[..., 0] * 0.1
    out[..., 1] = -c[..., 2] * 0.1
    out[..., 2] = c[..., 1] * 0.1
    return out
