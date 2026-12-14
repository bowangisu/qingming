"""Blender 4.5 LTS. Run in a clean process, e.g. blender -b -t 4 -P tools/build_studies.py.
Or use Blender's bpy wheel with Python 3.11. Model space is +X forward, Y up.
"""
import bpy
import bmesh
import math
import random
import sys
from math import cos, sin, pi, exp, sqrt
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'assets' / 'studies'
OUTPUT.mkdir(exist_ok=True, parents=True)
SCALE = 60
TAU = pi*2
INK, HAIR, LEATHER, GOLD, IVORY = 0x201817, 0x2d201a, 0x573221, 0xd4a961, 0xf1dcb4
RED, TEAL, DARK, ROPE = 0x93442d, 0x37585a, 0x2c383a, 0xb58b53
V = Vector


def rgb(c):
    return V([(c >> k & 255)/255 for k in (16, 8, 0)]) if isinstance(c, int) else c


def mix(a,b,t):
    return rgb(a).lerp(rgb(b), min(1,max(0,t)))


def sample(points, steps):
    for i,(a,b) in enumerate(zip(points,points[1:])):
        p=points[max(i-1,0)]
        q=points[min(i+2,len(points)-1)]
        for k in range(steps):
            t=k/steps
            yield tuple(y+.5*t*((z-x)+t*(2*x-5*y+4*z-w+t*(3*(y-z)+w-x)))
                        for x,y,z,w in zip(p,a,b,q))
    yield points[-1]


class Model:
    def __init__(self, part=13, finish=3):
        self.p, self.faces, self.colors, self.tags = [], [], [], []
        self.part, self.finish=part,finish

    def point(self,p,col,blink=0):
        self.p.append(tuple(p))
        self.colors.append(rgb(col))
        self.tags.append((self.part,self.finish,blink))

    def grid(self,rows,closed=True,cap=True):
        # Each row circles the axis of the next span. Recalculate connected
        # face normals in Blender before sculpting and again before export.
        start=len(self.p)
        for j,row in enumerate(rows):
            n=len(row)
            for pt in row:
                self.point(*pt)
            if j:
                a=start+(j-1)*n
                for i in range(n if closed else n-1):
                    k=(i+1)%n
                    self.faces.append((a+i,a+k,a+n+k,a+n+i))
        if closed and cap:
            self.faces.extend([tuple(reversed(range(start,start+n))),tuple(range(len(self.p)-n,len(self.p)))])

    def loft(self,rows,col,n=20,steps=2,warp=None):
        # height, forward centre, lateral centre, half depth, half breadth
        def ring(row):
            y,x,z,a,b=row
            def pt(theta):
                p=(x+a*cos(theta),y,z+b*sin(theta))
                return warp(p,theta,row) if warp else (p,col)
            return [pt(i*TAU/n) for i in range(n)]
        self.grid(ring(r) for r in sample(rows,steps))

    def oval(self,p,r,c,n=12,steps=7):
        x,y,z=p
        a,b,d=r
        self.loft([(y+b*sin(t),x,z,a*cos(t),d*cos(t))
                   for t in ((i/steps-.5)*3.10 for i in range(steps+1))],c,n,1)

    def pipe(self,path,c,n=6,steps=2):
        # Parallel transport avoids a twist near a vertical tangent.
        pts=list(sample(path,steps))
        u=None
        rings=[]
        for i,row in enumerate(pts):
            p=V(row[:3])
            axis=(V(pts[min(i+1,len(pts)-1)][:3])-V(pts[max(i-1,0)][:3])).normalized()
            if u is None:
                u=V((0,0,1)) if abs(axis.z)<.92 else V((0,1,0))
            v=axis.cross(u).normalized()
            u=v.cross(axis)
            a=max(.002,row[3])
            b=max(.002,row[-1])
            rings.append([(p+u*(a*cos(j*TAU/n))+v*(b*sin(j*TAU/n)),c) for j in range(n)])
        self.grid(rings)

    def object(self,name):
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata([(x/SCALE,-z/SCALE,y/SCALE) for x,y,z in self.p],[],self.faces)
        bm=bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
        bm.to_mesh(mesh)
        bm.free()
        mesh.update()
        obj=bpy.data.objects.new(name,mesh)
        bpy.context.collection.objects.link(obj)
        bpy.context.view_layer.objects.active=obj
        obj.select_set(True)
        return obj

    def sculpt(self,voxel,triangles,paint):
        obj=self.object('Blockout')
        obj.data.remesh_voxel_size=voxel/SCALE
        bpy.ops.object.voxel_remesh()
        smooth=obj.modifiers.new('Blend muscle insertions','SMOOTH')
        smooth.factor=.76
        smooth.iterations=6
        bpy.ops.object.modifier_apply(modifier=smooth.name)
        reduction=obj.modifiers.new('Silhouette reduction','DECIMATE')
        obj.data.calc_loop_triangles()
        reduction.ratio=min(1,triangles/len(obj.data.loop_triangles))
        reduction.use_collapse_triangulate=True
        bpy.ops.object.modifier_apply(modifier=reduction.name)
        mesh=obj.data
        self.__init__()
        for vert in mesh.vertices:
            x,z,y=vert.co*SCALE
            pos,col,self.part,self.finish=paint(x,y,-z)
            self.point(pos,col)
        self.faces=[tuple(f.vertices) for f in mesh.polygons]
        bpy.data.objects.remove(obj,do_unlink=True)

    def export(self,name,output=OUTPUT,bake=None):
        obj=self.object(name)
        mesh=obj.data
        for f in mesh.polygons:
            f.use_smooth=f.index not in getattr(self,"flat",())
        if bake:
            bake(self,mesh)
        mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT')
        mesh.attributes.new(name='_QING',type='FLOAT_VECTOR',domain='POINT')
        color=mesh.color_attributes['Color']
        for v,c in zip(color.data,self.colors):
            v.color_srgb=(*[min(1,max(0,x)) for x in c],1.)
        mesh.attributes['_QING'].data.foreach_set('vector',[a for tag in self.tags for a in tag])
        mesh.update()
        # Display vertex paint in Blender as well as in the portable GLB.
        mat=bpy.data.materials.new(name+' pigments')
        mat.use_nodes=True
        vc=mat.node_tree.nodes.new('ShaderNodeVertexColor')
        vc.layer_name='Color'
        shader=mat.node_tree.nodes.get('Principled BSDF')
        mat.node_tree.links.new(vc.outputs['Color'],shader.inputs['Base Color'])
        shader.inputs['Roughness'].default_value=.71
        mesh.materials.append(mat)
        bpy.ops.export_scene.gltf(filepath=str(output/(name+'.glb')),export_format='GLB',
            export_attributes=True,export_vertex_color='ACTIVE',export_animations=False,
            export_yup=True,export_normals=True,use_selection=True)
        mesh.calc_loop_triangles()
        print(name,len(mesh.vertices),'vertices',len(mesh.loop_triangles),'triangles',flush=True)
        obj.select_set(False)
        return obj


