"""Build the river districts in Blender 4.5. See STUDIES.md for instructions."""
import json
from math import sin, cos, pi
from pathlib import Path
import random
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy
from mathutils import Vector as V
from refine_studies import Tavern, DEST, rgb, occlusion

WOOD, DARK, OAK, LIGHT = 0x74462c, 0x422d24, 0x99633c, 0xbc8b56
RED, JADE, BRASS, ROCK = 0x983e27, 0x42615a, 0xc59a54, 0x998a75
SIDES = (-1, 1)


def rainbow():
    scene = json.loads((DEST.parents[1]/'world/bridge/scene.json').read_text())
    b = scene['bridge']
    length, width = b['L'], b['width']
    # Use the game's actual walking curve and clearance envelope.
    def heights(t):
        u = max(0, sin(pi*t))
        return scene['bank'] + b['rise']*u**b['deck_power'], b['soffit']*u**b['soffit_power']

    m = Tavern()
    rng = random.Random(941)
    def span(t, z, offset=0, lower=False):
        return (length*t, heights(t)[int(lower)]+offset, z)

    for i in range(90):
        a, c = i/90, (i+1)/90
        # The seams open onto a second plank course below, never onto the river.
        for dy, h, tone in [(-4, 8, rgb(0xad794f)*rng.uniform(.87,1.14)), (-10, 5, DARK)]:
            m.beam(span(a,width/2,dy),span(c if dy==-10 else c-.00066,width/2,dy),
                   width+8+rng.random()*2,h,tone)
    for i in range(24):
        a, c = i/24, (i+1)/24
        m.beam(span(a,-11,-21),span(a,width+11,-21),12,15,WOOD)
        m.beam(span(a,-18,13,True),span(a,width+18,13,True),13,15,OAK)
        for z in [9, 62, 120, 178, 231]:
            # Overlapping inclined timbers, alternating inside and outside
            # each transverse sleeper. The longer ribs span two panels.
            dz = 6*(-1)**i
            m.beam(span(a,z,10,True),span(c,z,10,True),19,17,WOOD)
            m.beam(span(a,z,-22),span(c,z,-22),14,17,OAK)
            if i < 23:
                m.beam(span(a,z+dz,12,True),span(c+1/24,z+dz,-22),12,14,LIGHT)
                m.beam(span(a,z-dz,-22),span(c+1/24,z-dz,12,True),12,14,OAK)
        for s in SIDES:
            z = width/2+s*width/2
            if i%2==0:
                m.beam(span(a,z+8*s,-25),span(c,z+8*s,16,True),9,10,WOOD)
            else:
                m.beam(span(a,z+8*s,16,True),span(c,z+8*s,-25),9,10,WOOD)
            for y, thick, col in [(1,9,DARK),(17,4,OAK),(b['rail'],7,WOOD),(b['rail']+3,2.6,LIGHT)]:
                m.beam(span(a,z-s*4,y),span(c,z-s*4,y),thick+2,thick,col)
            for j in range(1,3):
                x,y,_ = span(a+j/72,z)
                m.box(x,y+18,z-4*s,4,32,4,OAK)
            x,y,_ = span(a,z)
            m.box(x,y-4,z-4*s,10,96,10,WOOD)
            m.box(x,y+43,z-4*s,13,5,13,LIGHT)
            m.finish=31
            m.pipe([(x,y-21,z+10*s,5),(x,y-21,z+14*s,4)],LIGHT,8,1)
            for j in range(3):
                m.box(x,y-10-3*j,z-4*s,12,2,12,0xbb905e,23)
            if i%3==0:
                m.finish=30
                m.loft([(y+h,x,z-4*s,r,r) for h,r in [(45,4),(49,7),(55,6),(63,1)]],OAK,8,1)
    for end in (0,1):
        x,y,_=span(end,0)
        for s in SIDES:
            z=width/2+s*(width/2-4)
            m.box(x,y+21,z,16,60,16,WOOD)
            m.box(x,y+51,z,19,6,19,LIGHT)
            m.finish=33
            m.oval((x,y+60,z),(8,10,8),ROCK,8,5)
            for i in range(4):
                m.box(x+(1-2*end)*19,12+i*24,z,88-i*13,23,57-i*5,rgb(ROCK)*rng.uniform(.8,1.1),33)
    return m


