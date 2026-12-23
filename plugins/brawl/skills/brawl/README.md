# BRAWL — любой 3D-персонаж → файтинг

Кидаешь персонажа со скелетом (GLB / GLTF / FBX / ZIP) → движок сам распознаёт скелет (Mixamo, Character Creator, DAZ, UE, VRM, Rigify, Biped…), переносит на него 20 боевых мувов из `anims/` и собирает **один HTML-файл с игрой**.

```bash
python3 brawl.py setup                                   # three.js (1 раз)
python3 brawl.py map hero.glb                            # только проверить распознавание скелета
python3 brawl.py build hero.glb -o hero-fight.html --name "HERO"
python3 brawl.py build hero.glb --opp villain.fbx --opp-name "BOSS" --theme blood
python3 brawl.py shots hero-fight.html -o sheet.jpg      # 12 кадров демо-боя для проверки
python3 brawl.py video hero-fight.html -o fight.mp4 --seconds 25   # демо-бой CPU vs CPU в MP4 (1080x1920, без звука)
```
Опции build: `--theme neon|blood|ice|gold`, `--title`, `--subtitle`, `--floor-text`, `--tint 3d7bff` (цвет клона-соперника), `--round-time 60`, `--dmg 1.0`.

## Игра
- Режимы: **VS CPU** (3 уровня), **ДЕМО CPU vs CPU** (для роликов), **ТРЕНИРОВКА** (манекен).
- 3 раунда, таймер, HP с «отстающей» полосой, супер-шкала, комбо-счётчик, хит-стоп, искры, тряска камеры, слоумо на супере и K.O., облёт камеры на нокауте, синтез-звуки ударов, запись видео (● REC).
- Управление: ПК — A/D шаги, S/Space блок, J двоечка, K хай-кик, L серия силовых, I ножницы, U тычок, O супер. Телефон — экранные кнопки.

## Мувы (anims/, Mixamo FBX)
| роль | клип |
|---|---|
| стойка (кадр 0) / двоечка | Jab_Cross_2 |
| хай-кик | Mma_Kick_2 |
| серия силовых | Standing_Melee_Attack_Horizontal → Downward → Stable_Sword_Inward_Slash → Standing_Torch_Melee_Attack_01 |
| тычок | Standing_Torch_Melee_Attack_Stab |
| ножницы (сбивает) | Scissor_Kick_3 |
| супер | Baseball_Hit |
| блок | Center_Block_2 |
| шаги | Jog_Forward (назад — реверс) |
| выход на ринг | Jogging |
| реакции | Kidney_Hit, Big_Side_Hit, Big_Kidney_Hit, Receiving_An_Uppercut_2, Soccer_Trip (падение) |
| нокаут | Dying, Dying_2 |
| не используется пока | Defender |

Добавить мув: положи Mixamo FBX (**Without Skin**, 30 fps) в `anims/`, пропиши в `MOVES`/`REACT` в `engine/game.html` (clip = имя файла без .fbx, `seg` — кусок клипа 0..1, `hits` — окна удара `[от,до,урон,реакция]`, `range` — дальность в высотах бедра), пересобери.

## Как устроено
- `engine/bake.html` — ретаргет в headless Chrome: структурный поиск костей (руки/ноги/голова по именам + цепочки по иерархии, твисты/хелперы отбрасываются), перенос через мировые дельты с выравниванием направлений костей (A-pose/T-pose не важны), масштаб по длине ноги, root motion отделяется. На выходе компактный pose-pack (int16).
- `engine/game.html` — игра: свой проигрыватель поз с блендингом, без AnimationMixer. Модель вшита в base64, three.js r160 с jsdelivr.
