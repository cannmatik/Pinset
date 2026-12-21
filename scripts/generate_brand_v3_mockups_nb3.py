#!/usr/bin/env python3
"""Generate Pinset Mantar Brand Kit v3.0 product mockups and layered RGBA decompositions
using Google Nano Banana 3 (gemini-nano-banana-3) via the v1beta Interactions API.

Usage:
  python scripts/generate_brand_v3_mockups_nb3.py --mode generate
  python scripts/generate_brand_v3_mockups_nb3.py --mode decompose
  python scripts/generate_brand_v3_mockups_nb3.py --mode webp
  python scripts/generate_brand_v3_mockups_nb3.py --mode all --only mockup-02-faz2-amber-seri --force
  python scripts/generate_brand_v3_mockups_nb3.py --mask-edit mockup-02-faz2-amber-seri mask.png "prompt..."
"""
from __future__ import annotations

import argparse
import base64
import io
import os
import sys
import time
from pathlib import Path
from typing import Dict, List, Tuple

from PIL import Image
from google import genai

REPO_ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = REPO_ROOT / "brand" / "05-ambalaj-mockuplari-v3"
LAYERS_DIR = OUT_DIR / "layers"
SITE_DIR = REPO_ROOT / "site"

BRAND_KIT_LOGOS = REPO_ROOT / "brand" / "01-kurumsal-logo" / "v3" / "png"

