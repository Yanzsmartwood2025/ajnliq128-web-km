"""Rebuild speech-only pixel overlays from the approved directional entrance sprites."""
from pathlib import Path
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]/'public/tunkay'
# x, y, half-width in source pixels; each point was checked on its own cell.
ANCHORS={
 'aria-right': [[(150,63,3.7),(138,64,3.0),(138,65,3.7),(145,64,3.5)],[(152,62,3.2),(158,63,2.45),(145,63,3.2),(150,67,2.95)]],
 'aria-left': [[(133,65,3.1),(127,62,3.15),(129,64,3.2),(128,65,3.2)],[(129,64,3.4),(124,63,2.75),(124,65,3.2),(124,66,3.0)]],
 'joziel-right':[[(156,91,6.5),(164,97,5.7),(164,103,6.8),(160,99,6.2)],[(160,103,6.5),(153,103,7.2),(161,83,6.5),(164,109,7)]],
 'joziel-left': [[(121,98,6.3),(117,100,6.2),(119,102,6.8),(119,102,6.8)],[(124,105,6.1),(128,105,6.2),(120,86,6.2),(113,114,6.2)]]
}
CELL=280
W,H,K=22,17,3
for source,rows in ANCHORS.items():
 atlas=Image.open(ROOT/'gesture-art'/f'{source}.webp').convert('RGBA')
 patch_atlas=Image.new('RGBA',(4*W*K,4*H*K))
 human=source.startswith('aria')
 for row,poses in enumerate(rows):
  for col,(x,y,half) in enumerate(poses):
   cx,cy=col*CELL+x,row*CELL+y
   # Center of the lip is always patch offset (11,7), independently of atlas.
   tile=atlas.crop((cx-11,cy-7,cx+11,cy+10)).resize((W*K,H*K),Image.Resampling.BICUBIC)
   for frame in (1,2):
    patch=Image.new('RGBA',tile.size)
    for j in range(patch.height):
     for i in range(patch.width):
      u=((i+.5)/K-11)/half
      if abs(u)>=1:continue
      slope=(-.09 if source.endswith('right') else .09)
      v=(j+.5)/K-7-slope*u*half
      shape=(1-u*u)**.76
      aperture=shape*((1.42 if human else 2.7) if frame==2 else (.76 if human else 1.55))
      limit=(3.65 if human else 6.45)
      if not -.83*shape<=v<limit:continue
      old=tile.getpixel((i,j))
      if old[3]<248:continue # no paint outside the approved facial silhouette
      if v<aperture:
       amt=min(1,(v+.83*shape)*1.5,(aperture-v)*1.55)*shape
       ref=tile.getpixel((i,max(0,round((7+slope*u*half)*K))))
       inner=tuple(round(ch*(.59 if human else .47)) for ch in ref[:3])
       if v>aperture*.66:inner=(inner[0]+(7 if human else 3),inner[1],inner[2])
       color=inner
      else:
       src=max(0,min(patch.height-1,round(j-aperture*K*(limit-v)/(limit-aperture))))
       color=tile.getpixel((i,src))[:3]
       amt=min(1,(limit-v)/1.4)*shape
      if amt>.035:patch.putpixel((i,j),color+(round(255*amt),))
    patch_atlas.paste(patch,(col*W*K,(row*2+frame-1)*H*K))
 patch_atlas.save(ROOT/'gesture-mouth'/f'{source}.webp',lossless=True)
