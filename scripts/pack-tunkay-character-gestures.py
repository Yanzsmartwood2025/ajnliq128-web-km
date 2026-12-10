"""Make tiny directional WebP pose sequences and waist-up confrontation art.
Usage: pack-tunkay-character-gestures.py SOURCE_DIRECTORY TARGET_DIRECTORY
Source files: character-named sheets, four columns, two directions, true RGBA.
"""
import hashlib, json, sys
from pathlib import Path
from PIL import Image
import numpy as np
from scipy import ndimage

source,target=map(Path,sys.argv[1:3])
target.mkdir(parents=True,exist_ok=True)
spec={
 'Aria':([380,380,530,650],535),
 'Joziel':([510,355,565,650],459),
 'Nayla':([390,395,475,660],544),
 'Lore':([440,405,400,700],520),
}
manifest={}
W,H=376,560
FOOT=545
def center(a,frac=.44):
    h,w=a.shape
    x=[]
    for line in a[round(h*frac):round(h*(frac+.085))]:
        bins=np.flatnonzero(np.diff(np.r_[False,line,False].astype(np.int8)))
        if len(bins)>1:
            l,r=max(zip(bins[::2],bins[1::2]),key=lambda b:b[1]-b[0]);x.append((l+r)/2)
    return np.median(x) if x else w/2
def slot(im,side,n):
    l,r=[round(im.width*i/4) for i in (n,n+1)]
    t,b=[round(im.height*i/2) for i in (side,side+1)]
    cell=im.crop((l,t,r,b))
    alpha=np.array(cell.getchannel('A'))
    yy,xx=np.nonzero(alpha>36)
    assert len(xx)>400 and yy.max()-yy.min()>.62*cell.height,(side,n,cell.size)
    return cell.crop((max(0,xx.min()-3),max(0,yy.min()-3),min(cell.width,xx.max()+4),min(cell.height,yy.max()+4)))
def art_bytes(im,path):
    im.save(path,quality=89,method=5)
for name,(timing,height) in spec.items():
    path=source/(name+'-gestos.png')
    sheet=Image.open(path).convert('RGBA')
    assert sheet.getchannel('A').getextrema()==(0,255)
    poses=[[slot(sheet,side,n) for n in range(4)] for side in range(2)]
    zoom=height/np.median([cell.height for side in poses for cell in side])
    manifest[name]={'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'timingMs':timing,'directions':{}}
    for side,cells in enumerate(poses,1):
        frames=[]
        for img in cells:
            x=center(np.array(img.getchannel('A'))>36)
            scaled=min(zoom,(W-6)/img.width,(H-27)/img.height)
            inner=img.resize((round(img.width*scaled),round(img.height*scaled)),Image.Resampling.LANCZOS)
            pad=max(0,min(W-inner.width,round(W/2-x*scaled)))
            base=Image.new('RGBA',(W,H))
            base.paste(inner,(pad,FOOT-inner.height))
            frames.append(base)
        slug=name.lower()+'-j'+str(side)
        clip=target/(slug+'-sprites.webp')
        assert len({hashlib.sha256(f.tobytes()).digest() for f in frames})==4
        frames[0].save(clip,save_all=True,append_images=frames[1:],duration=timing,loop=0,quality=87,method=5,minimize_size=False)
        assert Image.open(clip).n_frames==4
        # Crop the actual directional guard from head to waist, no mirrored faces.
        img=cells[3]
        cut=img.crop((0,0,img.width,round(img.height*(.61 if name=='Joziel' else .56))))
        box=cut.getbbox()
        cut=cut.crop((max(0,box[0]-4),0,min(cut.width,box[2]+4),cut.height))
        width,height2=(416,465)
        z=min((width-8)/cut.width,(height2-8)/cut.height)
        cut=cut.resize((round(cut.width*z),round(cut.height*z)),Image.Resampling.LANCZOS)
        card=Image.new('RGBA',(width,height2))
        card.paste(cut,((width-cut.width)//2,height2-cut.height))
        face=target/(slug+'-close.webp')
        art_bytes(card,face)
        manifest[name]['directions'][f'j{side}']={'frames':4,'baseline':FOOT,'size':[W,H],'closeup':face.name}
        print(clip.name,clip.stat().st_size,face.name,face.stat().st_size)
(target.parent/'preparation-sprites-source.json').write_text(json.dumps(manifest,indent=2)+'\n')
