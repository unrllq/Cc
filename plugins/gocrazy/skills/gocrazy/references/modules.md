# Модули GOCRAZY

Каждый модуль — слой в `timeline.json`: `{"type": "...", "at": ..., "until": ..., "z": ..., ...параметры}`.
Всё считается из времени кадра, поэтому рендер детерминирован и параллелится.
Время везде: секунды или ссылка на слово (`"w:16"`, `"w:16e"`, `"w:16+0.3"`, см. `timeline.md`).
Цвета: `ink` `paper` `acc` `alt` `dark` (из `theme`) или любой CSS-цвет.

## Основа

| Модуль | Что | Когда ставить | Параметры |
|---|---|---|---|
| `bg` | Заливка или футаж во весь кадр | Фон сцены, пауза на чистом футаже | `color`, `media`, `ken:[s0,s1]`, `dim`, `t0` |
| `kinetic` | Строки текста выезжают из маски в момент слова | Ключевые слова голоса (правило 1) | `x,y,w,align,size,color,gap,stagger,exit,exitAt`, `lines:[{text,at,style,size,color,dx,mk}]` |
| `counter` | Одометр: цифры прокручиваются | Деньги, суммы, проценты | `from,to,dur,ease,prefix,suffix,size,font('Anton'/'sans'),color,x/right,y/bottom,label,labelColor,commas,pad` |
| `card` | Футаж/фото в рамке с подписью | Ведущая или улика внутри вёрстки | `media,x,y,w,h,r,enter('wipe'/'rise'/'scale'/'none'),t0,speed,ken,cap,capPos,capColor,shadow,border` |
| `pill` | Плашка интерфейса с точкой | Статус, лейбл, «copied», «rent $0» | `text,x,y,bg,color,size,dot,dotColor` |

Стили `kinetic`: `sans` (Inter Tight 800, капс) · `sans-lc` · `serif` (Instrument Serif italic) · `sweep` (курсив прорисовывается слева направо) · `giant` (Anton) · `outline` · `mono` (JetBrains Mono, капс) · `block` (цветной блок закрывает и открывает строку).
Разметка внутри текста: `*курсив*` · `[маркер-плашка]` · `{акцент}` · `<<alt-цвет>>` · `_обводка_`.

## UI и сюжет

| Модуль | Что | Когда | Параметры |
|---|---|---|---|
| `iris` | Видео-капсула как слово в строке, раскрывается на весь кадр, потом сжимается в карточку | «Мой офис [видео] — туалет», ввести ведущую/место | `rows:[[{t,at,style}\|{media,at,w}]],size,y,expandAt,expandDur,shrinkAt,shrinkDur,shrinkTo:{x,y,w,h,r},t0` |
| `toast` | Стопка уведомлений с пружиной | Пришли деньги, сообщение, алерт | `x,y,w,step`, `items:[{at,title,body,icon,iconBg,iconColor,time}]` |
| `panel` | Тёмная карточка с рядами (кошелёк, профиль) | Данные объекта | `x,y,w,head,headR,title`, `rows:[{k,v,at,color,type}]` |
| `browser` | Скринлайф: вставка/печать, курсор, клик, загрузка, камера | «Копирую адрес, вставляю, жму Enter» | `url,site,tab,nav,head,placeholder,h1,sub,text,pasteAt\|typeAt+typeDur,focusAt,clickAt,loadAt,loadDur,cursor:[[t,x,y]],cam:[[t,scale,ox%,oy%]],rows` |
| `spread` | Колода фото разлетается в коллаж | «Нормальные люди…», много персонажей | `images,spreadAt,dur,cw,ch,targets:[[x,y,rot,scale]],seed` |

## Приёмы из закладок 21st (batch 2)

