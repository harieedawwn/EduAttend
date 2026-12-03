import math
from oklch import oklch
G1,G2=oklch(0.48,0.075,158),oklch(0.33,0.065,166)
CH,CH2=oklch(0.965,0.02,95),oklch(0.88,0.035,90)       # phấn: sáng → bóng
W1,W2,W3=oklch(0.84,0.09,78),oklch(0.70,0.115,62),oklch(0.56,0.11,52)  # gỗ: sáng, giữa, tối
SH=oklch(0.22,0.05,165)
def svg(b,defs=''): return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024"><defs>{defs}</defs>{b}</svg>'
def capsule(p1,w1,p2,w2):
    (x1,y1),(x2,y2)=p1,p2; r1,r2=w1/2,w2/2; dx,dy=x2-x1,y2-y1; d=math.hypot(dx,dy); ux,uy=dx/d,dy/d
    a=math.asin((r1-r2)/d); nx,ny=-uy,ux
    def rot(vx,vy,t): return vx*math.cos(t)-vy*math.sin(t), vx*math.sin(t)+vy*math.cos(t)
    n1=rot(nx,ny,a); n2=rot(-nx,-ny,-a)
    pts=[(x1+n1[0]*r1,y1+n1[1]*r1),(x2+n1[0]*r2,y2+n1[1]*r2),(x2+n2[0]*r2,y2+n2[1]*r2),(x1+n2[0]*r1,y1+n2[1]*r1)]
    P=lambda p:f'{p[0]:.1f} {p[1]:.1f}'
    return (f'M{P(pts[0])} L{P(pts[1])} A{r2} {r2} 0 0 1 {P(pts[2])} L{P(pts[3])} A{r1} {r1} 0 0 1 {P(pts[0])}Z')
def poly(p1,w1,p2,w2):
    (x1,y1),(x2,y2)=p1,p2; d=math.hypot(x2-x1,y2-y1); nx,ny=-(y2-y1)/d,(x2-x1)/d
    q=[(x1+nx*w1/2,y1+ny*w1/2),(x2+nx*w2/2,y2+ny*w2/2),(x2-nx*w2/2,y2-ny*w2/2),(x1-nx*w1/2,y1-ny*w1/2)]
    return 'M'+' L'.join(f'{a:.1f} {b:.1f}' for a,b in q)+'Z'
def circ(p,w): r=w/2; x,y=p; return f'M{x-r:.1f} {y} a{r} {r} 0 1 0 {2*r} 0 a{r} {r} 0 1 0 {-2*r} 0Z'
def tick(A,wa,V,wv,B,wb): return ' '.join([poly(A,wa,V,wv),poly(V,wv,B,wb),circ(A,wa),circ(V,wv),circ(B,wb)])
CHALK='''<filter id="chalk" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="7" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="6" result="d"/><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="1" seed="3" result="g"/><feColorMatrix in="g" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -3.2 2.9" result="m"/><feComposite in="d" in2="m" operator="in"/></filter>'''
SOFT=f'<filter id="sh" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="16" stdDeviation="18" flood-color="{SH}" flood-opacity=".45"/></filter>'
BOARD=f'<linearGradient id="g" x1=".2" y1="0" x2=".8" y2="1"><stop offset="0" stop-color="{G1}"/><stop offset="1" stop-color="{G2}"/></linearGradient><radialGradient id="lamp" cx=".3" cy=".08" r=".75"><stop offset="0" stop-color="#fff" stop-opacity=".13"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>'
HEAD=f'<radialGradient id="hd" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="{W1}"/><stop offset=".65" stop-color="{W2}"/><stop offset="1" stop-color="{W3}"/></radialGradient>'
CHK=f'<linearGradient id="ck" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{CH}"/><stop offset="1" stop-color="{CH2}"/></linearGradient>'
bg='<rect width="1024" height="1024" fill="url(#g)"/><rect width="1024" height="1024" fill="url(#lamp)"/>'

