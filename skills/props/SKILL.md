---
name: props
description: Библиотека 3D-пропсов Сергея (98 GLB: деньги, трава, таблетки, ретро, VHS, мебель, улица, тачки, здания, персонажи с анимациями). Когда нужны 3D-элементы для видео, сайта, игры или другого скилла. 3D prop library for videos, sites, games.
---

# PROPS — 3D-библиотека

98 оптимизированных моделей (метры, Y-up, стоят на y=0, текстуры WebP), каталог с русскими названиями и тегами, three.js-загрузчик и рендер-CLI (стилы, турнтейблы, анимации с альфой). Работай молча, отдавай результат.

## 1. Найди кит (`$KIT`)
По порядку, первый где есть `catalog.json`:
1. Корень плагина: две папки выше этой SKILL.md (`<base dir этого скилла>/../..`) — так при установке как плагин Claude Code.
2. `~/props-kit`
3. Нет нигде → склонируй: `git clone --depth 1 --branch props https://github.com/unrllq/cc ~/props-kit` (~250 МБ, timeout 10 мин; репо публичный). В облачной сессии claude.ai сначала `mcp__claude-code-remote__add_repo` (owner `unrllq`, repo `cc`, access `read`).

Один раз за сессию: `python3 $KIT/tools/props.py setup` (puppeteer-core, проверка Chrome/ffmpeg). На Windows — `python` вместо `python3`. Полный синтаксис и stage spec — `$KIT/README.md`.

## 2. Выбор пропсов
- `python3 $KIT/tools/props.py list <слова>` или `--cat crime|retro|office|interior|asian|street|vehicles|environment|characters|weapons|fashion|props`. Поиск по-русски («деньги», «трава», «ретро», «камера», «столб»).
- `info <id>` — размеры, анимации (`anims`), детали кита (`parts` у `concrete_kit`).
- Посмотреть глазами — открой `$KIT/previews/<id>.jpg`.
- id бери только из `list` / `catalog.json`, не выдумывай.

## 3. Как использовать
**Видео / монтаж** (оверлей, перебивка, графика):
- PNG с альфой: `props.py still <id> -o x.png --size 1080x1080 [--az 35 --el 18]`
- вращение: `props.py spin <id> -o x.mov` (ProRes 4444 alpha) / `.webm` (VP9 alpha) / `.mp4` с `--bg "#hex"`
- анимация персонажа: `props.py anim <id> --clip <имя> -o x.mp4 --size 1080x1920`
- композиция, облёт, деталь кита: JSON по «stage spec» → `props.py scene spec.json -o shot.mp4|.mov|frames/`
- Перед долгим рендером проверь кадр (тот же spec в `.png`). Рендер >10 с видео — в фоне.

**Сайт / three.js**: скопируй нужные `models/...glb` + `lib/` в проект, importmap на `lib/three/`, `import { loadProp, loadPart, playAnim, studioLights } from './lib/props.js'`. Без копирования — модели доступны с CDN: `https://cdn.jsdelivr.net/gh/unrllq/cc@props/models/<cat>/<id>.glb` (файлы до 50 МБ). Single-file HTML с base64: `props.py embed id1 id2 -o embed.js` (см. README). Тяжёлые: `building_brutalist` 38 МБ, `huggy_withered` 37 МБ, `concrete_kit` 31 МБ — не для мобилок.

**Из других скиллов** (lizie, glb-scroll-site, fightnight/brawl, video-graphics-edit, drop-kit, video-making): путь к файлу — `props.py path <id>`; модели уже метрические и стоят на полу. Персонажи с ригом (`normalized:false`) масштабируй `{height: 1.7, ground: true}`.

**Blender**: `bpy.ops.import_scene.gltf(filepath=...)`.

## 4. Особенности
- `concrete_kit` — 110 бетонных модулей → `"part": "SM_ConcreteWall_4x4m_A"` в spec или `loadPart`.
- Пропеллеры дрона (`prop*`), ротор вертолёта (`static_rotor`), шторка дискеты — отдельные ноды.
- `arcade_cabinet_a` снимай спереди. В беговых клипах персонажи уходят из центра (root motion) — для турнтейбла бери idle.
- Фан-модели (Poppy Playtime, Cyberpunk, Стэн Ли) — для своих роликов, не для клиентов/коммерции. При публикации один раз напомни про лицензии Sketchfab.

## 5. Новые модели
Сергей кидает .glb/.fbx/.zip → `$KIT/tools/pipeline/` (Blender bpy в venv: `build.py` для паков/FBX, `post.mjs` для WebP/нормализации), допиши в `catalog.json` (ru + теги), превью `node tools/render.mjs --previews ids.txt previews`, проверь кадр, закоммить в ветку `props` репо `unrllq/cc`. Отдай контакт-лист новых (`props.py sheet`).