| Модуль | Источник | Что | Когда | Параметры |
|---|---|---|---|---|
| `zoom` | Zoom Through 48589 | Заголовок висит в воздухе, фото на разной глубине, камера пролетает сквозь них в кадр-героя | Открытие главы, «добро пожаловать в…» | `hero,photos[≤12],headline,size,color,flyAt,dur,t0` |
| `aperture` | Aperture 48978 | Заголовок раскалывается пополам, между половинами окно растёт на весь кадр | Переход сквозь слово к ведущей/месту | `text,media,openAt,dur,size,color,winW,t0` |
| `deal` | Card Deal 48237 | Карточки вылетают из нижних углов, раскручиваются и ложатся в сетку | «Вот улики», перечень фактов, кейсы | `cards:[{media,cap}\|{title,text,bg,color}],cols,step,flight,aspect,gap,tint,radius,maxW,headroom` |
| `ring` | Halo Ring 47133 | Карточки собираются в 3D-кольцо, крутятся, камера ныряет внутрь | «Все связаны», сеть, толпа | `cards,R,cw,ch,spin,tilt,diveAt,diveDur` |
| `printer` | Thermal Printer 46917 | Чек печатается построчно и отрывается | Транзакция, счёт, итог, выписка | `x,y,w,scale,title,paper,tearAt`, `lines:[{at,l,r,big,rule}]` |
| `coin` | Minted Coin 45656 | 3D-монета рвёт бумажную обёртку и крутится | Деньги, крипта, сделка | `x,y,size,symbol,back,label,color,breakAt,turns,spinDur,sleeve,sleeveText` |
| `dots` | Dot Tiles 44768 | Число из точек 5×7, загорается точка за точкой и считает | Цифры «на табло», просмотры, суммы | `from,to,dur,delay,lightDur,prefix,suffix,x/right,y,cell,color,off,label,labelColor,commas` |

## Расследование (modules3.js)

| Модуль | Что | Когда | Параметры |
|---|---|---|---|
| `pinmap` | Стилизованная карта долины (река, рельеф, дороги, ж/д), пины появляются вдоль дороги, потом отсеиваются стадиями до одного, камера наезжает на последний | OSINT-сужение «47 переездов → 6 → 2 → 1» | `n,seed,pinsAt,pinsDur,title,label0,labels:{river,rail},final`, `stages:[{at,keep,label,zoom,zoomDur}]` |
| `horn` | Полосы сигнала (длинный/короткий) заполняются слева направо | Звук-улика: гудок, код, ритм | `x,y,unit,gap,height,color,label`, `segs:[{len:'L'\|'S',at}]` |
| `tape` | Полицейская лента: наклонные полосы с бегущим текстом | Арест, место преступления | `bands:[{angle,y,delay}],text,color,ink,speed,enterDur,exitAt` |

Стиль `kinetic` `neon` — неоновая вывеска (Anton + свечение цветом строки).

`prop3d` дополнительно: `rimColor`, `lights:[{color,intensity,pos:[x,y,z],flash,phase}]` (мигалки: `flash` — частота), у пропа `pose:"down"` (опустить руки из T-позы, Mixamo), `bones:{имя:[x,y,z]°}`, `tint` (+`keepMap`, `rough`) — перекрасить материал, `animT0` — с какой секунды клипа начать, `hide` — спрятать меши, в имени которых есть подстрока.

## 3D-пропсы (`prop3d`, плагин props)

Настоящие 3D-модели из библиотеки Сергея: 98 GLB, деньги, трава, таблетки, ретро, VHS, мебель, улица, тачки, здания, персонажи с анимациями. three.js рендерит их покадрово прямо в кадр, поверх или под любыми слоями. Фон прозрачный.

```json
{"type": "prop3d", "at": 5.0, "until": 10.0, "z": 20, "fov": 30, "exposure": 1.0,
 "props": [{"id": "briefcase_money", "at": 5.2, "x": 960, "y": 640, "size": 1000, "rot": [18, -30, 0], "motion": "fly", "spin": 10},
           {"id": "rita", "at": 15.2, "x": 860, "y": 640, "size": 760, "rot": [0, 200, 0], "clip": "Shoulder Bat Idle"}],
 "rain": {"ids": ["banknote", "dollar_stack", "money_roll"], "count": 26, "size": [110, 230], "at": 6.6, "dur": 3.2, "spread": 1.8}}
```

- `x, y` — центр на кадре 1920×1080 (px). `size` — длинная сторона на экране (px); у персонажей (`clip` или `character: true`) это рост. `z` — глубина в px (+ ближе).
- `rot: [x, y, z]` — базовый поворот в градусах. `spin` — вращение по Y (°/с).
- `motion`:

  | Значение | Что делает |
  |---|---|
  | `pop` | Выпрыгивает с пружиной |
  | `drop` | Падает сверху с отскоком и кувырком |
  | `fall` | Slow-mo падение сквозь кадр с кувырком |
  | `spin` | Поворотный стол |
  | `float` | Парит и покачивается |
  | `fly` | Прилетает из глубины |
  | `none` | Стоит на месте |