MOCKUPS: List[Dict[str, str]] = [
    {
        "id": "mockup-01-faz1-kraft-kutu",
        "webp": "mockup-01-faz1-kraft.webp",
        "logo_file": "logo-stacked-forest-light-v3-2048.png",
        "logo_bg": "#F3EEDF",
        "prompt": (
            "Create an ultra-realistic editorial studio product photograph (4:3 horizontal) of a "
            "sustainable, zero-plastic breathable unbleached kraft paperboard gourmet mushroom box "
            "with a clean die-cut rectangular open window (no plastic film). Inside the kraft box, "
            "fresh velvety pearl oyster mushrooms (Pleurotus ostreatus) and plump king oyster "
            "mushrooms (Pleurotus eryngii) are neatly nestled on natural beige kraft paper shreds. "
            "Wrapped cleanly around the lower front of the box is a textured cream linen belly-band "
            "paper sleeve (#F3EEDF) that wraps naturally around the left and right corners with soft "
            "paper grain, crease shading, and realistic perspective. Printed crisply in dark forest "
            "green (#0E2922) centered on the front of the belly band is the exact logo and wordmark "
            "from the reference image (the circular P+mushroom emblem above 'PİNSET MANTAR'), with "
            "small clean serif subtitle underneath reading 'İSTİRİDYE · KRAL İSTİRİDYE' and minimal "
            "footer text 'BEŞİKTAŞ · İSTANBUL'. Place the box slightly angled at a refined 25-degree "
            "three-quarter hero angle on a warm dark forest-charcoal linen table (#142B22) with soft "
            "morning window sunlight from the left, a fresh cluster of raw oyster mushrooms and a "
            "small sprig of thyme resting beside the box. Zero plastic wrap, zero extra logos, zero "
            "spelling errors, zero floating graphics or double borders. High-resolution commercial "
            "photography, shallow depth of field, natural filmic warmth."
        ),
        "decompose_prompt": (
            "Decompose this studio product photograph into 3 separate full-canvas registered layers, "
            "keeping every element at its EXACT original pixel coordinates and scale "
            "(do not re-center, enlarge, or crop any layer): "
            "(1) the clean, fully inpainted dark forest-charcoal linen tabletop and soft studio "
            "backdrop with the box, mushrooms, and thyme completely removed, "
            "(2) the kraft gourmet mushroom box with its cream linen belly band, logo, mushrooms "
            "inside the box, and its soft contact shadow isolated at exact original position and "
            "size on a transparent background, and "
            "(3) the loose foreground oyster mushrooms and thyme sprig resting beside the box "
            "isolated at exact original position and size on a transparent background."
        ),
    },
    {
        "id": "mockup-02-faz2-amber-seri",
        "webp": "mockup-02-faz2-amber-seri.webp",
        "logo_file": "logo-stacked-apothecary-light-v3-2048.png",
        "logo_bg": "#F2ECE1",
        "prompt": (
            "Create an ultra-realistic dark apothecary studio product photograph (4:3 horizontal) "
            "of two luxury UV dark amber glass medicinal mushroom packaging bottles standing side by "
            "side on matte dark charcoal slate stone (#1A1816). "
            "LEFT BOTTLE: a 50 ml dark amber glass tincture dropper bottle with a matte black ribbed "
            "pipette dropper cap. Wrapped seamlessly around the curved cylinder of the bottle is a "
            "matte textured warm linen paper label (#F2ECE1) that curves realistically with the "
            "cylindrical glass distortion, natural highlight falloff on the left, and soft shadow on "
            "the right. Printed cleanly in dark espresso-charcoal ink on the label is the exact "
            "circular P+mushroom emblem and 'PİNSET MANTAR' logo from the reference image, followed "
            "by clean serif title 'Reishi Özü', italic 'Ganoderma lucidum', small sans line "
            "'50 ml · Tentür', and a thin matte forest-green bottom strip reading 'TGK UYUMLU'. "
            "RIGHT BOTTLE: a short wide-mouth dark amber glass apothecary capsule jar with a matte "
            "black screw lid, filled visibly with amber-brown herbal capsules inside. Wrapped "
            "seamlessly around its curved cylinder is a matching textured warm linen paper label "
            "(#F2ECE1) with realistic cylindrical curvature, paper fibers, and lighting wrap. Printed "
            "cleanly on it is the exact reference logo 'PİNSET MANTAR', serif title 'Aslan Yelesi', "
            "italic 'Hericium erinaceus', small line '60 Bitkisel Kapsül', and a thin forest-green "
            "bottom strip reading 'SAF MEYVE GÖVDESİ'. "
            "Do NOT draw any flat pasted rectangle, double borders, ghost outlines, or warped text. "
            "Behind the left bottle rests a real dried glossy reddish-brown Reishi mushroom "
            "(Ganoderma lucidum). Behind the right bottle rests a real fresh creamy-white shaggy "
            "Lion's Mane mushroom (Hericium erinaceus). Soft moody side-lighting highlights the glass "
            "rims and embossed paper grain. Pure apothecary luxury photography, zero extra text "
            "overlays or frames."
        ),
        "decompose_prompt": (
            "Decompose this dark apothecary studio photograph into 3 separate full-canvas registered "
            "layers, keeping every element at its EXACT original pixel coordinates and scale "
            "(do not re-center, enlarge, or crop any layer): "
            "(1) the clean, fully inpainted matte dark charcoal slate stone surface and moody dark "
            "studio backdrop with both bottles and both mushrooms completely removed, "
            "(2) the two UV dark amber glass bottles (the 50 ml Reishi dropper bottle and the 60-capsule "
            "Aslan Yelesi jar) with their curved linen labels and soft contact shadows isolated at "
            "exact original position and size on a transparent background, and "
            "(3) the dried Reishi mushroom prop and the fresh white Lion's Mane mushroom prop "
            "isolated at exact original position and size on a transparent background."
        ),
    },
    {
        "id": "mockup-03-sef-tadim-kutusu",
        "webp": "mockup-03-sef-tadim.webp",
        "logo_file": "logo-stacked-gold-foil-v3-2048.png",
        "logo_bg": "#0E2922",
        "prompt": (
            "Create an ultra-realistic luxury editorial studio product photograph (4:3 horizontal) "
            "of a matte deep forest-green (#0E2922) rigid magnetic-closure chef tasting gift box "
            "resting on warm natural beige travertine marble stone. Centered on the top flat lid "
            "of the box is the exact emblem and 'PİNSET MANTAR' logo from the reference image, "
            "rendered as genuine hot-stamped satin warm amber-gold foil (#F5BF7B) with realistic "
            "debossed paper impression and soft specular sheen catching directional sunlight. Below "
            "the logo in small spaced gold-foil capitals: 'ŞEF TADIM KUTUSU' and 'BEŞİKTAŞ · "
            "İSTANBUL'. Beside the box on the travertine rest fresh glossy brown shiitake mushrooms "
            "with gills faintly visible, a couple of fresh thyme sprigs, and subtle soft window "
            "shadows cast across the stone. Elevated 35-degree three-quarter studio angle, crisp "
            "matte linen-paper box texture, Michelin-star culinary aesthetic, zero extra graphics, "
            "zero spelling errors."
        ),
        "decompose_prompt": (
            "Decompose this studio photograph into 3 separate full-canvas registered layers, "
            "keeping every element at its EXACT original pixel coordinates and scale "
            "(do not re-center, enlarge, or crop any layer): "
            "(1) the clean, fully inpainted warm beige travertine marble surface and sunlit studio "
            "background with the box, shiitake mushrooms, and thyme removed, "
            "(2) the closed matte deep forest-green rigid chef box with its gold foil logo and soft "
            "contact shadow isolated at exact original position and size on a transparent "
            "background, and "
            "(3) the fresh shiitake mushrooms and thyme sprigs resting beside the box isolated at "
            "exact original position and size on a transparent background."
        ),
    },
    {
        "id": "mockup-04-acik-gurme-seti",
        "webp": "mockup-04-gurme-seti.webp",
        "logo_file": "logo-stacked-forest-light-v3-2048.png",
        "logo_bg": "#F3EEDF",
        "prompt": (
            "Create an ultra-realistic editorial studio product photograph (4:3 horizontal) of an "
            "OPEN three-compartment gourmet mushroom tasting box crafted from matte deep forest-green "
            "outer board (#0E2922) and crisp natural kraft paper dividers inside. The three neat "
            "compartments display fresh pearl oyster mushrooms (left), sliced and whole king oyster "
            "mushrooms (center), and dark cap shiitake mushrooms (right) nestled on fine kraft "
            "parchment paper. Propped open neatly behind them, the inside lid holds a generous cream "
            "textured cotton card (#F3EEDF) with wide balanced margins featuring the exact dark "
            "forest-green reference logo 'PİNSET MANTAR' centered above crisp small text "
            "'GURME MANTAR SEÇKİSİ' and 'İstiridye · Kral İstiridye · Shiitake'. The open box sits "
            "on a warm oiled walnut wood butcher-block table with soft natural daylight from the "
            "right, crisp shadows, zero plastic wrap, zero overflowing edges, zero spelling errors. "
            "Slightly elevated 40-degree culinary magazine photography."
        ),
    },
    {
        "id": "mockup-05-reishi-cayi-kutu",
        "webp": "mockup-05-reishi-cayi.webp",
        "logo_file": "logo-stacked-gold-foil-v3-2048.png",
        "logo_bg": "#0E2922",
        "prompt": (
            "Create an ultra-realistic studio product photograph (4:3 horizontal) of a tall matte "
            "deep forest-green (#0E2922) cylindrical apothecary tea canister with a softly brushed "
            "warm antique brass lid (#C8A97E). Wrapped seamlessly around the curved cylinder is a "
            "clean textured matte label matching the forest-green body with a fine warm amber-gold "
            "border rule that curves realistically with the cylinder's perspective and cylindrical "
            "lighting gradient. Printed cleanly in crisp warm cream and satin amber-gold foil "
            "centered on the front of the canister is the exact reference logo 'PİNSET MANTAR' "
            "above refined serif lettering 'Reishi Çayı', italic 'Ganoderma lucidum', and small "
            "'Kurutulmuş Dilim · 40 g'. Beside the canister on dark warm limestone sits a small "
            "clear double-walled glass teacup filled with glowing amber herbal tea emitting delicate "
            "wisps of steam, next to two neatly stacked dried woody Reishi mushroom slices. Soft "
            "moody architectural morning light, razor-sharp typography, zero double borders or flat "
            "overlay artifacts, high-end editorial tea photography."
        ),
    },
    {
        "id": "mockup-06-keten-canta",
        "webp": "mockup-06-keten-canta.webp",
        "logo_file": "logo-stacked-forest-light-v3-2048.png",
        "logo_bg": "#F3EEDF",
        "prompt": (
            "Create an ultra-realistic overhead flat-lay studio photograph (4:3 horizontal) of a "
            "heavyweight 320 gsm unbleached raw cotton canvas tote bag (#F3EEDF tone with subtle "
            "natural cotton flecks) resting cleanly on a smooth deep matte forest-green linen "
            "surface (#0E2922). The tote bag has natural gentle fabric waves, stitched cotton handles "
            "lightly curled at the top, and realistic woven canvas texture. Screenprinted in matte "
            "deep forest-green ink (#0E2922) centered on the front of the tote is the exact circular "
            "P+mushroom emblem and 'PİNSET MANTAR' wordmark from the reference image, with small "
            "clean text below reading 'İSTANBUL · BEŞİKTAŞ'. The printed ink MUST visibly warp, "
            "sink into the woven cotton fibers, and follow every subtle fold and shadow of the "
            "fabric naturally. Soft angled natural daylight from the upper left creates gentle "
            "dimensional shadows. Beside the bottom right corner lies a small sprig of fresh thyme "
            "and a single small oyster mushroom cluster. Minimalist architectural brand photography, "
            "zero spelling errors, zero flat pasted digital stickers."
        ),
    },
]


