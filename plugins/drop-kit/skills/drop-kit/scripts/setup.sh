#!/usr/bin/env bash
# DROP KIT: библиотеки в отдельный venv ~/drop-env (раз за сессию, ~1 мин). Дальше все скрипты: ~/drop-env/bin/python
set -e
[ -x ~/drop-env/bin/python ] || python3 -m venv ~/drop-env
~/drop-env/bin/python -c "import numpy, skimage, PIL, matplotlib, playwright" 2>/dev/null || ~/drop-env/bin/pip install -q numpy scikit-image pillow matplotlib playwright
~/drop-env/bin/python - <<'PY'
import os, sys
sys.path.insert(0, os.environ.get('DK', '.'))
from playwright.sync_api import sync_playwright
exe = next((p for p in (os.environ.get('CHROME', ''), '/opt/pw-browsers/chromium', '/usr/bin/chromium', '/usr/bin/google-chrome') if p and os.path.exists(p)), None)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=exe); print('браузер ок:', b.version); b.close()
PY
command -v ffmpeg >/dev/null && echo "ffmpeg ок" || echo "нет ffmpeg: apt-get install -y ffmpeg"
