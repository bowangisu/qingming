"""Bridge pedestrians and boatmen for the Z-up Cycles scene (24 fps).
Use the same modelling coordinates as build_studies: X forward, Y height in
master pixels, Z across. Mesh conversion maps these onto Blender X, Z, -Y.
"""
from math import sin, cos, pi, atan2, acos, hypot, sqrt, exp
from functools import lru_cache
import random

import bpy
from mathutils import Vector
from build_studies import Model, rgb

L = 20.13524
S = 60
INK, LEATHER, STRAW = 0x24201f, 0x573e2d, 0xbd9660
FOG, IVORY = 0x718080, 0xe8d8b8
# Main silk or linen, binding, sash
DYES = [(0xd3c4a6,0x786958,0x54483a),(0x5e7278,0x414f5a,0xb99867),
        (0x914a37,0x572d24,0xd1995c),(0x777054,0x423c36,0xb49c75),
        (0xb88a5d,0x6e4537,0x574337),(0x3a4e58,0x202b31,0x7b4032),
        (0xc8c3b4,0x6b6f72,0x4a5354),(0x869992,0x4d6260,0x6e4b33),
        (0x92715d,0x624c41,0x44413a),(0xa7acb6,0x3b4e64,0x894131)]


def deck(x):
    return 110/S + 5*max(0,cos(pi*min(abs(x),L*.5)/L))**1.3


