"""A morning on the Bian River. Blender 4.5 background project and Cycles renderer."""
import argparse
import math
from math import pi, sin, cos
from pathlib import Path
import random
import sys
import time

import bpy
from mathutils import Vector as V

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
MODELS = HERE.parent / 'assets/studies/refined'
BANK = 110 / 60
L = math.hypot(521, 1090)/60
FRAMES = 240
rng = random.Random(197)
sources = {}
scene = None


def put(name, data, at=(0,0,0)):
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = at
    return obj


def connect(tree, node, key, value):
    if isinstance(value, bpy.types.NodeSocket):
        tree.links.new(value, node.inputs[key])
    else:
        node.inputs[key].default_value = value


def shader(tree, kind, **values):
    nd=tree.nodes.new('ShaderNode'+kind)
    for key, value in values.items():
        connect(tree, nd, key.replace('_',' '), value)
    return nd


def multiply(tree, base, detail, factor=1):
    mix=shader(tree,'MixRGB',Fac=factor,Color1=base,Color2=detail)
    mix.blend_type='MULTIPLY'
    return mix.outputs[0]


def ramp(tree, source, colors):
    n=shader(tree,'ValToRGB',Fac=source)
    cr=n.color_ramp
    cr.elements.remove(cr.elements[1])
    for i,(x,rgb) in enumerate(colors):
        point=cr.elements.new(x) if i else cr.elements[0]
        point.position=x
        point.color=(*rgb,1)
    return n.outputs[0]


def scale_vec(tree, vec, fac):
    v=shader(tree,'VectorMath',Vector=vec)
    v.operation='MULTIPLY'
    v.inputs[1].default_value=fac
    return v.outputs[0]


def paint(name, color=None, rough=.75, scale=(6,6,6), strength=.22, dist=.016):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    tree=mat.node_tree
    bs=tree.nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value=rough
    if color is None:
        attr=shader(tree,'VertexColor')
        attr.layer_name='Color'
        color=attr.outputs['Color']
    else:
        color=(*color,1)
    if scale:
        coords=shader(tree,'TexCoord').outputs['Object']
        f=shader(tree,'TexNoise',Vector=scale_vec(tree,coords,scale),Scale=1,Detail=3.5,
                 Roughness=.68,Distortion=.24).outputs[0]
        mask=ramp(tree,f,[(.20,(.34,.29,.26)),(.75,(1.36,1.31,1.22))])
        color=multiply(tree,color,mask,.82)
        connect(tree,bs,'Normal',shader(tree,'Bump',Strength=strength,Distance=dist,Height=f).outputs[0])
    connect(tree,bs,'Base Color',color)
    return mat


def load_models():
    with bpy.data.libraries.load(str(MODELS/'landmarks.blend')) as (lib, data):
        data.meshes=list(lib.meshes)
    for mesh in data.meshes:
        sources[mesh.name]=mesh
    with bpy.data.libraries.load(str(MODELS/'studies.blend')) as (lib,data):
        data.meshes=['tavern']
    sources['tavern']=data.meshes[0]
    # Retain the artists' vertex pigments and split the finish channel into
    # material slots to introduce relief at the scale of a close camera.
    finishes={
        30:paint('Weathered uprights',None,.63,(55,55,2.5)),
        31:paint('Elm • grain along beam',None,.58,(2.5,32,48)),
        32:paint('Fired grey tiles',None,.62,(11,9,8)),
        33:paint('Lime plaster',None,.86,(4,5,6),.32,.036),
        34:paint('Glazed stoneware',None,.29,(4,5,4)),
        35:paint('Dyed canvas',None,.88,(15,15,15)),
        36:paint('Paper lantern',None,.66,(6,6,16)),
        23:paint('Plaited cord',None,.86,(30,30,30)),
        29:paint('Fastenings',None,.32,None)}
    for name,original in sources.items():
        # Strip append-history paths before sharing the editable project.
        mesh=original.copy()
        bpy.data.meshes.remove(original)
        mesh.name=name
        sources[name]=mesh
        mesh.materials.clear()
        for mat in finishes.values():
            mesh.materials.append(mat)
        tags=mesh.attributes['_QING'].data
        slots={f:i for i,f in enumerate(finishes)}
        idx=[slots.get(round(tags[p.vertices[0]].vector.y),1) for p in mesh.polygons]
        mesh.polygons.foreach_set('material_index',idx)
    # Rain on the deck has raised the crosswise grain of the planks.
    sources['rainbow'].materials[1]=paint('Worn bridge timber',None,.62,(22,5,40),.34,.021)


