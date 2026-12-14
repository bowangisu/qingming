"""Bake the cinematic willow and parasol into instancable game-sized GLBs."""
import sys
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parent))
import bpy
from mathutils import Vector
import cinema
from cinema_shores import build_shores, GROUND
from build_studies import Model, SCALE
from refine_studies import DEST


def willow():
    m=Model()
    for kind,batch in enumerate(build_shores(sway=False,willow_only=True)):
        start=len(m.p)
        m.finish=30 if kind==0 else 35
        for i,(x,y,z) in enumerate(batch.points):
            # Slightly fuller leaf blades keep the fine canopy readable after
            # minification. A dark root and sunlit tip suggest translucency.
            if kind==2 and i%4 in (1,3):
                a=i//4*4
                mid=(batch.points[a+1]+batch.points[a+3])*.5
                x,y,z=mid+(batch.points[i]-mid)*1.64
            color=Vector([max(c,0)**(1/2.2) for c in batch.pigments[i*4:i*4+3]])
            m.part=0 if kind==0 else 1
            m.point((x*SCALE,(z-GROUND)*SCALE,-y*SCALE),color)
        m.faces.extend(tuple(start+i for i in face) for face in batch.faces)
    m.export('willow',DEST)


def parasol():
    parts,mats=cinema.market(parasol_only=True)
    colors=[0x976032,0x543424,0xd3a970,0xb54630,0x438174,0xead2a2]
    m=Model()
    m.part=0
    for face,slot in zip(parts.faces,parts.slots):
        k=mats.index(parts.mats[slot])
        m.finish=30 if k<2 else 35
        first=len(m.p)
        for j in face:
            x,y,z=parts.xyz[j]
            m.point((x*SCALE,z*SCALE,-y*SCALE),colors[k])
        m.faces.append(tuple(range(first,len(m.p))))
    m.export('parasol',DEST)


def hall():
    # Retain a low-cost silhouette and projecting eaves for the second row,
    # so distant shop roofs don't need the full 50k triangle tavern mesh.
    with bpy.data.libraries.load(str(DEST/'studies.blend')) as (lib,data):
        data.objects=['tavern']
    obj=data.objects[0]
    bpy.context.collection.objects.link(obj)
    obj.location=(0,0,0)
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    mod=obj.modifiers.new('Beyond the market','DECIMATE')
    mod.ratio=.15
    bpy.ops.object.modifier_apply(modifier=mod.name)
    mesh=obj.data
    mesh.validate()
    mesh.update()
    # Decimation interpolates material numbers at collapsed edges.
    for v in mesh.attributes['_QING'].data:
        v.vector=(0,round(v.vector.y),0)
    bpy.ops.export_scene.gltf(filepath=str(DEST/'riverside.glb'),export_format='GLB',
        export_attributes=True,export_vertex_color='ACTIVE',export_animations=False,
        export_yup=True,export_normals=True,use_selection=True)


if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    willow()
    parasol()
    hall()
