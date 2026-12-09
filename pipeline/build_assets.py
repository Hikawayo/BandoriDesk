#!/usr/bin/env python3
"""
BandoriDesk Spine 4.0 Asset Pipeline.

Builds true head-body separated WebP sprite packs (12 layered WebPs + manifest.json)
for any or all 40 BanG Dream! Girls Band Party! characters from Bestdori's shared
Spine 4.0 template (`s000_templete.skel`).

Usage:
  # Build bundled starter characters (Hina & Sayo) into src/assets/bundled/
  python3 pipeline/build_assets.py --chars 00017 00022 --bundled

  # Build all 40 characters as downloadable ZIP packs + catalog.json into dist-assets/
  python3 pipeline/build_assets.py --all --package --out-dir dist-assets
"""

from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import math
import struct
import sys
import time
import urllib.request
import zipfile
from io import BytesIO
from pathlib import Path
from PIL import Image

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

BESTDORI_BASE = "https://bestdori.com/assets/jp/sdchara"
BESTDORI_VOICE_BASE = "https://bestdori.com/assets/jp/sound/voice/system_rip"
USER_AGENT = "Mozilla/5.0 (compatible; BandoriDesk-AssetBuilder/2.0)"
DEFAULT_RELEASE_BASE = (
    "https://github.com/Hikawayo/BandoriDesk/releases/download/assets-v1"
)

SKEL_URLS = {
    "default": f"{BESTDORI_BASE}/model/s000_templete_rip/s000_templete.skel",
    "morfonica": f"{BESTDORI_BASE}/model/s000_templete_morfonica_rip/s000_templete_morfonica.skel",
    "ras": f"{BESTDORI_BASE}/model/s000_templete_ras_rip/s000_templete_RAS.skel",
    "mygo": f"{BESTDORI_BASE}/model/s000_templete_mygo_rip/s000_templete_MyGO.skel",
}

VOICE_CLIPS = [
    ("greeting", "systemLoginBonus", 1),
    ("happy", "systemBand", 1),
    ("love", "systemLoginBonus", 2),
    ("react", "systemProfile", 1),
    ("rest", "systemStory", 1),
]