def asset(name):
    return put(name, sources[name])


def flat_plane(name, w, d, at, mat):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata([(-w,-d,0),(w,-d,0),(w,d,0),(-w,d,0)],[],[(0,1,2,3)])
    mesh.materials.append(mat)
    return put(name,mesh,at)


def water():
    mat=bpy.data.materials.new('Bian • crosscurrents')
    mat.use_nodes=True
    tree=mat.node_tree
    bs=tree.nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value=.135
    bs.inputs['IOR'].default_value=1.335
    bs.inputs['Base Color'].default_value=(.039,.074,.062,1)
    # Darken the diffuse riverbed, then layer true specular reflections.
    bs.inputs['Coat Weight'].default_value=.78
    bs.inputs['Coat Roughness'].default_value=.088
    bs.inputs['Coat IOR'].default_value=1.35
    uv=shader(tree,'TexCoord').outputs['Object']
    bump=None
    for i,(scale,speed,height) in enumerate([((1.35,2.62,1),.22,.103),((5.1,11.1,1),.35,.015)]):
        offset=shader(tree,'VectorMath',Vector=uv)
        offset.operation='ADD'
        for frame in (1,FRAMES):
            t=(frame-1)/24
            offset.inputs[1].default_value=(t*(.05 if i else -.08),speed*t,0)
            offset.inputs[1].keyframe_insert('default_value',frame=frame)
        f=shader(tree,'TexNoise',Vector=scale_vec(tree,offset.outputs[0],scale),
                 Scale=1,Detail=2.1,Roughness=.55,Distortion=.26).outputs[0]
        n=shader(tree,'Bump',Height=f,Strength=.61,Distance=height)
        if bump: connect(tree,n,'Normal',bump)
        bump=n.outputs[0]
    for key in ('Normal','Coat Normal'):
        connect(tree,bs,key,bump)
    flat_plane('Bian River',10,96,(0,30,0),mat)


def daylight():
    env=bpy.data.worlds.new('Pearl sky')
    scene.world=env
    env.use_nodes=True
    tree=env.node_tree
    d=shader(tree,'TexCoord').outputs['Normal']
    z=shader(tree,'SeparateXYZ',Vector=d).outputs['Z']
    alt=shader(tree,'Math')
    alt.operation='ABSOLUTE'
    tree.links.new(z,alt.inputs[0])
    hue=ramp(tree,alt.outputs[0],[(0,(1.6,1.51,1.3)),(.24,(.65,.84,1.06)),(.94,(.35,.51,.78))])
    bg=tree.nodes['Background']
    connect(tree,bg,'Color',hue)
    bg.inputs['Strength'].default_value=.68
    sun=bpy.data.lights.new('Early sun','SUN')
    sun.energy=6.3
    sun.color=(1,.785,.55)
    sun.angle=.053
    obj=put('East light',sun,(12,9,16))
    obj.rotation_euler=V((-1,-.34,-.64)).to_track_quat('-Z','Y').to_euler()
    bounce=bpy.data.lights.new('Water bounce','AREA')
    bounce.energy=490
    bounce.color=(.86,.92,1)
    bounce.shape='RECTANGLE'
    bounce.size=14
    bounce.size_y=4
    panel=put('Reflected skylight',bounce,(0,-5,.36))
    panel.rotation_euler=V((0,5,4)).to_track_quat('-Z','Y').to_euler()
    panel.visible_glossy=False
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.view_settings.exposure=.14
    scene.view_layers[0].use_pass_mist=True
    env.mist_settings.start=17
    env.mist_settings.depth=104
    env.mist_settings.falloff='QUADRATIC'
    scene.use_nodes=True
    tree=scene.node_tree
    tree.nodes.clear()
    src=tree.nodes.new('CompositorNodeRLayers')
    tint=tree.nodes.new('CompositorNodeMixRGB')
    tint.inputs[2].default_value=(1.17,1.13,1.01,1)
    tree.links.new(src.outputs['Mist'],tint.inputs[0])
    tree.links.new(src.outputs['Image'],tint.inputs[1])
    dest=tree.nodes.new('CompositorNodeComposite')
    tree.links.new(tint.outputs[0],dest.inputs[0])
    src.location=(-340,0)
    dest.location=(280,0)