def roof(m, w, d, y, rise, hip, seed):
    """Hipped roof. The pan and rounded cover tiles share a swept eave."""
    rng=random.Random(seed)
    for side in SIDES:
        for end in (False, True):
            n=round((d if end else w)/8)
            def point(u,v,h=0):
                a=w-hip*v
                b=d*(1-v)
                up=y+rise*v*(.42+.58*v)+.094*d*u**4*(1-v)**3
                return V((side*a if end else u*a,up+h,u*b if end else side*b))
            m.finish=32
            m.grid([[(point(i*2/n-1,k/6),0x494542) for i in range(n+1)] for k in range(7)],False)
            cross=V((0,0,1) if end else (1,0,0))
            for j in range(n+1):
                u=j*2/n-1
                col=rgb(0x766f61)*rng.uniform(.84,1.13)
                rows=[]
                for k in range(6):
                    v=k/5
                    r=4.7*max(.08,1-v) if end else 4.7
                    rows.append([(point(u,v,1+r*sin(a*pi/3))+cross*(r*cos(a*pi/3)),col) for a in range(4)])
                m.finish=32
                m.grid(rows if (side>0)!=end else rows[::-1],False)
                if j<n:
                    m.beam(point(u,0,-5),point(u+2/n,0,-5),10,11,WOOD)
                    m.beam(point(u,0,-9),point(u,.39,-9),6,7,OAK)
                if end and j in (0,n):
                    m.pipe([(*point(u,k/6,4),8) for k in range(7)],0x5a5146,8,1)
        # Curled ends to the ridge beam.
        x=side*(w-hip)
        m.finish=32
        m.pipe([(x-side*33,y+rise+5,0,8),(x,y+rise+10,0,12),
                (x+side*15,y+rise+30,0,7),(x+side*11,y+rise+40,0,2)],0x5a5146,8,2)
    m.box(0,y+rise+5,0,2*(w-hip),18,17,0x514e47,32)
    m.box(0,y+rise+14,0,2*(w-hip),5,21,0x8c826d,32)


def lantern(m,x,y,z,shade=0xc6592c):
    m.box(x,y+18,z,1.8,22,1.8,DARK)
    m.finish=36
    m.loft([(y+h,x,z,r,r) for h,r in [(-15,6),(-12,10),(-5,12),(7,12),(12,10),(15,6)]],shade,12,1)
    for i in SIDES:
        m.box(x,y+i*15,z,14,3,14,DARK)
    m.box(x,y-23,z,3,12,3,BRASS,35)


def brackets(m,x,y,z,s):
    m.box(x,y-18,z,18,10,21,RED)
    m.box(x,y-9,z+12*s,14,11,52,OAK)
    m.box(x,y,z+32*s,62,8,12,JADE)
    for i in SIDES:
        m.beam((x+i*11,y-10,z),(x+i*31,y+6,z+28*s),9,9,RED)
        m.box(x+i*22,y+6,z+31*s,9,8,38,WOOD)
    m.box(x,y+10,z+47*s,79,7,10,RED)


def screen(m,x,y,z,w,h,lit):
    m.box(x,y,z,w,h,6,0xbfa16c if lit else 0x47332a,35)
    for i in range(6):
        m.box(x+w*(i/5-.5),y,z,3,h,10,WOOD)
    for j in (-.5,-.32,.02,.32,.5):
        m.box(x,y+h*j,z,w,3,10,WOOD)


