"""Small reusable district props. Run with Blender 4.5 or bpy from the repo root."""
from math import sin, cos, pi
from pathlib import Path
from random import Random
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy
from refine_studies import Tavern, DEST, occlusion, rgb

oak, ink, chestnut, straw = 0x95613c, 0x392822, 0x6a4029, 0xd7ac6e
vermilion, brass, celadon, ivory = 0xbf4127, 0xe3ae57, 0x92b19f, 0xf1dbac


def rampart():
    # A battered wall with cut stone footing, coping and tile-capped merlons.
    # Adjacent segments meet at +/-210 on the local Z axis.
    m = Tavern()
    rng = Random(345)
    for i in range(12):
        h = 25
        m.finish = 33
        rows = []
        for y in (i*h-3,(i+1)*h-3):
            w = 112-.105*y
            color = rgb(0x746962 if i<3 else 0xa29782)*rng.uniform(.94,1.06)
            rows.append([((u*w,y,v*210),color) for u,v in [(-1,-1),(-1,1),(1,1),(1,-1)]])
        m.flat.update(range(len(m.faces),len(m.faces)+6))
        m.grid(rows)
    for side in (-1,1):
        for i in range(7):
            z = i*60-180
            m.box(107*side,14,z,14,32,59,0x756b62,33)
            m.box(103*side,33,z,12,7,59,0xaca08a,33)
            m.box(79*side,283,z,11,13,60,0x766955,33)
            m.box(79*side,294,z,18,6,59.8,0xc0ac8b,33)
        m.box(69*side,308,0,20,24,420,0x958771,33)
        for i in range(5):
            z=i*84-168
            m.box(69*side,339,z,20,40,51,0xa4957d,33)
            m.box(69*side,359,z,26,6,58,0x514f49,32)
            m.box(69*side,363,z,19,4,55,0x736f63,32)
    return m


def pennant():
    m=Tavern()
    m.pipe([(0,0,0,4),(0,284,0,2.3)],chestnut,8,1)
    m.oval((0,285,0),(5,8,5),brass,8,4)
    m.box(0,12,0,16,26,16,ink)
    for y in (176,259,274):
        m.box(0,y,0,7,5,7,brass)
    # The cloth corner has a fixed seam, the two tails have independent hems.
    m.finish=35
    m.part=7
    def ribbon(low,high,material):
        rows=[]
        for i in range(15):
            t=i/14
            row=[]
            for v in (low,high):
                x=t*(173-78*(1-abs(2*v-1))**1.7)
                row.append(((x,178+90*v-25*t+6*sin(t*6)*t,t*(16*sin(t*8+v*.8)+7)),material))
            rows.append(row)
        m.grid(rows,closed=False,cap=False)
    edges=[0,.045,.11,.14,.215,.34,.5,.66,.785,.86,.89,.955,1]
    for a,b in zip(edges,edges[1:]):
        d=min(b,1-a)
        ribbon(a,b,brass if d<.05 else ivory if .135<d<.15 else vermilion)
    return m


def lanterns():
    m=Tavern()
    def y(x): return -19+19*(x/115)**2
    m.pipe([(x,y(x),0,1.45) for x in range(-115,116,23)],ink,5,1)
    for x in (-115,115):
        m.box(x,0,20,5,5,58,chestnut)
        m.box(x,0,-8,8,8,4,brass)
    for x in (-78,0,78):
        h=y(x)
        m.box(x,h-7,0,2,14,2,ink)
        m.finish=35
        profile=[(-12,9),(-16,16),(-22,19),(-37,19),(-43,16),(-47,9)]
        m.loft([(h+v,x,0,r,r) for v,r in profile],vermilion,16,1,
               lambda p,t,row:(p,rgb(0xfb5630 if x else 0xffbf5a)*(.91+.09*cos(8*t))))
        for dy,r in [(-12,11),(-46,11),(-51,7)]:
            m.finish=34
            m.loft([(h+dy+k,x,0,r,r) for k in (-2,2)],ink if dy!=-51 else brass,10,1)
        for i in range(8):
            t=i*pi/4
            m.pipe([(x+r*cos(t),h+v,r*sin(t),.55) for v,r in profile],brass,4,1)
        m.finish=35
        m.pipe([(x,h-51,0,1.6),(x,h-59,0,3),(x+1,h-70,0,4)],0xc43a21,7,1)
    return m