CHARACTERS = [
    # Poppin'Party (1-5)
    ("00001", "gbp-001", "kasumi", "popipa", "户山香澄", "戸山 香澄", "#FF5522"),
    ("00002", "gbp-002", "tae", "popipa", "花园多惠", "花園 たえ", "#0077DD"),
    ("00003", "gbp-003", "rimi", "popipa", "牛込里美", "牛込 りみ", "#FF55BB"),
    ("00004", "gbp-004", "saaya", "popipa", "山吹沙绫", "山吹 沙綾", "#FFCC11"),
    ("00005", "gbp-005", "arisa", "popipa", "市谷有咲", "市ヶ谷 有咲", "#AA66DD"),
    # Afterglow (6-10)
    ("00006", "gbp-006", "ran", "afterglow", "美竹兰", "美竹 蘭", "#EE0022"),
    ("00007", "gbp-007", "moca", "afterglow", "青叶摩卡", "青葉 モカ", "#00CCAA"),
    ("00008", "gbp-008", "himari", "afterglow", "上原绯玛丽", "上原 ひまり", "#FF9999"),
    ("00009", "gbp-009", "tomoe", "afterglow", "宇田川巴", "宇田川 巴", "#BB0033"),
    ("00010", "gbp-010", "tsugumi", "afterglow", "羽泽鸫", "羽沢 つぐみ", "#FFEE88"),
    # Hello, Happy World! (11-15)
    ("00011", "gbp-011", "kokoro", "hhw", "弦卷心", "弦巻 こころ", "#FFEE22"),
    ("00012", "gbp-012", "kaoru", "hhw", "濑田薰", "瀬田 薫", "#AA33CC"),
    ("00013", "gbp-013", "hagumi", "hhw", "北泽育美", "北沢 はぐみ", "#FF9922"),
    ("00014", "gbp-014", "kanon", "hhw", "松原花音", "松原 花音", "#44DDFF"),
    ("00015", "gbp-015", "misaki", "hhw", "奥泽美咲", "奥沢 美咲", "#006699"),
    # Pastel*Palettes (16-20)
    ("00016", "gbp-016", "aya", "pasupa", "丸山彩", "丸山 彩", "#FF88BB"),
    ("00017", "gbp-017", "hina", "pasupa", "冰川日菜", "氷川 日菜", "#55DDEE"),
    ("00018", "gbp-018", "chisato", "pasupa", "白鹭千圣", "白鷺 千聖", "#FFEEAA"),
    ("00019", "gbp-019", "maya", "pasupa", "大和麻弥", "大和 麻弥", "#99DD88"),
    ("00020", "gbp-020", "eve", "pasupa", "若宫伊芙", "若宮 イヴ", "#DDBBFF"),
    # Roselia (21-25)
    ("00021", "gbp-021", "yukina", "roselia", "凑友希那", "湊 友希那", "#881188"),
    ("00022", "gbp-022", "sayo", "roselia", "冰川纱夜", "氷川 紗夜", "#00AABB"),
    ("00023", "gbp-023", "lisa", "roselia", "今井莉莎", "今井 リサ", "#DD2200"),
    ("00024", "gbp-024", "ako", "roselia", "宇田川亚子", "宇田川 あこ", "#DD0088"),
    ("00025", "gbp-025", "rinko", "roselia", "白金燐子", "白金 燐子", "#BBBBBB"),
    # Morfonica (26-30)
    ("00026", "gbp-026", "mashiro", "morfonica", "仓田真白", "倉田 ましろ", "#6677CC"),
    ("00027", "gbp-027", "touko", "morfonica", "桐谷透子", "桐ヶ谷 透子", "#EE6666"),
    ("00028", "gbp-028", "nanami", "morfonica", "广町七深", "広町 七深", "#EE7744"),
    ("00029", "gbp-029", "tsukushi", "morfonica", "二叶筑紫", "二葉 つくし", "#EE7788"),
    ("00030", "gbp-030", "rui", "morfonica", "八潮瑠唯", "八潮 瑠唯", "#669988"),
    # RAISE A SUILEN (31-35)
    ("00031", "gbp-031", "layer", "ras", "和奏瑞依", "レイヤ", "#CC0000"),
    ("00032", "gbp-032", "lock", "ras", "朝日六花", "ロック", "#AAEE22"),
    ("00033", "gbp-033", "masking", "ras", "佐藤益木", "マスキング", "#EEBB44"),
    ("00034", "gbp-034", "pareo", "ras", "鳰原令王那", "パレオ", "#FF99BB"),
    ("00035", "gbp-035", "chu2", "ras", "珠手知由", "チュチュ", "#00BBFF"),
    # MyGO!!!!! (36-40)
    ("00036", "gbp-036", "tomori", "mygo", "高松灯", "高松 燈", "#77BBDD"),
    ("00037", "gbp-037", "anon", "mygo", "千早爱音", "千早 愛音", "#FF8899"),
    ("00038", "gbp-038", "raana", "mygo", "要乐奈", "要 楽奈", "#77DD77"),
    ("00039", "gbp-039", "soyo", "mygo", "长崎爽世", "長崎 そよ", "#FFDD88"),
    ("00040", "gbp-040", "taki", "mygo", "椎名立希", "椎名 立希", "#7777AA"),
]

SKIP_SLOTS = {
    "shadow",
    "shoulderL",
    "arm_L",
    "handL",
    "hand_L",
    "shoulderR",
    "arm_R",
    "handR",
    "hand_R",
    "hand_rui",
    "F_sleeveBack",
    "F_sleeveOver",
    "F_itemL",
    "F_itemR",
    "F_itemR2",
    "F_itemB",
    "itemB",
    "F_Violin",
    "F_Violin2",
    "F_Violin3",
    "root",
    "skeletonsizeimage",
}

EYE_SLOTS = {"F_eyeL", "F_eyeR"}

