"""Build opt-in, close-range models. Use a fresh Blender background process."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import bpy
from math import pi, sin, cos, sqrt, exp
import random
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
from build_studies import (OUTPUT, SCALE, TAU, INK, HAIR, Model, mix, rgb, sample, seller, tack, mount)

DEST=OUTPUT/'refined'
DEST.mkdir(exist_ok=True,parents=True)


def occlusion(model,mesh):
    # Bake short-range occlusion into the pigment, so the folds, eyelids and
    # overhangs keep their contact shading when the camera moves.
    building=isinstance(model,Tavern)
    tree=BVHTree.FromPolygons([v.co for v in mesh.vertices],[tuple(f.vertices) for f in mesh.polygons])
    dirs=[V((sqrt(1-z*z)*cos(t),sqrt(1-z*z)*sin(t),z))
          for z,t in ((2*(i+.5)/32-1,i*2.399963) for i in range(32))]
    for i,v in enumerate(mesh.vertices):
        part,mat,blink=model.tags[i]
        p=model.p[i]
        if mat<20:
            if mat==3 and part==6: mat=8
            if mat==3 and part==13 and model.colors[i].x>.76: mat=9
            mat+=20
        model.tags[i]=(part,mat,blink)
        r=(84 if building else 2.4 if part==6 else 11)/SCALE
        start=v.co+v.normal*(r*.008)
        shadow=0.
        for ray in dirs:
            cosine=ray.dot(v.normal)
            if cosine<=0: continue
            dist=tree.ray_cast(start,ray,r)[3]
            if dist is not None: shadow+=cosine*(1-dist/r)
        factor=.58 if building else .19 if mat==22 else .22 if mat in (24,28) else .43
        color=model.colors[i]*(1-factor*min(1,shadow/8))
        if mat==22 and part==6:
            # Shade from the hat brim, with warm bounce on the underside.
            color*=1-.23*max(0,min(1,(p[1]-86.6)/5))
        if mat==24: color=rgb(model.colors[i])
        if mat==22 and part==6:
            # Stubble in the transition from the jaw to the beard.
            y=p[1]
            if p[0]>5.65 and y<85.4:
                color*=1-.14*exp(-((y-83)/.53)**2)*exp(-(abs(p[2])/2.5)**2)
        model.colors[i]=color


def strand(m,points,width,col,side):
    # Narrow tapered hair ribbons with a curved cross-section. Root to tip
    # tangents follow the groom. A fine outer taper softens the silhouette.
    c=rgb(col)
    rows=[]
    for j,p in enumerate(points):
        t=j/(len(points)-1)
        axis=(V(points[min(j+1,len(points)-1)])-V(points[max(j-1,0)])).normalized()
        across=axis.cross(V(side)).normalized()
        w=width*(.03+.97*(1-t*t))
        rows.append([(V(p)+across*w*k+V(side)*(.48*w*(1-abs(k))),c*(.75+.28*(1-abs(k))+.20*t))
                     for k in (-1,0,1)])
    m.grid(rows,False)


def animal_eye(m,hull,camel,s):
    # Orient both eyelids directly on the remeshed cheek.
    x,y=(69,143) if camel else (62.2,112.4)
    def pt(u,v,h):
        a=x+u
        b=y+v-.13*u
        z=hull.ray_cast(V((a,b,0)),V((0,0,s)))[0].z
        return (a,b,z+s*h)
    m.finish=24
    rows=[]
    for j in range(15):
        row=[]
        for k in range(33):
            t=k/32
            q=sin(t*pi)**.83
            u=(t-.5)*3.93
            v=(j/14-.42)*q*2
            d=sqrt((u-.12)**2+v*v)
            iris=mix(0x86532c,0x211710,min(1,(d-.57)*2.2))
            iris=mix(iris,0x0f0d0c,(.81-sqrt((u*.91)**2+(v*1.8)**2))*7)
            if j in (0,13,14): iris=rgb(INK)
            row.append((pt(u,v,.13+.68*q*(1-.51*(v**2))),iris))
        rows.append(row)
    m.grid(rows,False)
    m.oval(pt(.38,.38,.8),(.17,.155,.095),0xfff4df,10,5)
    m.oval(pt(-.16,.44,.82),(.073,.066,.071),0xd6c5a2,8,4)
    m.finish=26 if not camel else 27
    for sign in (-1,1):
        rows=[]
        for j in range(8):
            row=[]
            for i in range(25):
                t=i/24
                q=sin(t*pi)**.83
                u=(t-.5)*(3.92+j*.28)
                v=(1.15 if sign==1 else -.84)*q+sign*j*.21
                col=mix(0x312016,0xb57e47 if camel else 0x8a462d,j/4)
                row.append((pt(u,v,-.034+q*(.51-.115*j+.038*sin(j*1.3))),col))
            rows.append(row)
        m.grid(rows,False)
    m.finish=28
    for i in range(19):
        u=-1.65+i*.18
        v=1.14*max(0,cos(u*pi/4))**.83
        strand(m,[pt(u,v,.49),pt(u-.08,v+.09,.82),pt(u-.32,v+.33,1.04)],.043,INK,(0,0,s))
    m.finish=3


def groom(m,hull,camel):
    rng=random.Random(511)
    f=rng.uniform
    def lock(path,w,c,side):
        strand(m,path,w,rgb(c)*f(.63,1.51),side)
    m.finish=28
    m.part=12
    color=0x754327 if camel else 0x2e211e
    for i in range(100):
        z=f(-4,4)
        x=f(-63,-56)
        y=101 if camel else 84
        lock([(-48,y-2,z*.4),(-55,y-14,z),(x,y-38,z+1),(x-1,y-51,z+2),
              (x+f(-4,3),y-f(61,75),z+5)],f(.08,.46),color,(0,0,1 if z>0 else -1))
    m.part=13
    for s in (-1,1):
        normal=(0,0,s)
        if camel:
            for i in range(116):
                y=f(113,130)
                z=f(0,6)*s
                hit=hull.ray_cast(V((62,y,z)),V((1,0,0)))[0]
                if not hit or hit.x>74:continue
                x=hit.x
                length=f(5,13)
                lock([(x-2,y,z),(x+1,y-2,z),(x+1.8,y-length*.65,z+.75*s),
                      (x+f(1,4),y-length,z+.38*s)],f(.12,.54),color,normal)
            for a in (-24,19):
                for i in range(85):
                    x=a+f(-10,10)
                    z=f(0,4)*s
                    y=hull.ray_cast(V((x,160,z)),V((0,-1,0)))[0].y
                    lock([(x,y-2,z),(x,y+.24,z),(x-.72,y+1,z),
                          (x-f(.8,3),y+f(1,3.5),z+f(.1,.6))],f(.09,.46),color,normal)
        else:
            for i in range(130):
                t=f(.03,1)
                x=21+32*t
                y=94.6+28*sin(t*1.45)
                drop=f(10,24)
                z=14.8-4.4*t
                lock([(x,y-4,0),(x-1,y+1.9,3*s),(x-2.4,y-1,7.9*s),
                      (x-3.5,y-6,(z-1.66)*s),(x-4,y-drop*.76,z*s),
                      (x-f(4,9),y-drop,(z+f(-.2,1.2))*s)],f(.077,.56),color,normal)
            for i in range(56):
                z=s*f(0,4)
                lock([(52,118,z),(56,122.6,z),(62,120.4,z),(65+f(-1,2),f(111,118),z+1.4*s)],
                     f(.08,.45),color,normal)
        # Whiskers emerge along the lower lip.
        for i in range(19):
            x=(82 if camel else 74)+f(-2,2)
            y=(134.65 if camel else 88)+f(-1.5,1.2)
            pt=hull.ray_cast(V((x,y,0)),V(normal))[0]
            if pt:
                lock([tuple(pt),(x+.16,y-.2,pt.z+s),(x+f(.1,1.7),y-f(.5,2),pt.z+s*2.18)],
                     .039,0x795639,normal)


def portrait(m,market=False):
    # Independent depths for the mandible, cheek, temple and forehead.
    # Heights match the original rig's lip, brow and eyelid landmarks.
    rng=random.Random(419)
    f=rng.uniform
    skin=0xce9069
    rings=[(81.61,4.33,0,.26,.36),(81.96,3.85,0,2.47,1.93),
        (82.63,2.8,0,4.31,3.17),(83.42,2.16,0,4.79,3.98),
        (84.72,1.54,0,5.5,4.38),(86,1.14,0,5.95,4.68),
        (87.38,1.07,0,6.03,5.11),(88.34,1.05,0,5.98,5.16),
        (89.15,1.08,0,5.84,5.09),(90.37,1.07,0,6.06,5.04),
        (92.3,1,0,5.96,5.05),(94.3,.91,0,5.2,4.65),(96,1,0,4,3.35),(97,1,0,.6,.8)]
    if market:
        rings=[(y,x,z,r,w*(1-.11*exp(-((y-83)/2.34)**2))) for y,x,z,r,w in rings]
    latitudes=list(sample(rings,6))

    def model(y,z,x,w,r):
        u=abs(z)
        def g(h,k,a,b):
            return exp(-((y-h)/a)**2-((u-k)/b)**2)
        socket=g(89.04,2.12,.79,1.59)
        cheek=g(87.37,2.83,1.01,1.62)
        brow=g(90.03,2.12,.55,1.88)
        fold=g(88.17,2.37,.28,1.26)
        groove=g(85.36,1.07+.67*(86.15-y),.98,.17)
        bridge=g(88.08,0,1.91,.61)
        tip=g(86.48,0,.59,.91)
        wing=g(86.05,.92,.42,.43)
        cavity=g(85.86,.69,.18,.29)
        depth=x+r*max(0,1-(z/w)**2)**.43
        depth+=.47*cheek+.35*brow-.55*socket-.058*fold-.135*groove
        depth+=bridge*1.31+tip*1.63+wing*.91-.34*cavity+.28*g(85.99,0,.36,.21)
        depth+=.31*g(84.57,0,.81,1.97)-.11*g(85.39,0,.41,.19)
        depth+=.16*g(82.77,0,.62,1.71)-.19*g(83.49,0,.23,1.42)
        depth+=.14*g(85.26,2.61,1,1.14)-.13*g(86.16,3.42,1.08,.85)
        depth+=.043*sin(z*2.2+y*.6)*max(0,1-(u/4)**2)
        pigment=mix(skin,0xb4543d,.34*cheek+.28*tip+.22*wing)
        pigment=mix(pigment,0x765142,.36*g(83.5,.1,1.96,2.44)+.12*g(84.4,3,1.17,.84))
        shade=1-.19*socket-.12*fold-.12*groove-.32*g(85.78,0,.21,1.24)-.16*g(83.53,0,.29,1.2)-.59*cavity
        return (depth,y,z),pigment*shade
    def warp(p,t,row):
        y,x,_,r,w=row
        if cos(t)<0:return p,rgb(skin)*.9
        return model(y,p[2],x,w,r)
    m.finish=22
    m.loft(rings,skin,100,6,warp)

    def front(y,z,depth=.04):
        a,b=next((a,b) for a,b in zip(latitudes,latitudes[1:]) if a[0]<=y<=b[0])
        _,x,_,r,w=[v+(u-v)*(y-a[0])/(b[0]-a[0]) for v,u in zip(a,b)]
        return model(y,z,x,w,r)[0][0]+depth

    for s in (-1,1):
        m.finish=22
        m.oval((.67,87.26,s*5.02),(1.08,2.09,.74),0xb77051,18,10)
        m.oval((.88,87.35,s*5.59),(.62,1.14,.22),0x8e523a)
        m.pipe([(1.13,85.94,s*5.5,.21),(.31,86.23,s*5.78,.27),
                (-.04,87.95,s*5.64,.24),(.59,89.02,s*5.53,.23),(1.54,88.46,s*5.19,.1)],skin,8,4)
        m.pipe([(1.22,86.91,s*5.79,.14),(.66,87.38,s*5.85,.18),
                (.86,88.08,s*5.75,.08)],skin,7,3)
        def line(path,col,offset=.056):
            m.pipe([(front(y,z,offset),y,z*s,r) for y,z,r in path],col,5,2)
        line([(85.9,.26,.016),(85.93,.51,.071),(85.97,.78,.102),(86,.97,.021)],0x462b22)
        # Wet cornea, dark limbal ring and a soft, warmer iris. Upper and
        # lower eyelid rows share the moving boundary of the exposed sclera.
        def eye(i,j):
            t=i/40
            a=sin(pi*t)**.88
            z=.86+2.62*t
            mid=88.94+.105*t+.027*s
            dy=(j-.44)*a*.711
            y=mid+dy
            z0=z-2.133-.055*s
            d=sqrt(z0*z0+(dy-.04)**2)
            under=mix(0xc9aca0,0xe1d2b6,a)
            iris=mix(0x271b17,0x84512b,exp(-((d-.31)/.1)**2)*(.69-.68*dy))
            iris=mix(0x151312,iris,(d-.165)*17)
            col=mix(iris,under,(d-.445)*19)
            col*=.78+.16*a-.39*j**4
            col=mix(col,0xfff3df,exp(-((z0-.131*s)**2+(dy-.14)**2)/.0061))
            depth=.072+.393*a-.51*dy**2
            return ((front(y,z,depth),y,s*z),col,-dy)
        m.finish=24
        m.grid([[eye(i,k/16) for i in range(41)] for k in range(17)],False)
        for edge in (0,1):
            m.finish=22
            rows=[]
            for k in range(7):
                row=[]
                for i in range(41):
                    (x,y,z),_,lift=eye(i,edge)
                    a=sin(pi*i/40)
                    t=k/6
                    yy=y+(1 if edge else -1)*t*(.51 if edge else .38)
                    xx=(x+.015)*(1-t)+front(yy,z,-.062)*t+.083*sin(t*pi)*a
                    col=mix(0x482920 if edge else 0x924f3d,skin,min(1,t*3))
                    if edge: col*=1-.18*exp(-((t-.75)/.16)**2)
                    row.append(((xx,yy,z),col,lift*(1-t)))
                rows.append(row)
            m.grid(rows,False)
        m.finish=28
        for i in range(54):
            z=f(.78,3.74)
            t=(z-.78)/3
            y=90.12+.32*sin(t*pi)-.1*t+f(-.086,.064)
            pts=[]
            for k in range(4):
                u=z+.15*k
                h=y+.079*k-.11*k*t*t
                pts.append((front(h,u,.078),h,s*u))
            strand(m,pts,f(.034,.084),rgb(HAIR)*f(.75,1.48),(1,0,0))
        for i in range(0 if market else 42):
            y=f(85.23,85.59)
            z=f(.043,1.42)
            pts=[]
            for k in range(5):
                t=k/4
                v=y-.52*t-.58*t*z+.09*sin(t*3)
                u=z+.87*t
                pts.append((front(v,u,.113+t*.21),v,u*s))
            strand(m,pts,f(.054,.092),rgb(HAIR)*f(.76,1.77),(1,0,0))
        # Short hairs running back from the temples.
        for i in range(32):
            a=f(.2,2.1)
            z=s*(5.1+.18*sin(i))
            strand(m,[(a,92,z),(a-.28,91,z),(a-.49,89.75,z),
                      (a-.65,f(88.5,89.72),s*5.02)],.115,HAIR,(0,0,s))
    m.finish=22
    for upper in (False,True):
        rows=[]
        for k in range(8):
            t=k/7
            row=[]
            for i in range(49):
                z=(i-24)/13.1
                a=max(0,1-(z/1.839)**2)
                line=84.48+.04*cos(z*4)+.054*(1-a)
                y=line+t*a*((.27+.114*sin(3*abs(z))) if upper else -.337)
                x=front(y,z,.031+a*(.19*(1-t)+.13*sin(pi*t)))
                col=mix(0x532d23,0x9d4735 if upper else 0xc0785c,min(1,t*5))
                row.append(((x,y,z),mix(col,skin,t**3)))
            rows.append(row)
        m.grid(rows,False)
    m.finish=28
    if market:
        m.oval((-5.8,87.6,0),(3.5,3.64,4.28),HAIR,24,12)
        m.pipe([(-6.5,87,-5.6,.25),(-6.5,88,5.6,.27)],0xe5b658,8,1)
        for s in (-1,1):
            m.pipe([(.64,86.2,5.47*s,.126),(.67,84.15,5.64*s,.123)],0xdaa957,6,1)
            m.oval((.67,84.2,5.64*s),(.43,.63,.48),0xf9d9a1,10,6)
        m.finish=3
        return
    # A soft underlayer hides gaps between beard strands at grazing angles.
    m.loft([(79.96,7.19,0,.025,.12),(80.79,7.03,0,.21,.78),
            (81.69,6.97,0,.35,1.08),(82.46,6.79,0,.42,1.49),
            (82.99,6.6,0,.23,1.36)],0x39251e,16,2)
    for i in range(122):
        z=f(-1.77,1.77)
        y=f(82.82,83.23)-.19*abs(z)
        strand(m,[(front(y,z,.049),y,z),(front(82.49,z,.16),82.49,z*.94),(7.24+f(-.15,.2),81.75,z*.87),
                  (7.18+f(-.2,.24),80.82,z*.7),(7.14+f(-.4,.3),79.3+f(-.5,.7)+.34*z*z,z*.48)],
               f(.067,.123),rgb(HAIR)*f(.61,1.81),(1,0,0))
    m.finish=3


class Tavern(Model):
    # The scene's seven bays span 832 units. The sill sits at world Y=110.
    # Keep the local origin at the centre of the footprint, facing -Z.
    def __init__(self):
        super().__init__(0,30)
        self.flat=set()

    def beam(self,a,b,w,d,c,kind=None):
        axis=(V(b)-V(a)).normalized()
        v=axis.cross(V((0,1,0)) if abs(axis.y)<.94 else V((0,0,1))).normalized()
        u=v.cross(axis)
        self.finish=kind or (30 if abs(axis.y)>.85 else 31)
        self.flat.update(range(len(self.faces),len(self.faces)+6))
        self.grid([[(V(pt)+v*(i*w*.5)+u*(j*d*.5),c) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
                   for pt in (a,b)])

    def box(self,x,y,z,width,h,depth,col,kind=None):
        if h>max(depth,width):
            self.beam((x,y-h/2,z),(x,y+h/2,z),width,depth,col,kind)
        elif depth>width:
            self.beam((x,y,z-depth/2),(x,y,z+depth/2),width,h,col,kind)
        else:
            self.beam((x-width/2,y,z),(x+width/2,y,z),depth,h,col,kind)


def tavern():
    m=Tavern()
    rng=random.Random(19)
    wood,red,light,ink,stone=0x6e432c,0x8d3e29,0xb27d49,0x362921,0x958776
    box=m.box
    bay=832/7
    # A deep charcoal interior is visible between screens and behind the porch.
    box(0,8,0,838,16,475,stone,33)
    box(0,201,0,803,374,417,0x392722,33)
    box(0,196,0,847,13,606,wood)
    m.finish=30
    for s in (-1,1):
        z=s*235
        for j in range(8):
            x=-416+j*bay
            for depth,top in [(235,404),(294,193)]:
                m.finish=30
                m.loft([(0,x,depth*s,8.6,8.6),(16,x,depth*s,8.1,8.1),(top,x,depth*s,7,7)],wood,10,1)
                m.finish=33
                m.loft([(0,x,depth*s,13,13),(9,x,depth*s,12.4,12.4),
                        (14,x,depth*s,9,9),(18,x,depth*s,9,9)],stone,10,1)
            # Stacked projecting brackets supporting the eaves and balcony.
            for y in (183,386):
                box(x,y-18,z+s*11,15,12,45,wood)
                box(x,y-12,z+s*28,53,9,14,light)
                for d in (-1,1):
                    m.beam((x+16*d,y-12,z+s*28),(x+d*30,y+3,z+s*40),8,8,red)
                    m.beam((x+d*25,y,z+s*19),(x+d*25,y+11,z+s*57),9,8,wood)
                box(x,y+6,z+s*47,76,7,8,red)
            m.beam((x,144,z),(x,192,s*297),12,10,wood)
            if j==7:continue
            u=x+bay/2
            # Dim timber rails and warm lit paper behind the openings.
            for level in (0,199):
                if level and (j%2==1):
                    box(u,level+128,s*212,59,78,5,0x9f7849,35)
                    for dx in (-19,0,19):box(u+dx,level+128,s*217,3,83,4,wood)
                    for dy in (98,127,154):box(u,level+dy,s*217,53,3,4,wood)
                if not level and j==3:continue
                # Recessed thresholds, removable shutters and square lattice.
                box(u,level+41,s*224,bay-12,59,10,0x875c37)
                box(u,level+74,s*235,bay-9,6,21,light)
                for a in range(5):
                    box(u+(a-2)*20,level+41,s*230,3.3,51,3.3,wood)
                for side in (-1,1):
                    cx=u+side*38
                    box(cx,level+122,s*229,27,88,6,0xc3a372,35)
                    for i in (-1,0,1):
                        box(cx+i*12,level+122,s*234,2.7,94,3,wood)
                    for i in range(8):
                        box(cx,level+82+i*11.5,s*234,26,2.5,3,wood)
                box(u,level+172,s*233,bay-10,12,12,wood)
                if not level:
                    box(u,45,s*249,bay-14,8,29,light)
                    box(u,23,s*246,bay-16,39,16,wood)
            for sub in range(4):
                box(x+sub*bay/4,228,s*298,6 if sub else 9,50 if sub else 63,6,red)
            box(u,222,s*298,bay,6,6,red)
            box(u,251,s*298,bay,7,9,light)
        for y,depth in [(153,297),(183,298),(367,237),(400,291)]:
            box(0,y,s*depth,854 if y<300 else 866,11,13,wood)
            box(0,y+5,s*(depth+7),854,2.5,2.8,light)
        for i in range(4):
            box(0,3+i*4,s*(299-i*7),113,6,17,stone,33)
        # The end walls have shuttered bays above plaster dadoes.
        for j in range(4):
            z=-235+(j+.5)*117.5
            box(s*406,204,z,14,380,114,0xb79b76,33)
            box(s*416,202,z-58.75,13,404,14,wood)
            for y in (115,310):
                box(s*415,y,z,7,88,85,0x483229)
                for a in range(-3,4):
                    box(s*420,y,z+12*a,4,88,4,light)
                for a in range(-2,3):
                    box(s*420,y+16*a,z,4,4,87,wood)
        for y in (33,190,369):
            box(s*419,y,0,12,12,475,wood)
    # Four courses follow the traced hips. Model the caps, pan tiles, rolled
    # ends and fascia separately so their silhouettes survive a grazing view.
    for sign in (-1,1):
        for end in (False,True):
            count=35 if end else 60
            def roof(u,v):
                x=(482-148*v)*u if not end else sign*(482-148*v)
                z=sign*301*(1-v) if not end else u*301*(1-v)
                y=405+143*v-91.52*v*(1-v)+27.17*u**4*(1-v)**3
                return V((x,y,z))
            m.finish=32
            def tile(u,v,k=0):
                p=roof(u,v)
                p.y+=k
                return p
            m.grid([[(tile(-1+2*i/count,v/9),0x534d43) for i in range(count+1)]
                    for v in range(10)],False)
            for j in range(count+1):
                u=2*j/count-1
                col=rgb(0x746a58)*rng.uniform(.86,1.14)
                # Hip tiles taper at the short ends.
                # Only the exposed half of a roll is visible above the pan.
                cross=V((0,0,1) if end else (1,0,0))
                rows=[]
                for k in range(8):
                    v=k/7
                    r=4.75*max(.08,1-v) if end else 4.38
                    rows.append([(tile(u,v,1.3+r*sin(a*pi/3))+cross*(r*cos(a*pi/3)),col)
                                 for a in range(4)])
                m.grid(rows if (sign>0)!=end else rows[::-1],False)
                p=tile(u,0)
                step=V((sign,0,0)) if end else V((0,0,sign))
                m.pipe([(*(p+step*2),5),(*(p+step*6),4.21)],0x847660,6,1)
                if j<count and j%2==0:
                    q=tile(min(1,u+4/count),0)
                    m.beam(p-V((0,6,0)),q-V((0,6,0)),12,12,wood)
                    m.beam(p-V((0,15,0)),q-V((0,15,0)),11,6,red)
                    m.beam(p-V((0,20,0)),q-V((0,20,0)),7,5,light)
                    m.beam(p-V((0,14,0)),p-step*74-V((0,23,0)),6,7,wood)
            if not end:
                for u in (-1,1):
                    m.finish=32
                    m.pipe([(*tile(u,v/9,6),8.6) for v in range(10)],0x8b795e,8,1)
                    p=tile(u,0,6)
                    m.pipe([(*p,8.3),(*(p+V((u*12,9,sign*11))),6),(*(p+V((u*19,24,sign*12))),1)],0x7c6b52,8)
    box(0,404,0,943,9,580,0x60422e)
    box(0,557,0,681,18,22,0x675c4d,32)
    box(0,569,0,694,8,25,0x948069,32)
    for s in (-1,1):
        m.finish=32
        m.pipe([(316*s,564,0,10),(336*s,570,0,12),(349*s,591,0,7),(337*s,599,0,1)],0x76644e,9)
    decorate(m)
    return m


def decorate(m):
    # Light boxes, brush strokes for 正店 and 酒, split curtains, stoneware
    # and hoops on wine barrels. All stay within the covered frontage.
    box=m.box
    wood=0x65412b
    for s in (-1,1):
        for x in (s*117,s*352):
            y=122
            box(x,152,-309,4,22,5,wood)
            box(x,y,-309,26,45,23,0xf1c377,36)
            for dx in (-13,13):
                box(x+dx,y,-321,2,46,2,wood)
            for h in (y+23,y-23):
                box(x,h,-309,31,4,28,wood)
            for dx in (-5,0,5):
                box(x+dx,y-29,-309,2,12,2,0x922f1d)
            def stroke(x0,y0,x1,y1):
                m.beam((x+x0,y+y0,-321.7),(x+x1,y+y1,-321.7),1.7,1.6,0x312118)
            for seg in [(-7,17,7,17),(-8,4,8,4),(0,4,0,17),(0,11,6,11),(-5,4,-5,12),
                        (0,-1,1,-4),(-7,-4,8,-4),(-7,-4,-7,-12),(-7,-12,-9,-18),
                        (1,-5,1,-12),(1,-8,7,-8),(-4,-12,7,-12),(-4,-12,-4,-18),
                        (7,-12,7,-18),(-4,-18,7,-18)]:
                stroke(*seg)
        for j in range(2):
            x=s*(81+72*j)
            box(x,261,-302,55,116,5,0x93462b,35)
            for z in (210,219,311,317):
                box(x,z,-305,53,2.8,2,0xcca15c)
            for k in (-1,1):
                box(x+k*24,264,-305,2.5,88,2,0xc69154)
            for y in (237,266,295):
                for u in (1,-1):
                    m.beam((x-10,y,-305),(x,y+u*10,-305),2.3,2.3,0xe1b26c)
                    m.beam((x+10,y,-305),(x,y+u*10,-305),2.3,2.3,0xe1b26c)
        for i in range(4):
            x=s*(260+i*31)
            h=29+i%2*9
            m.finish=34
            m.loft([(49+y*h,x,-250,r,r) for y,r in [(0,7),(.12,8),(.62,12),(.85,10),(.96,5),(1,6)]],
                   0x796044 if i%2 else 0x626a58,12,1)
            m.finish=31
            m.loft([(49+h,x,-250,6,6),(52+h,x,-250,6.8,6.8)],0xae8950,10,1)
        for j in (0,1):
            x=s*(189+j*48)
            m.finish=30
            m.loft([(y,x,-276,r,r) for y,r in [(1,18),(23,21),(46,18)]],0x9b6b3c,14,1)
            for y,r in ((6,19.5),(36,20.6),(44,19.2)):
                m.finish=29
                m.loft([(y,x,-276,r,r),(y+2.7,x,-276,r,r)],0x4e4334,14,1)
    for i in range(7):
        x=(i-3)*832/7
        for j in range(2):
            m.finish=35
            rows=[]
            for v in range(9):
                row=[]
                for k in range(15):
                    u=k/14
                    y=155-v*(6 if i==3 else 4.1)-v/8*4*sin(pi*u)
                    z=-300-2.55*cos(u*6*pi+v*.08)
                    c=0x986a45 if v in (6,8) else 0xd7b880
                    row.append(((x-56+57*j+u*55,y,z),rgb(c)*(.89-.09*cos(u*6*pi))))
                rows.append(row)
            m.grid(rows,False)


def build(names):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    DEST.mkdir(exist_ok=True,parents=True)
    models=[]
    for name in names:
        if name=='tavern':
            model=tavern()
        elif name=='seller':
            model=seller(portrait)
        elif name in ('horse','camel'):
            camel=name=='camel'
            model=tack(mount(camel),camel,sys.modules[__name__])
        else: raise ValueError(name)
        models.append(model.export(name,DEST,occlusion))
    if len(names)==4:
        for obj,x in zip(models,(-3,0,3,0)):
            obj.location=(x,8 if obj.name=='tavern' else 0,0)
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(DEST/'studies.blend'),compress=True)


if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    build(args or ['horse','camel','seller','tavern'])
