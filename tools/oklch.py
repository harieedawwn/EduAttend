import math,sys
def oklch(L,C,H):
    a=C*math.cos(math.radians(H)); b=C*math.sin(math.radians(H))
    l_=L+0.3963377774*a+0.2158037573*b; m_=L-0.1055613458*a-0.0638541728*b; s_=L-0.0894841775*a-1.2914855480*b
    l,m,s=l_**3,m_**3,s_**3
    r=4.0767416621*l-3.3077115913*m+0.2309699292*s; g=-1.2684380046*l+2.6097574011*m-0.3413193965*s; bb=-0.0041960863*l-0.7034186147*m+1.7076147010*s
    f=lambda x: 12.92*x if x<=0.0031308 else 1.055*x**(1/2.4)-0.055
    return '#'+''.join('%02x'%max(0,min(255,round(f(v)*255))) for v in (r,g,bb))
def lum(h):
    v=[int(h[i:i+2],16)/255 for i in (1,3,5)]; v=[x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4 for x in v]
    return 0.2126*v[0]+0.7152*v[1]+0.0722*v[2]
def cr(a,b):
    la,lb=sorted([lum(a),lum(b)],reverse=True); return (la+0.05)/(lb+0.05)
if __name__=='__main__':
    for arg in sys.argv[1:]:
        L,C,H=map(float,arg.split(',')); print(arg, oklch(L,C,H))
