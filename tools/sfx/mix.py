import numpy as np, subprocess, os, json
from scipy.io import wavfile
from scipy import signal
SR=48000
def load(n):
    sr,y=wavfile.read(f'raw/{n}.wav'); y=y.astype(np.float64)/32768
    env=np.abs(y); i=np.argmax(env>0.02*env.max()); return y[max(0,i-48):]
def lp(y,f): return signal.sosfilt(signal.butter(2,f,'low',fs=SR,output='sos'),y)
def hp(y,f): return signal.sosfilt(signal.butter(2,f,'high',fs=SR,output='sos'),y)
def cut(y,ms,fade=40):
    n=int(ms*SR/1000); y=y[:n].copy(); f=min(len(y),int(fade*SR/1000)); y[-f:]*=np.linspace(1,0,f)**2; return y
def mix(*parts):
    n=max(int(d*SR/1000)+len(y) for y,d,g in parts); out=np.zeros(n)
    for y,d,g in parts: s=int(d*SR/1000); out[s:s+len(y)]+=y*10**(g/20)
    return out
def save(name,y,peak=-6):
    y=y/np.abs(y).max()*10**(peak/20); wavfile.write(f'out/{name}.wav',SR,(y*32767).astype(np.int16))
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',f'out/{name}.wav','-ac','1','-ar','44100','-b:a','96k',f'out/{name}.mp3'],check=True)
os.makedirs('out',exist_ok=True)
L=load
R={
 'tap-a': lambda: mix((cut(L('card-place-2'),170),0,0),(cut(lp(L('impactSoft_medium_000'),500),110),2,-5)),
 'tap-b': lambda: mix((cut(L('card-place-4'),160),0,-2),(cut(lp(L('bookPlace3'),380),150),0,-4)),
 'tap-c': lambda: mix((cut(lp(L('impactSoft_medium_001'),900),140),0,0),(cut(hp(L('card-place-1'),1200),110),0,-9)),
 'select-a': lambda: mix((cut(L('card-slide-4'),150,60),0,-3),(cut(L('card-place-2'),150),110,0),(cut(lp(L('impactSoft_medium_002'),450),110),112,-6)),
 'select-b': lambda: mix((cut(L('card-shove-1'),210,70),0,-1),(cut(lp(L('bookPlace1'),400),150),150,-5)),
 'undo-a': lambda: mix((cut(L('card-slide-2'),230,90),0,0)),
 'undo-b': lambda: mix((cut(L('card-slide-3'),200,80),0,0),(cut(lp(L('impactSoft_medium_000'),400),90),150,-10)),
 'commit-a': lambda: mix((cut(L('bookClose'),230,80),0,0),(cut(lp(L('bookPlace2'),450),300,120),20,-4)),
 'commit-b': lambda: mix((cut(lp(L('bookPlace2'),700),320,140),0,0),(cut(L('card-place-3'),200),70,-6)),
 'scanOk-a': lambda: mix((cut(L('card-place-1'),150),0,0),(cut(lp(L('impactSoft_medium_002'),600),100),2,-8)),
 'scanOk-b': lambda: mix((cut(hp(L('card-place-3'),300),140),0,0)),
 'scanErr-a': lambda: mix((cut(lp(L('impactSoft_heavy_000'),320),220,120),0,0),(cut(lp(L('card-place-4'),1500),120),0,-12)),
 'toggle-a': lambda: mix((cut(L('card-place-2'),95,35),0,0)),
}
PEAK={'commit':-4,'toggle':-10,'undo':-8,'scanErr':-6}
for k,f in R.items():
    y=f(); save(k,y,PEAK.get(k.split('-')[0],-7)); print(k, f'{len(y)/SR*1000:.0f}ms')