def shop(bays):
    # Front is -Z. At installation the footprint, eaves and ridge are
    # independently fitted to the four corners and levels of the annotation.
    m=Tavern()
    w=bays*48
    dye={2:0x7f432d,3:0x526963,4:0xb18850,5:0x7d3926}[bays]
    # Keep the floor flush with the bank. The open tea sheds have a
    # walkable aisle between the counters and shelves of glazed jars.
    m.box(0,-2,0,2*w+8,5,194,ROCK,33)
    for x in range(-w+8,w,16):
        m.box(x,.5,0,15.5,1.5,193,OAK)
    m.box(0,69,85,2*w-12,136,8,0x483229)
    for y in (32,67):
        m.box(0,y,69,2*w-15,5,22,LIGHT)
        for j in range(bays*3):
            x=32*j-w+20
            m.finish=34
            m.loft([(y+h,x,70,r,r) for h,r in [(3,7),(15,10),(21,7),(24,4)]],
                   [0x98724d,0x679088,0xb8905c][j%3],8,1)
    for s in SIDES:
        m.box(s*(w-4),75,0,8,148,186,0xc5a77a,33)
        for y in (28,130):
            m.box(s*w,y,0,7,9,189,WOOD)
        for z in (-87,0,87):
            m.box(s*w,76,z,10,152,10,WOOD)
    for i in range(bays+1):
        x=i*96-w
        for s in SIDES:
            m.box(x,78,90*s,10,148,10,WOOD)
            m.box(x,11,90*s,16,20,16,ROCK,33)
            brackets(m,x,132,87*s,s)
        if i==bays:
            break
        u=x+48
        screen(m,u,78,93,84,96,i%2)
        m.box(u,21,92,88,29,9,OAK)
        screen(m,u,112,-89,87,27,True)
        if i==bays//2:
            m.box(u,1,-103,79,2,21,ROCK,33)
            for k in SIDES:
                screen(m,u+k*35,58,-71,19,92,False)
            continue
        m.box(u,23,-92,87,45,14,OAK)
        for j in range(-3,4):
            m.box(u+j*12,27,-101,2,34,3,WOOD)
        m.box(u,46,-94,90,6,28,LIGHT)
        for j in range(4):
            xx=x+16+j*21
            h=12+4*((j+bays+i)%3)
            m.finish=34
            m.loft([(49+h*f,xx,-96,r,r) for f,r in [(0,5),(.45,9),(.8,8),(.93,4),(1,5)]],
                   [0x97633c,0x68837c,0xdbbf88,0x613724][(i+j)%4],9,1)
            m.box(xx,50+h,-96,9,2,9,DARK)
    for s in SIDES:
        for y in (131,147):
            m.box(0,y,s*91,2*w+21,10,13,WOOD)
        lantern(m,s*(w-14),88,-134,0xd47238 if bays%2 else 0xd3a461)
    # Stitched cloth panels with scalloped valances on a timber spar.
    for j in range(bays*4):
        x=-w+12+24*j
        col=rgb(dye)*(1 if j%2 else 1.12)
        m.beam((x,129,-95),(x,113,-147),23.9,2.6,col,35)
        m.finish=35
        m.grid([[((x+12*u,113-f*(13-3*u*u),-147-f*3),col)
                 for u in (-1,-.5,0,.5,1)] for f in (0,1)],False)
    m.box(0,111,-145,2*w+12,4,4,DARK)
    roof(m,w+27,132,150,66,66,bays)
    return m


