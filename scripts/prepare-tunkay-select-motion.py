"""Render lightweight, linked menu poses from final portraits, never modifying
the battle atlases. Requires Pillow, NumPy and SciPy. Run at repository root."""
import math
from pathlib import Path
from PIL import Image, ImageDraw
import numpy as np
from scipy.ndimage import map_coordinates

ROOT = Path('public/tunkay')
DEST = ROOT / 'select-motion'
DEST.mkdir(exist_ok=True)
# Coordinates relative to tight alpha bounds. Head pivot at the base of the
# neck; each arm gets separate hand/elbow fields. Different sides authored,
# never use a mirrored Aria braid or Joziel tattoo.
RIGS = {
    'aria-j1': ('aria-select-j1', (.51,.20), ((.07,.56,.18,.38),(.61,.53,.71,.35)),  1, 0.2),
    'aria-j2': ('aria-select-j2', (.39,.20), ((.32,.46,.10,.34),(.80,.55,.70,.38)), -1, 0.2),
    'lore':    ('lore-full-body',(.57,.17), ((.43,.39,.14,.29),(.88,.18,.95,.30)),  1, 0.7),
    'nayla-j1':('nayla-select-j1',(.50,.18),((.15,.54,.18,.39),(.91,.53,.88,.39)),  1, 1.6),
    'nayla-j2':('nayla-select-j2',(.43,.18),((.11,.54,.13,.39),(.81,.54,.81,.38)), -1, 1.6),
    'joziel-j1':(None,(.58,.35),((.24,.63,.22,.49),(.92,.56,.85,.45)),  1, 2.2),
    'joziel-j2':(None,(.45,.35),((.12,.60,.15,.47),(.82,.64,.81,.49)), -1, 2.2),
}
WIDTH, HEIGHT = 368, 584
X, Y = np.meshgrid(np.arange(WIDTH, dtype=np.float32), np.arange(HEIGHT, dtype=np.float32))

def ripple(t, start, stop):
    if not start < t < stop:
        return 0
    return math.sin(math.pi*(t-start)/(stop-start))**2

def frame_for(im, subject_box, rig, t):
    left,top,r,b = subject_box
    w,h = r-left,b-top
    u,v = (X-left)/w,(Y-top)/h
    _,(nx,ny),arms,sign,offset = rig
    # Shoulder roll and elastic follow-through are staggered; boots and
    # lower silhouette do not translate, and the facial shape rotates rigidly.
    neck = (ripple(t,.26,.63)-.73*ripple(t,.58,.90))
    breathe = math.sin(2*math.pi*t)
    head = np.clip((ny+.065-v)/.105,0,1)
    head = head**2 * (3-2*head)
    angle = neck * .145 * sign
    c,s = math.cos(angle),math.sin(angle)
    vx,vy = X-(left+w*nx),Y-(top+h*ny)
    dx = head * ((c-1)*vx-s*vy + neck*sign*.012*h)
    dy = head * (s*vx+(c-1)*vy - .004*h*neck)
    upper = np.clip((.68-v)/.31,0,1)
    dy += upper * .005*h*breathe
    for i,(hx,hy,ex,ey) in enumerate(arms):
        # Use narrow independent wrist and elbow fields, not a wobble of the
        # whole photo. Higher hands on Lore stay with the original hair pose.
        wr = np.exp(-((u-hx)/.145)**2-((v-hy)/.14)**2)
        el = np.exp(-((u-ex)/.17)**2-((v-ey)/.11)**2)
        # Adjustment inward, hold, then two short shakes with independent elbows.
        start=.075+i*.255+offset*.012
        gather=ripple(t,start,start+.24)
        tap=ripple(t,start+.19,start+.29)
        flick=ripple(t,start+.255,start+.375)
        after=ripple(t,start+.34,start+.46)
        # Pull the wrist toward the fighting stance, then release outward.
        inward=1 if hx<.50 else -1
        scope=np.clip((.79-v)/.25,0,1)
        reach=.80 if offset==.7 else 1.
        dx+=scope*reach*h*inward*(-(.066*wr+.023*el)*gather+(.046*wr+.013*el)*flick-(.022*wr+.007*el)*after)
        dy+=scope*reach*h*((.074*wr+.022*el)*gather-(.028*wr+.009*el)*tap+(.015*wr+.005*el)*flick)
    coords=[Y+dy,X+dx]
    warped=np.stack([map_coordinates(im[...,k],coords,order=1,mode='constant',cval=0) for k in range(4)],axis=-1)
    alpha=warped[...,3:4]
    warped[...,:3]=np.divide(warped[...,:3]*255,alpha,out=np.zeros_like(warped[...,:3]),where=alpha>0)
    result=Image.fromarray(np.clip(warped,0,255).astype(np.uint8),'RGBA')
    grit=Image.new('RGBA',result.size); brush=ImageDraw.Draw(grit)
    # The dust is separate from the body and small enough not to obscure hands.
    for i,(hx,hy,_,_) in enumerate(arms):
        since=t-(.35+i*.255+offset*.012)
        if not 0<since<.11:continue
        progress=since/.11
        away=-1 if hx<.5 else 1
        for j in range(6):
            x=left+w*hx+away*(3+(j+2)*2.7*progress)
            y=top+h*hy+(j-2)*2.3+(j%3-1)*11*progress
            size=.4+(j%3)*.30
            brush.ellipse((x-size,y-size,x+size,y+size),fill=(209,199,180,round((1-progress)*(99-j*7))))
    return Image.alpha_composite(result,grit)

