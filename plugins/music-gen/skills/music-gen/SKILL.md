---
name: music-gen
description: "Генерация музыки и песен через ACE-Step 1.5 (локально, на CPU): трек по описанию стиля, с вокалом по тексту или инструментал. Для саундтреков к видео, лаунч-фильмам, рилсам, Лизи, MENTALE PIRANHA."
---

# music-gen — ACE-Step 1.5

Open-source модель музыки (github.com/ace-step/ACE-Step-1.5, MIT). Работает в облачном воркспейсе на CPU: DiT `acestep-v15-turbo` в bfloat16, без LM-планировщика (он не влезает в 7 ГБ RAM). Никаких API и кредитов.

## Установка (раз за сессию, ~3 мин)
```bash
MG=$(dirname "$(dirname "$(find / -path '*/music-gen/scripts/gen.py' -not -path '/proc/*' 2>/dev/null | head -1)")")
bash $MG/scripts/setup.sh
```
Ставит venv `~/ace` (Python 3.12, CPU torch) и репо `~/ace-step`, патчит загрузку весов на CPU в bf16 (без патча fp32 = 10 ГБ → OOM). Модели (~6 ГБ: turbo DiT, VAE, Qwen3-Embedding) скачиваются сами при первой генерации в `~/ace-step/checkpoints`. Если там появится `acestep-5Hz-lm-*` — удали, не нужен.

## Запуск
```bash
# инструментал
~/ace/bin/python -I $MG/scripts/gen.py --prompt "dark techno, hard kick, industrial synth, hypnotic" --duration 30 --out track.mp3
# песня с вокалом
~/ace/bin/python -I $MG/scripts/gen.py --prompt "dark synthpop, female vocal, punchy drums, 80s synths" --lyrics-file lyrics.txt --lang en --duration 60 --out song.mp3
```
- `--prompt` — стиль: жанр, инструменты, вокал (male/female vocal), настроение, темп. Лучше на английском, тегами через запятую.
- `--lyrics-file` / `--lyrics` — текст с секциями `[Verse]`, `[Chorus]`, `[Bridge]`, `[Outro]`. Без текста = инструментал. Текст пишешь сам, если Сергей дал только тему.
- `--lang` — язык вокала: en, ru, de, uk, ja… (en звучит лучше всего).
- `--duration` 10–600 с; `--bpm 128`, `--key "A minor"` — опционально; `--seed N` — повторить/варьировать; `--out` .mp3/.wav/.flac.
- **Скорость на CPU:** ~3 с генерации на 1 с музыки + ~25 с загрузка. 30 с ≈ 2 мин, 2 мин трек ≈ 7 мин → всё длиннее 30 с запускай в фоне (`run_in_background`). Не запускай две генерации параллельно — не хватит памяти.
- Нужно несколько вариантов — гоняй последовательно с разными `--seed`.

## Связка с видео
- Подложка под войсовер (voice-clone / Лизи): инструментал нужной длины, потом `ffmpeg ... -filter_complex "[1]volume=0.18[m];[0][m]amix=inputs=2:duration=first"` и `loudnorm=I=-14`.
- Лаунч-фильмы, шоурилы: длина = длина ролика, `--bpm` под монтаж (120–128 удобно резать по битам).

## Чего не делать
Не копируй чужие песни: не вставляй чужие тексты и не пиши в prompt имена артистов «в стиле X» — описывай жанр и звук.
