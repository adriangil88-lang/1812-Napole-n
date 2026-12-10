# Compara la preparación del motor con el playbook (parseado del PDF). Independiente del código del motor.
import json,re,unicodedata,sys
pb=json.load(open('/home/claude/work/game/audit/playbook_setup.json')); eng=json.load(open('/tmp/eng_setup.json'))
names=eng['nodes']
def norm(s): s=unicodedata.normalize('NFD',s); s=''.join(c for c in s if not unicodedata.combining(c)); return re.sub(r'[^a-z0-9]','',s.lower())
nm={norm(n):i for i,n in enumerate(names)}
alias={'szcuczya4':'szczuczya4','kievd6':'kievd6','prussiaa3':'prussiaa3','grandduchyofwarsawnortha4':'grandduchynortha4','grandduchyofwarsawsoutha5':'grandduchysoutha5','dunaburgc1':'dunaburgc1'}
def find(loc):
    loc=re.sub(r'\s+',' ',loc)
    m=re.match(r'(.+?\([A-Z]\d\))(.*)',loc)   # ignorar texto sobrante
    base=m.group(1) if m else loc
    base=re.sub(r'^(CENTRAL / EASTERN|CENTRAL|REAR AREA)\s*FORCES\s*','',base)
    mm=re.match(r'(?i)nameless.*\(([A-Z]\d)\)',base)
    if mm: base='Nameless '+mm.group(1)+'-1'
    base=base.replace('Szcuczy','Szczuczy').replace('Dokhuvshchina','Dukhovshchina')
    k=norm(base); k=alias.get(k,k)
    if k in nm: return nm[k]
    k2=norm(re.sub(r'\([A-Z]\d\)','',base))
    for n,i in nm.items():
        if norm(re.sub(r'\([A-Z]\d\)','',names[i]))==k2: return i
    return None
TYPE={'cav':'C','infantry':'I','cavalry':'C','cossack':'K','guard':'G','pr':'P','au':'A'}
LEAD={'wittgenstein','alexander','barclay','platov','bagration','tormasov','tormassov','kutuzov','chichagov','napoleon','murat','eugene','jerome','schwarzenberg','schwartzenberg','davout'}
def parse_force(lines):
    u={};x={};dep=False;lead=[]
    for l in lines:
        for part in re.split(r',\s*',l):
            t=part.strip()
            if not t: continue
            if t.lower().startswith('depot'): dep=True; continue
            m=re.match(r'(\d+)\s*(Exh\.?\s*)?(PR\.?|AU\.?|Pr\.?|Au\.?)?\s*(Infantry|Cavalry|Cav|Cossack|Guard)?\.?\s*SP',t.replace('Exh.','Exh. '),re.I)
            if m:
                n=int(m.group(1)); ex=bool(m.group(2)); nat=(m.group(3) or '').strip('. ').lower(); ty=(m.group(4) or '').lower()
                k=TYPE[nat] if nat and nat in TYPE and not ty or (nat and ty and nat in TYPE) else TYPE.get(ty)
                if nat and nat in TYPE: k=TYPE[nat]
                (x if ex else u)[k]=(x if ex else u).get(k,0)+n; continue
            key=norm(t).replace('debolly','').replace('detolly','')
            nk=norm(t.split()[0])
            if nk in {norm(l2) for l2 in LEAD} or nk in ('barclay','jerome','eugene','napoleon','murat'):
                lead.append({'schwartzenberg':'schwarzenberg','tormassov':'tormasov'}.get(nk,nk)); continue
            pass
    return u,x,dep,lead
def eng_side(sc,side):
    d={}
    for e in eng[str(sc)]['data'][side]:
        d.setdefault(e['area'],{'u':{},'x':{},'dep':False,'lead':[]})
        r=d[e['area']]
        for k,v in e['units'].items(): r['u'][k]=r['u'].get(k,0)+v
        for k,v in e['xunits'].items(): r['x'][k]=r['x'].get(k,0)+v
        r['dep']=r['dep'] or e['depot']; r['lead']+=e['leaders']
    return d
bad=0
for sc in range(1,7):
    setup=eng[str(sc)]['setup']
    for side in ('RU','FR'):
        pbs={}
        for loc,forces in pb[setup][side]:
            i=find(loc)
            if i is None:
                if forces and re.search(r'SP|Depot',' '.join(forces)) and not re.search(r'FORCE POOL|CASUALTIES',loc): print(f'esc{sc} {side}: ubicación no reconocida {loc!r} {forces}'); bad+=1
                continue
            u,x,dep,lead=parse_force(forces)
            r=pbs.setdefault(i,{'u':{},'x':{},'dep':False,'lead':[]})
            for k,v in u.items(): r['u'][k]=r['u'].get(k,0)+v
            for k,v in x.items(): r['x'][k]=r['x'].get(k,0)+v
            r['dep']=r['dep'] or dep; r['lead']+=lead
        es=eng_side(sc,side)
        for i in sorted(set(pbs)|set(es)):
            a=pbs.get(i,{'u':{},'x':{},'dep':False,'lead':[]}); b=es.get(i,{'u':{},'x':{},'dep':False,'lead':[]})
            if a['u']!=b['u'] or a['x']!=b['x'] or a['dep']!=b['dep'] or sorted(a['lead'])!=sorted(b['lead']):
                bad+=1; print(f'esc{sc} {side} {names[i]}: playbook {a} / motor {b}')
print('diferencias:',bad)
