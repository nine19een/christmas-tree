"""Refresh the committed self-hosted runtime in public/vendor/ (Python standard library only). Maintenance only:
the repository already contains these files, and builds never download anything.
Downloads the pinned three.js and @mediapipe/tasks-vision versions in tools/vendor/deps.json from the npm registry
(falls back to npmmirror), verifies each tarball against the registry's sha512 integrity, extracts exactly the files
listed in deps.json, fetches the official MediaPipe hand_landmarker.task (Google storage) or picks up a copy you
downloaded yourself, then rewrites public/vendor/manifest.json (sources, integrity, per-file sha256).
To upgrade a package: change its version (and dest) in deps.json, run with --force, update THREE_VERSION in
scripts/build.mjs or the MediaPipe paths in src/gesture/params.js, then run the full test suite.
Usage:  python tools/vendor/fetch_vendor.py [--force] [--model-url URL] [--registry URL]"""
import argparse, base64, hashlib, io, json, os, shutil, sys, tarfile, time, urllib.request, zipfile

REPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ROOT = os.path.join(REPO, 'public')          # deps.json destinations are relative to public/
try: sys.stdout.reconfigure(encoding='utf-8', errors='replace'); sys.stderr.reconfigure(encoding='utf-8', errors='replace')
except Exception: pass
DEPS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'deps.json'), encoding='utf-8'))
def say(*a): print(*a, flush=True)