def load_env_file(path: Path) -> None:
    if not path.exists():
        return
    for raw in path.read_text(encoding="utf-8-sig").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        k = k.strip()
        v = v.strip().strip('"').strip("'")
        if k and k not in os.environ:
            os.environ[k] = v


def get_api_keys() -> List[Tuple[str, str]]:
    load_env_file(REPO_ROOT / ".env")
    candidates = []
    for name in ("GEMINI_API_KEY_PAID", "GEMINI_API_KEY"):
        val = os.environ.get(name, "").strip()
        if val:
            candidates.append((name, val))
    if not candidates:
        raise RuntimeError("Neither GEMINI_API_KEY_PAID nor GEMINI_API_KEY is set.")
    return candidates


def prepare_logo_ref_b64(logo_file: str, bg_hex: str, max_side: int = 1024) -> str:
    src = BRAND_KIT_LOGOS / logo_file
    if not src.exists():
        raise FileNotFoundError(f"Reference logo not found: {src}")
    im = Image.open(src).convert("RGBA")
    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    pad = int(max(im.width, im.height) * 0.14)
    canvas = Image.new("RGBA", (im.width + pad * 2, im.height + pad * 2), bg_hex)
    canvas.alpha_composite(im, (pad, pad))
    rgb = canvas.convert("RGB")
    rgb.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    rgb.save(buf, format="PNG", optimize=True)
    return base64.b64encode(buf.getvalue()).decode("ascii")


