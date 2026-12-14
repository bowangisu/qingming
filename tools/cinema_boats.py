"""River craft and keyframed motion for the Rainbow Bridge Cycles shoot.

Coordinates on board are metres, +X aft, +Y port, Z up. The hero boat
shares the gameplay hull and cabin, with additional fittings for close shots.
"""
from math import pi, sin, cos, atan2
from random import Random

import bpy
from mathutils import Vector as V


def _link(name, data=None, parent=None):
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    return obj


def _palette():
    mats = []
    for label, rgb, roughness in [
        ('Waterlogged elm', 0x432A1F, .67), ('Bamboo', 0x9B6737, .68),
        ('Bleached rope', 0xB08B57, .91), ('Forged straps', 0x352C2A, .52),
        ('Iron oxide', 0x8F3526, .85), ('Reed mat', 0xBF9866, .84),
        ('Hemp', 0xDAC19B, .83), ('Indigo', 0x375154, .87),
        ('Breaking water', 0xBAC8BB, .36), ('Undertow', 0x78918C, .25),
        ('Glaze', 0x576859, .38), ('Dull brass', 0xB48B4F, .45),
    ]:
        mat = bpy.data.materials.new('Bian river | '+label)
        mat.use_nodes = True
        shader = mat.node_tree.nodes.get('Principled BSDF')
        color = tuple(((rgb >> k & 255)/255)**2.2 for k in (16, 8, 0))+(1,)
        mat.diffuse_color = color
        shader.inputs['Base Color'].default_value = color
        shader.inputs['Roughness'].default_value = roughness
        if len(mats) in (3,11):
            shader.inputs['Metallic'].default_value = .62
        mats.append(mat)
    return mats


class _Kit:
    def __init__(self, mats):
        self.points, self.faces, self.colors = [], [], []
        self.mats = mats

    def sheet(self, rows, mat, solid=False):
        base = len(self.points)
        for j, row in enumerate(rows):
            n = len(row)
            start = len(self.points)
            self.points.extend(row)
            if j:
                for i in range(n if solid else n-1):
                    a, b = start+i, start+(i+1)%n
                    self.faces.append((a-n, b-n, b, a))
                    self.colors.append(mat)
        if solid:
            self.faces.extend((tuple(reversed(range(base,base+n))),tuple(range(start,start+n))))
            self.colors.extend([mat,mat])

    def line(self, path, radius, mat, sides=6, end=None):
        pts = [V(p) for p in path]
        rows = []
        u = None
        for i,p in enumerate(pts):
            axis = (pts[min(i+1,len(pts)-1)]-pts[max(0,i-1)]).normalized()
            if u is None:
                u = V((0,0,1) if abs(axis.z)<.93 else (1,0,0))
            v = axis.cross(u).normalized()
            u = v.cross(axis)
            r = radius if end is None else radius+(end-radius)*i/(len(pts)-1)
            rows.append([p+r*(u*cos(j*2*pi/sides)+v*sin(j*2*pi/sides)) for j in range(sides)])
        self.sheet(rows,mat,True)

    def cable(self, a, b, sag=.13, r=.014, mat=2):
        self.line([V(a).lerp(V(b),j/12)-V((0,0,sag*sin(pi*j/12))) for j in range(13)],r,mat,5)

    def coil(self, x,y,z,r=.28,turns=5):
        path = []
        for j in range(22*turns+1):
            a = j*2*pi/22
            d = r-.034*j/22+.009*sin(a*3)
            path.append((x+d*cos(a),y+d*sin(a)*.88,z+.024+.002*j/22))
        self.line(path,.016,2)

    def spool(self, a,b,r,turns=6):
        a,b=V(a),V(b)
        axis=(b-a).normalized()
        u=axis.cross(V((0,1,0))).normalized()
        v=axis.cross(u)
        self.line([a.lerp(b,j/(turns*10))+r*(u*cos(j*pi/5)+v*sin(j*pi/5))
                   for j in range(turns*10+1)],.014,2,5)

    def finish(self, name, parent):
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(self.points,[],self.faces)
        for mat in self.mats:
            mesh.materials.append(mat)
        for f,mat in zip(mesh.polygons,self.colors):
            f.material_index=mat
            f.use_smooth=len(f.vertices)==4
        mesh.update()
        return _link(name,mesh,parent)


