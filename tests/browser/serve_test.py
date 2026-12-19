"""TEST ONLY · local server for the browser test suites (tests/browser/*.py).
Serves dist/ with the null-render three.js stand-in and the fake MediaPipe runtime in place of vendor/.
Fault injection: GET /__ctl?model=404&worker=404|broken&bundle=404&delay=ms&music=404&musicdelay=ms  (reset with /__ctl)
  worker=broken fails only the Worker construction (Sec-Fetch-Dest: worker), so the main-thread fallback still loads.
Real dependencies: XT_VENDOR=<real vendor dir>  plus  XT_THREE=real (real three.js) and/or XT_MP=real (real MediaPipe
runtime + model). Without them the TEST-ONLY stand-ins are served."""
import http.server, socketserver, sys, os, time, urllib.parse, threading
DIST, TESTS = sys.argv[1], os.path.dirname(os.path.abspath(__file__))
VENDOR = os.environ.get('XT_VENDOR'); REAL3 = VENDOR and os.environ.get('XT_THREE') == 'real'; REALMP = VENDOR and os.environ.get('XT_MP') == 'real'
CTL = {}
REQLOG = []
MAP = {
  '/vendor/three/0.182.0/build/three.module.js': f'{TESTS}/stubs/three.module.js',
  '/vendor/three/0.182.0/build/three.module.min.js': f'{TESTS}/stubs/three.module.js',
  '/vendor/mediapipe/tasks-vision/1.3.0/vision_bundle.mjs': f'{TESTS}/stubs/fake_vision_bundle.mjs',
  '/vendor/mediapipe/tasks-vision/1.3.0/synth-hand.js': f'{TESTS}/../fixtures/synth-hand.js',
}
for n in ['EffectComposer', 'RenderPass', 'UnrealBloomPass', 'OutputPass']:
    MAP[f'/vendor/three/0.182.0/examples/jsm/postprocessing/{n}.js'] = f'{TESTS}/stubs/{n}.js'
if REAL3: MAP = {k: v for k, v in MAP.items() if '/three/' not in k}
if REALMP: MAP = {k: v for k, v in MAP.items() if '/mediapipe/' not in k}
MIME = {'.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html; charset=utf-8', '.wasm': 'application/wasm', '.json': 'application/json', '.task': 'application/octet-stream', '.mp3': 'audio/mpeg'}
class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def send(self, code, body=b'', ctype='text/plain'):
        self.send_response(code); self.send_header('Content-Type', ctype); self.send_header('Content-Length', str(len(body))); self.send_header('Cache-Control', 'no-store'); self.end_headers(); self.wfile.write(body)
    def do_GET(self):
        u = urllib.parse.urlparse(self.path); p = urllib.parse.unquote(u.path)
        if p == '/__reqlog':
            import json; body = json.dumps(REQLOG).encode(); REQLOG.clear(); return self.send(200, body, 'application/json')
        if p == '/__ctl':
            CTL.clear(); CTL.update({k: v[0] for k, v in urllib.parse.parse_qs(u.query).items()}); return self.send(200, b'ok')
        if CTL.get('delay') and p.endswith('vision_bundle.mjs'): time.sleep(int(CTL['delay']) / 1000)
        if (CTL.get('model') == '404' and p.endswith('.task')) or (CTL.get('worker') == '404' and p.endswith('gesture-worker.js')) or (CTL.get('bundle') == '404' and p.endswith('vision_bundle.mjs')):
            return self.send(404, b'missing')
        # Stage 4.0 · music faults: music=404 fails every track; musicdelay=ms holds each track response back
        if p.startswith('/music/'):
            if CTL.get('music') == '404': REQLOG.append(p); return self.send(404, b'missing')
            if CTL.get('musicdelay'): time.sleep(int(CTL['musicdelay']) / 1000)
        if CTL.get('worker') == 'broken' and p.endswith('gesture-worker.js') and self.headers.get('Sec-Fetch-Dest') == 'worker':
            return self.send(404, b'missing')
        if p.endswith('hand_landmarker.task') and not REALMP: return self.send(200, b'\0' * 4096, 'application/octet-stream')
        # Never place diagnostic HTML in either release artifact.
        if p in ('/', '/index.html') and os.environ.get('XT_PROBES') and urllib.parse.parse_qs(u.query).get('dev') == ['1']:
            f = os.path.join(os.environ['XT_PROBES'], os.path.basename(DIST) + '-probe.html')
        elif p.startswith('/_assets/') and os.environ.get('XT_ASSETS'): f = os.path.join(os.environ['XT_ASSETS'], p[len('/_assets/'):])
        elif p.startswith('/_src/'): f = os.path.join(TESTS, '..', '..', 'src', p[len('/_src/'):])
        elif p.startswith('/_tests/'): f = os.path.join(TESTS, p[len('/_tests/'):])
        else: f = MAP.get(p) or (os.path.join(VENDOR, p[len('/vendor/'):]) if VENDOR and p.startswith('/vendor/') else os.path.join(DIST, p.lstrip('/')))
        REQLOG.append(p)
        if not os.path.isfile(f): return self.send(404, b'missing')
        self.send(200, open(f, 'rb').read(), MIME.get(os.path.splitext(f)[1], 'application/octet-stream'))
class S(socketserver.ThreadingMixIn, http.server.HTTPServer): daemon_threads = True; allow_reuse_address = True
port = int(sys.argv[2]) if len(sys.argv) > 2 else 8790
print('serving', DIST, 'on', port, flush=True); S(('127.0.0.1', port), H).serve_forever()
