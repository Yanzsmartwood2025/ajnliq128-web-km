"""Compile independently authored 4x2 RGBA sheets into menu sprite loops.

Arguments: original sheet folder, in-between sheet folder, sequence JSON, output folder.
Each directional sequence references numbered poses from the two sheets. All frames
are independent art; this only centers, scales, and encodes them together.
"""
import hashlib,json,sys
from pathlib import Path
import numpy as np
from PIL import Image

originals,inbetweens,plan,out=map(Path,sys.argv[1:])
plan=json.loads(plan.read_text())
W,H,FOOT=376,560,545
sizes={'Aria':535,'Joziel':459,'Nayla':544,'Lore':520}
manifest={}
def tile(im,r,c,columns):
    x1,x2=(round(im.width*i/columns) for i in (c,c+1))
    y1,y2=(round(im.height*i/2) for i in (r,r+1))
    s=im.crop((x1,y1,x2,y2))
    a=np.asarray(s.getchannel('A'))
    yy,xx=np.nonzero(a>37)
    assert len(xx)>500 and yy.max()-yy.min()>.60*s.height, (r,c,s.size)
    return s.crop((max(0,xx.min()-3),max(0,yy.min()-3),min(s.width,xx.max()+4),min(s.height,yy.max()+4)))
def torso_center(image,band):
    a=np.asarray(image.getchannel('A'))>55
    h,w=a.shape
    mids=[]
    for row in a[round(h*band):round(h*(band+.07))]:
        ix=np.flatnonzero(np.diff(np.r_[False,row,False].astype(np.int8)))
        if len(ix)>=2:
            l,r=max(zip(ix[::2],ix[1::2]),key=lambda pair:pair[1]-pair[0])
            mids.append((l+r)/2)
    return float(np.median(mids)) if mids else w/2
def scene(img,scale,band,shift=0):
    scale=min(scale,(W-10)/img.width,(H-27)/img.height)
    center=torso_center(img,band)
    pic=img.resize((round(img.width*scale),round(img.height*scale)),Image.Resampling.LANCZOS)
    x=max(0,min(W-pic.width,round(W/2+shift-center*scale)))
    dest=Image.new('RGBA',(W,H))
    dest.paste(pic,(x,FOOT-pic.height))
    return dest
for name,height in sizes.items():
    files={kind:folder/(name+suffix+'.png') for kind,folder,suffix in [('o',originals,'-gestos'),('n',inbetweens,'-intermedios')]}
    if name=='Joziel':
        files['e']=inbetweens/(name+'-mano-receptora.png')
    sheets={kind:Image.open(f).convert('RGBA') for kind,f in files.items()}
    assert all(s.getchannel('A').getextrema()==(0,255) for s in sheets.values())
    tiles={k:[[tile(s,i,j,2 if k=='e' else 4) for j in range(2 if k=='e' else 4)] for i in range(2)] for k,s in sheets.items()}
    scales={k:height/np.median([im.height for row in ts for im in row]) for k,ts in tiles.items()}
    manifest[name]={'sources':{k:hashlib.sha256(f.read_bytes()).hexdigest() for k,f in files.items()},'directions':{}}
    for side,row in [('j1',0),('j2',1)]:
        order=plan[name][side]
        frames=[];duration=[]
        for key,hold,*shift in order:
            kind=key[0];j=int(key[1])
            fr=scene(tiles[kind][row][j],scales[kind],.49 if name=='Joziel' else .45,shift[0] if shift else 0)
            frames.append(fr);duration.append(hold)
        assert len(set(hashlib.sha256(fr.tobytes()).digest() for fr in frames))==len(frames)
        assert all(542<=fr.getchannel('A').getbbox()[3]<=547 for fr in frames)
        assert len(frames)>=7
        path=out/(name.lower()+'-'+side+'-sprites.webp')
        frames[0].save(path,save_all=True,append_images=frames[1:],duration=duration,loop=0,quality=84,method=5,minimize_size=False)
        assert Image.open(path).n_frames==len(frames)
        assert path.stat().st_size<=690*1024,(path,path.stat().st_size)
        manifest[name]['directions'][side]={'poses':[x[0] for x in order],'timingMs':duration,'baseline':FOOT,'closeup':name.lower()+'-'+side+'-close.webp'}
        print(name,side,len(frames),path.stat().st_size)
(out.parent/'preparation-warmup-source.json').write_text(json.dumps(manifest,indent=2)+'\n')
