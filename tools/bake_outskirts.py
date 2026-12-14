"""Portable scenery for the roads and the well, built with Blender 4.5."""
import sys
from pathlib import Path
from random import Random
from math import sin, cos, pi
sys.path.insert(0,str(Path(__file__).resolve().parent))
from bake_districts import Tavern, DEST, bpy, occlusion, oak, chestnut, ink, straw, brass, celadon, ivory, rgb
from refine_studies import portrait, seller

def cottage():
    m=Tavern()
    rng=Random(130)
    m.box(0,7,0,301,17,215,0x766554,33)
    m.box(0,74,0,278,125,189,0xba9569,33)
    for side in (-1,1):
        z=98*side
        for x in (-139,-43,43,139):
            m.box(x,78,z,10,148,10,chestnut)
            m.box(x,11,z,15,17,14,0x837665,33)
        for y in (24,117,136):
            m.box(0,y,z,298,8,10,oak)
        m.box(0,62,z,80,100,6,ink)
        for i in range(7):
            m.box((i-3)*11,63,z+4*side,10.3,96,4,rgb(oak)*rng.uniform(.58,.9))
        for y in (27,87): m.box(0,y,z+7*side,78,6,4,ink)
        for x in (-91,91):
            m.box(x,79,z,64,55,7,ink)
            for j in range(-3,4):
                m.box(x+8*j,79,z+4*side,3,56,4,oak)
            for y in (51,76,106):m.box(x,y,z+4*side,66,5,6,chestnut)
        for x in (-139,139):
            m.beam((x,83,z),(x,132,side*134),8,7,oak)
        # Straw bundles, overlapping reed courses, ridge ties and verge timbers.
        m.beam((-166,132,side*127),(166,132,side*127),11,11,ink)
        for i in range(43):
            x=(i-21)*8
            m.beam((x,213,0),(x,143+abs(x/50),side*rng.uniform(132,140)),8.8,17,
                   rgb(0xb48a55)*rng.uniform(.75,1.08),35)
        for i in range(88):
            x=rng.uniform(-170,170)
            m.beam((x,222,0),(x+rng.uniform(-3,3),148,side*rng.uniform(135,145)),1.6,4,
                   rgb(0xcea66c)*rng.uniform(.73,1.09),35)
        for z in (37,83,118):
            m.box(0,226-z*.51,side*z,346,4,5,0x866144)
        for x in (-166,166):
            m.beam((x,218,0),(x,146,side*145),9,12,chestnut)
        for i in range(13):
            m.box(139*side,139+i*5,0,7,6,203-i*15,oak)
    m.box(0,224,0,364,14,23,0x644a35)
    for x in range(-152,161,38):m.box(x,226,0,4,16,26,straw,35)
    return m

def wattle():
    m=Tavern()
    rng=Random(145)
    for j in range(9):
        x=-120+j*30
        m.pipe([(x,-6,0,3.7),(x+rng.uniform(-3,3),rng.uniform(52,69),1,2.6)],chestnut,6,1)
    for i in range(9):
        y=7+5*i
        m.pipe([(j*30,y+sin(j*1.5+i*.23)*2,(-1)**(j+i)*5,2.1) for j in range(-4,5)],
               rgb(0xa97949)*rng.uniform(.77,1.22),5,2)
    return m

def piles():
    # Bridge-local origin is the deck centre at its walking elevation.
    m=Tavern()
    rng=Random(61)
    for i in range(25):
        m.box(16*(i-12),-4,0,15.6,8,134+rng.random()*3,rgb(0xa47b58)*rng.uniform(.8,1.15))
        for z in (-54,54): m.box(16*(i-12),0,z,2,.5,2,ink)
    for side in (-1,1):
        for k in (0,1):
            m.box(side*(208.5+17*k),-20-5*k,0,17,20-10*k,134,oak)
        m.box(0,-13,side*57,400,13,9,chestnut)
        for z in (-133,0,133):
            m.beam((z-53,-16,side*56),(z+51,-82,side*56),6,9,oak)
    for x in (-184,-60,60,184):
        m.box(x,-19,0,14,12,157,ink)
        for z in (-64,64):
            m.pipe([(x,-154,z,7),(x,10,z,5.7)],chestnut,9,1)
            for y in (-32,-28,-24,1,4):
                m.pipe([(x,y,z,7),(x,y+3,z,7)],straw,9,1)
            m.beam((x,-62,z),(x,-24,z*.34),7,8,oak)
    return m

