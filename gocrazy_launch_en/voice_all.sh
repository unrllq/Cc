G=/root/.claude/plugins/synced/314c6f1e-baf2-4c39-8897-38d02db5bbaf_491ea917-7205-4fc0-a1aa-199456510cab/gocrazy/skills/gocrazy/gocrazy.py
for v in v1_fame v2_factory v3_madebyclaude; do
  python3 $G voice /home/user/Cc/gocrazy_launch_en/$v /home/user/Cc/gocrazy_launch_en/$v/script.txt --lang en > /home/user/Cc/gocrazy_launch_en/$v/voice.log 2>&1
  echo "$v done: $(tail -c 300 /home/user/Cc/gocrazy_launch_en/$v/voice.log | head -c 120)"
done
