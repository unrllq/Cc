import re,sys,os
# Adapt an original 21st component for video: python3 scripts/prep.py <name> [...]  (run from engine/)
SRC=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','components','src')
names=sys.argv[1:]
for n in names:
    s=open(f'{SRC}/{n}.tsx').read()
    # cut trailing install notes
    s=s.split('/* ===== ')[0]
    lines=s.split('\n')
    # demo starts at the last line importing from "@/components/ui/"
    idx=[i for i,l in enumerate(lines) if re.match(r'\s*import .*["\']@/components/ui/',l)]
    if idx:
        cut=idx[-1]
        while cut>0 and (lines[cut-1].startswith('import') or lines[cut-1].strip() in ('','"use client"','"use client";',"'use client'",'demo.tsx') or lines[cut-1].strip().endswith('.tsx')): cut-=1
        lines=lines[:cut]
    if lines and lines[0].strip().endswith('.tsx'): lines=lines[1:]
    s='\n'.join(lines)
    s=re.sub(r'\bwindow\.requestAnimationFrame\b','vRaf',s); s=re.sub(r'(?<![\w.])requestAnimationFrame\b','vRaf',s)
    s=re.sub(r'\bwindow\.cancelAnimationFrame\b','vCaf',s); s=re.sub(r'(?<![\w.])cancelAnimationFrame\b','vCaf',s)
    s=s.replace('performance.now()','vNow()').replace('Date.now()','vNow()')
    s=re.sub(r'\bwindow\.setTimeout\b','vSetTimeout',s); s=re.sub(r'(?<![\w.])setTimeout\b','vSetTimeout',s)
    s=re.sub(r'\bwindow\.clearTimeout\b','vClearTimeout',s); s=re.sub(r'(?<![\w.])clearTimeout\b','vClearTimeout',s)
    s=re.sub(r'\bwindow\.setInterval\b','vSetInterval',s); s=re.sub(r'(?<![\w.])setInterval\b','vSetInterval',s)
    s=re.sub(r'\bwindow\.clearInterval\b','vClearInterval',s); s=re.sub(r'(?<![\w.])clearInterval\b','vClearInterval',s)
    s=re.sub(r'new\s+IntersectionObserver\b','new VIO',s)
    s=re.sub(r'^(\s*["\']use client["\'];?\s*\n)?','',s,count=1)
    s='import { vRaf, vCaf, vNow, vSetTimeout, vClearTimeout, vSetInterval, vClearInterval, VIO } from "@/clock";\n'+s
    s=s.replace('/\n/g','/\\n/g')
    open(f'src/ui/{n}.tsx','w').write(s); print(n, len(s))