def tower():
    m=Tavern()
    # The platform and ramps remain collision geometry. The tower is centred
    # at (6937,516,115), with a setback on the upper gallery.
    m.box(0,7,0,642,14,346,ROCK,33)
    for level,w,d,top in [(0,305,157,150),(160,275,134,308)]:
        m.box(0,level+73,0,2*w-34,132,2*d-35,0x3d2a22,33)
        for s in SIDES:
            z=s*d
            m.box(0,level+31,z,2*w,47,10,RED)
            for i in range(6):
                x=(i/5*2-1)*w
                m.finish=30
                m.loft([(level,x,z,9,9),(level+14,x,z,9,9),(top,x,z,7,7)],RED,10,1)
                m.box(x,level+12,z,22,13,22,ROCK,33)
                brackets(m,x,top-19,z,s)
                if i==5:
                    continue
                u=x+w/5
                if i==2 and not level:
                    for a in SIDES:
                        m.box(u+a*24,69,z+s*6,47,111,6,0x693524)
                        for k in range(3):
                            for j in range(4):
                                m.box(u+a*(10+14*k),29+j*23,z+s*10,4,4,4,BRASS,29)
                else:
                    for a in SIDES:
                        screen(m,u+a*w/22,level+85,z, w/12,64,level or i%2)
                    m.box(u,level+51,z,2*w/5-10,7,17,LIGHT)
            for y,h,col in [(top-32,10,JADE),(top-26,3,BRASS),(top-8,11,RED)]:
                m.box(0,y,z,2*w+24,h,16,col)
            for j in (-1,0,1):
                zz=j*d*.63
                m.box(s*w,level+75,zz,13,141,d*.63,0xb99768,33)
                m.box(s*(w+7),level+83,zz,8,71,62,0x493429)
                for k in range(-3,4):
                    m.box(s*(w+12),level+83,zz+k*9,5,75,3,OAK)
                for y in (46,89,120):
                    m.box(s*(w+13),level+y,zz,6,5,72,RED)
                brackets(m,s*w,top-19,zz,1)
    # Projecting gallery, balustrade and small skirt roof.
    m.box(0,154,0,708,12,404,DARK)
    for s in SIDES:
        for across,n,a,b in [(True,30,352,201),(False,17,201,352)]:
            def edge(u,y):
                return (u,y,s*b) if across else (s*b,y,u)
            for i in range(n+1):
                u=(i*2/n-1)*a
                thick=8 if i%3==0 else 4
                m.box(*edge(u,183),thick,55 if i%3==0 else 44,thick,RED)
                if i%3==0:
                    m.box(*edge(u,210),11,6,11,BRASS,29)
            for y in (173,199):
                m.beam(edge(-a,y),edge(a,y),8,6,OAK)
            for j in range(n*2):
                u=((j+.5)/n-1)*a
                p=V(edge(u,154))
                q=V(edge(u,133))
                q[2 if across else 0]+=s*35
                m.beam(p,q,a/n-.5,7,0x5c574f,32)
                m.pipe([(*p,3.6),(*q,3.6)],0x827964,6,1)
        for j in (-2,-1,1,2):
            lantern(m,j*122,90,193*s)
        m.box(0,103,185*s,98,37,6,DARK)
        for y in (85,121):
            m.box(0,y,185*s,103,3,10,BRASS,29)
        for j in (-1,0,1):
            m.box(29*j,103,185*s,17,18,8,JADE)
    roof(m,366,214,308,154,120,31)

    # Ashlar coping and projecting courses against the two battered faces.
    # The front railing and the stairs both open at the centre.
    rng=random.Random(431)
    for s in SIDES:
        for k in range(13):
            t=(k+.5)/13
            z=(-435+68*t) if s<0 else (275-58*t)
            a,b=-397+24*t,463-86*t
            n=13+k%2
            for j in range(n):
                x=a+(b-a)*(j+.5)/n
                # Lean each course with the masonry, exposing a narrow
                # mortar line instead of horizontal stair steps.
                first=len(m.p)
                m.box(x,-406+406*t,z,(b-a)/n-1.3,30,10,
                      rgb(ROCK)*rng.uniform(.82,1.01),33)
                for ii in range(first,len(m.p)):
                    px,py,pz=m.p[ii]
                    m.p[ii]=(px,py,pz+(py+406-406*t)*(68 if s<0 else -58)/406)
        for j in range(14):
            x=2+(j-6.5)*54
            if s<0 and abs(x)<60:
                continue
            z=-353 if s<0 else 202
            m.box(x,-2,z,53,15,38,ROCK,33)
            m.box(x,21,z,49,36,14,0x897b68,33)
            m.box(x,41,z,52,7,20,0xb4a183,33)
        # Frame the through passage on the east and west faces. The original
        # recessed opening and stair railings are still used by the game.
        for k in range(10):
            t=(k+.5)/13
            x=(-397+24*t) if s<0 else (463-86*t)
            for a,b in [(-435+68*t,-332+44*t),(-47+5*t,275-58*t)]:
                n=2 if a<-300 else 5
                for j in range(n):
                    first=len(m.p)
                    m.box(x,-406+406*t,a+(b-a)*(j+.5)/n,10,30,(b-a)/n-1.4,
                          rgb(ROCK)*rng.uniform(.82,1.01),33)
                    for ii in range(first,len(m.p)):
                        px,py,pz=m.p[ii]
                        m.p[ii]=(px+(py+406-406*t)*(24 if s<0 else -86)/406,py,pz)
        x=-378 if s<0 else 393
        for y,w,h,col in [(-90,321,13,WOOD),(-76,335,15,RED),(-62,353,11,OAK)]:
            m.box(x,y,-174,58,h,w,col)
        for j in range(-4,5):
            m.box(x+s*19,-55,-174+j*34,38,16,15,DARK)
        for j in SIDES:
            lantern(m,x+s*36,-140,-174+143*j)
    return m


