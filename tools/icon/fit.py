import numpy as np, json, math
from PIL import Image, ImageDraw
from scipy.optimize import minimize
import geo
S=256
ref=np.asarray(Image.open('assets/icon/eduattend/reference-by-user.png').convert('RGB').crop((241,241,1690,1690)).resize((S,S))).astype(float)
# mark = pixels clearly not cream
cream=np.array([252,250,243.]); M=(np.abs(ref-cream).sum(2)>60)
def raster(pts):
    im=Image.new('L',(S,S),0); d=ImageDraw.Draw(im); k=S/512
    for x,y,r in geo.sample([tuple(p) for p in pts],step=3):
        d.ellipse(((x-r)*k,(y-r)*k,(x+r)*k,(y+r)*k),fill=255)
    return np.asarray(im)>127
def loss(v):
    pts=v.reshape(-1,3); R=raster(pts); inter=(R&M).sum(); uni=(R|M).sum(); return 1-inter/uni
v0=np.array(geo.PTS,float).ravel()
print('start IoU',1-loss(v0))
res=minimize(loss,v0,method='Powell',options={'maxiter':4,'xtol':0.5,'ftol':1e-4})
v=res.x.reshape(-1,3); print('fit IoU',1-res.fun); print([tuple(round(a,1) for a in p) for p in v])
json.dump([list(map(float,p)) for p in v],open('fit.json','w'))