EXPRESSIONS = {
    "idle": {
        "F_eyeL": "F_eyeL01_normal",
        "F_eyeR": "F_eyeR01_normal",
        "F_eyebrow": "F_eyebrow01_normal",
        "F_mouth": "F_mouth01_normal",
    },
    "blink": {
        "F_eyeL": "F_eyeL06_close",
        "F_eyeR": "F_eyeR06_close",
        "F_eyebrow": "F_eyebrow01_normal",
        "F_mouth": "F_mouth01_normal",
    },
    "happy": {
        "F_eyeL": "F_eyeL02_smile",
        "F_eyeR": "F_eyeR02_smile",
        "F_eyebrow": "F_eyebrow02_smile",
        "F_mouth": "F_mouth02_smile",
    },
    "angry": {
        "F_eyeL": "F_eyeL05_angry",
        "F_eyeR": "F_eyeR05_angry",
        "F_eyebrow": "F_eyebrow05_angry",
        "F_mouth": "F_mouth05_angry",
    },
    "boop": {
        "F_eyeL": "F_eyeL03_surprise",
        "F_eyeR": "F_eyeR03_surprise",
        "F_eyebrow": "F_eyebrow03_surprise",
        "F_mouth": "F_mouth03_surprise",
    },
    "dizzy": {
        "F_eyeL": "F_eyeL08_dogleg",
        "F_eyeR": "F_eyeR08_dogleg",
        "F_eyebrow": "F_eyebrow03_surprise",
        "F_mouth": "F_mouth03_surprise",
    },
    "sleep": {
        "F_eyeL": "F_eyeL07_half",
        "F_eyeR": "F_eyeR07_half",
        "F_eyebrow": "F_eyebrow04_sad",
        "F_mouth": "F_mouth01_normal",
    },
}


def fetch_bytes(url: str, retries: int = 3) -> bytes:
    last_err = None
    for attempt in range(1, retries + 1):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=25) as resp:
                return resp.read()
        except Exception as exc:
            last_err = exc
            if attempt < retries:
                time.sleep(1.5 * attempt)
    raise last_err