def camera():
    cam=bpy.data.cameras.new('River dolly')
    cam.clip_end=310
    scene.camera=ob=put('Crossing • camera',cam)
    # Sample a continuous, eased arc. Motion is fully baked into the .blend.
    ob.rotation_mode='QUATERNION'
    for f in range(1,FRAMES+1):
        t=(f-1)/(FRAMES-1)
        ease=t*t*(3-2*t)
        u=.53*t+.47*ease
        ob.location=(-7.5+13.1*u, -30+6.65*u, 15.3-12.26*(.32*t+.68*ease))
        target=V((.22+.31*u,.85-2.2*u,3.57-.40*sin(pi*t)-.27*u))
        ob.rotation_quaternion=(target-ob.location).to_track_quat('-Z','Y')
        cam.lens=31.5-4.35*u
        cam.keyframe_insert('lens',frame=f)
        ob.keyframe_insert('location',frame=f)
        ob.keyframe_insert('rotation_quaternion',frame=f)


class Joinery:
    def __init__(self):
        self.xyz=[]
        self.faces=[]
        self.slots=[]
        self.mats=[]

    def add(self, points, faces, mat):
        n=len(self.xyz)
        self.xyz.extend(points)
        self.faces.extend(tuple(k+n for k in f) for f in faces)
        if mat not in self.mats: self.mats.append(mat)
        self.slots.extend([self.mats.index(mat)]*len(faces))

    def box(self,p,size,mat,rot=0):
        x,y,z=p
        w,d,h=(v*.5 for v in size)
        a,b=cos(rot),sin(rot)
        self.add([(x+a*i*w-b*j*d,y+b*i*w+a*j*d,z+t*h)
                  for t in (-1,1) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]],
                 [(0,3,2,1),(4,5,6,7)]+[(j,(j+1)%4,(j+1)%4+4,j+4) for j in range(4)],mat)

    def finish(self,name,bevel=0):
        m=bpy.data.meshes.new(name)
        m.from_pydata(self.xyz,[],self.faces)
        for mat in self.mats: m.materials.append(mat)
        m.polygons.foreach_set('material_index',self.slots)
        obj=put(name,m)
        if bevel:
            mod=obj.modifiers.new('Broken edges','BEVEL')
            mod.width=bevel
            mod.segments=1
            mod.harden_normals=True
        return obj


def town():
    bridge=asset('rainbow')
    bridge.location=(-L/2,2,0)
    trim=bridge.modifiers.new('Softened joinery','BEVEL')
    trim.segments=2
    trim.width=.008
    trim.harden_normals=True
    quay=Joinery()
    earth=paint('Tamped earth',(.285,.186,.099),.94,(1.5,1.45,1),.48,.082)
    oak=paint('Wet piling',(.077,.043,.021),.59,(19,19,2))
    clay=[paint('Stonework',(.29*t,.246*t,.196*t),.86,(3,3,3),.45,.057) for t in (.62,.72,.88,1.03)]
    for side in (-1,1):
        flat_plane('Quayside',45,76,(side*54.45,35,BANK-.02),earth)
        quay.box((side*10.7,30,.74),(2.4,144,2.1),clay[0])
        for j in range(6):
            y=-25+rng.random()
            while y<75:
                length=rng.uniform(.65,1.55)
                quay.box((side*(9.61+rng.uniform(-.03,.035)),y+length/2,BANK-.165-j*.335),
                         (.44,length-.016,.326),rng.choice(clay),rng.uniform(-.03,.03))
                y+=length
        for j in range(-11,32):
            y=j*2.5
            if abs(y)<3: continue
            quay.box((side*9.16,y,1.1),(.21,.21,rng.uniform(2.3,2.84)),oak,rng.random()*.22)
            for z in (.42,1.74):
                quay.box((side*9.29,y,z),(.13,2.53,.16),oak)
        for k in range(3):
            depth=16.8+9.5*k
            y=-23
            while y<76:
                tav=(k==0 and ((side==-1 and 4<y<12) or (side==1 and 17<y<27)))
                name='tavern' if tav else rng.choice(('shop-2','shop-3','shop-4','shop-5'))
                sx=rng.uniform(.91,1.17)
                w=(16.3 if tav else 1.6*int(name[-1])+.97)*sx
                if y<4.5 and y+w>-4.5:
                    y=4.7
                    continue
                ob=asset(name)
                ob.location=(side*(depth+(3.3 if tav else 0)+rng.uniform(-.24,.45)),y+w/2,BANK-.035)
                ob.scale=(sx,1 if tav else rng.uniform(1.1,1.43),rng.uniform(.91,1.22)*(1+.19*k))
                ob.rotation_euler.z=side*pi/2+rng.uniform(-.028,.028)
                y+=w+rng.uniform(.04,.82)
    quay.finish('Quay • dressed stone and elm',.017)
    # Close the far end of the river with a second crossing and distant houses.
    distant_city()
    for i in range(-4,5):
        ob=asset('tavern')
        ob.location=(i*16.5,83+rng.uniform(-4,4),1.8)
        ob.rotation_euler.z=pi
        ob.scale.z=rng.uniform(.84,1.6)