def _flag(parent,mats,origin,shade,length=1.0,drop=.24,phase=0):
    def points(t):
        rows=[]
        for j in range(19):
            a=j/18
            w=7*a+phase+t
            rows.append([(-length*a,.17*sin(w)*a+.08*a+.04*a*sin(2*w+k*.5),
                          -.07*a+.06*a*cos(w)-k/4*drop*(1-.4*a)) for k in range(5)])
        return rows
    kit=_Kit(mats)
    kit.sheet(points(0),shade)
    flag=kit.finish('River wind | dyed silk',parent)
    flag.location=origin
    flag.shape_key_add(name='Breeze')
    for i in range(1,4):
        key=flag.shape_key_add(name='Ripple')
        for v,pos in zip(key.data,[p for row in points(i*pi/2) for p in row]):
            v.co=pos
        for k in range(-1,37):
            key.value=float(k%4==i)
            key.keyframe_insert(data_path='value',frame=k*7+1)


def _freight_details(parent,mats):
    kit=_Kit(mats)
    # Hinge and mast lowered over the roof for the passage under the arch.
    start,tip=V((3.38,0,2.63)),V((11.72,.19,4.52))
    for s in (-1,1):
        y=s*.16
        kit.line([(3.38,y,1.13),(3.38,y,2.86)],.083,0,8)
        kit.line([(2.96,y,1.13),(3.38,y,2.41)],.062,1,7)
        kit.spool((3.38,y,2.28),(3.38,y,2.49),.087)
        for x in (.6,3.04,7.65,11.9):
            y=s*(.82 if x<1 else 1.36 if x<4 else 1.65 if x<10 else 1.19)
            # Stays remain taut toward the bow, partly recovered at the stern.
            if x<1:
                kit.cable((x,y,1.62),(3.38,0,2.53),.12,.017)
            elif x>10:
                kit.cable((x,y,1.48),tip,.075,.02)
            else:
                kit.cable((x,y,1.36),start.lerp(tip,.39 if x<4 else .84),.12,.017)
    kit.line([(3.38,-.33,2.63),(3.38,.33,2.63)],.065,3,10)
    kit.line([start,tip],.109,1,12,.059)
    # Cloth and rope ties around the furled sail, with an exposed spar tip.
    axis=(tip-start).normalized()
    for i in range(8):
        a,b=.13+.087*i,.13+.087*(i+1)
        offset=V((0,0,.108))
        kit.line([start.lerp(tip,a)+offset,start.lerp(tip,(a+b)/2)+offset+V((0,.015,.015)),
                  start.lerp(tip,b)+offset],.16,5 if i%3==0 else 6,12,.157)
        p=start.lerp(tip,a)+V((0,0,.075))
        kit.line([p-axis*.023,p+axis*.023],.205,0,14)
    for t in (.04,.86,.956):
        p=start.lerp(tip,t)
        kit.spool(p,p+.14*axis,.123-.05*t,5)
    # Mark the working ends of the ship with finials, ladders and baskets.
    for s in (-1,1):
        for x in (4.5,6.6,8.5,10.3):
            kit.line([(x+.12,s*1.78,1.32),(x,s*1.46,2.2),(x,s*1.21,2.665),(x,0,2.665)],.019,2)
        for y in (.48,.88):
            kit.line([(3.61,s*y,1.135),(4.12,s*y,2.76)],.038,0)
        for j in range(7):
            a=j/7
            kit.line([(3.65+.46*a,s*y,1.29+1.4*a) for y in (.48,.88)],.028,1)
        kit.line([(-.088,s*.79,1.58),(-.088,s*.79,1.81)],.065,0,9)
        kit.line([(-.088,s*.79,1.78),(-.088,s*.79,1.83)],.068,11,9)
        kit.cable((-.08,s*.79,1.72),(-.125,0,1.38),.065,.023)
        for z in (.36,.77,1.18,1.50):
            kit.line([(-.125,s*.495,z),(-.142,s*.495,z)],.027,11,8)
        kit.line([(-.122,0,1.63),(-.122,s*.90,1.63)],.037,4,6)
        kit.line([(-.125,0,1.60),(-.125,s*.90,1.60)],.009,11,6)
        if s==1:
            kit.line([(-.143,0,1.46),(-.143,0,1.20)],.042,4,10,end=.086)
            kit.line([(-.143,0,1.41),(-.143,0,1.38)],.051,11,10)
        # The grip stays fixed while the two boatmen sweep the pole tips.
        pole=_Kit(mats)
        punt_end=V((-3.98,s*1.92,-2.34))
        pole.line([-.105*punt_end,punt_end],.032,1,9,.022)
        pole.line([-.105*punt_end,-.014*punt_end],.035,0,9)
        pole.line([-.021*punt_end,-.017*punt_end],.037,11,9)
        pole.line([punt_end*.963,punt_end],.024,3,8)
        for j in range(1,10):
            pole.line([punt_end*(j*.1),punt_end*(j*.1+.005)],.033-.001*j,0)
        sweep=pole.finish('Bamboo punt',parent)
        sweep.location=(1.28,s*.98,2.14)
        for frame in range(1,252,10):
            a=(frame-1)/24*1.43+s*.84
            sweep.rotation_euler.y=.041+.069*sin(a)
            sweep.rotation_euler.z=s*.054*cos(a)
            sweep.keyframe_insert(data_path='rotation_euler',frame=frame)
    kit.coil(.64,.32,68/60)
    kit.coil(2.41,-.97,68/60,.31,6)
    kit.coil(10.21,-.68,157/60)
    # Windlass with crossed handspikes and a sheaf of hauled line.
    kit.line([(9.08,0,2.616),(9.08,0,3.49)],.095,0,12)
    kit.spool((9.08,0,2.84),(9.08,0,3.17),.121,11)
    kit.line([(9.08,-.65,3.32),(9.08,.65,3.32)],.034,1)
    kit.line([(8.51,0,3.4),(9.65,0,3.4)],.035,1)
    kit.cable((9.08,.1,3.08),tip,.13,.02)
    # Long steering sweep and short split red pennants on the quarter.
    kit.line([(12.3,0,2.1),(13.3,0,2.78),(14.17,0,-.3)],.082,0,10)
    kit.line([(14,0,.63),(14.32,0,-.41)],.123,1,8,.184)
    for j,s in enumerate((-1,1)):
        kit.line([(12.83,s*.8,1.4),(13.09,s*.85,3.78)],.037,1,7,.025)
        _flag(parent,mats,(13.08,s*.85,3.74),4,.84,.24,j*1.7)
    kit.finish('Barge | spars, blocks and lines',parent)