def parse_spine40_skel(data: bytes):
    pos = 0

    def read_byte():
        nonlocal pos
        v = data[pos]
        pos += 1
        return v

    def read_sbyte():
        nonlocal pos
        v = struct.unpack_from(">b", data, pos)[0]
        pos += 1
        return v

    def read_short():
        nonlocal pos
        v = struct.unpack_from(">h", data, pos)[0]
        pos += 2
        return v

    def read_bool():
        return read_byte() != 0

    def read_int():
        nonlocal pos
        v = struct.unpack_from(">i", data, pos)[0]
        pos += 4
        return v

    def read_varint(optimize_positive=True):
        nonlocal pos
        b = data[pos]
        pos += 1
        result = b & 0x7F
        if b & 0x80:
            b = data[pos]
            pos += 1
            result |= (b & 0x7F) << 7
            if b & 0x80:
                b = data[pos]
                pos += 1
                result |= (b & 0x7F) << 14
                if b & 0x80:
                    b = data[pos]
                    pos += 1
                    result |= (b & 0x7F) << 21
                    if b & 0x80:
                        b = data[pos]
                        pos += 1
                        result |= (b & 0x7F) << 28
        if not optimize_positive:
            result = (result >> 1) ^ -(result & 1)
        return result

    def read_float():
        nonlocal pos
        v = struct.unpack_from(">f", data, pos)[0]
        pos += 4
        return v

    def read_string():
        nonlocal pos
        n = read_varint(True)
        if n == 0:
            return None
        n -= 1
        s = data[pos : pos + n].decode("utf-8")
        pos += n
        return s

    read_int()
    read_int()
    _version = read_string()
    for _ in range(4):
        read_float()
    nonessential = read_bool()
    if nonessential:
        read_float()
        read_string()
        read_string()

    str_count = read_varint(True)
    strings = [read_string() for _ in range(str_count)]

    def read_string_ref():
        idx = read_varint(True)
        return None if idx == 0 else strings[idx - 1]

    bone_count = read_varint(True)
    bones = []
    for i in range(bone_count):
        name = read_string()
        parent = read_varint(True) if i > 0 else -1
        rot = read_float()
        bx, by = read_float(), read_float()
        sx, sy = read_float(), read_float()
        shear_x, shear_y = read_float(), read_float()
        read_float()
        read_varint(True)
        read_bool()
        if nonessential:
            read_int()
        bones.append(
            {
                "i": i,
                "name": name,
                "parent": parent,
                "rot": rot,
                "x": bx,
                "y": by,
                "sx": sx,
                "sy": sy,
                "shearX": shear_x,
                "shearY": shear_y,
            }
        )

    slot_count = read_varint(True)
    slots = []
    for i in range(slot_count):
        name = read_string()
        bone_idx = read_varint(True)
        read_int()
        read_int()
        att = read_string_ref()
        read_varint(True)
        slots.append({"i": i, "name": name, "bone": bone_idx, "attachment": att})

    for _ in range(read_varint(True)):
        read_string()
        read_varint(True)
        read_bool()
        for _ in range(read_varint(True)):
            read_varint(True)
        read_varint(True)
        read_float()
        read_float()
        read_sbyte()
        read_bool()
        read_bool()
        read_bool()

    for _ in range(read_varint(True)):
        read_string()
        read_varint(True)
        read_bool()
        for _ in range(read_varint(True)):
            read_varint(True)
        read_varint(True)
        read_bool()
        read_bool()
        for _ in range(11):
            read_float()

    for _ in range(read_varint(True)):
        read_string()
        read_varint(True)
        read_bool()
        for _ in range(read_varint(True)):
            read_varint(True)
        for _ in range(4):
            read_varint(True)
        for _ in range(6):
            read_float()

    def read_vertices(vcount: int):
        if not read_bool():
            return {"weighted": False, "coords": [read_float() for _ in range(vcount * 2)]}
        weights = []
        for _ in range(vcount):
            w = []
            for _ in range(read_varint(True)):
                w.append((read_varint(True), read_float(), read_float(), read_float()))
            weights.append(w)
        return {"weighted": True, "weights": weights}

    atts = {}
    for _ in range(read_varint(True)):
        slot_idx = read_varint(True)
        for _ in range(read_varint(True)):
            name = read_string_ref()
            att_name = read_string_ref() or name
            att_type = read_byte()
            if att_type == 0:
                path = read_string_ref() or att_name
                rot = read_float()
                ax, ay = read_float(), read_float()
                sx, sy = read_float(), read_float()
                aw, ah = read_float(), read_float()
                read_int()
                atts[(slot_idx, name)] = {
                    "type": "region",
                    "path": path,
                    "rot": rot,
                    "x": ax,
                    "y": ay,
                    "sx": sx,
                    "sy": sy,
                    "w": aw,
                    "h": ah,
                }
            elif att_type == 1:
                read_vertices(read_varint(True))
                if nonessential:
                    read_int()
            elif att_type == 2:
                path = read_string_ref() or att_name
                read_int()
                vc = read_varint(True)
                for _ in range(vc * 2):
                    read_float()
                for _ in range(read_varint(True)):
                    read_short()
                verts = read_vertices(vc)
                read_varint(True)
                if nonessential:
                    for _ in range(read_varint(True)):
                        read_short()
                    read_float()
                    read_float()
                atts[(slot_idx, name)] = {"type": "mesh", "path": path, "verts": verts}
            elif att_type == 3:
                read_string_ref()
                read_int()
                read_string_ref()
                read_string_ref()
                read_bool()
                if nonessential:
                    read_float()
                    read_float()
            elif att_type == 4:
                read_bool()
                read_bool()
                vc = read_varint(True)
                read_vertices(vc)
                for _ in range(vc // 3):
                    read_float()
                if nonessential:
                    read_int()
            elif att_type == 5:
                read_float()
                read_float()
                read_float()
                if nonessential:
                    read_int()
            elif att_type == 6:
                read_varint(True)
                read_vertices(read_varint(True))
                if nonessential:
                    read_int()

    return bones, slots, atts


def compute_bone_world(bones):
    world = {}
    for b in bones:
        p = b["parent"]
        rot = math.radians(b["rot"])
        sx, sy = b["sx"], b["sy"]
        shx, shy = math.radians(b["shearX"]), math.radians(b["shearY"])
        la = math.cos(rot + shx) * sx
        lb = -math.sin(rot + shy) * sy
        lc = math.sin(rot + shx) * sx
        ld = math.cos(rot + shy) * sy
        if p == -1:
            world[b["i"]] = (la, lb, lc, ld, b["x"], b["y"])
        else:
            pa, pb, pc, pd, px, py = world[p]
            world[b["i"]] = (
                pa * la + pb * lc,
                pa * lb + pb * ld,
                pc * la + pd * lc,
                pc * lb + pd * ld,
                pa * b["x"] + pb * b["y"] + px,
                pc * b["x"] + pd * b["y"] + py,
            )
    return world


def parse_atlas(text: str):
    regions = {}
    cur = None
    for raw in text.splitlines():
        line = raw.strip()
        if not line:
            continue
        if ":" not in line and not line.endswith(".png"):
            cur = line
            regions[cur] = {"rotate": 0}
        elif cur and line.startswith("bounds:"):
            x, y, w, h = map(int, line.split(":")[1].split(","))
            regions[cur]["bounds"] = (x, y, w, h)
        elif cur and line.startswith("rotate:"):
            val = line.split(":")[1].strip()
            regions[cur]["rotate"] = 90 if val in ("90", "true") else int(val)
    return regions


def render_layers(world, slots, atts, regions, sheet: Image.Image, expr: str, slot_filter=None) -> Image.Image:
    expr_map = EXPRESSIONS[expr]
    cw, ch = 800, 950
    ox, oy = 400.0, 800.0
    canvas = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))

    for s in slots:
        sname = s["name"]
        if sname in SKIP_SLOTS or sname.startswith("B_"):
            continue
        if slot_filter is not None and not slot_filter(s):
            continue
        att_name = expr_map.get(sname, s["attachment"])
        if not att_name or att_name.startswith("B_"):
            continue
        att = atts.get((s["i"], att_name))
        if not att:
            continue
        reg = regions.get(att["path"])
        if not reg or "bounds" not in reg:
            continue
        rx, ry, rw, rh = reg["bounds"]
        if rw <= 2 and rh <= 2:
            continue

        if reg["rotate"] == 90:
            crop = sheet.crop((rx, ry, rx + rh, ry + rw)).rotate(-90, expand=True)
        else:
            crop = sheet.crop((rx, ry, rx + rw, ry + rh))

        if att["type"] == "mesh":
            pts = []
            for wlist in att["verts"]["weights"]:
                wx = wy = 0.0
                for bidx, vx, vy, weight in wlist:
                    ba, bb, bc, bd, bwx, bwy = world[bidx]
                    wx += (ba * vx + bb * vy + bwx) * weight
                    wy += (bc * vx + bd * vy + bwy) * weight
                pts.append((ox + wx, oy - wy))
            xs = [p[0] for p in pts]
            ys = [p[1] for p in pts]
            x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
            resized = crop.resize((max(1, round(x1 - x0)), max(1, round(y1 - y0))), Image.Resampling.LANCZOS)
            layer = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
            layer.paste(resized, (round(x0), round(y0)))
            canvas = Image.alpha_composite(canvas, layer)
            continue

        if att["type"] != "region":
            continue

        aw, ah = att["w"] * att["sx"], att["h"] * att["sy"]
        ba, bb, bc, bd, bwx, bwy = world[s["bone"]]
        arot = math.radians(att["rot"])
        cw_px, ch_px = crop.size
        ca, sa = math.cos(arot), math.sin(arot)
        dbx_du, dbx_dv = ca * aw / cw_px, sa * ah / ch_px
        dby_du, dby_dv = sa * aw / cw_px, -ca * ah / ch_px
        bx0 = -0.5 * aw * ca - 0.5 * ah * sa + att["x"]
        by0 = -0.5 * aw * sa + 0.5 * ah * ca + att["y"]
        m00, m01 = ba * dbx_du + bb * dby_du, ba * dbx_dv + bb * dby_dv
        tx = ox + ba * bx0 + bb * by0 + bwx
        m10, m11 = -(bc * dbx_du + bd * dby_du), -(bc * dbx_dv + bd * dby_dv)
        ty = oy - (bc * bx0 + bd * by0 + bwy)
        det = m00 * m11 - m01 * m10
        if abs(det) < 1e-9:
            continue
        i00, i01, i10, i11 = m11 / det, -m01 / det, -m10 / det, m00 / det
        itx, ity = -(i00 * tx + i01 * ty), -(i10 * tx + i11 * ty)
        layer = crop.transform((cw, ch), Image.AFFINE, (i00, i01, itx, i10, i11, ity), resample=Image.BICUBIC)
        canvas = Image.alpha_composite(canvas, layer)

    # Wide non-clipping crop (660x540 -> 550x450) covers all 40 characters including Ako/Arisa/CHU2/PAREO twintails
    crop_box = (70, 10, 730, 550)
    return canvas.crop(crop_box).resize((550, 450), Image.Resampling.LANCZOS)


