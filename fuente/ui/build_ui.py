import base64, json, sys, os
mode = sys.argv[1] if len(sys.argv)>1 else 'lo'
A='assets_lo' if mode=='lo' else 'assets_hi'
ext='webp' if mode=='lo' else 'png'
man=json.load(open('manifest.json'))
def b64(p,mime): return 'data:%s;base64,%s'%(mime,base64.b64encode(open(p,'rb').read()).decode())
assets={}
for n,k in man.items(): assets[k]=b64('%s/%s.%s'%(A,k,ext),'image/'+('webp' if ext=='webp' else 'png'))
assets['__map']=b64(A+'/map.jpg','image/jpeg')
cards={}
for f in os.listdir(A+'/cards'):
    cards[f[:-4]]=b64(A+'/cards/'+f,'image/jpeg')
weights=open('../game/weights.json').read()
engine=open('../game/engine.js').read()
three=open('node_modules/three/build/three.min.js').read()
ui=''.join(open('src/'+f).read()+'\n' for f in sorted(os.listdir('src')) if f.endswith('.js'))
data='window.ASSETS=%s;window.CARDIMG=%s;window.WEIGHTS=%s;'%(json.dumps(assets),json.dumps(cards),weights)
pdfs=[('reglamento','Reglamento (Living Rules 1.1)'),('ayuda_living_rules','Ayuda de jugador: Living Rules 1.1'),('playbook','Playbook (escenarios y ejemplos)'),('reglas_opcionales','Reglas opcionales oficiales')]
pd=[{'id':i,'name':n,'b64':base64.b64encode(open('../pdfs/%s_%s.pdf'%(i,mode),'rb').read()).decode()} for i,n in pdfs]
pdfdata='window.PDFS=%s;window.PDFWORKER=%s;'%(json.dumps(pd),json.dumps(open('node_modules/pdfjs-dist/build/pdf.worker.min.js').read()))
pdfjs=open('node_modules/pdfjs-dist/build/pdf.min.js').read()
t=open('template.html').read()

t=t.replace('/*THREE*/',three).replace('/*ENGINE*/',engine+'\nvar GameEngine=(typeof module!=="undefined"&&module.exports)?module.exports:window.GameEngine;').replace('/*DATA*/',data).replace('/*UI*/',ui)
t=t.replace('/*PDFJS*/',pdfjs).replace('/*PDFDATA*/',pdfdata)
os.makedirs('dist',exist_ok=True)
out='dist/index_%s.html'%mode
open(out,'w').write(t); print(out, len(t)//1024,'KB')
