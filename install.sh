#!/usr/bin/env bash
# PROPS kit installer (macOS / Linux)
#   curl -fsSL https://raw.githubusercontent.com/unrllq/cc/props/install.sh | bash
set -e
KIT="${PROPS_KIT:-$HOME/props-kit}"
if [ -d "$KIT/.git" ]; then echo "→ обновляю $KIT"; git -C "$KIT" pull --ff-only -q
else echo "→ клонирую кит в $KIT (~250 МБ)"; git clone --depth 1 --branch props https://github.com/unrllq/cc "$KIT"; fi
( cd "$KIT" && npm i --no-audit --no-fund --silent ) || echo "!! npm i не прошёл — рендер не заработает, загрузчик и модели ок"
# skill for every agent that reads ~/.<agent>/skills/<name>/SKILL.md
for d in "$HOME/.claude/skills" "$HOME/.codex/skills" "$HOME/.agents/skills" "$HOME/.cursor/skills"; do
  case "$d" in *".claude/"*) ;; *) [ -d "$(dirname "$d")" ] || continue ;; esac
  mkdir -p "$d/props" && cp "$KIT/skills/props/SKILL.md" "$d/props/SKILL.md" && echo "✔ скилл → $d/props"
done
python3 "$KIT/tools/props.py" setup || true
echo "Готово. Кит: $KIT   |  Claude Code: скилл 'props' (или плагин: /plugin marketplace add unrllq/cc#props → /plugin install props@unrl-props)"
