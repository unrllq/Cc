# LIZIE — сценарий → говорящая 3D-девушка → MP4

```bash
python3 lizie.py setup                                  # 1 раз на машину: голос Piper (ru) + three.js
python3 lizie.py make script.txt -o out.mp4             # полный рендер 1080x1920
python3 lizie.py make script.txt -o out.mp4 --stills    # 8 кадров-превью за ~20 с (out_stills.jpg)
python3 lizie.py make script.txt -o out.mp4 --draft     # черновик 540p
python3 lizie.py make script.txt --set bg=pink --set camera=calm
```
Нужно: python3 (numpy, scipy, onnxruntime, Pillow), node + playwright (глобально), Google Chrome, ffmpeg, git, curl.

## Сценарий

```
# комментарий
@bg: purple            # purple | dark | pink | blue | red | acid | white | green (хромакей) | image:/путь.jpg
@light: neon           # neon | studio | warm | cold | horror
@camera: dynamic       # dynamic (склейки, наезды) | calm (меньше склеек) | static (один план с медленным наездом)
@music: beat           # beat | trap | chill | dark | none | /путь/трек.mp3
@music_vol: 0.16
@format: 9:16          # 9:16 | 1:1 | 4:5 | 16:9
@res: 1080             # высота короткой стороны
@subs: on              # on | off
@accent: #c6ff3d       # цвет активного слова в субтитрах
@subs_words: 3         # слов в одном субтитре
@subs_case: upper      # upper | lower | as-is
@speed: 1.0            # скорость речи (0.8 медленнее … 1.3 быстрее)
@voice: piper          # piper (встроенный русский женский) | /путь/озвучка.mp3 (своя озвучка, любой язык)
@ending: wink          # wink | wink-r | none — финальное подмигивание
@auto_emotions: on     # автоматическая мимика по смыслу (?, !, «нет», «вау»…), выкл. если ставишь теги сам
@flash: on             # вспышка на склейках
@shake: 1              # сила ручной тряски камеры (0 — штатив)
@pause: 0.22           # пауза между фразами, @para_pause: 0.45 — между абзацами
@seed: 7               # другой seed = другая раскладка планов и интонация

[smirk] Кор+оче. Я трёхм+ерная т+ёлка. [wink]
[cam:crash][frown] Нет.
```

### Локации (Лизи в 3D-пространстве)
```
@scene: flat           # квартира (scenes/flat): гостиная, кухня, спальня, прихожая
@style: dynamic        # dynamic (всё подряд, быстрые склейки) | interview (A/B-камеры, лоуэр-терд, редкие перебивки) | vlog | cinema (с кашетированием)
@name: Лизи            # лоуэр-терд (плашка с именем) в первом говорящем плане
@role: трёхмерная ведущая
@spots: living,kitchen # ограничить комнаты (по умолчанию все)
@outfit: none          # none = родная одежда | black | white | navy | grey…
@dof: on               # размытие фона (боке) на средних/крупных планах
@letterbox: off        # чёрные полосы (в cinema включены)
@gestures: on          # жесты руками в такт речи
```
Планы в локации: `cam:est` (общий из угла комнаты), `cam:cctv` (камера наблюдения с REC и таймкодом), `cam:broll` (перебивка интерьера), `cam:wide`, `cam:medium`, `cam:ia` / `cam:ib` (интервью, две камеры), `cam:close`, `cam:xclose`, `cam:orbit` (облёт), `cam:push` (наезд), `cam:pull` (отъезд), `cam:crash` (резкий зум), `cam:vertigo` (долли-зум «Хичкок»), `cam:low` (снизу), `cam:top` (сверху), `cam:dutch` (завал).
Смена комнаты: `[spot:kitchen]` / `[room:bedroom]` перед словом. Без тегов комнаты и планы меняются сами.
Новая локация: папка `scenes/<имя>/` с `.glb` и `scene.json` (точки `spots`: pos, yaw, est-камеры, cctv, broll) — см. `scenes/flat/scene.json`; проверка: сценарий-пробник с тегами `[spot:x][cam:est] … [cam:cctv] …` + `--shotcheck --draft`.

**Ударения обязательны:** `+` перед ударной гласной в каждом слове из 2+ слогов (`мен+я`, `кред+итов`). Без ударения звучит плоско. Пиши `ё`. Цифры → словами. Латиницу лучше писать кириллицей (`инстагр+ам`).

Пустая строка = абзац (длиннее пауза). Фразы режутся по `. ! ? …`.

### Теги (ставятся перед словом, с которого начинаются; `[тег:сек]` — своя длительность)
- **Мимика:** `smirk` `smile` `grin` `wink` `wink-r` `blink` `brows` `surprise` `shock` `skeptic` `frown` `angry` `sad` `eyeroll` `squint` `kiss` `flirt` `nod` `neutral`
- **Камера (склейка на этом слове):** `cam:xclose` `cam:close` `cam:face` `cam:medium` `cam:wide` `cam:orbit` `cam:low` `cam:high` `cam:dutch` `cam:crash` (резкий зум) `cam:push` (наезд) `cam:pull` (отъезд) `cam:whip` (свип) `cam:profile` `cam:pullout`
- **Эффекты:** `flash` `glitch` `zoom` (панч-зум) `shake` `bw` (ч/б) `rgb` (сдвиг каналов) `strobe`

Модель: «Facial animation of a sexy girl» — patromes (Sketchfab), CC-BY-4.0. В публикациях указывать автора. Голос: Piper ru-irina (MIT).