def fetch(url, timeout=60):
    req = urllib.request.Request(url, headers={'User-Agent': 'xmas-tree-vendor/2.0', 'Accept': '*/*'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        total = int(r.headers.get('Content-Length') or 0); buf = io.BytesIO(); t0 = time.time(); last = 0
        while True:
            chunk = r.read(1 << 16)
            if not chunk: break
            buf.write(chunk)
            if total > 2_000_000 and time.time() - last > 1: last = time.time(); say(f'    {buf.tell() / 1048576:.1f} / {total / 1048576:.1f} MB')
        return buf.getvalue()

def package(pkg, registries, force):
    dest = os.path.join(ROOT, pkg['dest'])
    if not force and all(os.path.isfile(os.path.join(dest, f)) for f in pkg['require']):
        say(f'✓ {pkg["name"]}@{pkg["version"]} already present'); return None
    err = []
    for reg in registries:
        name = pkg['name']
        try:
            say(f'· {pkg["name"]}@{pkg["version"]} ← {reg}')
            meta = json.loads(fetch(f'{reg}/{name}/{pkg["version"]}', 30))
            dist = meta['dist']; integ = dist.get('integrity', '')
            data = fetch(dist['tarball'], 300)
            if integ.startswith('sha512-'):
                got = 'sha512-' + base64.b64encode(hashlib.sha512(data).digest()).decode()
                if got != integ: raise RuntimeError('integrity mismatch')
            elif dist.get('shasum'):
                if hashlib.sha1(data).hexdigest() != dist['shasum']: raise RuntimeError('shasum mismatch')
            else: raise RuntimeError('registry gave no integrity value')
            if os.path.isdir(dest): shutil.rmtree(dest)
            with tarfile.open(fileobj=io.BytesIO(data), mode='r:gz') as tf:
                for m in tf.getmembers():
                    if not m.isfile() or not m.name.startswith('package/'): continue
                    rel = m.name[len('package/'):]
                    if '..' in rel.split('/') or not any(rel == k or (k.endswith('/') and rel.startswith(k)) for k in pkg['keep']): continue
                    out = os.path.join(dest, *rel.split('/')); os.makedirs(os.path.dirname(out), exist_ok=True)
                    with open(out, 'wb') as f: f.write(tf.extractfile(m).read())
            missing = [f for f in pkg['require'] if not os.path.isfile(os.path.join(dest, f))]
            if missing: raise RuntimeError('package lacks ' + ', '.join(missing))
            say(f'✓ {pkg["name"]}@{pkg["version"]} verified ({integ[:23]}…)')
            return {'name': pkg['name'], 'version': pkg['version'], 'tarball': dist['tarball'], 'integrity': integ or dist.get('shasum')}
        except Exception as e:
            err.append(f'{reg}: {e}'); say(f'  ✗ {e}')
    raise SystemExit(f'无法下载 {pkg["name"]}@{pkg["version"]}：\n  ' + '\n  '.join(err) + '\n请检查网络或代理后重新运行。')

def check_model(path, spec):
    if os.path.getsize(path) < spec['minBytes']: return 'file too small'
    try:
        with zipfile.ZipFile(path) as z: names = {os.path.basename(n) for n in z.namelist()}
    except zipfile.BadZipFile: return 'not a MediaPipe task bundle (zip)'
    miss = [e for e in spec['entries'] if e not in names]
    return ('bundle lacks ' + ', '.join(miss)) if miss else None

def model(spec, extra_url, force):
    dest = os.path.join(ROOT, spec['dest']); os.makedirs(os.path.dirname(dest), exist_ok=True)
    if not force and os.path.isfile(dest) and not check_model(dest, spec):
        say(f'✓ {spec["name"]} already present'); return None
    # a copy the user downloaded from the official URL themselves
    for c in [os.path.join(REPO, spec['name']), os.path.join(os.path.expanduser('~'), 'Downloads', spec['name'])]:
        if os.path.isfile(c) and not check_model(c, spec):
            shutil.copyfile(c, dest); say(f'✓ {spec["name"]} copied from {c}'); return {'source': c}
    urls = ([extra_url] if extra_url else []) + spec['urls']; err = []
    for u in urls:
        try:
            say(f'· {spec["name"]} ← {u}'); data = fetch(u, 300)
            tmp = dest + '.part'; open(tmp, 'wb').write(data)
            bad = check_model(tmp, spec)
            if bad: os.remove(tmp); raise RuntimeError(bad)
            os.replace(tmp, dest); say(f'✓ {spec["name"]} ({len(data) / 1048576:.1f} MB)'); return {'source': u}
        except Exception as e:
            err.append(f'{u}: {e}'); say(f'  ✗ {e}')
    raise SystemExit(
        f'\n无法下载手势模型 {spec["name"]}（国内网络通常无法直接访问 storage.googleapis.com）。\n'
        f'请用能访问该地址的网络，在浏览器中打开下面的官方地址下载：\n  {spec["urls"][0]}\n'
        f'然后把文件放到「下载」文件夹或仓库根目录（{REPO}），再运行一次本脚本。\n'
        f'也可以先设置代理：set HTTPS_PROXY=http://127.0.0.1:端口  再运行。')

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--force', action='store_true'); ap.add_argument('--model-url'); ap.add_argument('--registry')
    a = ap.parse_args()
    regs = ([a.registry] if a.registry else []) + DEPS['registries']
    vend = os.path.join(ROOT, 'vendor'); man_path = os.path.join(vend, 'manifest.json')
    man = json.load(open(man_path, encoding='utf-8')) if os.path.isfile(man_path) else {'packages': {}}
    for p in DEPS['packages']:
        r = package(p, regs, a.force)
        if r: man['packages'][p['name']] = r
    r = model(DEPS['model'], a.model_url or os.environ.get('XMAS_MODEL_URL'), a.force)
    m = os.path.join(ROOT, DEPS['model']['dest'])
    man['model'] = {**{k: v for k, v in man.get('model', {}).items() if k in ('source',)}, **({'source': r['source']} if r and str(r.get('source', '')).startswith('http') else {}),
                    'sha256': hashlib.sha256(open(m, 'rb').read()).hexdigest(), 'bytes': os.path.getsize(m), 'file': os.path.relpath(m, vend).replace(os.sep, '/')}
    files = {}
    for d, _, fs in os.walk(vend):
        for f in sorted(fs):
            fp = os.path.join(d, f); rel = os.path.relpath(fp, vend).replace(os.sep, '/')
            if rel != 'manifest.json': files[rel] = {'bytes': os.path.getsize(fp), 'sha256': hashlib.sha256(open(fp, 'rb').read()).hexdigest()}
    man['files'] = dict(sorted(files.items())); man.pop('updated', None)
    with open(man_path, 'w', encoding='utf-8') as f: json.dump(man, f, indent=2, ensure_ascii=False); f.write('\n')
    say(f'\n依赖准备完成 → public/vendor/manifest.json（{len(files)} 个文件）\n  model sha256 {man["model"]["sha256"]}\n请运行 npm run check 和完整测试。')

if __name__ == '__main__': main()
