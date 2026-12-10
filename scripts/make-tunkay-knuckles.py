"""Synthesize an original, dry double knuckle click for Joziel's menu gesture."""
import math, random, struct, subprocess, sys, wave
from pathlib import Path
from io import BytesIO

rng=random.Random(2805)
rate=24000
out=BytesIO()
previous=0
samples=[]
for i in range(int(.31*rate)):
    t=i/rate
    n=rng.uniform(-1,1)
    value=0
    for onset,weight,frequency in ((.023,.79,1470),(.098,.68,1240),(.114,.31,1900),(.186,.58,1620)):
        x=t-onset
        if x>=0:
            burst=(n*.7+previous*.17)*math.exp(-x/.0061)
            body=math.sin(x*2*math.pi*frequency)*math.exp(-x/.0038)*.35
            low=math.sin(x*2*math.pi*235)*math.exp(-x/.009)*.18
            value+=weight*min(1,x/.0008)*(burst+body+low)
    previous=n
    samples.append(int(17000*max(-1,min(1,value))))
with wave.open(out,'wb') as f:
    f.setparams((1,2,rate,0,'NONE','not compressed'))
    f.writeframes(struct.pack('<'+'h'*len(samples),*samples))
subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i','pipe:','-codec:a','libmp3lame','-b:a','40k',sys.argv[1]],input=out.getvalue(),check=True)