def hull(m,main):
    """Individually lapped strakes, rubbing rails and rope-wound fenders."""
    length=790 if main else 588
    deck=68 if main else 63
    def section(t):
        if main:
            return length*t, 56+52*max(0,sin(pi*t))**.57+9*t, 80+19*(1-t)**9+73*t**11
        return length*(t-.5), 89-62*(2*t-1)**4, 63+32*(2*t-1)**4
    rng=random.Random(67)
    panels=48 if main else 36
    for s in SIDES:
        def pt(t,f,lip=0):
            x,b,y=section(t)
            return V((x,-12+(y+12)*f,s*(b+lip-19*(1-f)**2)))
        for j in range(8):
            dark=j in (1,6)
            tone=rgb(DARK if dark else OAK)*rng.uniform(.87,1.17)
            # Bevel each lower edge and tuck the top under the next strake.
            m.finish=31
            rows=[]
            for i in range(panels+1):
                t=i/panels
                col=tone*(1+.049*sin(i*.5+j))
                rows.append([(pt(t,(j+v)/8,lip+dark*2),col*e)
                             for v,lip,e in [(0,-1,.5),(.17,2,1),(.92,1,1),(1,0,.74)]])
            m.grid(rows if s>0 else rows[::-1],False)
        for i in range(panels):
            a,b=i/panels,(i+1)/panels
            m.beam(pt(a,1),pt(b,1),9,7,DARK)
            m.beam(pt(a,1)+V((0,4,0)),pt(b,1)+V((0,4,0)),7,3,LIGHT)
            if i%2==1:
                m.beam(pt(a,.23,4),pt(a,1,4),6,5,WOOD)
                for f in (.34,.78):
                    m.box(*pt(a,f,6),3,3,4,BRASS,29)
        for i in (7,19,30,41) if main else (7,18,29):
            t=i/panels
            p,q=pt(t,.23,10),pt(t,1.05,9)
            p.x-=7
            m.finish=30
            m.pipe([(*p,5),(*q,5)],WOOD,8,1)
            for j in range(9):
                m.finish=23
                m.pipe([(*p.lerp(q,(j+.2)/10),6),(*p.lerp(q,(j+.86)/10),6)],
                       0xac814d if j%4 else DARK,7,1)
        for t in (.055,.19,.88,.966):
            x,w,_=section(t)
            z=(w-14)*s
            m.box(x,deck+16,z,9,40,9,DARK)
            m.box(x,deck+32,z,21,6,10,OAK)
            m.finish=23
            m.loft([(deck+17,x,z,7,7),(deck+26,x,z,7,7)],LIGHT,7,1)
    for i in range(panels):
        x,w,_=section((i+.5)/panels)
        m.box(x,deck-5,0,length/panels+.1,6,2*w-3,DARK)
        m.box(x,deck-2,0,length/panels-.7,4,2*w-3,rgb(LIGHT)*rng.uniform(.85,1.05))
    for i in (0,1):
        x,w,h=section(i)
        for j in range(8):
            m.box(x,(h+10)*(j+.5)/8-10,0,6,(h+10)/8+.1,2*w-34*(1-j/8)**2,
                  WOOD if j in (1,6) else OAK)
        m.box(x,h,0,11,8,2*w+8,DARK)
        for z in (-w*.53,0,w*.53):
            m.box(x+4*(2*i-1),h*.5,z,6,h,7,WOOD)