def teatable():
    m=Tavern()
    for x in [-55,55]:
        for z in [-18,18]:
            m.box(x,21,z,6,42,6,chestnut)
        m.box(x,15,0,6,6,42,oak)
    for z in [-16,0,16]:
        m.box(0,44,z,134,5,15.8,oak)
    for z in [-19,19]:
        m.box(0,36,z,120,8,4,ink)
    for x,z,r in [(-42,0,16),(-15,8,10),(43,4,13)]:
        m.finish=34
        m.loft([(46.5+r*v,x,z,r*w,r*w) for v,w in [(0,.63),(.3,.94),(1,1),(1.5,.6),(1.7,.46),(1.8,.62)]],
               0x744029 if x<0 else celadon,12,1)
        m.finish=35
        m.pipe([(x,46+r*1.63,z,.83*r),(x,47+r*1.83,z,.61*r)],vermilion,10,1)
    for x,z in [(-12,-10),(8,-11),(19,6)]:
        m.finish=34
        m.loft([(y,x,z,r,r) for y,r in [(46.5,4),(49,5),(54,9),(55,8.3),(51,5.2)]],ivory,12,1)
        m.oval((x,52.8,z),(6,.6,6),0x9e602b,12,3)
    return m


def sacks():
    m=Tavern()
    rng=Random(739)
    for x in (-56,0,56):
        m.box(x,4,0,10,8,76,chestnut)
    for i in range(5):
        m.box(0,10,i*15-30,146,5,14,oak)
    for i,(x,z,y) in enumerate([(-46,-17,12),(0,-17,12),(46,-17,12),(-46,18,12),(0,18,12),(46,18,12),(-21,0,55),(24,1,55)]):
        m.finish=35
        tone=rgb(0xcaa170)*rng.uniform(.88,1.19)
        h=rng.uniform(.93,1.04)
        lean=rng.uniform(-4,5)
        m.loft([(y+dy*h,x+lean*dy/50,z,r,r*.77) for dy,r in [(0,16),(5,21),(27,23),(38,18),(44,6),(48,4),(54,9)]],
               tone,12,1,lambda p,t,row:(p,tone*(1+.075*sin(t*5+i)+.064*sin(t*4+row[0]*.13))))
        m.pipe([(x+lean,y+44*h,z,6),(x+lean,y+48*h,z,5)],ink,8,1)
    return m


def hampers():
    m=Tavern()
    for x,z,r,h in [(-26,4,25,49),(22,-6,21,34)]:
        m.finish=35
        m.loft([(0,x,z,r*.75,r*.75),(h,x,z,r,r)],0xaf753e,16,1)
        for i in range(12):
            t=i*pi/6
            m.pipe([(x+cos(t)*d,y,z+sin(t)*d,.95) for y,d in [(0,.75*r),(h,r)]],straw,4,1)
        for i in range(7):
            d=r*(.75+.25*i/6)+.6
            y=2+(h-2)*i/6
            m.pipe([(x,y-1.3,z,d),(x,y+1.3,z,d)],chestnut if i%3==0 else 0xc99251,16,1)
        m.oval((x,h-1,z),(r-1,6,r-1),0xedc27f,16,5)
        for side in (-1,1):
            m.pipe([(x+side*r*.9,h-6,z-8,1.6),(x+side*r,h+7,z,1.6),
                    (x+side*r*.9,h-6,z+8,1.6)],chestnut,5,3)
    return m


def pier():
    # The board tops are exactly level with the wharf. The origin sits
    # 15 units inside the bank, with the landing extending toward -Z.
    m=Tavern()
    rng=Random(171)
    for x in (-78,0,78):
        m.box(x,-15,-151,15,15,302,chestnut)
    for i in range(18):
        z=-8.5-17*i
        m.box(rng.uniform(-2,2),-4,z,188+rng.random()*4,8,16.4,rgb(0xa47b51)*rng.uniform(.86,1.12))
        for x in (-78,78):
            m.box(x,.1,z,2.3,.5,2.3,ink)
    for z in [-40,-155,-286]:
        m.box(0,-25,z,222,13,16,ink)
        for x in (-101,101):
            m.pipe([(x,-131,z,10.2),(x,32,z,8)],oak,10,1)
            for y in (9,14,19):
                m.pipe([(x,y,z,10.2),(x,y+4.6,z,10)],straw,10,1)
            m.beam((x,-86,z),(x,-23,z+48),11,10,chestnut)
    for x in (-101,101):
        for a,b in [(-40,-155),(-155,-286)]:
            m.pipe([(x,17,a,2.3),(x+2,4,(a+b)/2,2.3),(x,17,b,2.3)],straw,6,4)
    m.finish=35
    m.pipe([(-56+(10+i*.21)*cos(i*pi/9),2.3,-218+(10+i*.21)*sin(i*pi/9),1.9)
            for i in range(80)],straw,5,1)
    return m


if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for build in [rampart,pennant,lanterns,teatable,sacks,pier,hampers]:
        build().export(build.__name__,DEST,bake=occlusion)
