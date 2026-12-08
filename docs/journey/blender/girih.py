import math,sys
from PIL import Image, ImageDraw
def poly(c,n,R,rot):
    return [(c[0]+R*math.cos(rot+2*math.pi*k/n),c[1]+R*math.sin(rot+2*math.pi*k/n)) for k in range(n)]
def inter(p,d,q,e):
    den=d[0]*e[1]-d[1]*e[0]
    t=((q[0]-p[0])*e[1]-(q[1]-p[1])*e[0])/den
    return (p[0]+d[0]*t,p[1]+d[1]*t)
def hankin(pts,th):
    n=len(pts);cx=sum(p[0] for p in pts)/n;cy=sum(p[1] for p in pts)/n
    mids=[];dirs=[]
    for i in range(n):
        a=pts[i];b=pts[(i+1)%n];m=((a[0]+b[0])/2,(a[1]+b[1])/2)
        ex,ey=b[0]-a[0],b[1]-a[1];L=math.hypot(ex,ey);ex/=L;ey/=L
        nx,ny=-ey,ex
        if (cx-m[0])*nx+(cy-m[1])*ny<0: nx,ny=-nx,-ny
        c,s=math.cos(th),math.sin(th)
        mids.append(m);dirs.append(((ex*c+nx*s,ey*c+ny*s),(-ex*c+nx*s,-ey*c+ny*s)))
    segs=[]
    for i in range(n):
        j=(i+1)%n;X=inter(mids[i],dirs[i][0],mids[j],dirs[j][1]);segs+=[(mids[i],X),(X,mids[j])]
    return segs
def make(fn,th,N=1024,reps=2,lw=0.05,ss=3):
    a=1.0;P=a*(1+math.sqrt(2));S=N*ss/(P*reps)
    im=Image.new('L',(N*ss,N*ss),0);d=ImageDraw.Draw(im)
    Ro=a/(2*math.sin(math.pi/8));Rs=a/math.sqrt(2)
    for i in range(-1,reps+2):
        for j in range(-1,reps+2):
            for pts in (poly((i*P,j*P),8,Ro,math.pi/8),poly((i*P+P/2,j*P+P/2),4,Rs,math.pi/4)):
                for p,q in hankin(pts,th):
                    d.line([(p[0]*S,p[1]*S),(q[0]*S,q[1]*S)],fill=255,width=int(lw*S))
                    for r in (p,q): d.ellipse([r[0]*S-lw*S/2,r[1]*S-lw*S/2,r[0]*S+lw*S/2,r[1]*S+lw*S/2],fill=255)
    im.resize((N,N),Image.LANCZOS).save(fn)
if __name__=='__main__':
    for deg in (50,60,67.5,72):
        make(f'g{deg}.png',math.radians(deg),N=400)