def render(id,rig):
    base=rig[0]
    if base:
        source=Image.open(ROOT/'brand'/f'{base}.webp').convert('RGBA')
    else:
        facing='right' if id.endswith('j1') else 'left'
        source=Image.open(ROOT/'gesture-art'/f'joziel-{facing}.webp').convert('RGBA').crop((0,0,280,280))
    box=source.getchannel('A').point(lambda a: 255 if a>24 else 0).getbbox()
    cropped=source.crop((max(0,box[0]-2),max(0,box[1]-2),min(source.width,box[2]+2),min(source.height,box[3]+2)))
    ratio=.797 if id.startswith('joziel') else .908 if id=='lore' else .924 if id.startswith('aria') else .94
    h=round(HEIGHT*ratio)
    scaled=cropped.resize((round(cropped.width*h/cropped.height),h),Image.Resampling.LANCZOS)
    canvas=Image.new('RGBA',(WIDTH,HEIGHT))
    canvas.paste(scaled,((WIDTH-scaled.width)//2,HEIGHT-17-scaled.height))
    subject_box=canvas.getchannel('A').point(lambda a:255 if a>24 else 0).getbbox()
    a=np.asarray(canvas,dtype=np.float32).copy()
    a[...,:3]*=a[...,3:4]/255
    # Five distinct phases; 32 interpolated frames rather than ping-pong or
    # cross-fading different faces. Long enough for the player to catch each cue.
    frames=[frame_for(a,subject_box,rig,i/32) for i in range(32)]
    frames[0].save(DEST/f'{id}.webp',save_all=True,append_images=frames[1:],duration=[225]+[79]*30+[165],loop=0,quality=74,method=3,minimize_size=True)
    # Static face art, generated only by cropping the official exact same head.
    # Give every opponent its own directional source; Lore already uses the
    # symmetric facing convention of the existing selection art.
    l,t,r,b=box; height=b-t
    if id.startswith('joziel'):
        u=rig[1][0]; frac=.54
    else:
        u=rig[1][0]; frac=.30
    side=round(height*frac)
    cx=l+(r-l)*u
    square=source.crop((round(cx-side*.5),t-8,round(cx+side*.5),t+side-8))
    if max(square.size)>294: square.thumbnail((294,294),Image.Resampling.LANCZOS)
    square.save(DEST/f'{id}-face.webp',quality=89,method=5)
    print(id,len(frames),(DEST/f'{id}.webp').stat().st_size)

if __name__=='__main__':
    import sys
    for k,v in RIGS.items():
        if not sys.argv[1:] or k in sys.argv[1:]:
            render(k,v)
