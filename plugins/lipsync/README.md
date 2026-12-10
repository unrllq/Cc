# lipsync: говорящая девушка (текст → Google-голос → видео)

```bash
cd plugins/lipsync/engine
bash setup.sh
python3 talk.py "Hey guys, today I'll show you something crazy" -o out.mp4
python3 talk.py "Привет! Это я." --vertical --subs -o reel.mp4
```

Персональная липсинк-модель, собранная из 3 клипов (45 с, 1083 кадра). Рот, зубы и челюсть берутся из её настоящих кадров, поэтому картинка остаётся фотореалистичной. Подробности и все флаги описаны в `skills/lipsync/SKILL.md`.

Установка как плагин Claude Code: `/plugin marketplace add unrllq/cc`, затем `/plugin install lipsync@unrllq`.