def mount(camel):
    m=Model()
    h=92 if camel else 73
    # Union of the barrel, croup, withers, brisket and shoulders.
    m.oval((-3,h,0),(47,23 if camel else 20,20),0,36,22)
    m.oval((12,h-3,0),(28,23,20.6),0,32,24)
    m.oval((-31,h+1,0),(22,21,19),0,32,20)
    m.oval((31,h+1,0),(20,23,18),0,32,24)
    for s in (-1,1):
        m.oval((-36,h-4,s*10),(15.3,21,10),0,28,20)
        m.oval((31,h-5,s*9),(14.1,19,9.5),0,28,20)
        m.pipe([(22,h+16,s*10,6,8),(33,h-2,s*11,7,11),(31,h-16,s*10,6,9)],0,16,3)
        for front in (False,True):
            x=32 if front else -36
            rows=([(4,1,2.65),(8,-.6,2.3),(11,-1.1,3.2),(15,-1,2.35),(24,-.6,2.05),
                   (30,0,3.32),(34,.2,3.1),(39,-.1,3.8),(48,-2.6,6.1),(55,-3,8),(66,1,11),(76,1,9)]
                  if front else [(4,1,2.65),(8,-1,2.25),(11,-1.8,3.1),(14,-1.8,2.48),(25,-3,2.35),
                   (32,-4.5,3.35),(35,-5.2,3.95),(39,-2,4.2),(47,3,7),(54,5.4,10.8),
                   (61,4,13.4),(67,0,14),(76,-1,11)])
            m.loft([(y*(1.28 if camel else 1),x+dx,s*10.6,r*(.91 if camel else 1),
                     min(8.7,r*.74+.45)) for y,dx,r in rows],0,16,3)
    if camel:
        for x,k in [(-23,0),(21,2)]:
            m.loft([(95,x,0,24,18),(109,x,0,21,16),(119,x,0,16,11),
                    (132+k,x-2,0,9,6),(137+k,x-4,0,4,3),(138+k,x-5,0,.4,.4)],0,26,3)
        m.pipe([(28,91,0,16,17),(45,82,0,14,16),(57,84,0,13,15),(64,98,0,10,12),
                (64,116,0,8.3,9),(61,134,0,7,7.6),(65,142,0,6.2,6.8)],0,26,4)
        m.oval((55,79,0),(13,10,11),0,24)
        m.oval((65,142,0),(11,9,7.4),0,32,22)
        m.pipe([(64,141,0,7,7.8),(73,139.5,0,5.3,6),(80,139,0,5.5,5.8),
                (86,138,0,4.7,4.2),(87,137,0,2.6,2.4)],0,24,3)
        m.oval((82,135,0),(5,3,4.2),0,24)
    else:
        m.pipe([(29,77,0,16,19),(40,91,0,13,18),(45,103,0,10,16),(50,113,0,7.6,11),
                (56,117,0,6.2,6)],0,30,4)
        m.oval((44,77,0),(9,15,12),0,22)
        m.oval((57,111,0),(11,11,8),0,30,24)
        for s in (-1,1):
            m.oval((56,106,s*4.1),(7.7,8.3,4.6),0,22,16)
        m.pipe([(57,112,0,8,10),(63,109,0,7.4,9),(69,102,0,5.6,6.6),(74,94,0,5.3,6),
                (76.5,91,0,5.7,6.1),(77,89,0,4.7,4.9)],0,24,4)
        m.oval((74.9,89.5,0),(6.2,5.6,5.9),0,26,18)
        m.oval((71,88,0),(4.7,4,4.8),0,18)
    # Paint countershading, dorsal shadow and dark points after remeshing.
    def paint(x,y,z):
        joint=13
        base=0xbb854c if camel else 0x975334
        shade=.99+.052*sin(x*.22+y*.074)+.04*cos(z*.28-y*.21)
        shade+=.014*sin(x*4+z)*sin(y*3-z)
        if y<h-10 and abs(x)>16:
            joint=(1 if z>0 else -1)*((10 if camel else 8)+(x<0))
        if y<h-15:
            color=mix(base,0x6f452f if camel else 0x281d19,(h-24-y)/22)
            if not camel and ((x<0 and z<0) or (x>0 and z>0)):
                color=mix(color,0xdac9af,(18+sin(z*1.6)+sin(x*.9)-y)/3)
        else:
            color=rgb(base)
        if abs(x)<28 and y<h-8:
            color=mix(color,0xe2bb87 if camel else 0xc49164,(h-y-8)/23)
        if camel:
            if x<43 and y>112:
                color=mix(color,0x81512e,(y-112)/26)
            if x>71 and y>126:
                color=mix(color,0xd8ad77,(x-72)/10)
            if y>90 and x>46:
                shade+=.035*sin(y*1.9+x*.4)
        else:
            if x>66:
                color=mix(color,0x362725,(x-66)/11)
            if y>94 and x>64-(y-110)*.6 and abs(z)<2.2:
                color=mix(color,0xebd5b4,(1.2+.48*cos(y*.41)-abs(z))*1.7)
            if y>86 and 20<x<52:
                shade+=.047*sin(x*.39-y*.23+z*.2)
        if y<h-12:
            shade*=.85+.15*min(1,abs(z)/10)
        return (x,y,z),color*shade,joint,7 if camel else 6
    m.sculpt(.78 if camel else .70,12600 if camel else 11300,paint)
    return m


