"""Rebuild mouth frames from the three original HUD portraits (Python + Pillow)."""
from pathlib import Path
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]/'public/tunkay'
# Coordinates on a 540x540 reference grid. Each pose preserves all pixels outside the mouth.
for name,cx,cy,rx,ry,slope in [('aria-hud-j1',317,301,36,15,-.10),('aria-hud-j2',236,307,35,15,.04),('joziel-portrait',305,183,24,12,-.03)]:
    source=Image.open(ROOT/'brand'/f'{name}.webp').convert('RGBA')
    def rgb(x,y):
        x=max(0,min(source.width-1,int(x*source.width/540)))
        y=max(0,min(source.height-1,int(y*source.height/540)))
        return source.getpixel((x,y))
    for variant,opening in [('soft',3.8),('open',7.5)]:
        img=Image.new("RGBA",source.size)
        for py in range(img.height):
            y=(py+.5)*540/img.height
            if abs(y-cy)>ry:continue
            for px in range(img.width):
                x=(px+.5)*540/img.width
                u=(x-cx)/rx
                if abs(u)>=1:continue
                v=y-cy-slope*(x-cx)
                extent=(1-u*u)**1.5*opening
                if v<0 or v>=ry:continue
                base=rgb(x,y)
                if v<extent:
                    inner=rgb(x,cy+slope*(x-cx)-1.1)
                    alpha=min(1,v+.3,extent-v+.3)*.83
                    color=tuple(round(c*.36) for c in inner[:3])
                else:
                    color=rgb(x,y-extent*((ry-v)/(ry-extent)))[:3]
                    alpha=min(1,(ry-v)/3)
                img.putpixel((px,py),tuple(round(a+(b-a)*alpha) for a,b in zip(base,color))+(base[3],))
        img.save(ROOT/'mouth-art'/f'{name}-{variant}.webp',lossless=True)