def _wake(parent,mats):
    # Broken bow wave. Each sliver emerges from the surface and tapers back
    # underneath it. Use a separate translation-only parent for the foam.
    rng=Random(795)
    kit=_Kit(mats)
    for s in (-1,1):
        def breadth(x):
            t=min(1,max(0,x*60/790))
            return (.785+.86*sin(pi*t)**.57+.15*t)
        for j in range(265):
            x=rng.uniform(-.2,10.2) if j<150 else 3*rng.random()**2-.18
            off=rng.uniform(-.06,.28+.08*x)
            width=rng.uniform(.007,.036)
            length=rng.uniform(.085,.6)
            # Ripples concentrate into a short glint near the stem.
            h=rng.uniform(.01,.06)*(.6 if x>3 else 1)
            rows=[]
            for i in range(6):
                v=i/5
                u=x+v*length
                y=breadth(u)+off+.08*v+.033*sin(8*u)
                z=h*sin(pi*v)-.003
                rows.append([(u,s*(y+w*width*sin(pi*v)),z if w==0 else -.009) for w in (-1,0,1)])
            kit.sheet(rows,8 if j%4==0 else 9)
    foam=kit.finish('Bow wave | broken crest',parent)
    foam.shape_key_add(name='Crest')
    key=foam.shape_key_add(name='Eddy')
    for i,p in enumerate(key.data):
        p.co.z+=.027*sin(26*p.co.x+p.co.y*4)
        p.co.y+=.042*sin(9*p.co.x)
    for i in range(27):
        key.value=i%2
        key.keyframe_insert(data_path='value',frame=1+i*10)