BAND_TEMPLATE_SUFFIX = {
    "morfonica": "u000_templete_morfonica",
    "ras": "u000_templete_ras",
    "mygo": "u000_templete_mygo",
}


def is_valid_mp3(data: bytes) -> bool:
    if len(data) < 512:
        return False
    return data[:3] == b"ID3" or (data[0] == 0xFF and (data[1] & 0xE0) == 0xE0)


def download_character_voices(bestdori_id: str, char_dir: Path) -> list[Path]:
    num = int(bestdori_id)
    voice_dir = char_dir / "voice"
    voice_dir.mkdir(parents=True, exist_ok=True)
    written: list[Path] = []
    for event_key, prefix, idx in VOICE_CLIPS:
        url = f"{BESTDORI_VOICE_BASE}/{prefix}_{num:03d}_{idx}.mp3"
        try:
            payload = fetch_bytes(url, retries=2)
            if is_valid_mp3(payload):
                out_mp3 = voice_dir / f"{event_key}.mp3"
                out_mp3.write_bytes(payload)
                written.append(out_mp3)
        except Exception:
            pass
    return written


def build_character(
    skel_map: dict,
    char_row,
    out_dir: Path,
    variant: str = "1024",
    asset_version: str = "2.0.0",
    with_voices: bool = True,
):
    bestdori_id, char_id, slug, band_id, name_zh, name_ja, color = char_row
    world, slots, atts = skel_map.get(band_id, skel_map["default"])
    tmpl = BAND_TEMPLATE_SUFFIX.get(band_id, "u000_templete")
    prefix = f"assets-star-forassetbundle-startapp-sdchara-builddata-{bestdori_id}_{variant}"
    atlas_url = f"{BESTDORI_BASE}/builddata_rip/{prefix}-{tmpl}.atlas.txt"
    png_url = f"{BESTDORI_BASE}/builddata_rip/{prefix}-{tmpl}.png"
    atlas_txt = fetch_bytes(atlas_url).decode("utf-8")
    atlas_png = fetch_bytes(png_url)
    if not atlas_png.startswith(b"\x89PNG\r\n\x1a\n"):
        raise RuntimeError(f"Invalid PNG payload for {char_id} ({bestdori_id}) from {png_url}")
    regions = parse_atlas(atlas_txt)
    sheet = Image.open(BytesIO(atlas_png)).convert("RGBA")

    eye_indices = [s["i"] for s in slots if s["name"] in EYE_SLOTS]
    min_eye_idx = min(eye_indices)
    max_eye_idx = max(eye_indices)
    body_start_idx = min(s["i"] for s in slots if s["name"] in ("footL", "legL", "body"))
    neck_end_idx = max(s["i"] for s in slots if s["name"] in ("body", "F_neck"))

    is_head_back = lambda s: s["i"] < body_start_idx
    is_torso = lambda s: body_start_idx <= s["i"] <= neck_end_idx
    is_head_front = lambda s: s["i"] > neck_end_idx

    char_dir = out_dir / slug
    char_dir.mkdir(parents=True, exist_ok=True)

    layers = [
        ("head_back", "idle", is_head_back),
        ("torso", "idle", is_torso),
        ("head_idle_base", "idle", lambda s: is_head_front(s) and s["i"] < min_eye_idx),
        ("head_idle_eyes", "idle", lambda s: s["name"] in EYE_SLOTS),
        ("head_idle_top", "idle", lambda s: is_head_front(s) and s["i"] > max_eye_idx),
    ]
    for expr in EXPRESSIONS:
        layers.append((f"head_{expr}", expr, is_head_front))

    written_files: list[Path] = []
    for layer_name, expr, pred in layers:
        img = render_layers(world, slots, atts, regions, sheet, expr, slot_filter=pred)
        out_file = char_dir / f"{layer_name}.webp"
        img.save(out_file, "WEBP", quality=90, method=6)
        written_files.append(out_file)

    if with_voices:
        written_files.extend(download_character_voices(bestdori_id, char_dir))

    manifest = {
        "id": char_id,
        "bestdoriId": bestdori_id,
        "slug": slug,
        "bandId": band_id,
        "nameZh": name_zh,
        "nameJa": name_ja,
        "color": color,
        "costumeId": "casual",
        "version": asset_version,
        "neckPivot": [0.513, 0.737],
        "shoulderOverlayBand": [0.796, 0.961],
    }
    manifest_file = char_dir / "manifest.json"
    manifest_file.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    written_files.append(manifest_file)
    print(f"[OK] {char_id} ({slug}) -> {char_dir} ({len(written_files)} files)")
    return char_dir, manifest, written_files


