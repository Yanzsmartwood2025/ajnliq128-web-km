import subprocess,concurrent.futures,re,json,math,array,urllib.request
base='https://pub-a13328795bd948f88f03c7671a60d6c7.r2.dev/fuego/audios/combate/'
from pathlib import Path
p=Path(__file__).resolve().parents[1]/'public/tunkay'
items=[(version,key) for version,name in [('v2','fighter-voice-catalog-v2'),('v3','combo-voice-catalog-v3')] for key in re.findall(r'"([^"]+\.mp3)"',(p/(name+'.mjs')).read_text())]
def fetch(item):
 version,key=item
 for a in range(3):
  try:
   audio=subprocess.check_output(['curl','-LfsS','--max-time','12',base+version+'/'+key],stderr=subprocess.DEVNULL)
   raw=subprocess.check_output(['ffmpeg','-v','error','-i','pipe:0','-ac','1','-ar','8000','-f','s16le','pipe:1'],input=audio,timeout=5)
   samples=array.array('h',raw); res=[]
   for i in range(0,len(samples),320):
    s=samples[i:i+320];res.append(math.sqrt(sum(x*x for x in s)/len(s)))
   peak=max(res); half=max(550,peak*.15); strong=max(900,peak*.41)
   return key,''.join('2' if v>=strong else '1' if v>=half else '0' for v in res)
  except Exception as e: err=e
 print(key,err)
 return key,''
with concurrent.futures.ThreadPoolExecutor(12) as pool: data=dict(pool.map(fetch,items))
print('verified',sum(bool(s) for s in data.values()),'of',len(items))
if not all(data.values()): raise SystemExit("Incomplete bank. The existing cue file was not changed.")
(p/'mouth-envelope.mjs').write_text('// RMS mouth cues every 40 ms, measured from the existing V2 and V3 assets.\nexport const mouthEnvelope='+json.dumps({k:v for k,v in sorted(data.items()) if v},separators=(',',':'))+'\n')
