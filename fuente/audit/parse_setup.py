# Extrae las tablas de preparación del playbook (independiente del motor) -> JSON
import pdfplumber, json
pdf=pdfplumber.open('/home/claude/work/rules/VUCA_1812_PLAYBOOK_ONL_JAN24_2.pdf')
pages={'june':{'RU':[5,6],'FR':[6]},'july':{'RU':[9],'FR':[10]},'august':{'RU':[13],'FR':[14]},'october':{'RU':[17],'FR':[18]}}
def tables(p):
    ws=p.extract_words(); hs=[w for w in ws if w['text']=='LOCATION'] or [w for w in ws if w['text']=='FORCE' and w['x0']>100]
    res=[]
    for h in hs:
        f=[w for w in ws if w['text']=='FORCE' and abs(w['top']-h['top'])<3][0]
        if h is f: h=dict(h); h['x0']=60
        n=[w for w in ws if w['text']=='HISTORICAL' and abs(w['top']-h['top'])<3][0]
        res.append((h['top'],h['x0']-3,f['x0']-3,n['x0']-3))
    return res
def parse(p,top,x0,x1,x2,ybot):
    ys=sorted({round(l['top'],1) for l in p.lines if l['x1']-l['x0']>100 and l['top']>top and l['top']<ybot and abs(l['bottom']-l['top'])<2})
    fp=[w['top'] for w in p.extract_words() if w['text']=='FORCE' and w['next_word' if False else 'top']>top+20 and w['x0']<x2] if False else []
    pool=[w['top'] for w in p.extract_words() if w['text']=='POOL' and w['top']>top]
    ys=sorted(set(ys+[round(top+9,1)]+([round(pool[0]-6,1)] if pool else [])))
    items=[]
    import re, itertools
    HEAD=re.compile(r'^(LOCATION|THE RESERVE ARMY|INTERIOR FORCES|NORTHERN FORCES|CENTRAL / EASTERN FORCES|CENTRAL / EASTERN|CENTRAL FORCES|REAR AREA FORCES|SOUTHERN FORCES|FORCES)\s*')
    def lines_of(box):
        ws=p.crop(box).extract_words()
        g={}
        for w in ws: g.setdefault(round(w['top']),[]).append(w)
        return [(y,' '.join(x['text'] for x in sorted(v,key=lambda q:q['x0']))) for y,v in sorted(g.items())]
    for a,b in zip(ys,ys[1:]):
        if b-a<6: continue
        ll=lines_of((x0,a+0.5,x1,b-0.5)); fl=lines_of((x1,a+0.5,x2,b-0.5))
        # nombres: agrupar líneas hasta que una termine en (X#)
        names=[];cur=[]
        for y,t in ll:
            t=HEAD.sub('',t)
            if not t or t in ('FORCE',): continue
            cur.append((y,t))
            if re.search(r'\([A-Z]\d\)\s*$',t):
                names.append((sum(c[0] for c in cur)/len(cur),' '.join(c[1] for c in cur))); cur=[]
        if cur: names.append((sum(c[0] for c in cur)/len(cur),' '.join(c[1] for c in cur)))
        fl=[(y,t) for y,t in fl if t!='FORCE']
        if len(names)<=1:
            items.append((names[0][1] if names else '',[t for y,t in fl]))
            continue
        best=None
        n=len(names);m=len(fl)
        for cuts in itertools.combinations_with_replacement(range(m+1),n-1):
            bounds=(0,)+cuts+(m,); cost=0
            for i in range(n):
                seg=fl[bounds[i]:bounds[i+1]]
                if seg: cost+=(names[i][0]-sum(q[0] for q in seg)/len(seg))**2
                else: cost+=400
            if best is None or cost<best[0]: best=(cost,bounds)
        for i in range(n): items.append((names[i][1],[t for y,t in fl[best[1][i]:best[1][i+1]]]))
    return items
out={}
for sc,d in pages.items():
    out[sc]={}
    for side,pl in d.items():
        items=[]
        for pi in pl:
            p=pdf.pages[pi]; tb=tables(p)
            ws=p.extract_words()
            # tablas de la página: elegir por título
            for k,(top,x0,x1,x2) in enumerate(tb):
                title=[w for w in ws if w['text']=='SETUP' and w['top']<top and top-w['top']<30]
                words=' '.join(w['text'] for w in ws if w['top']<top and top-w['top']<30)
                is_ru='RUSSIAN' in words
                if (side=='RU')!=is_ru: continue
                ybot=tb[k+1][0] if k+1<len(tb) and tb[k+1][0]>top else p.height
                items+=parse(p,top,x0,x1,x2,ybot)
        out[sc][side]=items
json.dump(out,open('/home/claude/work/game/audit/playbook_setup.json','w'),ensure_ascii=False,indent=0)
for sc in out:
    for sd in out[sc]: print(sc,sd,len(out[sc][sd]))