def extract_images(interaction) -> List[bytes]:
    out: List[bytes] = []
    for step in getattr(interaction, "steps", None) or []:
        if getattr(step, "type", None) == "model_output":
            for block in getattr(step, "content", None) or []:
                if getattr(block, "type", None) == "image" and getattr(block, "data", None):
                    data = block.data
                    if isinstance(data, str):
                        out.append(base64.b64decode(data))
                    elif isinstance(data, (bytes, bytearray)):
                        out.append(bytes(data))
    return out


def call_with_fallback(keys: List[Tuple[str, str]], fn):
    last_err = None
    for idx, (key_name, key_val) in enumerate(keys):
        try:
            client = genai.Client(
                api_key=key_val,
                http_options={"api_version": "v1beta", "timeout": 300_000},
            )
            return fn(client, key_name)
        except Exception as exc:
            last_err = exc
            msg = str(exc)
            print(f"  [WARN] {key_name} failed: {type(exc).__name__}: {msg[:240]}", flush=True)
            if idx + 1 < len(keys):
                print("  [INFO] Retrying with fallback key...", flush=True)
    raise last_err


def generate_one(keys: List[Tuple[str, str]], spec: Dict[str, str], force: bool = False) -> Path:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out_path = OUT_DIR / f"{spec['id']}.png"
    if out_path.exists() and not force:
        print(f"[SKIP] {out_path.name} already exists (use --force to regenerate)")
        return out_path

    logo_b64 = prepare_logo_ref_b64(spec["logo_file"], spec["logo_bg"])
    print(f"[GEN] {spec['id']} (2K 4:3, thinking=high, ref={spec['logo_file']})...", flush=True)
    t0 = time.time()

    def _run(client, key_name):
        return client.interactions.create(
            model="gemini-nano-banana-3",
            input=[
                {"type": "image", "mime_type": "image/png", "data": logo_b64},
                {"type": "text", "text": spec["prompt"]},
            ],
            generation_config={"thinking_level": "high"},
            response_format={
                "type": "image",
                "aspect_ratio": "4:3",
                "mime_type": "image/png",
                "image_size": "2K",
            },
        ), key_name

    interaction, used_key = call_with_fallback(keys, _run)
    imgs = extract_images(interaction)
    if not imgs:
        raise RuntimeError(f"No image returned for {spec['id']}")
    out_path.write_bytes(imgs[0])
    with Image.open(out_path) as check:
        size = check.size
    print(
        f"[OK]  {out_path.name} ({size[0]}x{size[1]}, {len(imgs[0]) // 1024} KB, "
        f"{time.time() - t0:.1f}s, key={used_key})",
        flush=True,
    )
    return out_path