def package_character(char_dir: Path, manifest: dict, files: list[Path], pkg_dir: Path, release_base: str):
    pkg_dir.mkdir(parents=True, exist_ok=True)
    zip_name = f"{manifest['id']}.zip"
    zip_path = pkg_dir / zip_name
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for f in sorted(files, key=lambda p: p.relative_to(char_dir).as_posix()):
            zf.write(f, arcname=f.relative_to(char_dir).as_posix())
    raw = zip_path.read_bytes()
    sha256 = hashlib.sha256(raw).hexdigest()
    return {
        "id": manifest["id"],
        "bestdoriId": manifest["bestdoriId"],
        "slug": manifest["slug"],
        "bandId": manifest["bandId"],
        "nameZh": manifest["nameZh"],
        "nameJa": manifest["nameJa"],
        "color": manifest["color"],
        "costumeId": manifest["costumeId"],
        "version": manifest["version"],
        "sha256": sha256,
        "sizeBytes": len(raw),
        "downloadUrl": f"{release_base.rstrip('/')}/{zip_name}",
        "neckPivot": manifest["neckPivot"],
        "shoulderOverlayBand": manifest["shoulderOverlayBand"],
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--all", action="store_true", help="Build all 40 GBP characters")
    parser.add_argument("--chars", nargs="+", default=["00017", "00022"], help="Bestdori IDs (e.g. 00017 00022)")
    parser.add_argument("--bundled", action="store_true", help="Output to src/assets/bundled for Vite bundling")
    parser.add_argument("--package", action="store_true", help="Package each character as .zip + catalog.json")
    parser.add_argument("--no-voices", action="store_true", help="Skip downloading official voice MP3 clips")
    parser.add_argument("--out-dir", default="dist-assets", help="Output directory when not --bundled")
    parser.add_argument("--release-base", default=DEFAULT_RELEASE_BASE, help="Base URL for catalog downloadUrl")
    parser.add_argument("--asset-version", default="2.0.0", help="Asset pack version string")
    args = parser.parse_args()

    by_bid = {row[0]: row for row in CHARACTERS}
    selected = CHARACTERS if args.all else [by_bid[cid.zfill(5)] for cid in args.chars]

    needed_skels = {"default"}
    for row in selected:
        if row[3] in SKEL_URLS:
            needed_skels.add(row[3])

    skel_map = {}
    for key in sorted(needed_skels):
        skel_bytes = fetch_bytes(SKEL_URLS[key])
        bones, slots, atts = parse_spine40_skel(skel_bytes)
        skel_map[key] = (compute_bone_world(bones), slots, atts)

    out_root = Path("src/assets/bundled") if args.bundled else Path(args.out_dir) / "raw"
    pkg_dir = Path(args.out_dir) / "packages"
    catalog_entries = []

    for row in selected:
        char_dir, manifest, files = build_character(
            skel_map,
            row,
            out_root,
            asset_version=args.asset_version,
            with_voices=not args.no_voices,
        )
        if args.package:
            entry = package_character(char_dir, manifest, files, pkg_dir, args.release_base)
            catalog_entries.append(entry)

    if args.package:
        catalog = {
            "schemaVersion": 1,
            "generatedAt": dt.datetime.now(dt.timezone.utc).isoformat(),
            "characters": catalog_entries,
        }
        catalog_path = pkg_dir / "catalog.json"
        catalog_path.write_text(json.dumps(catalog, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"[OK] Wrote {catalog_path} with {len(catalog_entries)} characters")


if __name__ == "__main__":
    main()
