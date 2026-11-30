# plan.json

```json
{
  "title": "THE FAKE REALITY EXPERIMENT",
  "theme": "acid",                   // палитра эпизода: signal teal acid pink money lilac orange noir или {"accent":"#…","accent2":"#…",…}
  "brand": "Seleba", "cta": "EP 003", "links": ["Dubai", "Toilet", "Business", "Contact"],
  "music": "upbeat",                 // upbeat | dark | industrial | trap | none (синтезированная подложка)
  "voice": {"engine": "auto", "voice_name": "ru-RU-Wavenet-A", "speed": 1.08, "gap": 0.22},
  "beats": [
    {"say": "Блядь, какой же охуенный мир!", "scene": "host", "media": "clip:host_lambo_b", "title": ["Fake", "reality"], "label": "Dubai · 2026"},
    {"say": "…", "scene": "morph", "media": "clip:host_lambo_c", "lead": "FA", "trail": "KE"},
    {"say": "", "dur": 3.5, "scene": "end", "title": ["Fake reality", "Ep 003"]}
  ]
}
```

Бит = фраза закадра = сцена. Длина бита = длина озвучки фразы (+ `gap`). Бит без `say` держится `dur` секунд.
`brand`, `cta`, `links` — тонкая навигация сверху на всех сценах (единая рамка). `"frame": false` на бите или плане убирает её.

## Общие поля бита
| поле | что |
|---|---|
| `say` | текст закадра |
| `scene` | тип сцены (ниже) |
| `media` / `medias` | `clip:ИМЯ` (клип ведущей из `seleba.py clips` или `JOB/media/ИМЯ.mp4`), `img:файл.jpg` (из `JOB/media/`) |
| `title` | строка или массив строк (латиница / английский) |
| `titleAt` | слова/секунды появления строк |
| `label` | мелкая моно-подпись снизу слева |
| `items` | список элементов сцены (см. таблицу) |
| `bg`, `color` | фон и цвет текста бита, только из палитры эпизода: `paper ink accent accent2 dark white black` (или `#hex`, если очень нужно) |
| `tr`, `trColor` | переход в следующую сцену: `wipe` `rise` `fade` `cut`; цвет шторки |
| `under` | слои ПОД основной сценой: `[{"scene":"liquid", …параметры той сцены}]` — фон на весь кадр; у основы пропадает свой фон |
| `over` | слои ПОВЕРХ: `[{"scene":"fisheye","rect":[x,y,w,h] или "slot:N","from":"слово","transparent":true}]` — картинка в картинке; `slot:N` = тело окна N сцены `desktop` (окно `{"type":"slot"}`); `from` — когда «открывается»; `transparent` — без фона (клавиатура парит над столом) |
| `veil` | 0–1: полупрозрачная бумага между фоновым слоем и основой (чтобы читался текст) |
| `sfx` | звук на начало фразы: hit whoosh pop glitch ding riser bass cash type |
| `gap`, `dur`, `hold` | пауза после фразы; длина немого бита; хвост последнего бита |

`at`: слово (кусок слова в нижнем регистре, как в `say`) → появляется, когда слово звучит; число → секунды от начала фразы; нет → равномерно по фразе.

