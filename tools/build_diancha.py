"""Blender 4.5 / bpy. Run with python tools/build_diancha.py.
A Tavern Street tea host and a portable kit. Scene units are 60 per metre.
_QING.x identifies body joints or independently moving utensils.
"""
from refine_studies import bpy, Model, DEST, portrait, occlusion, rgb, HAIR, TAU, sin, cos, pi
from build_studies import seller
import random
from math import exp

clay=0xab5238
leaf=0x314841
silk=0xedd8ad
gold=0xcf9852

def host():
    # Retain the articulated hands, sleeves and shoes from the standing vendor.
    base=seller(lambda m: portrait(m,True),True)
    m=Model(0,1)
    idx={}
    for i,((part,finish,blink),p,c) in enumerate(zip(base.tags,base.p,base.colors)):
        if part==0 or (part==6 and finish==25): continue
        if abs(part)==1 and p[1]>19: continue
        m.part,m.finish=part,finish
        if abs(part)==2 and finish==1:
            c=rgb(clay if p[1]>47.9 else gold if 44.4<p[1]<45 else leaf)*(.89+.11*sin(p[1]*2+p[2]))
        idx[i]=len(m.p)
        m.point(p,c,blink)
    m.faces.extend(tuple(idx[j] for j in f) for f in base.faces if all(j in idx for j in f))
    m.part,m.finish=6,28
    m.oval((-2,94,0),(5.7,4.4,5.65),HAIR,40,14)
    for s in (-1,1):
        m.pipe([(2,93,4*s,1.55),(0,94.7,4.7*s,1.76),(-3.2,95.3,4.15*s,1.85),(-5,96,2*s,1.6)],HAIR,16,5)
    for j in range(12):
        u=j*.16
        m.pipe([(-3.3+(3.1+u)*cos(i*TAU/28),98.6+u+.81*cos(i*TAU/28), (3+u)*sin(i*TAU/28),1.18-.04*j) for i in range(29)],0x251d19 if j%2 else 0x382c26,9,1)
    m.pipe([(-3.4,98.6,-8,.14),(-3.7,99,7.7,.26)],gold,10)
    # Overlapping locks sweep back above the brow to the raised knot.
    for side in (-1,1):
        for j in range(21):
            t=j/20
            m.pipe([(6.3-t,92.6+3.5*t,side*.24,.14),(5.6-t,92.2+3.6*t,side*3.2,.29),
                    (2,92.6+3.96*t,side*(5.62-.78*t),.37),(-1,94.6+3*t,side*5.1,.34),
                    (-3.86,98.3,side*3.85,.21)],rgb(0x31221d)*(.76+.48*t+.08*sin(j)),6,3)
    for side in (-1,1):
        for j in range(33):
            t=j/32
            m.pipe([(6.48-t*1.75,92.1+3.47*t,side*.04,.068),(6.28-t*1.42,92.4+3.25*t,side*2.35,.091),
                    (4.57-t*1.85,92.5+3.54*t,side*4.67,.11),(.2-t*2,93+3.82*t,side*5.87,.119),
                    (-3,95.2+2*t,side*5.26,.086)],rgb(0x442c21)*(.71+.4*sin(j*4.12)),5,3)
    for i in range(5):
        a=i*TAU/5
        m.oval((-3.6+.88*sin(a),99+.91*cos(a),7.5),(.65,.64,.34),silk)
    m.oval((-3.6,99,7.92),(.5,.5,.39),gold)
    m.part,m.finish=0,2
    m.loft([(76,0,0,4,4),(81,.45,0,3.49,3.6),(85,1,0,4.3,4.12)],0xbc805a,26)
    m.finish=1
    # Narrow inner shirt, gathered skirt, separately cut open coat with side vents.
    m.loft([(50,0,0,8,11),(63,0,0,8.6,11.8),(72,.1,0,8.55,13),(77,0,0,6.2,11.5),(80,0,0,4.55,5.21)],silk,44,4)
    # Cloth follows the chest surface. One edge ends at the crossover.
    for s in (1,-1):
        strip=[]
        for j in range(40):
            u=j/39*(.45 if s==1 else 1)
            y=80.45-18*u
            r=9.12-4.19*exp(-5.6*u)
            width=5.6+7.7*(1-exp(-9*u))
            row=[]
            for dz,c in [(-1.35,0x946044),(-1.21,0xdca576),(-1.04,0xffe7bf),(.88,silk),(1.08,0xc58552),(1.24,0x724935)]:
                z=s*(3.8-9.7*u)+dz
                x=r*(max(.04,1-(z/width)**2))**.5+.53*sin(pi*min(1,u*2))+(s<0)*.25
                row.append(((x,y,z),c))
            strip.append(row)
        m.grid(strip,False)
    for side in (-1,1):
        m.part=side*21
        for y in (35,46,57,68):
            # Flat stitched four-petal repeats on the border.
            t=(y-28)/52
            a=.72+.15*(1-t)
            for i in range(4):
                angle=a+.037*cos(i*pi/2)
                h=y+.52*sin(i*pi/2)
                d=.38*cos(11*angle+.14*h)+.21*sin(21*angle+.5*t)
                r=10.8+4.9*(1-t)**2-5.9*t**15
                w=14.2+4*(1-t)**2-8*t**19
                m.oval(((r+d+.1)*cos(angle),h,(w+d+.1)*sin(angle)*side),(.3,.37,.26),0xe4b57b,8,4)
    def folds(p,a,row):
        x,y,z=p
        d=(cos(22*a+.02*y)+.34*sin(44*a))*(.31+.008*(58-y))
        return (x+d*cos(a),y+max(0,1-y/27)*(1.6*cos(a)+.5*sin(5*a)),z+d*sin(a)),rgb(leaf if y>8.4 else 0x243431)*(.96+.16*d)
    m.part=20
    m.loft([(y,0,0,r,w) for y,r,w in [(6,18,19.7),(10,17.8,19.2),(19,15.6,17.6),(31,13,16),(48,10,13),(55,9.3,12),(58,9.1,11.9)]],leaf,144,4,folds)
    m.part=0
    for y,r,h,c in [(55,10,4.5,0xc18946),(56,10.12,.32,silk),(58.65,10.18,.28,silk)]:
        m.loft([(v,0,0,r,12.6) for v in (y,y+h)],c,60,1)
    for side in (-1,1):
        m.part=side*22
        m.pipe([(10,58,0,.87),(11.5,55,side*2,.94),(12.4,51,side*2.7,1.12),(14,39,side*3,.8),(16,31,side*4,.73),(18,22+side*3,side*4.7,.55)],gold)
        m.part=side*21
        panel=[]
        # One course per game unit keeps the embroidered edge smooth.
        for j in range(53):
            y=28+j
            t=(y-28)/52
            r=10.8+4.9*(1-t)**2-5.9*t**15
            w=14.2+4*(1-t)**2-8*t**19
            gap=.47+.15*(1-t)+.28*t**12
            row=[]
            for i in range(54):
                a=gap+(pi-gap)*i/53
                d=.38*cos(11*a+.14*y)+.21*sin(21*a+.5*t)
                vent=max(0,(48-y)/20)*max(0,1-abs(a-1.57)*3.9)**2
                p=((r+d)*cos(a),y+vent*12,(w+d)*sin(a)*side)
                trim=[0x271f18,0xdeb375,leaf,leaf,leaf,gold]
                c=trim[i] if i<len(trim) else (leaf if j<2 else clay)
                row.append((p,rgb(c)*(.98+.23*d)))
            panel.append(row)
        m.grid(panel,False)
        for k in [0,5]:
            m.pipe([(*row[k][0],.18 if k==0 else .1) for row in panel],gold if k else leaf,6,1)
        for j in range(3,50,4):
            x,y,z=panel[j][3][0]
            m.oval((x+.12,y,z),(.17,.36,.32),gold,8,5)
    return m