@lru_cache(None)
def linen():
    mat=bpy.data.materials.new('River people • hand-dyed linen')
    mat.use_nodes=True
    tree=mat.node_tree
    vs=tree.nodes.new('ShaderNodeVertexColor')
    vs.layer_name='Pigment'
    bs=next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
    # Fine dye mottling is evaluated in object coordinates so it follows
    # each animated limb, without a baked texture or extra UV layer.
    coords=tree.nodes.new('ShaderNodeTexCoord')
    noise=tree.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value=17.
    noise.inputs['Detail'].default_value=2.
    tree.links.new(coords.outputs['Object'],noise.inputs['Vector'])
    scale=tree.nodes.new('ShaderNodeMath')
    scale.operation='MULTIPLY_ADD'
    scale.inputs[1].default_value=.72
    scale.inputs[2].default_value=.65
    tree.links.new(noise.outputs['Fac'],scale.inputs[0])
    tint=tree.nodes.new('ShaderNodeMixRGB')
    tint.blend_type='MULTIPLY'
    tint.inputs[0].default_value=1
    tree.links.new(vs.outputs['Color'],tint.inputs[1])
    tree.links.new(scale.outputs[0],tint.inputs[2])
    tree.links.new(tint.outputs[0],bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value=.78
    bs.inputs['Specular IOR Level'].default_value=.22
    return mat


def data(m,name):
    obj=m.object(name)
    me=obj.data
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    c=me.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
    for pigment,src in zip(c.data,m.colors):
        pigment.color_srgb=(*src,1.)
    me.materials.append(linen())
    bpy.data.objects.remove(obj,do_unlink=True)
    return me


def obj(name,parent=None,mesh=None,xyz=(0,0,0)):
    o=bpy.data.objects.new(name,mesh)
    bpy.context.scene.collection.objects.link(o)
    o.parent=parent
    o.location=xyz
    if not mesh: o.empty_display_size=.08
    return o


def keys(o,f,*attrs):
    for a in attrs:
        o.keyframe_insert(data_path=a,frame=f)


def fluted(m,rows,color,n=24,amp=.4):
    def warp(p,a,r):
        x,y,z=p
        ripple=sin(8*a+.105*y)+.5*sin(12*a-.12*y)+.36*cos(7*a+.42*y)
        return (x+amp*cos(a)*ripple,y,z+amp*sin(a)*ripple),rgb(color)*(.93+.08*ripple)
    m.loft(rows,color,n,1,warp)


@lru_cache(None)
def body(dye,kind):
    coat,cuff,sash=DYES[dye]
    m=Model()
    hem=19 if kind=='silk' else 35 if kind in ('porter','boat') else 27
    fluted(m,[(h,0,0,x,z) for h,x,z in [(hem,13,15.4),(hem+1,13,15.4),(42,10,13.4),
            (49,9,12),(53,8,11),(57,9,12.4),(59,8,11.2),(64,8.5,11.3),(72,9,13),
            (76,7,13),(78,5,9.4),(79,4,5)]],coat,32,.68)
    fluted(m,[(hem+k,0,0,13.3,15.7) for k in (0,1.5)],cuff,32,.65)
    # Diagonal folds fan out above the belt, with shadows at the waist.
    for j,(x,y,z) in enumerate(m.p):
        if 53<y<74:
            crease=cos(.76*x+.42*z+.46*y)*exp(-((y-61)/7)**2)
            m.p[j]=(x*(1+.076*crease),y,z*(1+.065*crease))
            m.colors[j]*=.91+.13*crease
    m.loft([(y,0,0,10,12.8) for y in (49,54)],sash,22,1)
    m.loft([(76,0,0,4,4),(84,.8,0,3.85,3.7)],0xb1825b,12,1)
    m.loft([(78,0,0,6,6.7),(80,0,0,5,5.5),(81,0,0,4,4.2)],IVORY,16,1)
    for s in (-1,1):
        collar=[(0,80,s*5,1.3),(6.6,77,s*5,1.7),(9.4,70,0,1.6)]
        if s==1: collar+=[(9.3,64,-4,1.5),(6.7,54,-9,1.1)]
        m.pipe(collar,cuff,7)
        m.pipe([(x+.5,y+.6,z-s,r*.47) for x,y,z,r in collar[:3]],IVORY,5)
    m.pipe([(9.9,51,2,1.4),(11.2,50,3,2.2),(10.8,46,4,1.5),(12,hem+5,7,.86)],sash)
    if kind=='porter':
        # Shoulder pole, hanging straps and paired willow baskets.
        m.pipe([(-47,73,11,1.2),(-5,77,11,1.35),(6,77,11,1.38),(47,73,11,1.16)],STRAW,8,3)
        for s in (-1,1):
            x=s*41
            for a in (-1,1):
                m.pipe([(x,74,11,.48),(x,69,8,.54),(x+a*11.5,42,5,.47)],LEATHER,5,1)
            m.loft([(24,x,5,7,7),(26,x,5,9,9),(42,x,5,13.4,13.4)],0x966b42,15,1)
            for h,r in [(27,9.6),(33,11.5),(40,13.7),(42,14)]:
                m.loft([(h,x,5,r,r),(h+1,x,5,r,r)],STRAW,15,1)
            for a in range(9):
                u,v=cos(a*2*pi/9),sin(a*2*pi/9)
                m.pipe([(x+8*u,25,5+8*v,.39),(x+13.5*u,42,5+13.5*v,.48)],LEATHER,4,1)
            m.oval((x,42,5),(12.4,4.5,12.4),0x7f6e47,12,4)
    if kind=='pack':
        m.loft([(45,-13,0,4,9),(48,-16,0,7,12),(69,-16,0,8,13),
                (74,-16,0,7,11),(76,-14,0,5,8)],0x9e7447,12,1)
        for side in (-1,1):
            m.pipe([(-14,48,side*8,1.3),(6,61,side*9,1.4),(1,77,side*8,1.5),
                    (-16,74,side*8,1.4),(-24,66,side*8,1.3),(-23,52,side*8,1.1)],LEATHER,6,2)
        m.pipe([(-16,78,-16,4.5),(-16,78,16,4.5)],0xc4aa79,10,1)
    return data(m,'Crossed collar robe')


@lru_cache(None)
def head(hat,skin):
    m=Model()
    # Local pivot at the base of the neck.
    m.loft([(h,x,0,d,w) for h,x,d,w in [(1,4,1,1),(2,3,3.5,3.1),(4,2.3,5.2,4.3),
           (7,1.7,6,5.25),(9,1.5,5.8,5.15),(10.4,1.3,6.2,5.3),
           (13,1,6,5),(16,1,4,3.8),(17,1,1,1)]],skin,18,1)
    m.loft([(5,-2,0,3.6,4.15),(9,-1.7,0,4.6,5.53),(13,-1,0,6,5.7),
            (15,.8,0,6.1,5.55),(17,.5,0,4.9,4)],INK,14,1)
    m.pipe([(7.3,10,0,.56),(8.8,6.6,0,.87),(7.2,6,0,.69)],skin,6,1)
    m.oval((7.46,4.4,0),(.23,.3,1.47),0x713e32,7,4)
    for s in (-1,1):
        m.oval((.9,7.5,5*s),(1.1,1.9,.88),skin,7,4)
        m.pipe([(7.6,9.9,s*.9,.37),(7.1,10.2,2.8*s,.44),(6.2,10,3.8*s,.15)],INK,5,1)
        m.oval((6.97,8.7,s*2.19),(.35,.29,1),INK,7,4)
    if hat in (0,1):
        m.loft([(12,1,0,6.7,5.8),(13,1,0,7,6.2),(17,.3,0,6.4,6),
                (19,-.1,0,5,5),(20,-.4,0,2,2)],INK if hat==0 else 0x756556,14,1)
        if hat==0:
            m.oval((-4,18,0),(3,3,4),INK,10,5)
            for s in (-1,1):
                m.pipe([(-5,14,0,.94),(-9,13,s*3,1.25),(-10,6,s*4,.76)],INK,6,2)
    elif hat==2:
        m.loft([(12,1,0,17,17),(12.68,1,0,17.4,17.4),(17,1,0,9,9),
                (21,1,0,4,4),(22,1,0,1,1)],STRAW,27,1)
        for i in range(12):
            a=i*pi/6
            m.pipe([(1+17*cos(a),12.6,17*sin(a),.29),(1+9*cos(a),17,9*sin(a),.29),
                    (1+3*cos(a),21,3*sin(a),.22)],0x89633c,4,1)
    else:
        m.oval((-1.7,18,0),(4,4,4.7),INK,11,6)
        m.pipe([(-1,18,-7,.36),(-1,18,7,.36)],0xc29049,6,1)
        m.oval((-1,18,-7),(1.3,1.4,1.4),0x9f4434,7,4)
    return data(m,'Head and headdress')


@lru_cache(None)
def sleeve(dye,skin,bent):
    m=Model()
    coat,cuff,_=DYES[dye]
    wrist=17 if bent=='punt' else 23 if bent else 7
    drop=-16 if bent=='punt' else -21 if bent else -33
    m.pipe([(0,2,0,4),(0,-2,0,6.4),(0,-12,0,6.1),
            (3,-20,0,6.2),(.56*wrist,-22 if bent else -26,0,5.6),(wrist,drop,0,4.6)],coat,13,2)
    for j,(x,y,z) in enumerate(m.p):
        pull=cos(y*.93-z*.34+.35*x)+.36*sin(z+y*.78)
        m.p[j]=(x+.43*pull,y+.16*pull,z*(1+.092*pull))
        m.colors[j]*=.92+.11*pull
    m.pipe([(wrist-(2 if bent else .5),drop+(0 if bent else 2),0,5),
            (wrist+.1,drop,0,4.9)],cuff,11,1)
    m.oval((wrist+(3 if bent else 1),drop-(0 if bent else 3),0),
           (4.2,2.35,2.2) if bent else (2.2,4.2,2.1),skin,9,5)
    return data(m,'Layered sleeve')


@lru_cache(None)
def leg(piece):
    m=Model()
    if piece==0:
        m.loft([(-23,0,0,3.9,4),(-18,0,0,4.5,4.2),(0,0,0,5,4.7)],0x413d39,10,1)
    elif piece==1:
        m.loft([(-22,0,0,2.4,2.4),(-13,0,0,3.6,3.5),(-7,0,0,4.4,4.3),
                (2,0,0,4.2,4)],0x484342,10,1)
        for h in (-20,-17,-14,-11):
            r=2.7+(h+20)*.112
            m.loft([(h,0,0,r,r),(h+2.5,0,0,r+.31,r+.31)],0xb29b76,9,1)
    else:
        m.loft([(-4,2.1,0,7,2.6),(-3,2,0,7.3,2.96),(-1,2,0,7,2.9),
                (.5,1,0,5.1,2.91),(2,0,0,3,2.7)],0x2d2b2a,13,1)
        m.loft([(-4.1,2.1,0,7,2.6),(-3.4,2.1,0,7.25,2.72)],0x997959,12,1)
    return data(m,('Thigh','Bindings','Cloth shoe')[piece])


def person(i,x,y,heading,kind,hat,dye,scale=1.,speed=0.,parent=None,level=None):
    """Key the two-link legs to planted footsteps on the actual bridge curve.
    Both feet are solved in the figure's forward plane, including the lateral
    height difference for a spectator standing crosswise on the steep deck.
    """
    rng=random.Random(712+i)
    skin=rng.choice([0xc78a65,0xaa7657,0xc3966d,0x966044])
    root=obj('%02d • %s'%(i,kind),parent)
    root.scale=(scale,)*3
    root.rotation_euler.z=heading
    pelvis=obj('Hips',root)
    trunk=obj('Spine',pelvis)
    chest=obj('Tunic',trunk,body(dye,kind),(0,0,-44/S))
    gaze=obj('Gaze',chest,head(hat,skin),(0,0,80/S))
    stride=.88*scale if kind=='porter' else rng.uniform(.88,1.08)*scale
    seed=rng.random()
    arms=[]
    legs=[]
    for side in (-1,1):
        bent=(kind in ('boat','rail','silk') or
              (kind in ('porter','pack') and side==-1))
        if (i,side) in ((40,1),(41,-1)):
            bent='punt'
        if (i,side) in ((40,-1),(41,1),(42,1),(43,-1),(44,-1)):
            bent=False
        arm=obj('Sleeve',chest,sleeve(dye,skin,bent),(0,side*12/S,73/S))
        arm.rotation_euler.x=side*.062
        arm.rotation_euler.z=-side*(.37 if kind=='silk' else .09 if bent else .016)
        arms.append((arm,bent))
        legs.append((obj('Leg',pelvis,leg(0),(0,side*5.3/S,0)),
                     obj('Calf',root,leg(1)),obj('Foot',root,leg(2))))
    yaw,pitch=rng.uniform(-.4,.4),rng.uniform(-.08,.15)
    if kind=='rail': pitch=.29
    if kind=='boat': yaw=.05
    fwd=cos(heading)
    lateral=sin(heading)
    for f in range(1,245,3 if speed else 9):
        t=(f-1)/24
        cx=x+fwd*t*speed
        ground=deck(cx) if level is None else level
        root.location=(cx,y,ground)
        if speed: keys(root,f,'location')
        step=t*speed/stride+seed
        phase=2*pi*step
        cycle=t*1.47+9*seed
        # Measure local step targets in model units, relative to the ground
        # beneath the hips. In stance we lock the foot in world coordinates.
        targets=[]
        hip=43.4+.34*sin(cycle)
        if speed:
            hip-=1.55*(1+cos(2*phase))
        for side in (-1,1):
            u=(step+(.5 if side==1 else 0))%1
            swing=max(0,2*u-1)
            advance=.25-u+swing**2*(3-2*swing)
            dx=stride*advance*S/scale if speed else 3.75*side
            axle=cx+(dx*fwd-side*5.3*lateral)*scale/S
            elev=deck(axle) if level is None else level
            a,b=([deck(axle+fwd*d) for d in (-.105,.105)] if level is None else [level,level])
            slope=atan2(b-a,.21)
            ankle=(elev-ground)*S/scale+4.14*cos(slope)+6.4*sin(pi*swing)**2
            dx-=4*sin(slope)
            hip=min(hip,ankle+sqrt(max(1,43.8**2-dx**2)))
            targets.append((dx,side*5.3,ankle,slope))
        pelvis.location.z=hip/S
        keys(pelvis,f,'location')
        for (top,bottom,shoe),(dx,dy,h,slope) in zip(legs,targets):
            dist=hypot(dx,hip-h)
            knee=acos(min(1.,dist/44))
            aim=atan2(dx,hip-h)
            top.rotation_euler.y=-aim-knee
            bottom.rotation_euler.y=-aim+knee
            bottom.location=(22*sin(aim+knee)/S,dy/S,(hip-22*cos(aim+knee))/S)
            shoe.location=(dx/S,dy/S,h/S)
            shoe.rotation_euler.y=-slope
            if speed or f==1: keys(shoe,f,'location','rotation_euler')
            keys(top,f,'rotation_euler')
            keys(bottom,f,'location','rotation_euler')
        lean={'rail':.22,'pack':.14,'boat':.05}.get(kind,.03)
        if i in (40,41):
            lean=.15+.067*sin(t*1.43+(.84 if i==41 else -.84))
        if speed:
            rise=deck(cx+.25*fwd)-deck(cx-.25*fwd)
            lean+=.055+.25*rise
        trunk.rotation_euler=(.018*sin(phase if speed else cycle*.7),
                              lean+.014*sin(cycle),.062*cos(phase) if speed else .046*sin(cycle*.64))
        gaze.rotation_euler=(.032*cos(cycle),pitch-.33*lean+.064*sin(cycle+.8),
                             yaw+.23*sin(cycle*.58))
        keys(trunk,f,'rotation_euler')
        keys(gaze,f,'rotation_euler')
        for side,(arm,bent) in zip((-1,1),arms):
            if bent=='punt':
                # Lock the grip to the pole's sweep pivot while the upper body
                # breathes. The pole and crew share the moving hull parent.
                grip=Vector((.4,side*.20,2.14-68/S))
                local=(pelvis.matrix_basis @ trunk.matrix_basis @ chest.matrix_basis).inverted() @ grip
                reach=local-arm.location
                neutral=Vector((20/S,0,-16/S))
                arm.rotation_mode='QUATERNION'
                arm.rotation_quaternion=neutral.rotation_difference(reach)
                arm.scale=(reach.length/neutral.length,)*3
                keys(arm,f,'rotation_quaternion','scale')
                continue
            if kind=='boat':
                turn=-.09+.055*sin(cycle)
                if i in (40,41):
                    turn=-.25+.21*sin(t*1.43+(.84 if i==41 else -.84))
                if i==42 and bent: turn=-.42+.28*sin(cycle)
                if i==43 and bent: turn=-1.21+.17*sin(cycle)
                if i==44 and bent: turn=-.34+.11*sin(cycle)
            elif kind=='porter' and bent:
                turn=-.67+.025*cos(2*phase)
            elif kind=='rail':
                turn=.36+.085*sin(cycle)
            elif speed and not bent:
                turn=.35*side*cos(phase)-.03
            else:
                turn=-.13+.067*sin(cycle)
            arm.rotation_euler.y=turn
            keys(arm,f,'rotation_euler')
    return root


def build_people():
    rng=random.Random(72)
    people=[]
    # Keep space between panniers even on opposite grades.
    for row in range(2):
        d=1-2*row
        for j in range(11):
            i=row*11+j
            x=d*(-15.4+2.28*j+rng.uniform(-.14,.14)+row*.41)
            y=d*(-.44+rng.uniform(-.07,.07))
            kind=('porter' if j in (2,7) and row==0 or j==5 and row==1 else
                  'pack' if j%4==0 else 'silk' if j%4==1 else 'walker')
            hat={'silk':3,'porter':2}.get(kind,rng.choice([0,0,1,2]))
            scale=rng.uniform(.92,1.05)
            people.append(person(i,x,y,pi*row,kind,hat,(i*3+1)%10,
                                 scale,rng.uniform(.67,.735)))
    for j,(x,d) in enumerate([(-8.1,1),(-5.2,-1),(-4.21,-1),(-2.3,1),(-1.5,1),
                              (-.42,-1),(.52,-1),(1.65,-1),(3.8,1),(5.9,-1),
                              (7.22,1),(8.2,1)]):
        yaw=d*pi/2+rng.uniform(-.38,.38)
        if j in (0,7,10): yaw+=pi
        kind='rail' if d==-1 and j!=7 else ('silk' if j%2 else 'walker')
        people.append(person(22+j,x,d*rng.uniform(1.29,1.48),yaw,kind,
                             3 if kind=='silk' else (j%3),(j*7+3)%10,
                             .76 if j==6 else rng.uniform(.93,1.04)))
    return people


def build_crew(parent):
    return [person(i,x,y,angle,'boat',hat,dye,scale,parent=parent,level=h/S)
            for i,x,y,angle,h,hat,dye,scale in [
                (40,1.68,-.78,pi,68,0,0,1.),
                (41,1.68,.78,pi,68,2,1,1.),
                (42,2.74,.1,pi+.2,68,1,8,.97),
                (43,5.8,.73,pi+.37,157,2,4,.95),
                (44,8.23,-.91,pi-.29,157,0,7,1.01)]]
