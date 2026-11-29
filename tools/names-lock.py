# Protected names (26 Nov 2026, the owner: nothing downloadable on the free day). Every name has two files:
#   - a preview anyone may see: small, with «التقويم الموريتاني» cut across the lettering (res/drawable-nodpi/nm_<key>.png);
#   - the original, AES-256-GCM encrypted (12 bytes of IV, then data+tag): assets/nmx/<key>.bin.
# The key (64 hex letters) is NEVER in the repository; a subscriber's phone gets it as "nk" in sub_codes/<number>.
# Usage (in apps/calendar-android):
#   python3 tools/names-lock.py apk <keyfile> [<key>=<picture> ...]     no pictures: lock the APK names not locked yet
#   python3 tools/names-lock.py content <keyfile> <content-dir> <key> "<label>" <picture>    a name without a new APK
# <picture> is the white lettering on transparency (tools/name-lettering.py cut()).
import sys, os, io, glob, json, secrets, hashlib
from PIL import Image, ImageDraw, ImageFont, ImageChops
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

MARK = 'التقويم الموريتاني'
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'

def load_key(path):
    if not os.path.exists(path):
        with open(path, 'w') as f: f.write(secrets.token_hex(32))
        os.chmod(path, 0o600)
    return bytes.fromhex(open(path).read().strip())

def preview(img):
    img = img.convert('RGBA')
    w = min(360, img.width)
    img = img.resize((w, max(1, round(img.height * w / img.width))), Image.LANCZOS)
    a = img.getchannel('A')
    side = int((img.width ** 2 + img.height ** 2) ** .5) + 40
    tile = Image.new('L', (side, side), 0)
    d = ImageDraw.Draw(tile)
    font = ImageFont.truetype(FONT, 21)
    step = int(d.textlength(MARK, font=font, direction='rtl')) + 18
    for row, y in enumerate(range(0, side, 31)):
        for x in range(-step + (row % 2) * step // 2, side, step):
            d.text((x, y), MARK, font=font, fill=255, direction='rtl')
    tile = tile.rotate(24, resample=Image.BICUBIC)
    x0, y0 = (side - img.width) // 2, (side - img.height) // 2
    m = tile.crop((x0, y0, x0 + img.width, y0 + img.height))
    carved = ImageChops.multiply(a, m.point(lambda v: 255 - int(v * .92)))      # the words cut out of the lettering
    faint = ImageChops.multiply(m.point(lambda v: int(v * .5)), ImageChops.invert(a))   # and written faintly around it
    out = Image.new('RGBA', img.size, (255, 255, 255, 0))
    out.putalpha(ImageChops.lighter(carved, faint))
    return out

def seal(key, data):
    iv = secrets.token_bytes(12)
    return iv + AESGCM(key).encrypt(iv, data, None)

def png(img):
    b = io.BytesIO(); img.save(b, 'PNG', optimize=True); return b.getvalue()

def main():
    mode, key = sys.argv[1], load_key(sys.argv[2])
    if mode == 'apk':
        os.makedirs('assets/nmx', exist_ok=True)
        todo = [a.split('=', 1) for a in sys.argv[3:]]
        if not todo:
            todo = [[os.path.basename(p)[3:-4], p] for p in sorted(glob.glob('res/drawable-nodpi/nm_*.png'))]
            todo = [t for t in todo if t[0] != 'sidiothman']   # the one made for one phone (PrivateNameWidget)
        n = 0
        for k, src in todo:
            out = f'assets/nmx/{k}.bin'
            if os.path.exists(out) and src.startswith('res/'): continue     # already a preview: never seal a preview
            img = Image.open(src).convert('RGBA')
            data = open(src, 'rb').read() if src.endswith('.png') else png(img)
            open(out, 'wb').write(seal(key, data))
            preview(img).save(f'res/drawable-nodpi/nm_{k}.png', optimize=True)
            os.makedirs('assets/nmg', exist_ok=True)      # the showcase's small unmarked copy (WidgetShow)
            w = min(300, img.width)
            img.resize((w, max(1, round(img.height * w / img.width))), Image.LANCZOS).save(f'assets/nmg/{k}.webp', quality=85)
            n += 1
        print(n, 'names locked; key fingerprint', hashlib.sha256(key).hexdigest()[:16])
    elif mode == 'content':
        root, k, label, src = sys.argv[3:7]
        img = Image.open(src).convert('RGBA')
        open(f'{root}/img/nmx_{k}.bin', 'wb').write(seal(key, png(img)))
        preview(img).save(f'{root}/img/nmp_{k}.png', optimize=True)
        d = json.load(open(f'{root}/c/widgets.json', encoding='utf-8'))
        d['names2'] = [e for e in d.get('names2', []) if e[0] != k] + [[k, label]]
        json.dump(d, open(f'{root}/c/widgets.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        m = json.load(open(f'{root}/manifest.json', encoding='utf-8'))
        for p in (f'img/nmx_{k}.bin', f'img/nmp_{k}.png', 'c/widgets.json'):
            m['files'][p] = m['files'].get(p, 0) + 1
        json.dump(m, open(f'{root}/manifest.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
        print('added', k)

main()
