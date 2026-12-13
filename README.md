# ADRIANA — сценарий → говорящая 3D-девушка → MP4

Наследник LIZIE: тот же формат сценария, но у Адрианы есть **всё тело** — танцы, жесты, бой (27 движений),
23 эмоции, 17 записанных лицевых анимаций, полные/средние/крупные планы, взгляд всегда в камеру.

**Живая студия** — `index.html`: движения, эмоции, голос, сценарий с тегами, камера, запись видео прямо в браузере.
Запуск локально: `python3 -m http.server` в этой папке → http://localhost:8000. Сценарий из вкладки «Сценарий»
копируется кнопкой «Копировать для видео» и рендерится через `adriana.py make`.
(Внутри Claude студия грузит модель из `assets/adriana.glb.b64.txt`, если `.glb` недоступен —
`base64 -w0 assets/adriana.glb > assets/adriana.glb.b64.txt`; в git этот файл не кладём.)

```bash
python3 adriana.py setup                                   # 1 раз: голос Адрианы (OmniVoice, ~2 мин; модель 2.4 ГБ с huggingface.co)
python3 adriana.py make script.txt -o out.mp4              # полный рендер 1080x1920
python3 adriana.py make script.txt -o out.mp4 --stills     # 8 кадров-превью (~30 с) → out_stills.jpg
python3 adriana.py make script.txt -o out.mp4 --shotcheck  # кадр из середины каждого плана
python3 adriana.py make script.txt --draft                 # черновик 540p
python3 adriana.py make script.txt --set bg=pink --set camera=calm
python3 adriana.py list                                    # все теги
```
Нужно: python3 (numpy, scipy, onnxruntime, Pillow), node + playwright (глобально), Chrome/Chromium, ffmpeg, curl.
three.js r160 лежит в `vendor/` — ничего с CDN не качается.

## Сценарий

```
# комментарий
@bg: purple            # purple | dark | pink | blue | red | acid | studio | white | green (хромакей) | image:/путь.jpg
@light: neon           # neon | studio | warm | cold | horror
@camera: dynamic       # dynamic | calm | static | oneshot (один дубль без склеек: камера плывёт между планами, толкается в бит, облетает на танцах)
@music: beat           # beat | trap | chill | dark | none | /путь/трек.mp3      @music_vol: 0.16
@format: 9:16          # 9:16 | 1:1 | 4:5 | 16:9        @res: 1080
@subs: on              # on | off     @accent: #c6ff3d   @subs_words: 3   @subs_case: upper|lower|as-is   @subs_pos: 0.78
@speed: 1.0            # скорость речи
@voice: adriana        # adriana (её постоянный голос, OmniVoice) | /путь/озвучка.mp3 (своя озвучка) | piper (старый быстрый черновой)
@lang: ru              # язык озвучки голосом adriana: ru | de | en | uk | … (тот же тембр)
@ending: wink          # wink | wink-r | kiss | none
@idle: idle            # базовое движение под речь (idle — живой «разговорный» стенд; можно dance, guard…)
@lips: text           # text — форма рта из букв слов + тайминг/громкость из звука (смыкания на м/б/п, ф/в); audio — только по звуку
@talk_face: on         # записанная «разговорная» мимика под голосом (брови, глаза, голова)
@gestures: off         # on — сама вставляет жесты (благодарит / задумалась)
@auto_emotions: on     # мимика по смыслу (?, !, «нет», «да», «вау», «ха»…)
@side: -1              # с какой стороны снимать (-1 — открытая сторона лица, 1, both)
@seed: 7               # другая раскладка планов
@look: hq              # hq — кино-картинка: кожа с подповерхностным рассеянием и бархатом, мягкие волосы, отражения студии,
                       #      глубина резкости (фокус на лице, фон в боке), свечение неона, сглаживание x1.5 · fast — старый быстрый рендер
@exposure: 1.0         # яркость    @env: 0.18 — сила отражений    @tonemap: aces | agx    @ss: 1.5 — суперсэмплинг (1…2)
@jiggle: 1             # физика груди (0 — выкл, 1.5 — сильнее). Пальцы всегда расслаблены (в клипах Mixamo их нет)

[smirk] Прив+ет. Я Адри+ана.
[dance] А ещё я танц+ую.          ← танец до конца фразы, камера сама уходит на общий план
[cam:crash][wink] Смотр+и.
```

**Ударения обязательны** для встроенного голоса: `+` перед ударной гласной в каждом слове из 2+ слогов. Пиши `ё`. Цифры словами.

### Теги (ставятся перед словом; `[тег:сек]` — своя длительность)
- **Эмоции:** `smile grin smirk laugh wink wink-r kiss flirt surprise shock skeptic frown angry sad fear disgust pout eyeroll squint brows blink nod neutral`
- **Движения тела:** `[move:имя]` или просто `[dance]` — `dance hiphop salute thankful think magic jog guard step jab kick scissor superhit swing chop slash combo stab block hit sidehit bighit uppercut trip ko ko2`, `[idle:имя]` — сменить базовое. Зацикленные (dance, hiphop, jog, guard) играют до конца фразы или `[dance:4]` секунды.
- **Лицевые анимации:** `[face:crazy]` `talk idle angry angry_bite blink crazy kiss lunatic smile sorrow dance eyes_up happy_sad lips nodding nono sleep`
- **Камера:** `cam:xclose close face medium waist wide full orbit low high dutch crash push pull whip pullout profile vertigo`
- **Эффекты:** `flash glitch zoom shake bw rgb strobe`, `[pause:0.5]`

## Движок для своих проектов (`engine/adriana.js`)
```js
import { Adriana, SHOTS, placeCamera } from './engine/adriana.js'
const adr = await Adriana.load({ glb:'assets/adriana.glb', body:'assets/body.json', face:'assets/face.json' })
scene.add(adr.root); adr.lookAt(camera.position)
adr.play('dance'); adr.emote('smile'); adr.face('crazy')
await adr.say('Привет!')                      // голос браузера + липсинк
await adr.sayAudio(blobOrUrl)                 // свой звук, точный липсинк по спектру
await adr.perform('[smile] Привет! [salute] Я Адриана.')   // тот же синтаксис, что в видео
adr.enhance({ envMap })                      // материалы как в видео + пальцы + физика груди (в update)
// в цикле: adr.update(dt)   — или без состояния: adr.applyPose({...}) (так рендерит MP4)
```

Модель «Adriana» — Jungle Jim (Sketchfab), CC-BY-4.0: в публикациях указывать автора. Голос: OmniVoice (k2-fsa), клон-образец voice/adriana.wav. Движения — Mixamo.
