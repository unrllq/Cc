#!/usr/bin/env python3
"""Placeholder soundtrack (synth): 128 BPM bed + impacts/blips/whooshes on the film's beats, optional voice.

  python3 audio.py spec.json out.wav
spec = {"frames": 648,                      # timeline length @24fps
        "voice": ["c1.wav","c2.wav"],        # optional: clips back to back, cut to "voice_frames"
        "voice_frames": [361,313],
        "bed": 0.9,  "duck": 0.22,           # bed gain; gain under voice (bed opens after "open_at")
        "open_at": 598,
        "impacts": [22,27,33,40], "blips": [[2,1800],[4,2000]], "ticks": [[66,152,3]],   # ticks: start,end,step
        "whooshes": [60,168,264], "snap": 314, "riser": [0,60]}
Always tell the user it is a placeholder.
"""
import sys, json, wave, numpy as np
spec = json.load(open(sys.argv[1])); SR = 48000; F = lambda fr: fr/24
N = int(F(spec['frames'])*SR) + 1; rng = np.random.default_rng(3)
mix = np.zeros((N, 2)); bed = np.zeros(N); fx = np.zeros(N)
def env(n, a, d): t = np.arange(n)/SR; return np.minimum(1, t/a)*np.exp(-t/d)
def add(buf, s, t, g=1.0):
    i = int(t*SR); j = min(N, i+len(s))
    if 0 <= i < N: buf[i:j] += s[:j-i]*g
def kick(): n=int(.45*SR); t=np.arange(n)/SR; return np.sin(2*np.pi*np.cumsum(45+120*np.exp(-t*30))/SR)*env(n,.001,.16)
def hat(d=.03): n=int(.12*SR); return np.diff(np.r_[0, rng.standard_normal(n)])*env(n,.0005,d)*.35
def bass(f, d):
    n=int(d*SR); t=np.arange(n)/SR; s=2*((f*t)%1)-1; y=np.zeros(n); v=0
    for i in range(n): v+=.06*(s[i]-v); y[i]=v
    return y*env(n,.005,d*.6)*.5
def impact(): n=int(.9*SR); t=np.arange(n)/SR; return (np.sin(2*np.pi*np.cumsum(38+90*np.exp(-t*18))/SR)*env(n,.001,.35)+rng.standard_normal(n)*env(n,.001,.06)*.6)*.9
def blip(f, d=.03, sq=True): n=int(d*3*SR); t=np.arange(n)/SR; s=np.sin(2*np.pi*f*t); return (np.sign(s) if sq else s)*env(n,.001,d)*.25
def whoosh(d=.45):
    n=int(d*SR); x=rng.standard_normal(n); o=np.zeros(n); y=0
    for i in range(n): a=.02+.5*(i/n)**2; y+=a*(x[i]-y); o[i]=y
    return o*np.sin(np.pi*np.linspace(0,1,n))**2*1.6
beat = 60/128; k = 0
while k*beat < N/SR - .5:
    t = k*beat; add(bed, kick(), t, .95); add(bed, hat(), t+beat/2, .8)
    if k % 2 == 0: add(bed, bass([41.2,41.2,49,36.7][(k//8)%4], beat*.9), t+beat/2)
    k += 1
for fr in spec.get('impacts', []): add(fx, impact(), F(fr), .6)
for fr, hz in spec.get('blips', []): add(fx, blip(hz, .02), F(fr), .6)
for a0, a1, st in spec.get('ticks', []):
    for fr in range(a0, a1, st): add(fx, blip(300+150*((fr//st)%5), .02), F(fr), .3)
for fr in spec.get('whooshes', []): add(fx, whoosh(), F(fr)-.38, .45)
if 'snap' in spec: add(fx, impact(), F(spec['snap']), 1.0); add(fx, blip(2500, .01), F(spec['snap']), 1.2)
if 'riser' in spec:
    a0, a1 = spec['riser']; n = int(F(a1-a0)*SR); t = np.arange(n)/SR; T = n/SR
    add(fx, np.sin(2*np.pi*np.cumsum(200+700*(t/T)**2)/SR)*(t/T)**2*.12, F(a0))
g = np.full(N, spec.get('bed', .9))
if spec.get('voice'):
    vs = []
    for p, fr in zip(spec['voice'], spec['voice_frames']):
        w = wave.open(p); x = np.frombuffer(w.readframes(w.getnframes()), np.int16).reshape(-1, w.getnchannels()).astype(float)/32768
        if x.shape[1] == 1: x = np.repeat(x, 2, 1)
        n = int(round(F(fr)*SR)); x = x[:n] if len(x) >= n else np.vstack([x, np.zeros((n-len(x), 2))])
        f = int(.02*SR); x[:f] *= np.linspace(0,1,f)[:,None]; x[-f:] *= np.linspace(1,0,f)[:,None]; vs.append(x)
    v = np.vstack(vs); v = v[:N] if len(v) >= N else np.vstack([v, np.zeros((N-len(v), 2))]); mix += v
    g[:] = spec.get('duck', .22); o = int(F(spec.get('open_at', spec['frames']))*SR)
    if o < N: g[o:] = np.linspace(spec.get('duck', .22), .75, N-o)
mix += (bed*g + fx)[:, None]
mix = np.tanh(mix); n = int(.4*SR); mix[-n:] *= np.linspace(1, 0, n)[:, None]
w = wave.open(sys.argv[2], 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
w.writeframes((np.clip(mix*.9, -1, 1)*32767).astype(np.int16).tobytes()); w.close(); print(sys.argv[2], N/SR, 's')
