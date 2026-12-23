---
name: studio
description: "UNRL STUDIO — инструменты для роликов Сергея: мокап с обычного видео на Адриану, импорт движений FBX/BVH (Mixamo, Rokoko, DeepMotion, Move AI, Cascadeur), лицо с айфона или Audio2Face, губы по звуку (Rhubarb), библиотека движений одним GLB для игры, графики и счётчики в Manim, схемы в Motion Canvas. Использовать, когда Сергей даёт видео с танцем и хочет перенести его на Адриану, кидает FBX/BVH, просит график, диаграмму, счётчик, формулу, объясняющую схему или движения для Godot/Blender. Сами ролики с девушками делают скиллы adriana и lizie."
---

# UNRL STUDIO

`python3 <папка скилла>/studio.py …`. Нужное ставится само при первом вызове в `~/studio`, `studio.py doctor` показывает, что стоит. Картинку Адрианы и Лизи рисует их собственный движок, здесь только инструменты к нему.

| Просьба | Команда |
|---|---|
| Видео с человеком → движение Адрианы | `studio.py mocap video.mp4 --name moy_tanec --start 2 --dur 8` |
| FBX / BVH / GLB с анимацией → движение Адрианы | `studio.py import-anim file.fbx --name udar` |
| Все движения одним GLB (игра на Godot, Blender) | `studio.py moves -o moves.glb` |
| Лицо: Live Link Face, MetaHuman, Audio2Face | `make.py s.txt … --arkit face.csv` (скилл adriana) |
| Губы по звуку, без текста | `make.py s.txt … --lips rhubarb`; только тайминги: `studio.py lipsync a.wav -o cues.json` |
| Столбцы, рост, счётчик, формула | `DATA=d.json studio.py manim -qh <скилл>/manim/unrl.py Bars` (Graph, Count, Formula; формат данных в начале файла) |
| Схема, объяснялка | `studio.py mc scene.tsx -o out.mp4`, образец `motion-canvas/src/scene.tsx` |

## Движения
Файл ложится в `moves/` рядом со скиллом (или в `STUDIO_MOVES`) и вызывается тегом с его именем: `[moy_tanec]`. Закоммить его в репо, иначе пропадёт вместе с контейнером. Проверка: сценарий с `[cam:full]` и `--stills`.

**Мокап:** один человек, целиком в кадре, лицом к камере, камера стоит. Пальцев и мимики нет. Замер на танце: ноги ошибаются на 5–20°, руки на 20–40°, наклон вперёд занижается. С обрезанными ногами результат негодный. Нужна точность → Rokoko / DeepMotion / Move AI, их FBX через `import-anim`: он переносит движение точно.

## Графика
Ролики Manim и Motion Canvas вставляются в GoCrazy как обычное видео в `media`. Фон Manim меняется через `BG=#ECEBE6`.
