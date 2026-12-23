---
name: studio
description: UNRL STUDIO — новые движки для роликов Сергея. Адриана и Лизи в Blender (кино-свет, кожа, волосы, неоновая сцена) или в Godot (быстро, общие анимации с игрой); GoCrazy с GSAP, Lottie и Rive; графики и цифры в Manim; схемы в Motion Canvas; мокап с обычного видео; импорт FBX/BVH из Mixamo, Rokoko, DeepMotion, Move AI, Cascadeur; липсинк Rhubarb; лицо из Audio2Face / Live Link Face / MetaHuman. Использовать, когда Сергей просит Адриану или Лизи «в блендере», «в годо», «покрасивее», «в максимальном качестве», даёт видео с танцем/движением и хочет перенести на девушку, кидает FBX/BVH, просит график, схему, моушн-текст, морфинг, Lottie/Rive, библиотеку движений для игры, .blend или FBX.
---

# UNRL STUDIO

Одна команда: `python3 <папка скилла>/studio.py …` (ниже `studio.py`). Сценарии, теги, голоса и субтитры остаются прежними: см. скиллы `adriana`, `lizie`, `gocrazy`. Меняется то, чем рисуется картинка.

## Подготовка
`studio.py setup` ставит js, Blender, Godot и Rhubarb. Остальное ставится само при первом вызове (`manim`, `mc`, `mocap`), всё лежит в `~/studio`. `studio.py doctor` показывает, что стоит. Киты Адрианы и Лизи клонируются из веток `adriana` / `lizie`; нет доступа → `mcp__claude-code-remote__add_repo` (owner `unrllq`, repo `cc`, access `read`).

## Что чем делать
| Просьба | Команда |
|---|---|
| Адриана / Лизи, лучшая картинка | `studio.py make adriana s.txt -o out.mp4` |
| То же, быстро | добавить `--engine godot` |
| Как раньше (three.js), локации Лизи `@scene` | `--engine three` |
| Видео с человеком → движение Адрианы | `studio.py mocap video.mp4 --name moy_tanec --start 2 --dur 8` |
| FBX/BVH/GLB с анимацией → движение Адрианы | `studio.py import-anim file.fbx --name udar` |
| Все движения одним GLB (игра на Godot, Blender) | `studio.py moves -o moves.glb` |
| Ролик GoCrazy | `studio.py gocrazy <те же команды: voice, prep, stills, render…>` |
| График, столбцы, счётчик, формула | `DATA=d.json studio.py manim -qh manim/unrl.py Bars` (Graph, Count, Formula) |
| Схема, объяснялка | `studio.py mc scene.tsx -o out.mp4`, образец `motion-canvas/src/scene.tsx` |
| Липсинк по звуку без текста | `--lips rhubarb`, отдельно `studio.py lipsync a.wav -o cues.json` |

## Девушки: порядок
1. Сценарий по правилам скилла `adriana` / `lizie`.
2. `… --stills`: 8 кадров, посмотреть `<имя>_stills.jpg` через Read. Сначала можно `--engine godot --stills`, это секунды.
3. Полный рендер **в фоне** (`run_in_background`, timeout 7200000). Прерванный рендер продолжается той же командой: готовые кадры не пересчитываются.
4. MP4 через SendUserFile.

`--quality fast | good | max`: 3D-слой 540p / 720p / 1080p, субтитры всегда в полном размере. Видеокарта находится сама (OptiX, CUDA, HIP, Metal, oneAPI); с ней ставь `max`, а для скорости `--eevee`. **Без видеокарты (облако)** замеры на 4 ядрах, 9:16: Blender `fast` ≈ 9–15 с на кадр, это 1 с видео ≈ 5–7 мин. Godot ≈ 0,5–1 с на кадр, 1 с видео ≈ 15–30 с. Поэтому в облаке: короткие ролики до ~10 с в Blender `fast`, длинные в Godot, и Сергею сразу назвать время.

Опции в сценарии: `@stage: neon | studio | none` (комната с неоном и зеркальным полом / серая студия / старый фон; по умолчанию neon для `@bg: purple|dark`), `@fstop: 2.0` (меньше = сильнее размытие фона), `@exposure`. Комната есть только у Адрианы, у Лизи всегда фон.
Своё движение вызывается тегом с его именем: `[moy_tanec]`. Файлы движений лежат в `moves/` рядом со скиллом, закоммить их, иначе пропадут вместе с контейнером.

### Отдать наружу
- `--blend p.blend`: проект Blender с ключами камеры, фокуса и света для ручной доводки.
- `--fbx p.fbx`: анимация для Unreal, Cascadeur, Maya. Поправленный FBX возвращается через `import-anim` (кости Character Creator распознаются).
- `studio.py alpha <out>_work -o layer.mov`: ProRes 4444 с прозрачностью для After Effects (рендерить с `@stage: none`).

### Мокап
Человек целиком в кадре, лицом к камере, один, камера стоит. Пальцев и мимики нет, повороты спиной и руки за телом угадываются хуже. Замер на танце: ноги ошибаются на 5–20°, руки на 20–40°, наклон вперёд занижается (одна камера не видит глубину). Всё должно быть в кадре: с обрезанными ногами результат негодный. Проверять `--engine godot --stills` с `[cam:full]`. Нужна точность студии → Rokoko / DeepMotion / Move AI, их FBX через `import-anim`.

### Лицо
`--arkit file.csv|json`: Live Link Face (бесплатное приложение на iPhone), MetaHuman Animator, Audio2Face. Начало записи = начало речи. Заменяет губы и мимику, только Адриана.

## GoCrazy: новые модули
Рабочая копия движка собирается в `~/studio/gocrazy`, установленный скилл не меняется. Старые модули работают, добавились (координаты в поле 1920×1080, `at`/`until`/`z` как обычно):
- `gtext` {text, fx: rise|drop|flip|blur|punch|scatter|wave|scramble, by: chars|words|lines, size, color, font, x, y, stagger, dur}. Кириллица есть в `Sans`; `Mono`, `Anton`, `Serif` только латиница.
- `gmorph` {paths:[…], vb, color, hold, dur, times}: фигура перетекает в фигуру.
- `gdraw` {svg | paths, stroke, color, fill}: рисуется линией.
- `gtrans` {mid, kind: stairs|shutter|iris|liquid, color, color2, dur}: переход, `z: 80`, `at` = mid − dur/2.
- `gsap` {html, css, tl:[{do, sel, vars, at}]}: любая своя сцена, `vars.split: "chars"` режет текст, `at` понимает `"w:12"`.
- `lottie` {src: "файл.json" в JOB, x, y, w, h, speed, loop} и `rive` {src: "файл.riv", artboard, animation}.
Пример со всеми: `examples/gocrazy_gsap`. Ролики Manim и Motion Canvas вставляются как обычное видео в `media`.

## Чего здесь нет
Unreal/MetaHuman, After Effects, Cascadeur, Rokoko, DeepMotion, Move AI, Audio2Face здесь не ставятся: нужны видеокарта, Windows/Mac или аккаунт. Для них сделан обмен файлами (выше).

## Если сломалось
- «render.html кита изменился» → кит обновили, поправить `patch()` в `engine/bridge.mjs`.
- Другой вид света/кожи → `blender/render.py`, функции `tweak` и блок light.
- Модель Адрианы CC-BY-4.0 (Jungle Jim, Sketchfab), при публикации указывать автора.
