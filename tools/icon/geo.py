# One continuous "pen" in 512-space: centerline points with radius; the mark = union of disks along it.
import math, json
from shapely.geometry import Point
from shapely.ops import unary_union
PTS=[(122.7, 313.0, 34.7), (233.1, 413.0, 36.9), (347.0, 254.4, 56.2), (353.5, 237.3, 51.8), (375.5, 210.7, 31.3), (400.2, 178.3, 24.4), (424.2, 144.9, 41.8)]
SMOOTH={4,5,6}
def _cr(p0,p1,p2,p3,t):
    return tuple(0.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3) for a,b,c,d in zip(p0,p1,p2,p3))
def sample(pts=PTS, step=1.5):
    # C0 -> V -> B: straight pen strokes (radius linear); B -> ... -> H: smooth Catmull-Rom (neck and drop)
    pts=[tuple(p) for p in pts]; out=[]
    for i in (0,1):
        (x1,y1,r1),(x2,y2,r2)=pts[i],pts[i+1]; n=int(math.hypot(x2-x1,y2-y1)/step)
        out+=[(x1+(x2-x1)*j/n,y1+(y2-y1)*j/n,r1+(r2-r1)*j/n) for j in range(n)]
    q=pts[1:]; q=q+[tuple(2*a-b for a,b in zip(q[-1],q[-2]))]
    for i in range(1,len(q)-2):
        L=math.hypot(q[i+1][0]-q[i][0],q[i+1][1]-q[i][1]); n=max(2,int(L/step))
        out+=[_cr(q[i-1],q[i],q[i+1],q[i+2],j/n) for j in range(n)]
    out.append(pts[-1]); return out
def outline():
    g=unary_union([Point(x,y).buffer(r,resolution=32) for x,y,r in sample()]).simplify(0.15)
    c=list(g.exterior.coords); return 'M'+' L'.join(f'{x*2:.1f} {y*2:.1f}' for x,y in c)+'Z'
if __name__=='__main__':
    d=outline(); json.dump({'d':d,'pts':PTS},open('geo.json','w'))
    svg=f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs><radialGradient id="ink" gradientUnits="userSpaceOnUse" cx="856" cy="300" r="280"><stop offset=".3" stop-color="#EC4F39"/><stop offset=".55" stop-color="#8B56A6"/><stop offset=".86" stop-color="#2253D1"/><stop offset="1" stop-color="#2152CF"/></radialGradient></defs><rect width="1024" height="1024" fill="#FDFBF4"/><path fill="url(#ink)" d="{d}"/></svg>'''
    open('icon.svg','w').write(svg)
