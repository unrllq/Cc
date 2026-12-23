#!/usr/bin/env python3
"""Лизи / Адриана одной командой: движок, голос с интонациями и рендер (кто именно — по имени папки скилла).
  make.py script.txt -o out.mp4 [--stills | --shotcheck] [--draft] [--workers 2] [--set k=v]
Ставит и обновляет движок (ветка с тем же именем), сам озвучивает текст её голосом (кэш: один текст озвучивается один раз).
Свои движения и захват лица Адрианы (--arkit, --lips rhubarb) идут через скилл studio, если он установлен.
Опции голоса в сценарии: @lang: de · @voice_speed: 1.1 · @voice_seed: 7 · @voice: piper (быстрый черновик) · @voice: /путь/файл.mp3 (своя запись)"""
import glob, hashlib, os, re, subprocess, sys

HERE = os.path.dirname(os.path.realpath(__file__))
H = os.path.expanduser
WHO = os.path.basename(HERE)
KIT, OV, CACHE = H(f'~/{WHO}-kit'), H('~/ov/bin/python'), H(f'~/.cache/{WHO}/speech')
VOICE_OPTS = ('lang', 'voice', 'voice_speed', 'voice_seed')
run = lambda *c, **k: subprocess.run(c, check=True, **k)
log = lambda *x: print(f'[{WHO}]', *x, flush=True)


def ensure_kit():
    if not os.path.exists(f'{KIT}/{WHO}.py'):
        log('ставлю движок')
        run('git', 'clone', '-q', '--depth', '1', '--branch', WHO, 'https://github.com/unrllq/cc', KIT)
        run(sys.executable, f'{KIT}/{WHO}.py', 'setup')
    else:                                                        # offline or local edits → just keep what is there
        subprocess.run(['git', '-C', KIT, 'pull', '-q', '--ff-only'], stderr=subprocess.DEVNULL, timeout=120)
        if WHO == 'lizie' and not os.path.isdir(H('~/.cache/lizie/three')):
            run(sys.executable, f'{KIT}/{WHO}.py', 'setup')


def ensure_ov():
    if subprocess.run([OV, '-c', 'import omnivoice, soundfile'], capture_output=True).returncode if os.path.exists(OV) else 1:
        log('ставлю голос (~2 мин, один раз)')
        run(sys.executable, '-m', 'venv', H('~/ov'))
        run(OV, '-m', 'pip', 'install', '-q', 'torch', 'torchaudio', '--index-url', 'https://download.pytorch.org/whl/cpu')
        run(OV, '-m', 'pip', 'install', '-q', 'omnivoice==0.2.1', 'soundfile', 'librosa')


def speak(body, o):
    args = ['--voice', WHO] + (['--lang', o['lang']] if o.get('lang') else []) + (['--speed', o['voice_speed']] if o.get('voice_speed') else []) + (['--seed', o['voice_seed']] if o.get('voice_seed') else [])
    spoken = re.sub(r'\[(?!(?:normal|slow|fast|angry|excited|soft|whisper)\])[^\]]*\]|\+', '', body)      # camera / face tags do not change the voice
    out = f'{CACHE}/{hashlib.md5((" ".join(spoken.split()) + repr(args)).encode()).hexdigest()[:16]}.mp3'
    if not os.path.exists(out):
        ensure_ov()
        os.makedirs(CACHE, exist_ok=True)
        log('озвучиваю (~8 с на секунду речи)')
        txt = out[:-4] + '.txt'
        open(txt, 'w', encoding='utf-8').write(body)
        run(OV, '-I', HERE + '/voice/clone.py', *args, '--text-file', txt, '--out', out[:-4] + '.tmp.mp3', env={**os.environ, 'HF_HUB_DISABLE_XET': '1'})
        os.replace(out[:-4] + '.tmp.mp3', out)
    return out


def studio():
    """the studio skill next to this one, when Adriana needs it (own moves, captured face, Rhubarb lips)"""
    up = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
    return next(iter(glob.glob(up + '/studio/skills/studio/studio.py') + glob.glob(H('~/.claude/plugins/**/studio/skills/studio/studio.py'), recursive=True)), None)


def main():
    if len(sys.argv) < 2 or sys.argv[1] in ('-h', '--help'):
        sys.exit(__doc__)
    src, rest = os.path.abspath(sys.argv[1]), sys.argv[2:]
    if '-o' not in rest and '--out' not in rest:
        rest += ['-o', os.path.splitext(src)[0] + '.mp4']
    ensure_kit()
    head, body, o = [], [], {}
    for l in open(src, encoding='utf-8').read().splitlines():
        m = re.match(r'\s*@(\w+)\s*:\s*(.*?)\s*(?:#(?![0-9a-fA-F]{3}).*)?$', l)
        if m and m[1] in VOICE_OPTS:
            o[m[1]] = m[2].strip()
        else:
            (head if l.lstrip().startswith('@') else body).append(l)
    v = o.get('voice', '')
    if WHO == 'adriana' and 'voice_speed' not in o:                 # her scripts use @speed for the voice
        o['voice_speed'] = next((l.split(':')[1].split('#')[0].strip() for l in head if l.strip().startswith('@speed')), '')
    if v in ('', WHO):
        v = speak('\n'.join(body), o)
    if v != 'piper':
        head.insert(0, '@voice: ' + os.path.abspath(H(v)))
    tmp = os.path.join(os.path.dirname(src), '.' + os.path.basename(src))      # next to the source, so relative paths keep working
    open(tmp, 'w', encoding='utf-8').write('\n'.join(head + body) + '\n')
    try:
        extra, st = '--arkit' in rest or '--lips' in rest, studio()
        if st and WHO == 'adriana' and (extra or glob.glob(os.path.dirname(st) + '/moves/*.json')):
            run(sys.executable, st, 'make', WHO, tmp, *[x for x in rest])
        elif extra:
            sys.exit('--arkit и --lips работают через скилл studio (только Адриана)')
        else:
            run(sys.executable, f'{KIT}/{WHO}.py', 'make', tmp, *rest)
    finally:
        os.remove(tmp)


if __name__ == '__main__':
    main()