def wellhead():
    m=Tavern()
    for s in (-1,1):
        for j in range(5):
            m.box(s*67,15,29*(j-2),18,30,28,0x898171,33)
            m.box(26*(j-2),15,s*68,25,30,16,0xa49884,33)
        m.box(s*68,33,0,22,9,158,0x655346)
        m.box(0,33,s*68,118,9,22,chestnut)
        m.box(s*69,91,1,12,164,12,chestnut)
        m.box(s*69,18,1,18,35,19,ink)
        m.beam((s*69,95,0),(s*69,35,52),7,8,oak)
        m.box(s*69,150,0,16,9,20,brass)
    m.box(0,6,0,126,6,128,0x223535,34)
    m.box(0,170,1,178,11,15,oak)
    m.pipe([(-85,118,0,6),(93,118,0,6)],oak,10,1)
    m.pipe([(-46,118,0,13),(46,118,0,13)],chestnut,12,1)
    for x in range(-34,34,4):
        m.pipe([(x,118,0,15),(x+3.6,118,0,15)],straw,12,1)
    m.box(-84,100,0,7,41,7,ink)
    m.box(-94,81,0,26,6,6,oak)
    m.pipe([(0,118,-15,1.5),(0,77,-15,1.5)],straw,6,1)
    m.pipe([(-15,58,-15,1.5),(0,77,-15,1.5),(15,58,-15,1.5)],ink,6,1)
    m.finish=30
    m.loft([(y,0,-15,r,r) for y,r in [(31,11),(59,15),(59,13),(38,9)]],oak,13,1)
    for y,r in [(34,12),(54,15)]:m.pipe([(0,y,-15,r),(0,y+3,-15,r)],ink,13,1)
    return m

def herbstand():
    m=Tavern()
    rng=Random(291)
    for s in [-1,1]:
        m.box(s*62,54,0,5,108,6,chestnut)
        m.box(s*62,3,0,9,6,52,ink)
    m.box(0,102,0,146,5,5,oak)
    for i in range(-3,4):
        x=17*i
        m.pipe([(x,103,0,1),(x,89,0,1)],straw,4,1)
        for j in range(7):
            m.pipe([(x,90,0,.9),(x+rng.uniform(-7,7),rng.uniform(62,77),rng.uniform(-6,6),2.2)],
                   rng.choice([0x667542,0x9c9b51,0xa67536,0x975340]),5,1)
        m.box(x,86,0,7,3,7,straw)
    for y in (16,48):
        m.box(0,y,0,129,5,42,oak)
        for i in range(-2,3):
            x=i*24
            m.finish=34
            m.loft([(y+h,x,0,r,r) for h,r in [(3,8),(8,10),(21,10),(23,7),(26,8)]],
                   [celadon,0x795139,0xdec496][(i+y)%3],10,1)
            m.box(x,y+27,0,15,3,15,chestnut)
            m.box(x,y+15,-10,7,10,1,ivory,35)
            for j in range(3):m.box(x,y+12+3*j,-10.6,4,1,.5,ink)
    return m

if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    seller(lambda m:portrait(m,market=True),market=True).export('tea-vendor',DEST,bake=occlusion)
    for make in [piles,cottage,wattle,wellhead,herbstand]:
        make().export(make.__name__,DEST,bake=occlusion)