def market(parasol_only=False):
    """Small trades gather at the landings. Cloth panels are cut around spokes."""
    from cinema_people import person, deck
    parts=Joinery()
    oak=paint('Bamboo',(.28,.145,.06),.6,(17,19,2))
    dark=paint('Dark wood',(.095,.04,.019),.62,(6,2,39))
    glazes=[paint('Pot',c,.34,None) for c in ((.22,.32,.255),(.18,.074,.028),(.49,.35,.21))]
    dyes=[paint('Oiled paper',c,.71,(12,16,5)) for c in
          ((.58,.387,.18),(.42,.069,.032),(.125,.23,.208),(.72,.61,.4))]
    def shade(x,y,z,r,hue):
        parts.box((x,y,z+1.23),(.055,.055,2.46),dark)
        parts.box((x,y,z+2.58),(.09,.09,.17),oak)
        for i in range(22):
            a=i*2*pi/22
            def pt(t,v,w=0):
                b=a+2*pi/22*v
                return (x+r*t*cos(b),y+r*t*sin(b),z+2.52-r*.45*t**1.25+w)
            parts.add([pt(t,v,-.021*t*sin(v*pi)) for t in (.025,.5,.92,1) for v in (0,.5,1)],
                      [(j,j+3,j+4,j+1) for j in (0,1,3,4,6,7)],dyes[hue])
            parts.add([pt(t,v,.004) for t in (.024,.5,1) for v in (0,.038)],
                      [(0,2,3,1),(2,4,5,3)],dark)
            parts.add([pt(t,v,.005) for t in (.90,.94) for v in (0,.5,1)],
                      [(0,3,4,1),(1,4,5,2)],dyes[3 if hue!=3 else 1])
    def jar(x,y,z,s):
        profile=((0,.107),(.18,.15),(.27,.12),(.33,.068),(.36,.08),(.36,.055),(.29,.05))
        parts.add([(x+r*s*cos(j*pi/6),y+r*s*sin(j*pi/6),z+h*s) for h,r in profile for j in range(12)],
                  [(i*12+j,i*12+(j+1)%12,i*12+12+(j+1)%12,i*12+12+j)
                   for i in range(6) for j in range(12)],rng.choice(glazes))
    def table(x,y):
        for sx in (-1,1):
            for sy in (-1,1):
                parts.box((x+.29*sx,y+sy*.8,BANK+.34),(.076,.08,.7),dark)
        parts.box((x,y,BANK+.67),(.74,1.91,.102),oak)
        for j in range(5):
            for k in (-1,1):
                jar(x+k*.17,y+.345*(j-2),BANK+.72,rng.uniform(.65,1.07))
        for j in range(4):
            jar(x-.14,y+1.29+j*.46,BANK,1.46)
    if parasol_only:
        shade(0,0,0,1.12,1)
        return parts, [oak,dark,*dyes]
    locations=[(1,-4.8,1),(-1,-4.2,0),(1,4,0),(-1,3.7,2),(-1,11,1),
               (1,12,2),(1,22,3),(-1,19,0),(1,31,0),(-1,30,3)]
    for i,(s,y,c) in enumerate(locations):
        x=s*(11.6+rng.uniform(-.18,.14))
        shade(x,y,BANK,rng.uniform(1.11,1.45),c)
        table(x,y)
        for k in (-1,1):
            person(80+i*2+k,x+k*.82,y+rng.uniform(-.6,.6),pi if k>0 else .04,
                   'silk' if (i+k)%3 else 'walker',i%3,(i+3*k)%10,.96,level=BANK)
        for j in range(3):
            a=x+s*(1.6+j*.4)
            parts.box((a,y+1.46,BANK+.28),(.38,.51,.56),oak)
            for h in (.13,.42):
                parts.box((a,y+1.46,BANK+h),(.4,.535,.035),dark)
    for x,y,c in [(-3.6,1.71,0),(5.02,1.69,1)]:
        shade(x,y,deck(x),.95,c)
    parts.finish('Landing markets')


