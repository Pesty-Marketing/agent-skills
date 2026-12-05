# Spotted sound hits, synthesized locally and kept out of the 300-3000 Hz voice band
# (the motion-video lesson: anything under narration in that band reads as a second voice).
import json, os, sys, wave, numpy as np
if len(sys.argv) != 2: sys.exit("usage: python3 sfx_mix.py <project-dir>")
B = os.path.join(sys.argv[1], 'build')
SR = 48000
rng = np.random.default_rng(7)
def hp(x, f):  # brick-wall high-pass via FFT
    X = np.fft.rfft(x); fr = np.fft.rfftfreq(len(x), 1 / SR); X[fr < f] = 0; return np.fft.irfft(X, len(x))
def env(n, a, d):  # attack/decay envelope
    t = np.arange(n) / SR; return np.minimum(1, t / max(a, 1e-4)) * np.exp(-np.maximum(0, t - a) / d)
def whoosh():
    n = int(0.42 * SR); t = np.arange(n) / n
    x = hp(rng.standard_normal(n), 3500) * np.sin(np.pi * t) ** 2
    return 0.10 * x / np.abs(x).max()
def pop():
    n = int(0.06 * SR); t = np.arange(n) / SR; f = 6500 - 30000 * t
    return 0.16 * np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.002, 0.015)
def click(f=5000, dur=0.012, amp=0.22):
    n = int(dur * SR); return amp * hp(rng.standard_normal(n), f) * env(n, 0.0005, dur / 4)
def stamp():
    n = int(0.25 * SR); t = np.arange(n) / SR
    thump = 0.45 * np.sin(2 * np.pi * 70 * t) * env(n, 0.003, 0.06)   # below the voice band
    out = thump.copy(); c = click(4500, 0.03, 0.3); out[:len(c)] += c; return out
def ticks():
    out = np.zeros(int(1.15 * SR))
    for k in range(20):
        c = click(4200, 0.004, 0.12 * (1 - k / 26)); i = int(k * 0.055 * SR); out[i:i + len(c)] += c
    return out
def ding():
    n = int(0.6 * SR); t = np.arange(n) / SR
    return 0.08 * (np.sin(2 * np.pi * 4186 * t) + 0.5 * np.sin(2 * np.pi * 5274 * t)) * env(n, 0.003, 0.18)
def dclick():
    out = np.zeros(int(0.09 * SR)); a = click(); out[:len(a)] += a; b = click(5500, 0.01, 0.16); out[int(0.06 * SR):int(0.06 * SR) + len(b)] += b; return out
GEN = {'whoosh': whoosh, 'pop': pop, 'stamp': stamp, 'ticks': ticks, 'ding': ding, 'click': dclick}
w = wave.open(os.path.join(B, "voice.wav")); assert w.getframerate() == SR and w.getnchannels() == 1, (w.getframerate(), w.getnchannels())
voice = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float64) / 32768
total = len(voice) + int(6.2 * SR)   # build.py END_CARD + a little
mix = np.zeros(total); mix[:len(voice)] = voice
for kind, t, *_ in json.load(open(os.path.join(B, 'sfx.json'))):
    s = GEN[kind](); i = int(t * SR)
    if i < 0 or i >= total: continue
    seg = s[:total - i]; mix[i:i + len(seg)] += seg
peak = np.abs(mix).max(); print(f'peak {peak:.3f}, {len(json.load(open(os.path.join(B, "sfx.json"))))} hits')
if peak > 0.98: mix *= 0.98 / peak
out = wave.open(os.path.join(B, 'voiceover.wav'), 'wb'); out.setnchannels(1); out.setsampwidth(2); out.setframerate(SR)
out.writeframes((mix * 32767).astype(np.int16).tobytes()); out.close()
