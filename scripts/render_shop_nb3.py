"""Create unapproved shop masters in a staging directory. No live uploads."""
import argparse
import io
import base64
import mimetypes
import re
from pathlib import Path

from google import genai
from PIL import Image
from generate_brand_v3_mockups_nb3 import get_api_keys, extract_images

ROOT = Path(__file__).resolve().parent.parent
BRAND = ROOT / 'brand'
OUT = ROOT / '.godot/pinset-shop-round'
BOOK = BRAND / '07-marka-kilavuzu-v3/dukkan-cekimleri.txt'


def image(path):
    data = path.read_bytes()
    mime = mimetypes.guess_type(path.name)[0]
    if len(data) > 9_000_000 and mime == 'image/png' and path.name != 'reference.png':
        # Keep the reference within the inline request limit. The master stays at 4K.
        with Image.open(path) as photo, io.BytesIO() as buffer:
            photo.convert('RGB').save(buffer, 'JPEG', quality=94, subsampling=0)
            data = buffer.getvalue()
            mime = 'image/jpeg'
    return {'type': 'image', 'mime_type': mime,
            'data': base64.b64encode(data).decode('ascii')}


def main():
    cli = argparse.ArgumentParser()
    cli.add_argument('name', choices=['dukkan', 'icmekan', 'tabela', 'cephe'])
    args = cli.parse_args()
    OUT.mkdir(exist_ok=True, parents=True)
    facade = args.name == 'cephe'
    dest = OUT / 'cephe/material.png' if facade else OUT / (args.name + '.png')
    if dest.exists():
        raise SystemExit('Staged photograph already exists: ' + dest.name)
    sections = re.split(r'(?m)^\[(\w+)\]\s*$', BOOK.read_text(encoding='utf-8'))
    prompts = dict(zip(sections[1::2], sections[2::2]))
    if facade:
        inputs = []
        for name, kind in [('reference.png', 'base_image'), ('mask.png', 'mask')]:
            part = image(OUT / 'cephe' / name)
            part['annotations'] = [{'type': 'image_metadata', 'reference_type': kind}]
            inputs.append(part)
        inputs.append({'type': 'text', 'text': prompts['cephe']})
    else:
        scene = (BRAND / '06-dukkan-konseptleri-v3/baski-zeminleri/tabela-bos.png'
                 if args.name == 'dukkan' else OUT / 'dukkan.png')
        refs = [BRAND / '02-sosyal-medya-logo/pinset-sosyal-profil-1024.png',
                ROOT / 'site/mockup-01-faz1-kraft.webp', scene]
        inputs = [image(p) for p in refs]
        inputs.append({'type': 'text', 'text': prompts['ortak'] + prompts[args.name]})
    _, key = get_api_keys()[0]
    client = genai.Client(api_key=key, http_options={'api_version': 'v1beta', 'timeout': 420000})
    # Hard masks are limited to 2K. This is a native crop from the 4K master.
    size = '2K' if facade else '4K'
    print('Requesting', args.name, '4:3,', size, flush=True)
    try:
        result = client.interactions.create(
            model='gemini-nano-banana-3', input=inputs, store=False,
            generation_config={'thinking_level': 'high'},
            response_format={'type': 'image', 'aspect_ratio': '4:3',
                             'mime_type': 'image/png', 'image_size': size})
    except Exception as e:
        raise SystemExit(type(e).__name__ + ' ' + str(e).replace(key, '[hidden]')[:300])
    images = extract_images(result)
    if not images and getattr(result, 'output_image', None):
        data = result.output_image.data
        images = [base64.b64decode(data) if isinstance(data, str) else data]
    if not images or not images[0].startswith(b'\x89PNG\r\n\x1a\n'):
        raise SystemExit('Gemini did not return a PNG')
    dest.write_bytes(images[0])
    print('Received', dest.name, dest.stat().st_size)


if __name__ == '__main__':
    main()
