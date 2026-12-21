from pathlib import Path
from hashlib import sha256
import json, shutil, argparse
ROOT=Path(__file__).resolve().parents[1]
BRAND=ROOT/'brand'
FACTORY=ROOT.parent/'pinset-video-factory'
SITE=ROOT/'site'
LOGO='00-hareketli-logo'
FIRM='01-kurumsal-logo'
SOCIAL='02-sosyal-medya-logo'
GAME='03-oyun-logo'
CAST='04-karakter-varyantlari'
MOCK='05-ambalaj-mockuplari-v3'
SHOP='06-dukkan-konseptleri-v3'
GUIDE='07-marka-kilavuzu-v3'
VIDEO='08-videolar'
AUDIO='09-sesler'
def digest(path):
    h=sha256()
    with path.open('rb') as f:
        for chunk in iter(lambda:f.read(1024*1024),b''):
            h.update(chunk)
    return h.hexdigest()

def sources():
    for p in [*SITE.glob('logo-*-v3.webp'),*SITE.glob('logo-compact-*.webp'),*SITE.glob('logo-compact-*.svg')]:
        yield p, FIRM+'/web/'+p.name
    for name in ['apple-touch-icon.png','favicon.ico','favicon.svg','icon-192.png','icon-512.png','pinset-kurumsal-ikon.png']:
        yield SITE/name, FIRM+'/web/'+name
    for p in [*SITE.glob('*.woff2'),*SITE.glob('*-LICENSE.txt')]:
        yield p, FIRM+'/fontlar/'+p.name
    for name in ['pinset-mantar-paylasim.png','pinset-v3-avatar.png']:
        yield SITE/name, SOCIAL+'/web/'+name
    for pattern,folder in [('kadro-*.png',CAST+'/kadro'),('ekip-*.png',CAST+'/portre'),('oyun-*.webp',GAME+'/sahneler'),('mockup-*.webp',MOCK+'/web'),('hedef-*.webp',SHOP+'/web'),('anket-*.webp',SHOP+'/web'),('sokak-*.webp',GAME+'/besiktas')]:
        for p in SITE.glob(pattern):
            if pattern=='sokak-*.webp' and not p.stem.endswith('-full'):continue
            yield p, folder+'/'+p.name
    for name in ['Pinset-v1.5-intro.mp4','Pinset-v1.5-Story.mp4','Pinset-acilis.mp3','Rifki.mp3']:
        yield ROOT/'builds/web'/name, (VIDEO if name.endswith('.mp4') else AUDIO)+'/oyun/'+name
    yield SITE/'besiktas-sokak-loop.mp3',AUDIO+'/oyun/besiktas-sokak-loop.mp3'
    for p in sorted((FACTORY/'renders').rglob('*.mp4')):
        rel=p.relative_to(FACTORY/'renders')
        if rel.parts[0]!='arsiv':
            yield p, VIDEO+'/'+rel.as_posix()
    mix=FACTORY/'assets/audio'
    for name in ['mixed/ad01_v3_mix.wav','mixed/ad02_v3_mix.wav','voice/rek01_mix.wav','rek02-v2/rek02-v2-mix.wav','ns03-viral-mix.wav','ns05-efsane-mix.wav','ns06-pov-mix.wav']:
        yield mix/name, AUDIO+'/miksler/'+Path(name).name
    for p in (mix/'md-s01').glob('*-mix.wav'):
        yield p,AUDIO+'/sezon-01/'+p.name

def sync():
    for src,rel in sources():
        if not src.is_file():
            raise FileNotFoundError(src)
        dst=BRAND/rel
        if dst.exists() and digest(src)==digest(dst):continue
        dst.parent.mkdir(parents=True,exist_ok=True)
        shutil.copy2(src,dst)
        if digest(src)!=digest(dst):
            raise ValueError(rel)
        print('OK',rel,flush=True)

def inventory():
    paths={src.resolve():dst for src,dst in sources()}
    origins={rel:Path(*src.parts[len(ROOT.parts):]).as_posix() if src.is_relative_to(ROOT) else '../pinset-video-factory/'+src.relative_to(FACTORY.resolve()).as_posix() for src,rel in paths.items()}
    for file in sorted(BRAND.rglob('*')):
        rel=file.relative_to(BRAND).as_posix()
        if not file.is_file() or file.name.startswith('.') or file.name=='README.md': continue
        if '/' not in rel and file.name!='Pinset-Mantar-Marka-Kiti.png':continue
        size=file.stat().st_size
        yield {'path':rel,'bytes':size,'sha256':digest(file),'source':origins.get(rel,'brand/'+rel)}

def main():
    parser=argparse.ArgumentParser(description='Build the Pinset offline brand index')
    actions=parser.add_mutually_exclusive_group()
    actions.add_argument('--sync',action='store_true',help='Update exports from site, builds and the adjacent video factory')
    actions.add_argument('--check',action='store_true',help='Verify the catalog and available sources')
    args=parser.parse_args()
    if args.sync:sync()
    rows=list(inventory())
    manifest=BRAND/'envanter.json'
    groups=[LOGO,FIRM,SOCIAL,GAME,CAST,MOCK,SHOP,GUIDE,VIDEO,AUDIO]
    for folder in groups:
        if not any(row['path'].startswith(folder+'/') for row in rows):raise ValueError('Empty '+folder)
    # Relative paths only. Loading the catalogue must not need a local HTTP server.
    data=json.dumps([{'path':row['path'],'bytes':row['bytes']} for row in rows],ensure_ascii=False,indent=1)
    js=BRAND/'dosyalar.js'
    expected='const files = '+data+';\n'
    if args.check:
        if json.loads(manifest.read_text(encoding='utf8'))!=rows or js.read_text(encoding='utf8')!=expected:
            raise ValueError('Catalog out of date')
        for row in rows:
            source=ROOT/row['source']
            if not row['source'].startswith('brand/') and source.exists() and digest(source)!=row['sha256']:
                raise ValueError('Source differs for '+row['path'])
        for src,rel in sources():
            if src.is_file() and not (BRAND/rel).is_file():raise ValueError('Missing '+rel)
        for theme,tr in [('light','acik'),('dark','koyu')]:
            if digest(BRAND/FIRM/'v3'/f'logo-horizontal-forest-{theme}-v3.svg')!=digest(SITE/f'logo-{tr}.svg'):
                raise ValueError('Check website logo '+tr)
        if digest(BRAND/FIRM/'v3/pinset-p-to-logo-v3.svg')!=digest(SITE/'pinset-p-to-logo-v3.svg'):
            raise ValueError('Check animated SVG')
        if len({r['sha256'] for r in rows})!=len(rows):
            from collections import Counter
            dupe=Counter(r['sha256'] for r in rows)
            raise ValueError([r['path'] for r in rows if dupe[r['sha256']]>1])
    else:
        js.write_text(expected,encoding='utf8')
        manifest.write_text(json.dumps(rows,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print('OK',len(rows),'assets,',sum(row['bytes'] for row in rows),'bytes')
if __name__=='__main__':
    main()