def tack(m,camel,refinement=None):
    rng=random.Random(767)
    rand=rng.uniform
    base=0xaa7140 if camel else 0x8f482b
    hair=0x77431f if camel else 0x30201e
    m.finish=3
    hull=BVHTree.FromPolygons(m.p,m.faces)
    def cinch(center,axis,width,col):
        # Fit leather to the remeshed muzzle rather than an idealised ellipse.
        points=[]
        for i in range(33):
            angle=i*TAU/32
            direction=V(axis).normalized()*cos(angle)+V((0,0,sin(angle)))
            hit=hull.ray_cast(V(center),direction)[0]
            if hit is None:
                raise ValueError('Open cross section at '+str(center))
            points.append((*(hit+direction*width*.37),width))
        m.pipe(points,col,7,1)
    if camel:
        cinch((79,138,0),(.16,1,0),.73,LEATHER)
    else:
        cinch((71,95,0),(.83,.56,0),.79,LEATHER)
    for s in (-1,1):
        for f in (False,True):
            m.part=s*((10 if camel else 8)+int(not f))
            x=32 if f else -36
            z=10.6*s
            if camel:
                for k in (-1,1):
                    m.loft([(0,x+2,z+k*2,5.2,1.96),(1,x+2,z+k*2,5.8,2.3),
                        (3.2,x+1.4,z+k*1.7,5,2.27),(5.6,x+1,z+k,2.75,1.84),
                        (7.2,x,z+k,1.9,1.4)],0x62412b,12,1)
                    m.oval((x+7,1.66,z+k*2),(1.2,1.12,1.43),0x3c2d22,8,4)
            else:
                for y,t,b,c in [(0,1,1,0x231d1c),(.79,4.1,.99,0x362825),(4.82,.88,.78,0x554034)]:
                    m.loft([(y,x+2.2-y*.19,z,4.5*b,3.83*b),
                            (y+t,x+2.2-(y+t)*.19,z,4.5*b-.21*t,3.83*b-.18*t)],c,16,1)
        m.part=13
        # Leaf-shaped ears with a recessed inner bowl, dark eyelid and reflected sky.
        x,y=(61,147) if camel else (54,118)
        tilt=4.5+s*1.4
        m.loft([(y,x,s*4,2.47,2.4),(y+4,x-.6,s*6,1.92,2.65),
                (y+7,x-tilt*.5,s*7,1.26,1.96),(y+(8 if camel else 11),x-tilt,s*8,.16,.21)],
            base,16,2,lambda p,t,r:(p,mix(base,0x37241e,max(0,cos(t))**2)))
        if refinement:
            refinement.animal_eye(m,hull,camel,s)
        else:
            x,y,z=(69,143,6.93) if camel else (62.2,112.4,7.43)
            m.oval((x,y,z*s),(2.47,1.67,.92),0x553322,16)
            m.oval((x+.3,y,(z+.48)*s),(1.72,1.13,.88),0x211710,16)
            m.pipe([(x-2.3,y+.08,(z+.53)*s,.1),(x-.5,y+1,(z+1)*s,.29),
                    (x+1.1,y+.94,(z+.86)*s,.28),(x+1.97,y+.08,(z+.55)*s,.1)],INK)
            m.oval((x+.58,y+.07,(z+1.17)*s),(.91,.79,.24),0x100f0e)
            m.oval((x+.91,y+.45,(z+1.35)*s),(.30,.24,.09),0xfff4d7,8,4)
            m.pipe([(x-2.36,y-.25,z*s,.16),(x-.8,y+1.28,(z+.5)*s,.46),
                     (x+.7,y+1.18,(z+.7)*s,.38),(x+2.13,y+.22,z*s,.1)],INK)
            m.pipe([(x-3,y+.7,(z-.36)*s,.32),(x-.9,y+2.2,z*s,.65),(x+2.6,y+1.1,(z-.44)*s,.14)],base)
        x,y,z=(84,139,4.75) if camel else (77.3,91.7,5.32)
        m.pipe([(x-1.86,y+1.23,z*s,.22),(x,y+.61,(z+.16)*s,.91),(x+1.42,y-.83,(z-.21)*s,.25)],INK,9)
        m.pipe([(x-1.9,y+1.86,z*s,.09),(x+.3,y+1.42,(z+.19)*s,.42),(x+2,y-.67,(z-.13)*s,.12)],0xa67855 if camel else 0x684c3b)
        lip=[]
        for j in range(11):
            u=x-5.4+j*.81
            v=y-3.38-.56*sin(j*pi/10)
            hit=hull.ray_cast(V((u,v,0)),V((0,0,s)))[0]
            if hit is not None:
                lip.append((u,v,hit.z,.21-.008*j))
        m.pipe(lip,INK,6,1)
        # Cheekpiece and gilded junctions.
        a,b,d=((61,148,5),(62,141,7.7),(79,137.5,5.6)) if camel else ((54,119,5),(55,111,8.4),(71,94,6))
        path=[a,b,((b[0]+d[0])/2,(b[1]+d[1])/2,8.8 if not camel else 7),d]
        for width,offset,col in [(.82,.05,LEATHER),(.12,.86,GOLD)]:
            m.pipe([(u,v,s*(w+offset),width) for u,v,w in path],col)
        for u,v,w in (b,d):
            m.oval((u,v,(w+.8)*s),(1.15,1.15,.55),GOLD)
            m.oval((u,v,(w+1.23)*s),(.62,.62,.3),LEATHER,8,4)
        xx,yy,zz=d

        m.pipe([(xx,yy,s*zz,.48),(xx-18,yy-13,s*17,.46),(35,93 if camel else 75,s*21,.45),
                (13,103 if camel else 87,s*23,.51)],ROPE,6,5)
    m.part=12
    m.finish=28 if refinement else 7
    y=101 if camel else 84
    m.pipe([(-44,y,0,3),(-54,y-7,0,3.5),(-57,y-24,0,2.4),(-60,y-45,1,2.6),(-60,y-63,3,.8)],hair,10,4)
    for i in range(14 if refinement else 29):
        a=i*2.4
        z=4*sin(a)
        x=-59+3*cos(a)
        m.pipe([(-50,y-3,0,1.5),(-55+cos(a)*3,y-14,z,.8 if camel else 1.51),
                (x,y-38,z+1,1.24),(x-.6,y-51,z+2,1.36),(x+rand(-3,3),y-rand(59,74),z+5,.04)],
                rgb(hair)*rand(.7,1.5),5,1)
    m.part=13
    if camel:
        for i in range(10 if refinement else 76):
            t=rand(0,1)
            z=rand(-5,5)
            y=115+27*t
            x=71.4+.7*sin(t*pi)-.08*z*z
            m.pipe([(x-9,y,z*.68,1.45),(x-3,y-5,z,.94),(x-.4,y-10,z,.67),
                    (x+rand(-2,3),y-rand(10,16),z+.5,.05)],rgb(hair)*rand(.81,1.48),4,1)
        for x,y in [(-26,136),(18,138)]:
            for i in range(8 if refinement else 39):
                dx=rand(-10,10)
                z=rand(-2,2)
                h=hull.ray_cast(V((x+dx,159,z)),V((0,-1,0)))[0].y
                m.pipe([(x+dx,h-3,z,1.3),(x+dx,h,z,1.08),
                        (x+dx-1.6,h+rand(1,4),z+.8,.04)],rgb(hair)*rand(.7,1.33),4,1)
        m.finish=3
        cinch((64,104,0),(1,-.41,0),1.46,RED)
        for s in (-1,1):
            for i in range(6):
                a=pi*(i+2)/10
                d=V((cos(a),-.41*cos(a),s*sin(a))).normalized()
                pt=hull.ray_cast(V((64,104,0)),d)[0]
                m.oval(pt+d*1.97,(.64,.63,.57),GOLD,8,4)
        m.pipe([(74,100,0,.78),(77,97,0,.75),(79,90,0,.71)],LEATHER)
        m.loft([(85,79,0,2.57,2.47),(86,79,0,2.8,2.76),(89,79,0,1.7,1.74),(90,79,0,.78,.72)],GOLD,14)
        m.oval((79,85,0),(.9,1.22,.9),LEATHER)
    else:
        for i in range(29 if refinement else 78):
            t=rand(0,1)
            x=21+32*t
            y=93+28*sin(t*1.45)
            s=-1 if i%2 else 1
            z=14-5*t
            m.pipe([(x,y-5,0,2),(x-1,y+1,s*3,2.1),(x-3,y-2,s*7,1.84),
                    (x-5,y-8,s*(z-2),1.12),(x-rand(4,9),y-rand(10,21),s*(z+.7),.04)],rgb(hair)*rand(.68,1.51),5,1)
        for i in range(6 if refinement else 18):
            z=rand(-4.3,4.3)
            m.pipe([(53,118,z,1.85),(58,122,z,1.46),(63,119,z,.97),(66,rand(112,117),z,.07)],hair,5)
    if refinement:
        refinement.groom(m,hull,camel)
    # Patterned felt pad, rolled mat and two soft panniers with crossed cords.
    h=115 if camel else 94
    for s in (-1,1):
        m.finish=1
        def hem(x,t):
            return (x,h-36*t+.004*x*x+.46*cos(.33*x),s*(7+17*sin(min(1,t*1.85)*pi*.5)-.005*x*x+.44*cos(.32*x)))
        rows=[]
        for j in range(15):
            row=[]
            for i in range(25):
                col=GOLD if j in (1,12) or i in (1,23) else RED if j in (0,13,14) or i in (0,24) else TEAL
                row.append((hem(2*i-24,j/14),col))
            rows.append(row)
        m.grid(rows,False)
        for i in range(-22,23,3):
            x,y,z=hem(i,1)
            m.pipe([(x,y,z,.49),(x+.14,y-1,z,.57),(x+.3,y-rand(2,4),z,.11)],ROPE,4,1)
        c=0x73523b if camel else 0x806144
        for x in (-9,9):
            def fold(p,a,r):
                u,v,w=p
                return (u,v,w+s*.51*sin(3*a+.13*v)),rgb(c)*(.88+.012*(v-h+18)+.046*sin(5*a+v*.3))
            m.loft([(h+y,x,27*s,w,d) for y,w,d in [(-29,5,3),(-27,9.3,6.8),(-16,10,8.1),
                    (-9,8.6,6),(-7,6,4),(-6,3,2)]],c,16,2,fold)
        m.pipe([(-21,h-5,s*25,4.4),(-18,h-5,s*25,5.55),(16,h-5,s*25,5.35),
                (21,h-5,s*25,4.57)],0xb8955f if camel else 0x6a7770,14,2)
        m.finish=3
        for j in (-1,1):
            x=13*j
            m.pipe([(x,h-3,s*12,.91),(x,h+.91,s*25,.94),(x,h-5,s*30.9,.98),
                    (x,h-12,s*34,.9),(x,h-24,s*34,.9),(x,h-29,s*30,.9),(x,h-30,s*24,.85)],LEATHER)
            m.oval((x,h-14,s*34.7),(1.5,1.9,.6),GOLD)
            m.pipe([(-x,h-8,s*32,.56),(0,h-18,s*36,.65),(x,h-26,s*34,.6)],ROPE)
        m.oval((0,h-18,s*36),(1.58,1.58,1.2),GOLD)
        m.pipe([(14,h-15,s*21,1.35),(14,h-30,s*21,1.45),(14,h-42,s*15,1.53),
                (14,h-(50 if camel else 46),0,1.42)],LEATHER)
    return m


