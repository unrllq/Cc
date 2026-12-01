# plan.json — стиль DIMENSION

```json
{
  "title": "CARTEL CRYPTO", "ep": 5,
  "theme": "void",                   // void toxic thermal pink money noir или {"accent":"#…","accent2":"#…","paper":"#…","ink":"#…","hot":"#…"}
  "brand": "Seleba", "cta": "EP 005", "links": ["Crypto", "Cartel", "Fiction"],   // цветные чипсы HUD сверху слева
  "world_words": ["0x7A..F3", "NO SIGNAL", "CASE 040"],                         // заголовки фоновых вкладок мира
  "music": "dark",                   // upbeat | dark | industrial | trap | none
  "voice": {"engine": "auto", "voice_name": "ru-RU-Wavenet-A", "speed": 1.0, "gap": 0.3},
  "beats": [
    {"say": "…", "scene": "host", "media": "clip:host_lambo_b", "title": ["Cartel", "crypto"], "titleAt": ["картел", "сорок"], "label": "01 · The forty dollars"},
    {"say": "", "dur": 4, "scene": "end", "title": ["Cartel crypto", "Ep 005"], "sub": "To be continued"}
  ]
}
```

Бит = фраза закадра = точка в одном общем 3D-мире. Камера перелетает от точки к точке (полёт 0.85 с + глитч-склейка), поэтому всё выглядит связанным. Мир строится сам: пыль, три слоя облака точек (LiDAR), проволочные кубы, цветные вертикальные линии данных, ~80 полупрозрачных вкладок с размытыми кадрами из медиа эпизода (кроме клипов ведущей).

## Общие поля бита
| поле | что |
|---|---|
| `say` | текст закадра |
| `scene` | тип сцены (ниже) |
| `media` | `clip:ИМЯ` (ведущая из `seleba.py clips` или `JOB/media/ИМЯ.mp4`), `img:файл.jpg` (из `JOB/media/`) |
| `start` | с какой секунды клипа начинать |
| `title`, `titleAt` | заголовок: строки жирного италика на плашках `accent2`; когда появляется каждая строка |
| `label` | глава / раздел — в чипсе «Now viewing ▸ …» |
| `code`, `file` | подписи снизу (по умолчанию `SLB-005-07`, `FILE_07`) |
| `yaw`, `pitch`, `dist`, `push` | ракурс камеры: разброс угла, наклон, дистанция, наезд за бит |
| `fly` | `false` — без перелёта, жёсткая склейка |
| `glitch` | сила глитча на склейке (0–1.5) |
| `sfx` | hit whoosh pop glitch ding riser bass cash type |
| `gap`, `dur` | пауза после фразы; длина немого бита |

`at`: слово (кусок слова в нижнем регистре) → когда оно звучит; число → секунды от начала фразы; нет → равномерно.
Поле `words` не использовать: это служебные тайминги слов.

## Сцены
| сцена | поля |
|---|---|
| `host` | `media` (клип Селебы), `start`, `title`, `tags` (чипсы под кадром), `side`: до 3 вкладок-спутников `{"kind":"hex"}` / `{"t":"имя","lines":[…]}` / `{"t":"имя","media":"img:…","blur":6}` |
| `tabs` | `items: [{t, media, tags:[…], at, start}]` — 3–6 вкладок каскадом под углами, активная в зелёной рамке, камера едет к ней |
| `nodes` | `items: [{code, t, media \| big, fields:[[ключ, значение]…], at}]` — тёмные карточки, соединённые белыми кривыми, камера идёт по цепочке |
| `scan` | `media` (НЕ Селеба), `title` (вопрос на зелёной панели), `boxes: [[метка,[x,y,w,h] доли кадра]…]`, `marks` (слова в скобках), `stream` (строки шифра), `thermal: true` |
| `terrain` | `items: [{t, sub, at}]` — слои облака точек собираются из пыли; `value`, `from`, `prefix`, `suffix`, `label`, `valueAt` — счётчик |
| `iso` | изометрия данных: `value`, `prefix`, `suffix`, `label`, `delta`, `valueAt`, `kpis: [[k, v, дельта]…]` |
| `decrypt` | `items` окна: `{"type":"term","t","lines":[…]}`, `{"type":"chat","t","msgs":[{"from":"me"\|"them","t","at"}]}`, `{"type":"doc","t","title","lines":[…],"stamp","redact":[номера строк]}`; `w`, `h`, `at` |
| `orbit` | `media` (размытый портрет фоном), `items: [{t, media, at}]` — файлы парят вокруг, `dock` (подписи иконок) |
| `nosignal` | `title: ["Silence."]` — синие мониторы «no signal», одно слово (акцент) |
| `glitch` | `title: ["$48M."]` — огромное слово, режется и трясётся (акцент) |
| `end` | `title`, `sub` |