def freighter():
    m=Tavern()
    hull(m,True)
    # Keep the roof walk, gangways, winch and spar pivot clear for the crew.
    m.box(446,107,0,383,74,104,0x342821)
    for s in SIDES:
        z=s*64
        for j in range(7):
            x=248+66*j
            m.box(x,109,z,7,83,8,DARK)
            m.box(x,75,z,11,13,11,OAK)
            m.box(x,131,z,10,6,13,LIGHT)
            m.beam((x,112,z),(x,131,s*85),5,5,WOOD)
            if j==6:
                continue
            for k in range(6):
                m.box(x+6+11*k,83,z,10.5,28,6,[OAK,WOOD,LIGHT][(j+k)%3])
            m.box(x+33,97,z,62,5,9,DARK)
            if j in (0,2,3,5):
                screen(m,x+33,116,z,56,34,True)
            else:
                for i in range(4):
                    m.box(x+33,135-3*i,z,57,2.6,6,LIGHT)
            for i in range(10):
                u=x+3.3+i*6.6
                m.beam((u,149,z),(u,130,s*85),6.35,3.2,0xbf9156 if i%2 else 0xd5ab71,35)
        m.box(446,144,z,406,9,10,WOOD)
        m.box(446,129,s*85,401,4,4,DARK)
        for x in (248,644):
            for j in range(4):
                m.box(x,106,s*(25+j*11),6,76,10.5,OAK)
            m.box(x,108,s*19,9,80,6,WOOD)
    m.box(446,149,0,407,9,140,DARK)
    for j in range(31):
        m.box(251+13*j,155,0,12.5,4,143,0xb98a53 if j%3 else LIGHT)
    return m


def barge(covered):
    m=Tavern()
    hull(m,False)
    if covered:
        m.box(0,86,0,335,46,128,WOOD)
        for i in range(12):
            x=-174+i*29
            m.finish=35
            m.grid([[((u,102+79*sin(k*pi/16),70*cos(k*pi/16)),0xb68c54 if i%3 else 0xca9d5c)
                     for k in range(17)] for u in (x,x+29)],False)
            for s in SIDES:
                m.box(x+14,88,66*s,26,49,7,OAK)
                m.box(x,89,70*s,6,52,6,DARK)
        for i in range(13):
            m.finish=31
            m.pipe([(-174+i*29,102+80*sin(k*pi/16),71*cos(k*pi/16),3)
                    for k in range(17)],WOOD,6,1)
        for s in SIDES:
            m.finish=35
            m.grid([[((s*171,102+h*76*sin(k*pi/16),70*cos(k*pi/16)),0xb88a56)
                     for k in range(17)] for h in (0,1)],False)
            for k in (-1,0,1):
                m.box(s*173,124,k*30,5,42,27,0x463327)
            for j in range(7):
                m.box(s*176,125,-51+17*j,4,47,3,LIGHT)
            m.box(s*176,149,0,6,5,104,WOOD)
            m.box(0,114,68*s,360,5,6,DARK)
    else:
        rng=random.Random(53)
        for layer in (0,1):
            for i in range(-3+layer,4-layer):
                for z in (-49,0,49):
                    x=i*51+layer*13
                    y=63+layer*44
                    m.finish=35
                    m.loft([(y+h,x+dx,z,r,r*.94) for h,dx,r in
                            [(0,0,18),(8,0,25),(29,2,26),(41,3,20),(48,7,6),(54,6,8)]],
                           rgb(0xc89f63)*rng.uniform(.8,1.16),10,1)
                    m.finish=23
                    m.loft([(y+46,x+6,z,9,9),(y+50,x+6,z,9,9)],WOOD,8,1)
        m.finish=30
        m.pipe([(-182,62,0,8),(-182,369,0,4)],WOOD,10,1)
        m.pipe([(-230,312,-70,4),(-130,312,70,4)],OAK,8,1)
        for s in SIDES:
            for x,z in [(184,66),(-263,33)]:
                m.finish=23
                m.pipe([(-182,359,0,1.6),((x-182)/2,204,s*z/2,1.6),(x,75,s*z,1.6)],WOOD,5,3)
            for x in (-117,0,117):
                m.pipe([(x,68,s*89,2),(x,132,s*71,2),(x,156,0,2)],WOOD,5,2)
    return m


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    builds=[('rainbow',rainbow()),('gate',tower()),('freighter',freighter()),
            ('grain',barge(False)),('barge',barge(True))]
    builds.extend(('shop-'+str(i),shop(i)) for i in range(2,6))
    for i,(name,m) in enumerate(builds):
        obj=m.export(name,DEST,occlusion)
        obj.location=((i%3)*25,-(i//3)*16,0)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(DEST/'landmarks.blend'),compress=True)


if __name__=='__main__':
    main()
