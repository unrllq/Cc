# PROPS — 3D prop library (Serhii / UNRL)

98 оптимизированных GLB-моделей для сайтов, игр и видео. Ветка `props` репо `unrllq/cc`.

## Установка
| Где | Как |
|---|---|
| **Claude Code (плагин)** | `/plugin marketplace add unrllq/cc#props` → `/plugin install props@unrl-props` (медленный интернет: `export CLAUDE_CODE_PLUGIN_GIT_TIMEOUT_MS=600000` перед запуском `claude`) |
| **Claude Code / Codex / Cursor (скилл + кит в ~/props-kit)** | macOS/Linux: `curl -fsSL https://raw.githubusercontent.com/unrllq/cc/props/install.sh \| bash` · Windows: `irm https://raw.githubusercontent.com/unrllq/cc/props/install.ps1 \| iex` |
| **claude.ai** | скилл `props` (кит клонируется в облачную сессию сам) |
| **Любой агент** | `git clone --depth 1 --branch props https://github.com/unrllq/cc props-kit` → `AGENTS.md` |
| **Только модели для сайта** | `https://cdn.jsdelivr.net/gh/unrllq/cc@props/models/<cat>/<id>.glb` или `globalThis.PROPS_BASE = 'https://cdn.jsdelivr.net/gh/unrllq/cc@props/'` перед импортом `lib/props.js` |

Нужно: git, Python 3, Node 18+, Google Chrome (для рендера), ffmpeg (для видео; mac: `brew install ffmpeg`, win: `winget install ffmpeg`).

## Правила моделей
- Метры, Y-up, стоят на `y=0`, центр по X/Z (`normalized: true` в каталоге).
- Персонажи с ригом и `fps_arms_pistol` оставлены как в исходнике (`normalized: false`) — рост ставь через `loadProp(id, {height: 1.75, ground: true})`.
- Текстуры WebP ≤2048 (мелочь ≤1024). Работает в three.js r160+, Blender 4+, Chrome/Safari.
- `catalog.json` — всё: id, категория, русское название, теги, размер, анимации, детали китов. `previews/<id>.jpg` — превью 512px.

## Структура
```
catalog.json            каталог
models/<cat>/<id>.glb   модели (crime retro office interior asian street vehicles environment characters weapons fashion props)
previews/<id>.jpg       превью
lib/props.js            three.js-загрузчик (loadProp / loadPart / playAnim / studioLights / frame / search)
lib/three/              three r160 + GLTFLoader, SkeletonUtils, RoomEnvironment (оффлайн)
stage.html              headless-сцена для рендера (стилы, turntable, композиции, alpha)
tools/props.py          CLI
tools/render.mjs        рендер stage.html через puppeteer-core + ffmpeg
```

## CLI
```
python3 tools/props.py setup
python3 tools/props.py list деньги            # поиск по тегам/названию
python3 tools/props.py list --cat retro
python3 tools/props.py info rita              # анимации, размеры
python3 tools/props.py still traffic_cone -o cone.png --size 1080x1080           # PNG с альфой
python3 tools/props.py spin briefcase_money -o case.mov --sec 4                 # ProRes4444 с альфой (для монтажа)
python3 tools/props.py spin weed_bud -o bud.webm --bg transparent               # VP9 alpha (для сайтов)
python3 tools/props.py anim huggy_withered --clip Jumpscare -o scare.mp4 --size 1080x1920 --bg "#000"
python3 tools/props.py scene my_scene.json -o shot.mp4
python3 tools/props.py embed traffic_cone weed_bud -o embed.js                  # base64 для single-file HTML
python3 tools/props.py sheet --cat crime -o crime.jpg
```

## stage spec (для `scene`)
```json
{
  "size": [1080, 1920], "bg": "transparent" | "#101014", "ground": "shadow" | "floor" | "none", "floor": "#222",
  "fps": 30, "duration": 5, "exposure": 1.0, "env": 1, "key": 2.2,
  "camera": {"mode": "static|turntable|orbit", "az": 35, "el": 15, "pad": 1.2, "fov": 30, "turns": 1,
             "target": [0, 0.5, 0], "pos": [x, y, z], "dolly": 0.3},
  "props": [
    {"id": "briefcase_money", "pos": [0, 0, 0], "rot": [0, 30, 0]},
    {"id": "rita", "pos": [1, 0, 0], "height": 1.7, "ground": true, "anim": "Door Cycle", "animSpeed": 1},
    {"id": "dollar_stack", "pos": [0.3, 0.2, 0.1], "spin": 90},
    {"id": "concrete_kit", "part": "SM_ConcreteWall_4x4m_A", "pos": [0, 0, -2]}
  ]
}
```
`rot` в градусах, `spin` — град/сек вокруг Y, `part` — одна деталь кита (`info concrete_kit` → `parts`).
Камера: `static` (фиксированный ракурс az/el), `turntable` (полный оборот), `orbit` (плавный облёт на `turns` оборота), `pos`+`target` — ручная камера.

## three.js
```html
<script type="importmap">{"imports":{"three":"./lib/three/three.module.min.js","three/addons/":"./lib/three/addons/"}}</script>
<script type="module">
import { loadProp, loadPart, playAnim, studioLights, frame, THREE } from './lib/props.js';
const cone = await loadProp('traffic_cone');                       // реальный размер
const rita = await loadProp('rita', {height: 1.7, ground: true});  playAnim(rita, 'Door Cycle'); // в цикле rita.mixer.update(dt)
const wall = await loadPart('concrete_kit', 'SM_ConcreteWall_4x4m_A');
</script>
```
Single-file HTML: `props.py embed …` → вставь содержимое embed.js в `<script>` ДО модуля; three — из CDN (`https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js`, addons `…/examples/jsm/`) и скопируй `lib/props.js` инлайном. loadProp сам возьмёт данные из `window.PROPS_EMBED`.

## Blender
```python
import bpy; bpy.ops.import_scene.gltf(filepath="~/props-kit/models/crime/weed_bud.glb")
```

## Особенности моделей
- `concrete_kit` — 110 бетонных модулей (стены 2×4/4×4 м, колонны, лестницы, арки, руины, арматура) → `loadPart`.
- `building_brutalist` 38 МБ, 640k вершин — для фона/пролётов, не для мобилок.
- `drone_anafi` — пропеллеры ноды `prop`, `prop.001…` (крути по Y). `helicopter_ec135` — ротор `static_rotor`, хвост `static_rotor2`.
- `floppy_disk` — шторка `3_5_inch_Floppy_Shutter` отдельной нодой.
- `arcade_cabinet_a` снимать спереди (боковины не смоделированы).
- `huggy_withered` (33 клипа: бег, джампскеры, idle…), `giblet` (21), `rita` (20, с битой), `fps_arms_pistol` (FN_Walk/Run/Shot/Reload/ReloadFull). Root motion: в беге персонаж уходит из центра — для turntable бери idle.
- Персонажи `becca_zombie`, `stan_lee` — риг без клипов (можно ретаргетить Mixamo через скилл fightnight/brawl).
- Источники — модели с Sketchfab/фри-паков, присланные Сергеем; при публикации проверяй лицензию конкретной модели. Персонажи Poppy Playtime / Cyberpunk / реальные люди — фан-модели, для коммерции не использовать.

## Добавить новые модели
Положи источник, прогони через Blender/gltf-transform по образцу (метры, y=0, WebP), добавь в `catalog.json` + превью (`node tools/render.mjs --previews ids.txt previews`), закоммить в ветку `props`.