def distant_city():
    # A water gate with a dark opening. Its roofline replaces the distant
    # duplicate of the foreground bridge.
    skyline=Joinery()
    stone=paint('City wall',(.24,.199,.155),.9,(1.6,2,4),.36,.09)
    for s in (-1,1):
        skyline.box((s*34,75,3.4),(59,7,8),stone)
    skyline.box((0,75,6.81),(12,7,1.2),stone)
    for i in range(-39,40):
        skyline.box((i*1.56,72,7.97),(.93,.82,1.17),stone)
    skyline.finish('Distant rampart')
    a=asset('tavern')
    a.location=(0,75,7.37)
    a.scale=(1.21,1.04,1.08)
    a.rotation_euler.z=pi
    for k in range(4):
        tower=asset('tavern')
        tower.location=(-17,57,k*4.8+1.7)
        tower.rotation_euler.z=pi*1.06
        tower.scale=(.86-k*.103,.9-k*.1,.8)



def finishing():
    """Details that break up long edges and give the wind a visible direction."""
    r=random.Random(128)
    build=Joinery()
    mud=[paint('Quay path',(.27*t,.19*t,.114*t),.94,(2.8,3.2,3),.5,.042) for t in (.78,.95,1.1)]
    for side in (-1,1):
        for row in range(5):
            y=-16+r.random()
            while y<44:
                size=r.uniform(.42,1.12)
                x=side*(12.72+row*.427)
                build.box((x,y+.5*size,BANK-.043),(.42,size-.013,r.uniform(.045,.086)),r.choice(mud),r.uniform(-.025,.025))
                y+=size
    # Remnants of the lashings at the joints, and a darker end-grain cap.
    cord=paint('Weathered hemp',(.27,.184,.091),.89,(4,17,57))
    cap=paint('Iron pegs',(.064,.043,.025),.49,None)
    for i in range(1,24):
        t=i/24
        x=L*(t-.5)
        y=326/60*sin(pi*t)**.75+.22
        for s in [-1,1]:
            for j in range(4):
                build.box((x,s*(2.17+.024*j),y),(.241,.022,.267),cord)
            build.box((x,s*2.304,y),(.104,.025,.108),cap,0)
    build.finish('Towpath and lashings',.005)

    # A few swifts, with swept, jointed wings and a forked tail.
    dark=paint('Swift',(.039,.038,.034),.79,None)
    for i in range(5):
        bird=Joinery()
        bird.add([(-.07,0,0),(.055,.033,0),(.098,.015,0),(.095,-.012,.004),(.05,-.025,0),
                  (-.12,.039,-.023),(-.12,-.039,-.023),(-.03,0,.03),(-.008,0,-.028)],
                 [(j,(j+1)%5,7) for j in range(5)]+[(j,8,(j+1)%5) for j in range(5)]
                 +[(0,5,1),(0,4,6)],dark)
        root=bird.finish('Swift • flight')
        for s in (-1,1):
            wing=Joinery()
            wing.add([(.049,0,0),(.081,s*.112,.005),(-.082,s*.264,.022),(-.016,s*.116,0),(-.045,0,0)],
                     [(0,1,3,4),(1,2,3)],dark)
            wing=wing.finish('Swift • outer feather')
            wing.parent=root
            for f in range(1,FRAMES+2,2):
                t=f/24+i*1.07
                wing.rotation_euler.x=s*(.21+.70*max(0,cos(t*2.1))*sin(27.6*t))
                wing.keyframe_insert('rotation_euler',frame=f)
        for f in range(1,FRAMES+10,10):
            t=f/24
            root.location=(-41+t*5.04+i*1.05,8+sin(2*i)+i*2,
                           10.6+.9*cos(.9*t+i)+.52*i)
            root.keyframe_insert('location',frame=f)


