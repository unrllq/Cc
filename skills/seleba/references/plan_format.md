# plan.json

```json
{
  "title": "THE FAKE REALITY EXPERIMENT",
  "music": "upbeat",                 // upbeat | dark | industrial | trap | none (синтезированная подложка)
  "voice": {"engine": "auto", "voice_name": "ru-RU-Wavenet-A", "speed": 1.08, "gap": 0.22},
  "beats": [
    {"say": "Блядь, какой же охуенный мир!", "scene": "host", "media": "clip:host_lambo_b", "title": ["FAKE", "REALITY"]},
    {"say": "Каждая вторая живёт в Дубае…", "scene": "host_card", "tags": [{"t": "DUBAI", "at": "дубае"}]},
    {"say": "", "dur": 3.5, "scene": "end", "title": ["THE FAKE REALITY", "EXPERIMENT"]}
  ]
}
```

Бит = фраза закадра = сцена. Длина бита = длина озвучки фразы (+ `gap`). Бит без `say` держится `dur` секунд.

## Общие поля бита
| поле | что |
|---|---|
| `say` | текст закадра |
| `scene` | тип сцены (ниже) |
| `media` / `medias` | `clip:ИМЯ` (клип ведущей из `seleba.py clips` или файл `JOB/media/ИМЯ.mp4`), `img:файл.jpg` (из `JOB/media/`) |
| `title` | строка или массив строк 3D-заголовка (латиница/английский) |
| `titleAt` | массив слов/секунд, когда появляется каждая строка |
| `tags` | брелоки: `[{"t":"DUBAI","at":"дубае","color":"blue"}]` |
| `bg` | фон: `#hex`, `grad:pink|acid|blue|night|sunset|grey|red|mint`, `grad:#a:#b`, `poster`, `poster:#fff`, `streaks` |
| `tr` | переход в следующую сцену: `bars` `iris` `flash` `glitch` `none` |
| `chip` | маленькая плашка снизу слева (текст), `chipColor` |
| `sfx` | звук на начало фразы: hit whoosh pop glitch ding riser bass cash type |
| `gap`, `dur`, `hold` | пауза после фразы; длина немого бита; хвост последнего бита |

`at` везде: слово (часть слова в нижнем регистре, как в `say`) → элемент появляется, когда это слово звучит; число → секунды от начала фразы; не указано → равномерно по фразе.
Цвета: `hot pink acid lime blue red purple orange cyan white black` или `#hex`. Материалы: `chrome`, `chrome:#ffd1ec`, `puffy:pink`, `gloss:acid`, `glass:#fff`.

## Сцены
| scene | что на экране | параметры |
|---|---|---|
| `host` | клип ведущей на весь кадр, лёгкий наезд, 3D-заголовок и брелоки по краям | `media`, `title`, `titleAt`, `tags`, `start` (сек клипа) |
| `host_card` | ведущая в 3D-карточке, брелоки на цепочках, камера облетает | `media`, `bg`, `title`, `tags` |
| `title` | огромные хромовые/надутые слова, звёзды | `title`, `font` (climate/archivo/bagel/unbounded), `mat`, `sub`, `subAt`, `blobs:true`, `bg` |
| `tags` | хром-плашка со словом или клип + брелоки на цепях | `title` или `media`, `tags`, `color` |
| `phone` | 3D-айфон с клипом + всплывающие уведомления | `media`, `title`, `notes:[{t,icon,at,color}]`, `phoneColor` |
| `cards` | карточки в стиле App Store | `cards:[{kicker,t,price,color,media,icon,at}]`, `title` |
| `galaxy` | облако карточек-клипов вокруг слова | `medias`, `title` |
| `counter` | хромовая цифра крутится | `from`, `to`, `prefix`, `suffix`, `title`, `at`, `dur` |
| `chat` | пузыри переписки | `msgs:[{t, from:"me"|"them", at}]`, `title` |
| `vs` | два клипа друг против друга, VS, счёт | `items:[{t,media},{t,media}]`, `score`, `scoreAt`, `vsAt` |
| `pixels` | кадр рассыпается на 3D-пиксели | `media`, `title:[до, после]`, `breakWord` |
| `ribbon` | гигантский текст + радужная лента | `title` (строки), `tags`, `color` |
| `cloth` | ряд постеров-флагов колышется при прокрутке, заголовок меняется | `medias`, `names` |
| `helix` | клипы на спирали-ленте, имя разъезжается | `medias`, `title:[строка1, строка2]`, `bg` |
| `reel` | квадратные карточки перелистываются через шарнир | `medias`, `title`, `bg` |
| `folder` | матовая папка открывается, снимки выезжают | `medias` (до 4), `title`, `sub`, `openAt` |
| `neon` | пульсирующее неоновое слово | `title`, `color`, `sub` |
| `led` | LED-бейджи с бегущей строкой | `items` (строки) |
| `stretch` | слово тянется волной как резина + ряд кадров | `title`, `medias`, `color`, `bg` |
| `squash` | буквы падают и сплющиваются | `title` (строки), `bg`, `color` |
| `liquid` | жидкий хром на фоне + 3D-заголовок | `palette` (lilac/gold/mercury/pink/acid), `title`, `tags` |
| `stack` | стопка карточек-клипов листается | `medias`, `items:[{t}]`, `right` |
| `desktop` | рабочий стол, открываются окна | `items:[{t, media} или {t, big, sub}]`, `product` |
| `morph` | рамка с клипом меняет формат 9:16→16:9→1:1, слова раздвигаются | `media`, `lead`, `trail`, `bg` |
| `keyboard` | 3D-клавиатура печатает слово | `title`, `color` |
| `fisheye` | бесконечная лента карточек с рыбьим глазом и RGB-сдвигом | `medias`, `title` |
| `end` | финальная карточка | `title:[серия, эпизод]`, `sub` |

## Ритм
- Хук: `host` с `title`. Каждые 3–5 бит — снова ведущая (`host`/`host_card`/`phone`/`vs`).
- Не две одинаковые сцены подряд; один и тот же клип не чаще раза в 4 бита (меняй `start`).
- Короткие фразы (<1.2 с) лучше склеить с соседней.
