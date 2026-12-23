# Звук GOCRAZY

Три слоя → один мастер `cache/mix.wav` (−14 LUFS, пик −1,2 dB), собирается сам при `render`.

| Слой | Задача | Откуда |
|---|---|---|
| Голос | Смысл и ритм, всегда сверху | `voice` (zlata) |
| Музыка | Настроение и темп эпизода, под голосом приглушается на 65 % | `music` (ACE-Step 1.5, плагин music-gen) |
| SFX | Вес каждому появлению, переходы слышно | `tools/sfx.py`, синтез, 24 звука |

## Музыка
```
python3 gocrazy.py music JOB --mood investigation [--bpm 95] [--seed 7] [--prompt "..."] [--gain -17]
```
- Длина = длина ролика + 2 с (до 600 с; короче — зацикливается).
- `timeline.json`: `"music": {"src": "music.wav", "gain": -17, "duck": 0.65, "fadeIn": 1.5, "fadeOut": 2.5}`.
- Несколько треков по главам — списком: `"music": [{"src": "m1.wav", "at": 0, "until": "w:300"}, {"src": "m2.wav", "at": "w:300"}]`. Второй трек: `music JOB --mood money --name m2.wav --dur 120`.
- Настроения: `investigation` (расследование), `tension` (саспенс), `money` (трэп, деньги), `hype` (фонк), `luxury` (хаус), `chill` (лоуфай), `epic` (трейлер), `funny` (комедия).
- В `--prompt` только жанр, инструменты, настроение, темп. Имена артистов и чужие треки не писать.

## SFX
`gocrazy.py sfx list`:
horn horn_short whoosh whoosh_fast swipe zoom hit boom sub_drop thud riser reverse tape_stop click tick pop typing counter coin cash ding notify printer card shutter glitch

Авто (по умолчанию `"sfx": "auto"`):
| Модуль | Звук |
|---|---|
| blocks | whoosh перед `mid` |
| pixels | glitch |
| square, panel, browser | swipe; browser `clickAt` → click |
| zoom | zoom |
| aperture | shutter + reverse |
| iris | whoosh_fast |
| deal, spread, card | card (deal — три раздачи) |
| ring | whoosh |
| printer | printer |
| coin | coin |
| counter | counter |
| dots | typing |
| toast | notify |
| pill | pop |
| kinetic | thud только на `giant` / `block` / size ≥ 240 |
| prop3d | pop → pop, drop/fall → thud, fly → whoosh_fast, spin → whoosh |

Ручное:
- на весь ролик: `"sfx": [{"at": "w:57", "s": "hit", "gain": -4}, {"at": "w:80-2", "s": "riser"}]` — добавляется к авто; `[{"auto": false}, …]` — только ручные; `"sfx": "off"` — без SFX;
- на слой: `"sfx": false` (молчит), `"sfx": "boom"` (заменить), `"sfx": [{"s": "cash", "at": "w:12"}]`.

Правила:
- `hit` / `boom` / `sub_drop` — 1–3 раза на ролик, на самые сильные панчи и открытие глав.
- `riser` ставь за 2 с до панча (`"at": "w:N-2"`), под ним — `hit` на слово.
- Под шёпот и серьёзные моменты — меньше звуков и `"duck": 0.8`.
