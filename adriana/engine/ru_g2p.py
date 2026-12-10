"""Russian grapheme-to-phoneme in espeak-ng 'ru' style for Piper voices.
Stress: put '+' before the stressed vowel (мен+я). Unmarked single-vowel words are stressed automatically.
Unmarked multi-vowel words get no stress mark (sounds flatter) — so ALWAYS mark stress in scripts."""
import re

VOW = 'аеёиоуыэюя'
SOFTV = 'еёиюяь'
C = {'б': 'b', 'в': 'v', 'г': 'ɡ', 'д': 'd', 'ж': 'ʐ', 'з': 'z', 'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'п': 'p',
     'р': 'r', 'с': 's', 'т': 't', 'ф': 'f', 'х': 'x', 'ц': 'ts', 'ч': 'tɕ', 'ш': 'ʂ', 'щ': 'ɕː', 'й': 'j'}
DEV = {'b': 'p', 'v': 'f', 'ɡ': 'k', 'd': 't', 'ʐ': 'ʂ', 'z': 's'}
VOICELESS = set('p f k t ʂ s ts tɕ x ɕː'.split())
HARD = set('жшц')
ALWAYS_SOFT = set('чщй')
LAT = {'a': 'а', 'b': 'б', 'c': 'к', 'd': 'д', 'e': 'е', 'f': 'ф', 'g': 'г', 'h': 'х', 'i': 'и', 'j': 'дж', 'k': 'к', 'l': 'л',
       'm': 'м', 'n': 'н', 'o': 'о', 'p': 'п', 'q': 'к', 'r': 'р', 's': 'с', 't': 'т', 'u': 'у', 'v': 'в', 'w': 'в', 'x': 'кс',
       'y': 'й', 'z': 'з'}
NUM = {'0': 'ноль', '1': 'од+ин', '2': 'дв+а', '3': 'тр+и', '4': 'чет+ыре', '5': 'п+ять', '6': 'ш+есть', '7': 'с+емь',
       '8': 'в+осемь', '9': 'д+евять', '10': 'д+есять', '20': 'дв+адцать', '100': 'ст+о', '1000': 'т+ысяча'}


def normalize(text):
    t = text.replace('́', '')  # combining acute -> ignore (use + instead)
    t = re.sub(r'\b\d+\b', lambda m: NUM.get(m.group(0), ' '.join(NUM.get(d, d) for d in m.group(0))), t)
    t = ''.join(LAT.get(ch, LAT.get(ch.lower(), ch)) if ch.isascii() and ch.isalpha() else ch for ch in t)
    return t


def word(w):
    w = w.lower()
    stress = None
    if '+' in w:
        i = w.index('+')
        stress = sum(1 for ch in w[:i] if ch in VOW)
        w = w.replace('+', '')
    if len(w) > 3 and re.search(r'(ого|его)$', w) and w not in ('много', 'строго', 'дорого', 'итого', 'убого', 'полого'):
        w = w[:-2] + 'во'
    w = w.replace('ться', 'ца').replace('тся', 'ца')
    if w == 'что':
        w = 'што'
    if w == 'чтобы':
        w = 'штобы'
    nv = sum(1 for ch in w if ch in VOW)
    if stress is None and nv == 1:
        stress = 0
    out = []
    vi = 0
    prev = None
    for i, ch in enumerate(w):
        nx = w[i + 1] if i + 1 < len(w) else ''
        if ch in C:
            p = C[ch]
            if nx and nx in SOFTV and ch not in HARD and ch not in ALWAYS_SOFT:
                p += 'ʲ'
            out.append(['C', p])
            prev = 'C'
        elif ch in VOW:
            soft_prev = bool(out) and out[-1][0] == 'C' and ('ʲ' in out[-1][1] or out[-1][1] in ('tɕ', 'ɕː', 'j'))
            iot = ch in 'еёюя' and (prev is None or prev == 'V' or prev == 'SIGN')
            s = vi == stress
            pre = stress is not None and vi == stress - 1
            base = {'а': 'a', 'я': 'a', 'о': 'o', 'ё': 'o', 'у': 'u', 'ю': 'u', 'ы': 'ɨ', 'и': 'i', 'э': 'ɛ', 'е': 'e'}[ch]
            if ch == 'ё' and stress is None:
                s = True
            if not s:
                if base in ('a', 'o'):
                    if soft_prev or (ch == 'я' and not iot):
                        base = 'ɪ'
                    else:
                        base = 'ɐ' if (pre or vi == 0) else 'ə'
                elif base in ('e', 'i'):
                    base = 'ɪ'
                elif base == 'u':
                    base = 'ʊ'
            if iot:
                out.append(['C', 'j'])
            out.append(['V', ('ˈ' if s and nv > 1 else '') + base])
            vi += 1
            prev = 'V'
        elif ch in 'ьъ':
            prev = 'SIGN'
    for k in range(len(out) - 1, -1, -1):
        if out[k][0] != 'C':
            continue
        core = out[k][1].replace('ʲ', '')
        soft = 'ʲ' if 'ʲ' in out[k][1] else ''
        nxt = out[k + 1] if k + 1 < len(out) else None
        if core in DEV and (nxt is None or (nxt[0] == 'C' and nxt[1].replace('ʲ', '') in VOICELESS)):
            out[k][1] = DEV[core] + soft
    return ''.join(o[1] for o in out)


def g2p(text):
    """returns (phoneme string, list of (word, phonemes))"""
    text = normalize(text)
    toks = re.findall(r"[а-яё+]+|[,.!?;:—…-]", text.lower())
    res = ''
    words = []
    for t in toks:
        if re.match(r'[а-яё+]', t):
            ph = word(t)
            words.append((t, ph))
            res += (' ' if res and not res.endswith(' ') else '') + ph
        else:
            t = {'—': ',', '-': ',', ':': ',', ';': ',', '…': '.'}.get(t, t)
            res = res.rstrip() + t + ' '
    return res.strip(), words
