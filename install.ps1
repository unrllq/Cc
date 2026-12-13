# PROPS kit installer (Windows PowerShell)
#   irm https://raw.githubusercontent.com/unrllq/cc/props/install.ps1 | iex
$ErrorActionPreference = "Stop"
$Kit = if ($env:PROPS_KIT) { $env:PROPS_KIT } else { Join-Path $HOME "props-kit" }
if (Test-Path (Join-Path $Kit ".git")) { git -C $Kit pull --ff-only -q }
else { git clone --depth 1 --branch props https://github.com/unrllq/cc $Kit }
Push-Location $Kit; try { npm i --no-audit --no-fund --silent } catch { Write-Warning "npm i failed - rendering disabled" }; Pop-Location
foreach ($d in @("$HOME\.claude\skills", "$HOME\.codex\skills", "$HOME\.agents\skills", "$HOME\.cursor\skills")) {
  if ($d -notlike "*\.claude\*" -and -not (Test-Path (Split-Path $d))) { continue }
  New-Item -ItemType Directory -Force -Path "$d\props" | Out-Null
  Copy-Item "$Kit\skills\props\SKILL.md" "$d\props\SKILL.md" -Force; Write-Host "skill -> $d\props"
}
python "$Kit\tools\props.py" setup
Write-Host "Done. Kit: $Kit"
