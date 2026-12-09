"""Prepare the background-music files for the web (needs ffmpeg + ffprobe with libmp3lame).  [Stage 4.0 pipeline]

For each original (never modified; keep the originals outside the repository):
  1. audio track only — cover art / video streams and all tags dropped
  2. trailing silence trimmed to ~1.2 s, so the single-track loop has a short breath instead of a long gap
     (the music itself — tempo, pitch, notes, arrangement — is untouched; no time-stretch, no EQ)
  3. one linear gain per track to a common integrated loudness (EBU R128), so switching songs keeps the same level;
     a transparent true-peak limiter (-1.5 dBFS) only touches the few transients that the gain would push over
  4. MP3, LAME VBR quality 2 (~190 kb/s), 44.1 kHz stereo — plays in every browser
Usage: python tools/assets/prepare_audio.py <folder with the original files>
  public tracks  -> public/music/<id>.mp3 (committed)
  local-only one -> music-local/<id>.mp3  (git-ignored; see CREDITS.md)
The originals are not part of the repository; their sha256 sums are in tools/assets/audio-originals.sha256."""
import json, os, re, subprocess, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
if len(sys.argv) < 2: sys.exit(__doc__)
SRC = sys.argv[1]
PUBLIC = {'we-wish-you', 'silent-night', 'original'}            # must agree with src/audio/tracks.json
out_dir = lambda tid: os.path.join(ROOT, 'public', 'music') if tid in PUBLIC else os.path.join(ROOT, 'music-local')
TARGET_I = -18.0          # LUFS, integrated
TAIL_KEEP = 1.2           # s of near-silence kept after the music ends
TRACKS = [  # id, source file, title, artist
    ('we-wish-you', 'We_Wish_you_a_Merry_Christmas_Kevin_MacLeod__ISRC_USUAN1100369.oga', 'We Wish You a Merry Christmas', 'Kevin MacLeod'),
    ('silent-night', 'Silent_Night_ISRC_USUAN1100075.mp3', 'Silent Night', 'Kevin MacLeod'),
    ('original', 'bgm.mp3', 'Christmas Tree V1 background music', ''),
]

def run(args):
    return subprocess.run(args, capture_output=True, text=True, check=True)

def measure(path, extra=''):
    """integrated loudness, true peak, duration, and where the trailing silence starts"""
    af = (extra + ',' if extra else '') + 'loudnorm=print_format=json,silencedetect=n=-55dB:d=0.25'
    err = run(['ffmpeg', '-hide_banner', '-nostats', '-i', path, '-map', '0:a', '-af', af, '-f', 'null', '-']).stderr
    j = json.loads(err[err.rindex('{'):err.rindex('}') + 1])
    dur = float(run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', path]).stdout)
    starts = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', err)]
    ends = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', err)]
    tail = starts[-1] if starts and (len(ends) < len(starts) or ends[-1] >= dur - 0.05) else dur
    return {'I': float(j['input_i']), 'TP': float(j['input_tp']), 'LRA': float(j['input_lra']), 'dur': dur, 'tail': tail}

def main():
    report = []
    for tid, fn, title, artist in TRACKS:
        src = os.path.join(SRC, fn); m = measure(src)
        end = min(m['dur'], m['tail'] + TAIL_KEEP); gain = TARGET_I - m['I']
        os.makedirs(out_dir(tid), exist_ok=True); out = os.path.join(out_dir(tid), tid + '.mp3')
        for _ in range(2):   # second pass corrects the small loudness shift of the limiter and the encoder
            af = (f'atrim=0:{end:.3f},afade=t=out:st={end - 0.3:.3f}:d=0.3,volume={gain:.2f}dB,'
                  'alimiter=limit=0.841:attack=5:release=50:level=disabled')
            cmd = ['ffmpeg', '-y', '-hide_banner', '-v', 'error', '-i', src, '-map', '0:a:0', '-map_metadata', '-1', '-vn',
                   '-af', af, '-ar', '44100', '-ac', '2', '-c:a', 'libmp3lame', '-q:a', '2', '-id3v2_version', '3',
                   '-metadata', f'title={title}']
            if artist: cmd += ['-metadata', f'artist={artist}']
            run(cmd + [out]); r = measure(out)
            if abs(r['I'] - TARGET_I) < 0.3: break
            gain += TARGET_I - r['I']
        report.append({'id': tid, 'source': fn, 'source_I': m['I'], 'source_TP': m['TP'], 'source_dur': round(m['dur'], 2),
                       'trimmed_tail_s': round(m['dur'] - end, 2), 'gain_dB': round(gain, 2), 'out_I': r['I'], 'out_TP': r['TP'],
                       'out_dur': round(r['dur'], 2), 'bytes': os.path.getsize(out)})
        print(json.dumps(report[-1], ensure_ascii=False), flush=True)
    json.dump(report, open(os.path.join(SRC, 'music_report.json'), 'w'), indent=1)

if __name__ == '__main__':
    main()