def configure(args):
    global scene
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    s=scene
    s.render.engine='CYCLES'
    p=bpy.context.preferences.addons['cycles'].preferences
    if 'METAL' in {v[0] for v in p.get_device_types(bpy.context)} and not args.cpu:
        p.compute_device_type='METAL'
        p.get_devices()
        for device in p.devices: device.use=device.type=='METAL'
        if any(d.use for d in p.devices): s.cycles.device='GPU'
    s.render.resolution_x=args.width
    s.render.resolution_y=2*round(args.width*9/40)
    s.render.resolution_percentage=100
    s.render.image_settings.file_format='PNG'
    s.render.image_settings.color_mode='RGB'
    s.render.image_settings.compression=15
    s.render.fps=24
    s.frame_start=1
    s.frame_end=FRAMES
    s.cycles.samples=args.samples
    s.cycles.max_bounces=3
    s.cycles.diffuse_bounces=1
    s.cycles.glossy_bounces=1
    s.cycles.sample_clamp_indirect=3
    s.cycles.use_denoising=True
    s.cycles.denoising_use_gpu=True
    s.cycles.use_adaptive_sampling=False
    s.cycles.use_animated_seed=False
    s.render.use_persistent_data=True
    s.render.use_motion_blur=args.blur
    s.render.motion_blur_shutter=.34
    print('Device',s.cycles.device,s.render.resolution_x,s.render.resolution_y,args.samples,'samples')
    bpy.context.preferences.filepaths.save_version=0


def main():
    a=argparse.ArgumentParser()
    a.add_argument('--out',type=Path,required=True)
    a.add_argument('--samples',type=int,default=8)
    a.add_argument('--width',type=int,default=1280)
    a.add_argument('--frames',default='1,120,240')
    a.add_argument('--blur',action='store_true')
    a.add_argument('--cpu',action='store_true')
    a.add_argument('--save',action='store_true')
    args=a.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else sys.argv[1:])
    args.out.mkdir(exist_ok=True,parents=True)
    configure(args)
    load_models()
    daylight()
    camera()
    water()
    town()
    from cinema_shores import build_shores
    from cinema_boats import build_boats
    from cinema_people import build_people
    build_shores()
    build_boats(asset)
    build_people()
    market()
    finishing()
    scene.frame_set(1)
    # Open the packaged scene on the camera with the timeline set to the shot.
    for frame,name in [(1,'The landing'),(120,'The crossing'),(205,'Under the arch')]:
        scene.timeline_markers.new(name,frame=frame)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                area.spaces.active.region_3d.view_perspective='CAMERA'
                area.spaces.active.shading.color_type='VERTEX'
                area.spaces.active.overlay.show_overlays=False
    scene.render.filepath='//frames/'
    if args.save:
        bpy.ops.wm.save_as_mainfile(filepath=str(args.out/'Rainbow Bridge.blend'),compress=True)
    frames=range(1,FRAMES+1) if args.frames=='all' else map(int,args.frames.split(','))
    for i in frames:
        path=args.out/'frames'/f'{i:04d}.png'
        if path.exists():
            with path.open('rb') as stream:
                if path.stat().st_size>32:
                    stream.seek(-8,2)
                    if stream.read()==b'IEND\xaeB`\x82': continue
        start=time.monotonic()
        scene.frame_set(i)
        scene.render.filepath=str(path)
        bpy.ops.render.render(write_still=True)
        print('FRAME',i,round(time.monotonic()-start,3),'s',flush=True)


if __name__=='__main__':
    main()
