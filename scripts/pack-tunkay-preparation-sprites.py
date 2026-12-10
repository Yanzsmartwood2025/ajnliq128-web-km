"""Pack four genuinely different source silhouettes without morphing."""
import hashlib, json, sys
from pathlib import Path
import numpy as np
from scipy import ndimage
from PIL import Image

ROOT=Path(sys.argv[1])
OUTPUT=Path(sys.argv[2])
OUTPUT.mkdir(parents=True,exist_ok=True)
W,H=386,584
BOTTOM=565
names=['Aria','Joziel','Nayla','Lore']
heights={'Aria':535,'Joziel':459,'Nayla':544,'Lore':520}
log={}

def boxes(im):
    labels,_=ndimage.label(np.asarray(im.getchannel('A'))>34)
    out=[]
    for j,region in enumerate(ndimage.find_objects(labels),1):
        yy,xx=region
        if yy.stop-yy.start<im.height*.18 or xx.stop-xx.start<im.width*.055: continue
        if (labels[region]==j).sum()<800: continue
        out.append((xx.start,yy.start,xx.stop,yy.stop))
    return out

def torso_center(cut,character):
    a=np.asarray(cut.getchannel('A'))>35
    h,w=a.shape
    start,stop=(.46,.56) if character=='Joziel' else (.44,.52)
    estimates=[]
    for line in a[round(h*start):round(h*stop)]:
        on=np.r_[False,line,False].astype(np.int8)
        edges=np.flatnonzero(np.diff(on))
        segments=list(zip(edges[::2],edges[1::2]))
        if segments:
            x1,x2=max(segments,key=lambda pair:pair[1]-pair[0]);estimates.append((x1+x2)/2)
    return float(np.median(estimates)) if estimates else w/2

for n in names:
    file=ROOT/(n+'-sprites.png')
    im=Image.open(file).convert('RGBA')
    ps=boxes(im);half=im.height/2
    rows=[sorted((b for b in ps if ((b[1]+b[3])/2>=half)==side),key=lambda b:b[0]) for side in (False,True)]
    assert all(len(row)==4 for row in rows), (n,rows)
    height0=np.median([row[0][3]-row[0][1] for row in rows])
    scale=heights[n]/height0
    log[n]={'sha256':hashlib.sha256(file.read_bytes()).hexdigest(),'directions':{}}
    for i,row in enumerate(rows,1):
        fs=[]
        for left,top,right,bottom in row:
            crop=im.crop((max(0,left-4),max(0,top-4),min(im.width,right+4),min(im.height,bottom+4)))
            anchor=torso_center(crop,n)*scale
            crop=crop.resize((round(crop.width*scale),round(crop.height*scale)),Image.Resampling.LANCZOS)
            px=round(W/2-anchor); px=max(0,min(W-crop.width,px))
            py=BOTTOM-crop.height
            assert py>=0 and px>=0, (n,i,crop.size)
            canvas=Image.new('RGBA',(W,H));canvas.paste(crop,(px,py));fs.append(canvas)
        # Actual independent frames only: neutral, adjust, shake off, guard.
        # Hold the pose rather than fabricating in-between frames.
        path=OUTPUT/(n.lower()+'-j'+str(i)+'-sprites.webp')
        fs[0].save(path,save_all=True,append_images=fs[1:],duration=[500,390,185,1660],loop=0,quality=88,method=5,minimize_size=False)
        with Image.open(path) as j: assert j.n_frames==4
        log[n]['directions'][f'j{i}']={'frames':4,'foot':BOTTOM,'renderHeight':heights[n]}
        print(path.name,path.stat().st_size)
Path(OUTPUT.parent/'preparation-sprites-source.json').write_text(json.dumps(log,indent=2)+'\n')
