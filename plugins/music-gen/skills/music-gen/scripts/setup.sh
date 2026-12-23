#!/usr/bin/env bash
# Ставит ACE-Step 1.5 для CPU: ~/ace (venv py3.12) + ~/ace-step (репо). ~3 мин + ~6 ГБ моделей при первой генерации.
set -e
[ -x ~/ace/bin/python ] && [ -d ~/ace-step/acestep ] && ~/ace/bin/python -c "import torch,diffusers" 2>/dev/null && { echo "already installed"; exit 0; }
command -v uv >/dev/null || pip install -q --break-system-packages uv
uv python install 3.12 >/dev/null
[ -x ~/ace/bin/python ] || uv venv -q -p 3.12 ~/ace
[ -d ~/ace-step/acestep ] || git clone -q --depth 1 https://github.com/ace-step/ACE-Step-1.5 ~/ace-step
export VIRTUAL_ENV=~/ace
uv pip install -q torch==2.10.0 torchaudio==2.10.0 torchvision==0.25.0 --index-url https://download.pytorch.org/whl/cpu
uv pip install -q "transformers>=4.51.0,<4.58.0" "diffusers>=0.37.0" scipy soundfile loguru einops accelerate diskcache numba \
  "vector-quantize-pytorch>=1.27.15" "torchao>=0.16.0,<0.17.0" toml modelscope typer-slim pytorch-wavelets pywavelets \
  "setuptools<72" huggingface_hub python-dotenv peft matplotlib fastapi
# Патч: на CPU грузить веса в bfloat16 (fp32 = 10 ГБ и OOM, bf16 = 5 ГБ)
~/ace/bin/python -I - <<'PY'
import os,re
f=os.path.expanduser("~/ace-step/acestep/core/generation/handler/init_service_orchestrator.py")
s=open(f).read()
old='self.dtype = torch.bfloat16 if resolved_device == "xpu" else torch.float32'
new='self.dtype = torch.bfloat16 if (resolved_device == "xpu" or (resolved_device == "cpu" and os.environ.get("ACESTEP_CPU_BF16", "1") == "1")) else torch.float32'
if new in s: print("patch already applied")
elif old in s: open(f,"w").write(s.replace(old,new)); print("patched cpu bf16")
else: print("WARNING: patch target not found — проверь dtype для cpu вручную")
PY
echo "installed"