# 1 Giơ tay (nét phấn): tapered chalk tick = raised arm, honey head with light
t1=tick((300,560),96,(448,700),118,(748,318),64)
i1=svg(bg+f'<g id="mark" filter="url(#sh)"><path id="tick" d="{t1}" fill="url(#ck)" fill-rule="nonzero" filter="url(#chalk)"/><circle id="head" cx="420" cy="438" r="74" fill="url(#hd)"/><ellipse cx="398" cy="408" rx="24" ry="15" fill="#fff" opacity=".35"/></g>', BOARD+HEAD+CHK+CHALK+SOFT)

# 2 Bảng gỗ: wood tile, inset chalkboard, chalk tick, chalk stick on the tray
WOODBG=f'<linearGradient id="w" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="{W1}"/><stop offset="1" stop-color="{W2}"/></linearGradient>'
grain=''.join(f'<path d="M-20 {y} C 300 {y-30}, 700 {y+30}, 1044 {y-10}" stroke="{W3}" stroke-opacity=".13" stroke-width="{s}" fill="none"/>' for y,s in ((120,6),(170,3),(880,5),(930,3)))
t2=tick((372,540),70,(470,640),84,(668,388),50)
i2=svg(f'<rect width="1024" height="1024" fill="url(#w)"/>{grain}'
 f'<rect x="212" y="232" width="600" height="520" rx="54" fill="{W3}" opacity=".55" transform="translate(0 10)"/>'
 f'<rect id="board" x="212" y="232" width="600" height="520" rx="54" fill="url(#g)"/><rect x="212" y="232" width="600" height="520" rx="54" fill="url(#lamp)"/>'
 f'<rect x="212" y="232" width="600" height="520" rx="54" fill="none" stroke="{W1}" stroke-opacity=".5" stroke-width="4"/>'
 f'<g id="mark"><path id="tick" d="{t2}" fill="{CH}" filter="url(#chalk)"/><circle id="head" cx="446" cy="452" r="50" fill="{CH}" filter="url(#chalk)"/></g>'
 f'<rect x="600" y="768" width="120" height="30" rx="15" fill="{CH}" transform="rotate(-6 660 783)"/><rect x="600" y="768" width="34" height="30" rx="15" fill="{CH2}" transform="rotate(-6 660 783)"/>',
 BOARD+WOODBG+CHALK)

# 3 Monogram e + tick: lowercase e whose tail kicks up into a check
e='M332 512 H648 A180 180 0 1 0 598 690'      # crossbar then bowl counter-clockwise ending lower right
i3=svg(bg+f'<g id="mark" filter="url(#sh)" transform="translate(-34 0)"><path id="tick" d="{e} L 806 452" fill="none" stroke="url(#ck)" stroke-width="92" stroke-linecap="round" stroke-linejoin="round"/></g>', BOARD+CHK+SOFT)

# 4 Sổ điểm danh: cream register page, three rows, the last row ticks in wood; ribbon bookmark
rows=''
for k,y in enumerate((392,512,632)):
    if k<2: rows+=f'<circle cx="350" cy="{y}" r="30" fill="{G1}"/><rect x="408" y="{y-16}" width="{300 if k==0 else 250}" height="32" rx="16" fill="{G1}" opacity=".28"/>'
t4=tick((322,626),40,(352,656),48,(400,596),34)
rows+=f'<path id="tick" d="{t4}" fill="{W2}"/><rect x="408" y="616" width="210" height="32" rx="16" fill="{G1}" opacity=".28"/>'
i4=svg(bg+f'<g id="mark" filter="url(#sh)"><rect x="252" y="236" width="520" height="560" rx="56" fill="url(#ck)"/>{rows}<path d="M676 236 h70 v170 l-35 -30 l-35 30z" fill="url(#hd)"/></g>', BOARD+CHK+HEAD+SOFT)
for n,s in (('phan',i1),('banggo',i2),('chu_e',i3),('so',i4)): open(f'icons2/{n}.svg','w').write(s)