## Сцены (все в одном стиле)
| scene | компонент-референс | что на экране | параметры |
|---|---|---|---|
| `host` | — | Селеба на весь кадр, медленный наезд, заголовок Anton поднимается из размытия, в конце строки разъезжаются | `media`, `start`, `title`, `titleAt`, `size`, `label` |
| `morph` | format-morph | рамка с клипом меняет формат 9:16 → 16:9 → 1:1, слова по бокам раздвигаются | `media`, `lead`, `trail`, `stages:["9:16","16:9","1:1"]`, `bg`, `color` |
| `cloth` | cloth-works-gallery | ряд постеров-клипов колышется как ткань, большое название текущего, описание и теги справа, пилюля Index | `items:[{t, media, desc, tags}]`, `bg` |
| `helix` | helix-ribbon-hero | красное поле, имя Anton + портрет между словами, лента клипов спиралью поднимается, строки разъезжаются | `title:[строка1, строка2]`, `portrait`, `medias`, `count`, `desc`, `bg`, `color` |
| `reel` | folding-card-reel | квадратные карточки-клипы перелистываются через шарнир | `medias`, `title`, `bg` |
| `folder` | frosted-folder-lookbook | матовая бирюзовая папка открывается, 4 снимка выезжают с подписями | `items:[{media, t, code, detail}]`, `title`, `sub`, `line`, `wordmark`, `openAt`, `tint` |
| `neon` | neon-pulse | одно слово неоном, пульс от центра (цвет из accent) | `title`, `sub` |
| `led` | led-badges | куча LED-плашек с бегущими строками (цвета из accent/accent2, `multicolor:true` — радуга оригинала) | `items` (строки) |
| `stretch` | rubber-band text | огромное слово тянется волной + ряд из 5 карточек с подписями | `title`, `items:[{t, cat, media}]`, `bg`, `color` |
| `squash` | squash-text | буквы падают, отскакивают и сплющиваются | `title` (строки), `titleAt`, `bg`, `color`, `size` |
| `liquid` | liquid-chrome | жидкий металл в цвете accent, снизу моно-кикер и заголовок | `kicker`, `title` |
| `stack` | case-stack-scroll | стопка кейсов-клипов листается, слева категория, справа число, синий диск «View project» | `items:[{t, cat, media}]`, `right`, `tagline`, `tagline2`, `cursor` |
| `desktop` | desktop-os | рабочий стол с окнами: цифры, графики, чат с ИИ, терминал, клип, уведомление | `items:[{type, t, at, …}]` (ниже) |
| `keyboard` | mechanical-keyboard | алюминиевая клавиатура печатает слово, дисплей, чипы нажатых клавиш | `title` (слово), `sub` (на дисплее), `color` |
| `fisheye` | fisheye card grid | бесконечная лента карточек-клипов, рыбий глаз и RGB по краям, пилюля в центре | `medias`, `title` |
| `workflow` | project-workflow | карточки проекта всплывают: клиент, задача, заметки, подзадача, роли (без линий) | `items:[{kind: client|task|notes|subtask|role, t, sub, at}]` |
| `end` | helix-ribbon-hero | красное поле, название поднимается и разъезжается, ( TO BE CONTINUED ) | `title:[серия, эпизод]`, `sub` |

### Окна `desktop`
- `{"type":"revenue","t":"Revenue","value":84230,"from":0,"prefix":"$","delta":"+6.2%","label":"MRR"}` — цифра крутится + столбики
- `{"type":"analytics","t":"Pulse","kpis":[["Views","48.2k","+12%"],["Fans","1.2M","+0.6%"]]}` — KPI + рисующийся график
- `{"type":"chat","t":"Agent Studio","msgs":[{"from":"me","t":"…"},{"from":"ai","t":"…"}]}` — ответ печатается
- `{"type":"terminal","lines":["$ deploy seleba","✓ live"]}`
- `{"type":"media","t":"Seleba.mp4","media":"clip:host_lambo_b"}`
- `{"type":"notes","t":"Plan","lines":["buy lambo","rent lambo"]}`
- `{"type":"slot","t":"Feed.app","pos":[260,100,1000,720]}` — пустое окно под вставку другого элемента через `over` + `rect:"slot:N"` (N — номер окна в `items`)
- `{"type":"toast","app":"Bank","t":"Payment declined","body":"…"}`
У каждого окна можно `at` и `pos:[x,y,w,h]`.

## Ритм
- Хук: `host` с `title`. Каждые 3–5 бит снова ведущая (`host`) или сцена, где она в карточках.
- Не две одинаковые сцены подряд; один клип не чаще раза в 4 бита (меняй `start`).
- Фразы короче 1.2 с лучше склеить с соседней.

Смысл элементов и когда их ставить — `references/elements.md`.