def decompose_one(keys: List[Tuple[str, str]], spec: Dict[str, str], force: bool = False) -> None:
    if "decompose_prompt" not in spec:
        return
    src_path = OUT_DIR / f"{spec['id']}.png"
    if not src_path.exists():
        print(f"[SKIP] Missing source for decomposition: {src_path.name}")
        return
    dest_dir = LAYERS_DIR / spec["id"]
    if (dest_dir / "layer_0_bg.png").exists() and not force:
        print(f"[SKIP] Layers for {spec['id']} already exist")
        return
    dest_dir.mkdir(parents=True, exist_ok=True)
    src_b64 = base64.b64encode(src_path.read_bytes()).decode("ascii")
    print(f"[DECOMP] {spec['id']} -> 3 registered layers (2K 4:3, background=auto)...", flush=True)
    t0 = time.time()

    def _run(client, key_name):
        return client.interactions.create(
            model="gemini-nano-banana-3",
            input=[
                {"type": "image", "mime_type": "image/png", "data": src_b64},
                {"type": "text", "text": spec["decompose_prompt"]},
            ],
            generation_config={"thinking_level": "high"},
            response_format={
                "type": "image",
                "aspect_ratio": "4:3",
                "mime_type": "image/png",
                "image_size": "2K",
            },
        ), key_name

    interaction, used_key = call_with_fallback(keys, _run)
    imgs = extract_images(interaction)
    if not imgs:
        raise RuntimeError(f"No layers returned for {spec['id']}")

    names = ["layer_0_bg.png", "layer_1_product.png", "layer_2_props.png"]
    saved = []
    for idx, data in enumerate(imgs):
        fname = names[idx] if idx < len(names) else f"layer_{idx}.png"
        fpath = dest_dir / fname
        fpath.write_bytes(data)
        with Image.open(fpath) as im:
            saved.append(f"{fname}({im.mode} {im.size[0]}x{im.size[1]} {len(data)//1024}KB)")
    print(
        f"[OK]  {spec['id']} layers [{len(imgs)}]: {', '.join(saved)} "
        f"({time.time() - t0:.1f}s, key={used_key})",
        flush=True,
    )