- `dur` — длительность движения. `exitAt` + `exit`: `shrink` / `drop` / `fly` — уход.
- `clip` — анимация персонажа по имени (список: `gocrazy.py props info <id>` → `anims`). `animSpeed` — скорость.
- `part` — деталь кита (`concrete_kit` → `SM_ConcreteWall_4x4m_A`).
- `rain` — дождь из пропсов: `ids`, `count`, `size: [min, max]`, `at`, `dur`, `spread`, `seed`.
- Поиск моделей: `gocrazy.py props list деньги` · `--cat crime|retro|office|interior|asian|street|vehicles|environment|characters|weapons|fashion|props` · превью `~/props-kit/previews/<id>.jpg`. id не выдумывать.
- Доктрина, правило 8: 3D-объект — метафора фразы, не украшение. Деньги — `dollar_stack`, `money_roll`, `briefcase_money`, `banknote`. Покупка — `cash_register`. Трава и таблетки — `weed_*`, `pill_*`. Ретро — VHS, камеры. 1–3 объекта на кадр, дождь — на панч.
- Тяжёлые модели (`building_brutalist` 38 МБ, `huggy_withered` 37 МБ, `concrete_kit` 31 МБ) грузятся дольше. Фан-модели (Poppy Playtime, Cyberpunk, Стэн Ли) — только для своих роликов.

## Переходы

Ставятся по середине (`mid`): в этот момент кадр полностью закрыт, и сцены под ним меняются.

| Модуль | Что | Параметры |
|---|---|---|
| `blocks` | Ряды блоков съезжаются с краёв и разъезжаются (Block Transition 36478) | `mid,dur,rows,color,stagger` |
| `pixels` | Пиксельная проявка в случайном порядке (20033) | `mid,dur,cols,color,seed` |
| `square` | Цветной квадрат растёт из точки и уезжает вверх | `mid,dur,color,x,y` |

Жёсткая склейка в бит — просто конец одного слоя и начало другого в одно время.

## Запрещено (Сергей)
- Рамки съёмки, угловые метки, HUD по краям, таймкод, REC.
- Зерно, шум, VHS, halftone поверх кадра.
- Ведущую вырезать, обводить, сканировать. Только чистым кадром или целиком в карточке, капсуле, кольце.

## Как добавить модуль
`runtime/modulesN.js`: `S.mods.имя = (it, wrap) => ({ update(t, lt) {...} })`. Всё строится один раз в фабрике, в `update` только стили от времени. Картинки и кадры клипов: `S.setImg(img, S.src(name, lt, it))`. Подключи файл в `runtime/index.html` и опиши здесь.


## GSAP, Lottie, Rive (`runtime/modules_gsap.js`)
Координаты в поле 1920×1080, `at` / `until` / `z` как у всех. Пример: `examples/gsap`.
- `gtext` {text, fx: rise|drop|flip|blur|punch|scatter|wave|scramble, by: chars|words|lines, size, color, font, x, y, stagger, dur}. Кириллица есть в `Sans`; `Mono`, `Anton`, `Serif` только латиница.
- `gmorph` {paths:[…], vb, color, hold, dur, times}: фигура перетекает в фигуру.
- `gdraw` {svg | paths, stroke, color, fill}: рисуется линией.
- `gtrans` {mid, kind: stairs|shutter|iris|liquid, color, color2, dur}: переход, `z: 80`, `at` = mid − dur/2.
- `gsap` {html, css, tl:[{do, sel, vars, at}]}: любая своя сцена, `vars.split: "chars"` режет текст, `at` понимает `"w:12"`.
- `lottie` {src: "файл.json" в JOB, x, y, w, h, speed, loop} и `rive` {src: "файл.riv", artboard, animation}.

Когда ставить: `gtext` на панч или заголовок главы, `gmorph` когда одно превращается в другое, `gdraw` для схем и подписей от руки, `gtrans` между главами (не чаще раза в 20–30 с).