def build(names):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    objects=[]
    for name in names:
        if name=='seller':
            obj=seller().export(name)
        else:
            camel=name=='camel'
            obj=tack(mount(camel),camel).export(name)
        objects.append(obj)
    if len(names)==3:
        for obj,offset in zip(objects,(-2.9,0,2.9)):
            obj.location.x=offset
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(OUTPUT/'studies.blend'),compress=True)


def seller(portrait=None,market=False):
    m=Model(0,1)
    skin=0xc88960
    coat=0x8f5062 if market else 0x78534a
    cuff=0x443637
    rng=random.Random(5)
    # Cloth panels and cuffs hang off the game's shoulder, hip and elbow pivots.
    for s in (-1,1):
        m.part=s
        x,z=1.6*s,5.5*s
        m.loft([(2,x,z,2,2),(5,x,z,2.2,2.3),(14,x,z,3.3,3.16),
                (24,2,z,3.9,3.53),(30,2,z,4.14,3.85),(42,0,z,4.9,4.73),
                (47,0,z,4,4)],0x4a4844,16)
        for i in range(6):
            m.loft([(5.4+i*2+k,x+.09*(2*i+k),z,2.89+i*.24+k*.1,2.93+i*.18+k*.07) for k in (0,2.05)],
                    0x9d8361 if i%2 else 0xb29772,12,1)
        m.finish=3
        m.loft([(y,x+dx,z,a,b) for y,dx,a,b in [(0,2.1,7,2.6),(.89,2.1,7.2,2.85),(1.22,2,7.3,2.95)]],0xb29a6b,20,1)
        m.loft([(y,x+dx,z,a,b) for y,dx,a,b in [(1.2,2,7.3,2.94),(2.1,2,7.22,2.97),(3.16,1.86,6.65,2.7),
                (4.3,-.5,3.3,2.62),(5.31,-.73,2.9,2.53)]],0x292625,20)
        m.part=s*2
        m.finish=1
        def sleeve(p,a,r):
            x,y,z=p
            wave=sin(a*6+y*.45)+.4*sin(a*9-y*.68)
            return (x+.33*wave,y,z+.22*s*wave),rgb(coat)*(.95+.088*wave)
        m.loft([(y,x,s*z,r,d) for y,x,z,r,d in [(44,6.7,14,4.1,3.7),(46,6,14,4.68,4.37),
                (49,5,14,4.5,4.6),(52,3,14,6,5.4),(55,1.6,14,6.65,5.6),
                (60,1,13,6.5,5.8),(66,.5,12.6,6.67,5.4),(72,0,11,6.59,5.26),
                (76,-.3,10,4.55,4.34),(78,-.3,9,1.1,1.3)]],coat,26,3,sleeve)
        for h,c,r in [(44,cuff,4),(44.4,GOLD,4.3),(44.83,cuff,4.51),(47,0x907558,4.78)]:
            m.loft([(y,6.7-.52*(y-44),14*s,r+.37,r+.32) for y in (h,h+(.44 if c!=cuff else 2.3))],c,20,1)
        m.finish=2
        m.oval((7.9,42.36,14*s),(2.08,3.8,1.71),skin,18)
        for j in range(4):
            u=6.6+j*.86
            y=37.3+.21*(j-1.5)**2
            m.pipe([(u,41.7,14*s,.66),(u+.28,39.3,13.6*s,.52),(u+.43,y+.2,13*s,.43),
                    (u+.49,y,12.6*s,.28)],skin,7)
        m.pipe([(9.1,43.21,14*s,1.06),(10,41.6,s*13,.89),(10.2,40,s*12.3,.59)],skin,9)
    m.part=0
    m.finish=1
    def pleat(p,a,row):
        x,y,z=p
        fold=sin(a*11+y*.065)+.32*cos(a*21-y*.13)+.49*sin(y*.91+a*3)*exp(-((y-56)/8)**2)
        d=(.39+.51*max(0,1-(y-28)/22))*fold
        return (x+cos(a)*d,y+.2*fold,z+sin(a)*d),rgb(coat)*(.95+.105*fold+.025*cos(a*24))
    robe=[(27,1,0,11.5,15.1),(28,1,0,11.6,15.1),(36,.4,0,10.3,14.1),
          (43,0,0,9.4,12.8),(52,0,0,7.5,10.8),(56,0,0,8.45,11.4),
          (59,0,0,8.29,11),(65,.2,0,8.76,11.6),(72,.31,0,8.71,13.1),
          (76,0,0,7.08,13),(78,0,0,5.16,9.4),(80,0,0,3.6,4.61)]
    m.loft(robe,coat,56,3,pleat)
    if market:
        def gathers(p,a,row):
            x,y,z=p
            fold=cos(13*a+y*.019)+.18*sin(25*a)
            return (x+.96*fold*cos(a),y+.25*sin(6*a),z+.96*fold*sin(a)),rgb(0x465e5b)*(.92+.17*fold)
        m.loft([(y,0,0,r,w) for y,r,w in [(11,17,18),(12,17.2,18.2),(19,16.4,17.9),
                (32,14.6,16.9),(44,11.8,14.4),(50,9.2,12.25)]],TEAL,72,3,gathers)
        for y in (12,14):
            m.loft([(v,0,0,17.1,18) for v in (y,y+.89)],IVORY,72,1,
                   lambda p,a,row:(gathers(p,a,row)[0],rgb(IVORY)))
    for y,h,r,w,c in [(49,.6,9.9,12.24,ROPE),(49.6,4.34,9.8,12.17,DARK),(53.9,.71,9.58,12,ROPE)]:
        m.loft([(y,0,0,r,w),(y+h,0,0,r,w)],c,36,1)
    m.loft([(79.15,.4,0,5.6,5.95),(80.43,.45,0,5.43,5.74),(80.81,.36,0,4.18,4.19)],IVORY,32)
    m.loft([(76.66,.52,0,6.63,9.45),(78.66,.48,0,5.58,6.95),(79.37,.4,0,5.37,6.14)],coat,32)
    for side in (1,-1):
        path=[(1.7,80,side*4.6,1.51),(6.61,77,side*4,1.68),(8.67,73,side*2.1,1.62),
              (9.42,69,0,1.49)]
        if side==-1:
            path.extend([(9.68,64,3.55,1.61),(8.79,59,6,1.44),(7.31,54,8.3,1.41)])
        m.pipe(path,cuff,10,3)
        seam=list(sample(path,7))
        for j in range(0,len(seam)-1,2):
            m.pipe([(x+1.5,y,z+.39*side,.087) for x,y,z,r in seam[j:j+2]],0xd9b27e,4,1)
        m.pipe([(x+.64,y+.5,z-1.16*side,.55) for x,y,z,r in path[:4]],IVORY,6)
    m.pipe([(9.7,52,-4,1.6),(11,51,-5,2.4),(10.7,49,-6,1.48),(11.9,42,-8,1.1),(12,35,-9,.6)],DARK)
    m.pipe([(10.8,50,-5,.31),(11,48,-3,.29),(11.43,44,-3,.28)],ROPE)
    m.oval((11,41,-3),(1.61,3.21,2.57),0x678477,16,10)
    m.oval((12.53,41,-3),(.28,1.73,1.34),GOLD)
    m.oval((12.8,41,-3),(.17,1.26,.98),TEAL)
    m.finish=2
    m.loft([(76,0,0,3.31,3.4),(81,.45,0,3.49,3.54),(85,1,0,4.3,4.12)],0xaa714f,20)
    m.part=6
    head_start=len(m.p)
    if portrait:
        portrait(m)
    else:
        # The tea seller faces along X. Latitude rings lay in the bony landmarks.
        profile=[(81.7,5,0,.18,.3),(82.1,4,0,2.53,1.85),(82.7,3.3,0,3.69,2.93),
                 (83.7,2.18,0,4.71,3.87),(85.2,1.51,0,5.77,4.56),(87.1,1.19,0,6.1,5.03),
                 (88.2,1.18,0,6.1,5.27),(89.55,1.21,0,5.87,5.08),(90.4,1.21,0,6.18,5.21),
                 (92.3,1.12,0,6,5.07),(94,1,0,5.61,4.7),(96,1.13,0,4.13,3.73),(97.2,1.2,0,.55,.63)]
        samples=list(sample(profile,5))

        def sculpt_face(y,x,z,r,w):
            v=abs(z)
            def g(h,k,a,b):
                return exp(-((y-h)/a)**2-((v-k)/b)**2)
            socket=g(89.05,2.15,.74,1.47)
            cheek=g(87.35,3,1.06,1.35)
            nose=1.17*g(88,0,1.97,.67)+1.28*g(86.39,0,.61,.94)+.75*g(86,.91,.37,.48)
            lips=.32*g(84.48,0,.52,1.61)+.25*g(85,0,.41,1.5)
            plane=x+r*max(0,1-(v/w)**2)**.4
            plane+=nose+lips+.45*cheek-.41*socket+.31*g(90.04,2,.53,1.78)
            color=mix(skin,0x933d31,.31*cheek+.19*g(86.3,0,.83,1.17))
            color*=1-.26*socket-.18*g(85.79,0,.26,1.27)-.13*g(83.3,0,.37,1.42)-.16*g(92.45,2,1,3.5)
            return (plane,y,z),color

        def face(p,t,row):
            x,y,z=p
            if cos(t)>.01:
                return sculpt_face(y,row[1],z,row[3],row[4])
            return p,rgb(skin)*.88
        m.loft(profile,skin,68,4,face)
        def front(y,z,offset=.04):
            a,b=next((a,b) for a,b in zip(samples,samples[1:]) if a[0]<=y<=b[0])
            r=[l+(h-l)*(y-a[0])/(b[0]-a[0]) for l,h in zip(a,b)]
            return sculpt_face(y,r[1],z,r[3],r[4])[0][0]+offset

        for s in (-1,1):
            m.finish=2
            m.oval((.63,87.1,s*5.08),(1.12,2.19,.85),skin,14)
            m.pipe([(1.16,87.74,5.68*s,.22),(.34,88.28,5.86*s,.39),(.16,87,5.77*s,.23),
                    (.87,86.08,5.71*s,.13)],0x90513a)
            def mark(rows,col,d=.08):
                m.pipe([(front(y,z,d),y,z*s,r) for y,z,r in rows],col,6,3)
            mark([(85.98,.3,.035),(86,.69,.118),(86.06,.99,.037)],0x633122,.12)
            mark([(86,1.18,.022),(85.4,1.54,.058),(84.5,2.12,.024)],0xa2624a)
            mark([(87.97,1.53,.021),(88,2.33,.046),(88.33,3.45,.015)],0xa2624a)
            mark([(89.46,1,.013),(89.88,1.93,.06),(89.84,2.86,.055),(89.42,3.69,.02)],0x834532)
            m.finish=3
            mark([(90.04,.73,.09),(90.35,1.78,.21),(90.47,2.97,.19),(90.23,3.63,.13),
                  (90,4.04,.03)],INK,.135)
            # Vertices slide together on the blink curve used by the game shader.
            rows=[]
            for k in range(9):
                row=[]
                for i in range(14 if refinement else 29):
                    t=i/28
                    q=sin(pi*t)
                    z=.91+2.68*t
                    mid=88.95+.19*t
                    dy=q*(k/8-.43)*.87
                    y=mid+dy
                    d=sqrt(((z-2.23)*.94)**2+dy*dy)
                    c=0x37241b if d<.435 else 0xe3c8a9
                    if d<.23 or k==8: c=0x1c1413
                    if i==15 and k==5: c=0xffebcd
                    row.append(((front(y,z,.075+.23*q),y,s*z),c,-dy))
                rows.append(row)
            m.grid(rows,False)
            mark([(88.97,.85,.016),(89.48,1.78,.068),(89.53,2.67,.095),(89.34,3.26,.065),
                  (89.11,3.69,.026)],INK,.27)
            mark([(84.57,.01,.08),(84.68,.42,.147),(84.58,1.02,.132),(84.61,1.74,.04)],0x914431,.11)
            mark([(84.25,.01,.13),(84.25,.41,.142),(84.29,1.18,.11),(84.55,1.75,.022)],0xb6684e,.11)
            mark([(84.56,.01,.067),(84.5,.75,.078),(84.49,1.43,.071),(84.61,1.79,.022)],0x612d25,.22)
            for i in range(19):
                a=.14+i*.069
                mark([(85.46-.18*a,a,.043),(85.24-.17*a,a+.38,.067),
                    (85.07-.27*a,a+.77,.044),(84.54-.45*a,a+1.07,.009)],rgb(HAIR)*rng.uniform(.74,1.48),.16)
        m.finish=3
        for i in range(32):
            z=rng.uniform(-1.56,1.56)
            m.pipe([(front(83.18+.22*cos(z*3),z),83.18+.22*cos(z*3),z,.108),(7,82.65,z,.21),(7.21,81.65,z*.84,.21),
                    (7.1,79.6+rng.uniform(-.71,.78)+.41*z*z,z*.58,.022)],rgb(HAIR)*rng.uniform(.79,1.52),5,1)
    # Match the tea seller's straw hat, adding ribs and concentric woven bands.
    m.loft([(90.9,.72,0,5.7,5.38),(92.6,1,0,6.61,5.6),(95.34,.7,0,6.17,5.42),
            (96,.38,0,5.26,4.35),(97,.42,0,2.2,1.9)],0x282324,32)
    # Hair combed towards the nape, below the hat.
    def hairline(p,t,row):
        x,y,z=p
        return (x,y+max(0,(93-y)/5.1)*4.13*cos(t),z),rgb(HAIR)*(.83+.14*cos(35*t))
    m.loft([(87.7,.33,0,5.62,5.12),(88.51,.23,0,6.11,5.32),
            (91.6,.23,0,6.45,5.67),(93,.83,0,6.58,5.65)],HAIR,48,2,hairline)
    m.finish=1
    if portrait: m.finish=25
    def straw(p,a,row):
        i=round(row[3]*2)
        return p,rgb(0xc29457)*(.94+.045*cos(40*a+i*pi)+.06*sin(i*4.55))
    m.loft([(92.2,1.47,0,5,5),(92,1.47,0,13.9,13.9),(92.51,1.47,0,14.06,14.06)],0x997342,64,1)
    m.loft([(92.55+.49*i,1.47,0,14-i,14-i) for i in range(14)]+[(99.12,1.47,0,.15,.15)],0xd6a465,80,1,straw)
    for i in range(32):
        a=i*TAU/32
        m.pipe([(1.47+r*cos(a),99.49-r*.49,r*sin(a),.065) for r in (1,14)],0x82542e,4,1)
    for r in (3,7,11,13.96):
        m.pipe([(1.47+r*cos(t*TAU/64),99.5-.49*r,r*sin(t*TAU/64),.098 if r>13 else .043)
                 for t in range(65)],0x926234,4,1)
    m.oval((1.47,99.19,0),(1.64,.49,1.64),0xab7943)
    # Match the original seller's slight head turn relative to the shoulders.
    for j in range(head_start,len(m.p)):
        x,y,z=m.p[j]
        m.p[j]=(x*cos(.14)-z*sin(.14),y,z*cos(.14)+x*sin(.14))
    return m


if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    if not set(args)<=set(('horse','camel','seller')):
        raise SystemExit('Choose horse, camel or seller')
    build(args or ['horse','camel','seller'])
