import subprocess,re,sys,collections
for it in range(300):
    out=subprocess.run(['npx','tsc','-p','.','--noEmit'],capture_output=True,text=True).stdout
    errs=collections.OrderedDict()
    for m in re.finditer(r'^(src/[^()]+)\((\d+),(\d+)\): error TS1002',out,re.M):
        errs.setdefault(m.group(1),int(m.group(2)))
    if not errs: print('clean after',it); break
    for f,L in errs.items():
        lines=open(f).read().split('\n')
        lines[L-1]=lines[L-1]+'\\n'+lines[L]; del lines[L]
        open(f,'w').write('\n'.join(lines))