def _moored(asset,mats,kind,x,y,scale,yaw,seed):
    hull=asset(kind)
    root=_link('Berth | '+kind)
    root.location=(x,y,0)
    root.rotation_euler.z=pi/2+yaw
    root.scale=(scale,)*3
    hull.parent=root
    kit=_Kit(mats)
    if kind=='grain':
        _flag(root,mats,(-182/60,0,6.13),4,1.25,.34,seed)
        kit.spool((-182/60,0,4.94),(-182/60,0,5.13),.105)
    else:
        kit.coil(-3.51,.15,1.05)
        for s in (-1,1):
            kit.cable((-4.34,.59*s,1.5),(-2.72,1.16*s,2.08),.17,.016)
            kit.line([(-3.2,s*.8,1.13),(-3.2,s*.8,2.77)],.037,1,6,.021)
            kit.cable((-3.2,s*.8,2.7),(-2.9,s*.68,2.8),.044,.013)
    kit.finish('Berth | coils and ties',root)
    if abs(x)>5.55:
        rope=_Kit(mats)
        for s in (-1,1):
            start=root.location+root.rotation_euler.to_matrix()@V((s*4.34*scale,0,1.25*scale))
            end=(9.62*(1 if x>0 else -1),y+s*(5.7*scale),1.91)
            rope.cable(start,end,.34,.032)
            rope.line([(end[0],end[1],1.81),(end[0],end[1],2.09)],.096,0,8)
        rope.finish('Mooring lines',None)
    for frame in range(1,252,10):
        t=frame/24
        root.location.z=.015*sin(2*t+seed)
        root.rotation_euler.x=.012*sin(1.21*t+.8*seed)
        root.keyframe_insert(data_path='location',index=2,frame=frame)
        root.keyframe_insert(data_path='rotation_euler',index=0,frame=frame)


def build_boats(asset):
    from cinema_people import build_crew
    mats=_palette()
    travel=_link('Through the arch | travelling frame')
    travel.rotation_euler.z=pi/2
    vessel=_link('Through the arch | pitching frame',None,travel)
    hull=asset('freighter')
    hull.parent=vessel
    _freight_details(vessel,mats)
    build_crew(vessel)
    _wake(travel,mats)
    for frame in range(1,252,10):
        t=(frame-1)/24
        travel.location=(1.0+.085*sin(.55*t),-3-8*(frame-1)/239,0)
        travel.keyframe_insert(data_path='location',frame=frame)
        vessel.rotation_euler.x=.012*sin(1.73*t)
        vessel.rotation_euler.y=.003*sin(1.25*t)
        vessel.location.z=.014*sin(2.13*t)+6.58*vessel.rotation_euler.y
        vessel.keyframe_insert(data_path='location',index=2,frame=frame)
        vessel.keyframe_insert(data_path='rotation_euler',frame=frame)
    for i,row in enumerate([
        ('barge',-7.1,-8,.82,.05), ('grain',7.10,-11.35,.92,-.07),
        ('grain',-6.45,10.62,.91,.028), ('barge',6.7,9.4,1.03,.004),
        ('barge',-6.72,23.1,.95,-.045), ('grain',3.64,29.73,.9,.06),
        ('barge',-.5,41.9,1.08,-.09), ('grain',-5.95,48,.88,.13),
        ('barge',5.82,62,1.1,-.09)
    ]):
        _moored(asset,mats,*row,i)
    return vessel