def mask_edit(keys: List[Tuple[str, str]], mockup_id: str, mask_path: Path, prompt: str) -> Path:
    src_path = OUT_DIR / f"{mockup_id}.png"
    if not src_path.exists():
        raise FileNotFoundError(src_path)
    if not mask_path.exists():
        raise FileNotFoundError(mask_path)

    src_b64 = base64.b64encode(src_path.read_bytes()).decode("ascii")
    mask_b64 = base64.b64encode(mask_path.read_bytes()).decode("ascii")
    print(f"[MASK] Editing {mockup_id} with hard mask {mask_path.name}...", flush=True)
    t0 = time.time()

    def _run(client, key_name):
        return client.interactions.create(
            model="gemini-nano-banana-3",
            input=[
                {
                    "type": "image",
                    "mime_type": "image/png",
                    "data": src_b64,
                    "annotations": [{"type": "image_metadata", "reference_type": "base_image"}],
                },
                {
                    "type": "image",
                    "mime_type": "image/png",
                    "data": mask_b64,
                    "annotations": [{"type": "image_metadata", "reference_type": "mask"}],
                },
                {"type": "text", "text": prompt},
            ],
            generation_config={"thinking_level": "high"},
            response_format={
                "type": "image",
                "aspect_ratio": "4:3",
                "mime_type": "image/png",
                "image_size": "2K",
            },
        ), key_name

    interaction, used_key = call_with_fallback(keys, _run)
    imgs = extract_images(interaction)
    if not imgs:
        raise RuntimeError(f"No edited image returned for {mockup_id}")
    src_path.write_bytes(imgs[0])
    print(f"[OK]  Mask-edited {src_path.name} ({len(imgs[0])//1024} KB, {time.time()-t0:.1f}s, key={used_key})")
    return src_path


def export_webps(selected: List[Dict[str, str]]) -> None:
    SITE_DIR.mkdir(parents=True, exist_ok=True)
    for spec in selected:
        src = OUT_DIR / f"{spec['id']}.png"
        if not src.exists():
            print(f"[SKIP] Missing PNG for WebP export: {src.name}")
            continue
        dst = SITE_DIR / spec["webp"]
        with Image.open(src) as im:
            rgb = im.convert("RGB")
            rgb = rgb.resize((1200, 900), Image.Resampling.LANCZOS)
            quality = 84
            while quality >= 70:
                buf = io.BytesIO()
                rgb.save(buf, format="WEBP", quality=quality, method=6)
                raw = buf.getvalue()
                if len(raw) <= 140 * 1024 or quality == 70:
                    dst.write_bytes(raw)
                    print(f"[WEBP] {dst.name}: 1200x900, q={quality}, {len(raw)/1024:.1f} KB")
                    break
                quality -= 2


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--mode",
        choices=("generate", "decompose", "webp", "all"),
        default="generate",
    )
    parser.add_argument("--only", default="", help="Comma-separated mockup IDs")
    parser.add_argument("--force", action="store_true")
    parser.add_argument("--mask-edit", nargs=3, metavar=("MOCKUP_ID", "MASK_PNG", "PROMPT"))
    args = parser.parse_args()

    keys = get_api_keys()
    print(f"[INFO] Loaded {len(keys)} Gemini API key candidate(s): {[k for k, _ in keys]}", flush=True)

    if args.mask_edit:
        mid, mpath, mprompt = args.mask_edit
        mask_edit(keys, mid, Path(mpath), mprompt)
        return 0

    only_set = {s.strip() for s in args.only.split(",") if s.strip()}
    selected = [m for m in MOCKUPS if not only_set or m["id"] in only_set]
    if not selected:
        raise ValueError(f"No mockups matched --only={args.only}")

    if args.mode in ("generate", "all"):
        for spec in selected:
            generate_one(keys, spec, force=args.force)

    if args.mode in ("decompose", "all"):
        for spec in selected:
            decompose_one(keys, spec, force=args.force)

    if args.mode in ("webp", "all"):
        export_webps(selected)

    return 0


if __name__ == "__main__":
    sys.exit(main())
