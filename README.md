# GOCRAZY — плагин Claude Code (by UNRL)

Движок длинных роликов для YouTube с ведущей Селебой: сценарий → голос zlata → тайминг по словам → кинетическая типографика, UI, 3D-пропсы, переходы → музыка и SFX → мастер 1440p30 → части до 95 МБ.

## Установка из GitHub (рекомендуется)
В Claude Code:
```
/plugin marketplace add unrllq/cc#gocrazy
/plugin install gocrazy@unrl-gocrazy
```
Плюс 3D-пропсы:
```
/plugin marketplace add unrllq/cc#props
/plugin install props@unrl-props
```
Плюс голос и музыка: плагины `voice-clone` и `music-gen`.

## Установка из архива
1. Распакуй `gocrazy-plugin.zip`.
2. Клипы ведущей: распакуй `gocrazy-host-clips-1.zip`, `-2.zip` и `-3.zip` в `gocrazy-plugin/skills/gocrazy/assets/host/` (без них ролики соберутся, но без ведущей).
3. В Claude Code: `/plugin marketplace add /путь/к/gocrazy-plugin` → `/plugin install gocrazy@unrl-gocrazy`.

Первый запуск: `python3 skills/gocrazy/gocrazy.py setup`.
Как работает: `skills/gocrazy/SKILL.md`. Пример выпуска: `skills/gocrazy/examples/ep01_fake_shop/`.