def kit():
    m=Model(1,40)
    def turn(rows,c,n=56,open_ring=False):
        m.loft([(y,0,0,r,r) for y,r in rows],c,n,2)
        if open_ring:
            # The wheel-thrown rim and sieve have no solid disk across either opening.
            del m.faces[-2:]
    # Jian bowl. Thin iron-rich streaks follow the glaze down the wall.
    rng=random.Random(413)
    dark=0x261b19
    turn([(0,1.87),(.43,1.98),(.72,1.87),(1,2.26),(2.36,3.38),(3.7,4.33),(4.31,4.54),(4.61,4.62),(4.69,4.43),(3.77,4.09),(2.62,3.4),(1.57,2.17),(1.12,.13)],dark,104)
    for i in range(164):
        a=i*TAU/164
        h=rng.uniform(1.7,3.8)
        m.pipe([((4.603-.49*t-.157*t*t)*cos(a),4.53-t,(4.603-.49*t-.157*t*t)*sin(a),.034+.012*sin(i)) for t in (0,.14,.4,(4.53-h)*.67,4.53-h)],rng.choice([0x633d25,0x87562a,0x402621]),4,1)
    turn([(4.58,4.61),(4.66,4.64),(4.7,4.51),(4.66,4.42)],0x9e6737,80,True)
    # Slender pouring vessel with a long spout, loop handle and fitted lid.
    m.part=2
    jade=0xa7b49a
    turn([(0,3.4),(.6,3.8),(1,3.5),(4,5.1),(7,5.54),(9,4.9),(11,2.91),(14.3,2.18),(15.3,2.54),(15.8,2.58)],jade)
    turn([(15.8,2.82),(16.18,2.84),(16.95,1.1),(17.4,.54),(18,.91),(18.67,.14)],0xbac2a5)
    for y,r in [(1,3.64),(15.7,2.75),(16.2,2.79)]:turn([(y,r),(y+.16,r)],0x697e66)
    m.pipe([(0,5,3.4,1.97),(0,7,6.35,1.57),(0,11,8.49,1),(0,14,10,.7),(0,15.4,12,.51)],jade,18,6)
    m.pipe([(0,5,-4.6,.88),(0,6.6,-8.8,.68),(0,12,-9.66,.68),(0,14,-6.7,.72),(0,13.5,-2,.89)],jade,16,6)
    m.part,m.finish=3,41
    turn([(6,.85),(7,.69),(9,.84),(13,.74),(14,.78)],0xd7a258,24)
    for j in range(48):
        a=j*TAU/48
        m.pipe([(r*cos(a),y,r*sin(a),.06) for y,r in [(.61,.92),(.26,1.49),(.42,1.94),(1.68,2.11),(4.7,1.5),(6.4,.68)]],0xe1b86c,5,2)
    for i in range(4):turn([(6.1+i*.22,.92),(6.25+i*.22,.92)],0x4f3022,18)
    # A shallow horsehair sieve with a bamboo hoop.
    m.part=4
    turn([(0,5.15),(.35,5.4),(2.94,5.48),(3,5.15),(.26,5.1)],0xb07a40,open_ring=True)
    for i in range(-15,16):
        u=i/3;v=(5.23**2-u*u)**.5
        m.pipe([(u,.2,-v,.039),(u,.2,v,.039)],0xc18f53,4,1)
        m.pipe([(-v,.2,u,.039),(v,.2,u,.039)],0xc18f53,4,1)
    m.pipe([(0,1,5,.53),(0,1.5,12,.63)],0xbc8d50,10,1)
    return m

if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    host().export('willow-host',DEST,occlusion)
    kit().export('diancha',DEST)
