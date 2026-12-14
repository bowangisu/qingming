"""The banks of the Bian, for the Z-up, metre-scale Cycles scene."""
import math
import random

import bpy
from mathutils import Vector

Z = Vector((0, 0, 1))
TAU = math.tau
GROUND = 1.83


def horizontal(a, length=1.):
    return Vector((math.cos(a)*length, math.sin(a)*length, 0))


def tint(c):
    return Vector([((c >> i & 255)/255.)**2.2 for i in (16, 8, 0)])


def finish(name, leaf=False, bark=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    wire = mat.node_tree.links.new
    pigment = nodes.new('ShaderNodeVertexColor')
    pigment.layer_name = 'Pigment'
    pigment.location = (-550, 360)
    surface = nodes.get('Principled BSDF')
    surface.inputs['Roughness'].default_value = .87
    surface.inputs['Specular IOR Level'].default_value = .18
    wire(pigment.outputs[0], surface.inputs['Base Color'])
    if leaf:
        # Thin blades carry the backlight through the hanging canopy.
        thin = nodes.new('ShaderNodeBsdfTranslucent')
        thin.location = (0, 470)
        wire(pigment.outputs[0], thin.inputs[0])
        mix = nodes.new('ShaderNodeMixShader')
        mix.location = (310, 330)
        mix.inputs[0].default_value = .29
        wire(surface.outputs[0], mix.inputs[1])
        wire(thin.outputs[0], mix.inputs[2])
        nodes['Material Output'].location = (570, 270)
        wire(mix.outputs[0], nodes['Material Output'].inputs[0])
    else:
        coord = nodes.new('ShaderNodeTexCoord')
        coord.location = (-1130, 0)
        scale = nodes.new('ShaderNodeVectorMath')
        scale.operation = 'MULTIPLY'
        scale.inputs[1].default_value = (11, 11, 2.4) if bark else (5, 5, 5)
        scale.location = (-920, 0)
        noise = nodes.new('ShaderNodeTexNoise')
        noise.location = (-700, 0)
        noise.inputs['Scale'].default_value = 1.22
        noise.inputs['Detail'].default_value = 4.
        bump = nodes.new('ShaderNodeBump')
        bump.location = (-290, 0)
        bump.inputs['Distance'].default_value = .026
        bump.inputs['Strength'].default_value = .55
        wire(coord.outputs['Object'], scale.inputs[0])
        wire(scale.outputs[0], noise.inputs[0])
        # Fissures in the older trees and the dark speckling of wet stone.
        ramp = nodes.new('ShaderNodeValToRGB')
        ramp.location = (-460, -290)
        lo, hi = ramp.color_ramp.elements
        lo.position, hi.position = .33, .62
        lo.color = (.24,.21,.17,1.)
        hi.color = (1.22,1.19,1.12,1.)
        mix = nodes.new('ShaderNodeMixRGB')
        mix.blend_type = 'MULTIPLY'
        mix.inputs[0].default_value = .90
        mix.location = (-270, 280)
        wire(noise.outputs[0], ramp.inputs[0])
        wire(ramp.outputs[0], mix.inputs[2])
        wire(pigment.outputs[0], mix.inputs[1])
        wire(mix.outputs[0], surface.inputs['Base Color'])
        wire(noise.outputs[0], bump.inputs['Height'])
        wire(bump.outputs[0], surface.inputs['Normal'])
    return mat


class Batch:
    def __init__(self):
        self.points, self.pigments, self.faces = [], [], []
        self.motion = []

    def vertex(self, p, col):
        self.points.append(p)
        self.pigments.extend((*col, 1.))

    def rings(self, rows, sides):
        first = len(self.points)
        for k, row in enumerate(rows):
            for j, (p, col) in enumerate(row):
                self.vertex(p, col)
                if k:
                    a = first+(k-1)*sides+j
                    b = first+(k-1)*sides+(j+1)%sides
                    self.faces.append((a, b, b+sides, a+sides))
        self.faces.append(tuple(reversed(range(first, first+sides))))
        self.faces.append(tuple(range(len(self.points)-sides, len(self.points))))

    def limb(self, line, radii, sides, color):
        # Parallel transport keeps the longitudinal flutes of each branch continuous.
        rows = []
        u = None
        for i, (p, r) in enumerate(zip(line, radii)):
            tangent = (line[min(i+1, len(line)-1)]-line[max(0, i-1)]).normalized()
            if u is None:
                u = tangent.orthogonal().normalized()
            v = tangent.cross(u).normalized()
            u = v.cross(tangent)
            row = []
            for j in range(sides):
                a = TAU*j/sides
                k = 1+.092*math.sin(a*5+.31*i)+.04*math.cos(a*3)
                row.append((p+(u*math.cos(a)+v*math.sin(a))*r*k, color*(k*k)))
            rows.append(row)
        self.rings(rows, sides)

    def blade(self, p, span, width, col):
        # The shoulder sits towards the stem, the point droops beyond.
        across = span.cross(Z).normalized()*width
        mid = p+span*.42+Z*(width*.37)
        i = len(self.points)
        self.vertex(p, col*.62)
        self.vertex(mid+across, col)
        self.vertex(p+span, col*1.23)
        self.vertex(mid-across, col)
        self.faces.append((i, i+1, i+2))
        self.faces.append((i, i+2, i+3))

    def flutter(self, start, root, length, phase):
        for i in range(start, len(self.points)):
            depth = max(0, (root.z-self.points[i].z)/length)
            w = min(1., depth)**1.5*.054*length
            self.motion.append((i, w, phase+.95*depth))

    def mesh(self, collection, name, mat, smooth=True):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.points, [], self.faces)
        if smooth:
            mesh.polygons.foreach_set('use_smooth', [True]*len(self.faces))
        pigment = mesh.color_attributes.new(name='Pigment', type='FLOAT_COLOR', domain='POINT')
        pigment.data.foreach_set('color', self.pigments)
        mesh.materials.append(mat)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        collection.objects.link(obj)
        if self.motion:
            obj.shape_key_add(name='Rest')
            for j in range(2):
                key = obj.shape_key_add(name=('River breeze', 'Following breeze')[j])
                key.slider_min = -1.
                for i, amp, phase in self.motion:
                    a = phase+j*TAU*.25
                    key.data[i].co += Vector((.31*math.sin(a+.6), math.cos(a), .046*math.cos(a)))*amp
                for f in range(1, 251, 10):
                    key.value = .76*math.sin(f*.061+j*TAU*.25)+.2*math.cos(f*.14+j*1.2)
                    key.keyframe_insert(data_path='value', frame=f)
        return obj


def build_shores(sway=True, willow_only=False):
    rng = random.Random(133)
    r, pick = rng.uniform, rng.choice
    bark, stones, grass, twigs, leaves = (Batch() for _ in range(5))
    spring = [tint(c) for c in (0x939842, 0xa0a75c, 0x97a443, 0x728038, 0x687638)]
    reeds = [tint(c) for c in (0x97904a, 0x989758, 0x728343, 0x596334, 0xb89f67)]
    wood = [tint(c) for c in (0x504233, 0x605240, 0x43372e, 0x665644)]
    bloom = [tint(c) for c in (0xd4aa95, 0xe5c3b3, 0xf1d6cb, 0xe6dfc8)]
    slate = [tint(c) for c in (0x655c51, 0x756854, 0x584e41, 0x706756, 0x746e60)]

    def pendant(root, a, length, sparse):
        start = len(twigs.points), len(leaves.points)
        phase = root.x*.48+root.y*.63+root.z*.52+r(-.45,.45)
        n = 5 if sparse else 7
        count = 15 if sparse else rng.randint(19, 28)
        tip = horizontal(a, r(.2, .38))
        line = [root+tip*(1-math.exp(-5*t))+length*(
                horizontal(phase+4*t, .045*t)-Z*t+Vector((.04, .13, 0))*t*t)
                for t in (k/n for k in range(n+1))]
        twigs.limb(line, [.009*(1-.79*k/n) for k in range(n+1)], 3, tint(0x786439))
        col = pick(spring)*r(.79, 1.28)
        for j in range(count):
            u = (j+r(.2,.8))/count*n
            p = line[int(u)].lerp(line[int(u)+1], u%1)
            span = horizontal(j*2.4+a, r(.083,.174))-Z*r(.1,.235)
            leaves.blade(p, span, r(.019,.037), col*r(.72,1.19))
        if sway and not sparse:
            for batch, i in zip((twigs, leaves), start):
                batch.flutter(i, root, length, phase)

    def tree(x, y, h, willow=True, sparse=False):
        p = Vector((x, y, GROUND-.08))
        col = pick(wood)
        radius = h*r(.034,.049)
        drift = Vector((-.07 if x>0 else .07, r(-.12,.12), 0))*h
        angle = r(0,TAU)
        trunk = [p+drift*t+Z*(t*.42*h)+horizontal(angle+5*t,.062*h*t)
                 for t in (0, .09, .35, .65, 1)]
        bark.limb(trunk, [radius*k for k in (1.62, 1.09, .91, .81, .67)], 13, col)
        for i in range(7):
            a = angle+i*TAU/7
            bark.limb([p+horizontal(a,.53*radius)+Z*(radius*1.98),
                       p+horizontal(a,1.19*radius)+Z*.155,
                       p+horizontal(a,r(1.95,3.9)*radius)+Z*.011],
                      [radius*.34, radius*.54, radius*.115], 6, col)
        arms = 4 if sparse else 6
        for j in range(arms):
            a = angle+j*TAU/arms+r(-.3,.3)
            foot = trunk[3 if j%3==0 else 4]
            width = h*r(.21,.35)
            rise = h*r(.32,.53)
            main = [foot+horizontal(a+.33*math.sin(t*5), width*t**1.27)+Z*(t*rise)+horizontal(1.7*a+9*t,t*.26)
                    for t in (0,.29,.61,.8,1)]
            bark.limb(main,[radius*k for k in (.54,.34,.19,.108,.052)], 7, col)
            for k in range(3):
                base = main[k+2]
                theta = a+(-1,1,0)[k]*r(.6,1.4)
                reach = h*r(.094,.21)
                end = base+horizontal(theta,reach)+Z*r(.35,1.31)
                fork = [base, base.lerp(end,.38)+Z*.24, base.lerp(end,.69)+horizontal(theta+1,.1), end]
                bark.limb(fork,[.049,.034,.022,.009], 5, col)
                for q in range(2 if sparse else 3):
                    origin = fork[1+q]
                    b = theta+q*2.39+r(-.6,.6)
                    length = h*r(.052,.137)
                    spray = [origin, origin+horizontal(b,length*.52)+Z*.29,
                             origin+horizontal(b,length)+Z*r(.05,.66)]
                    bark.limb(spray,[.024,.013,.004], 4, col)
                    if willow:
                        # Offset the trailing sprays from each fork to form
                        # irregular overlapping curtains of new leaves.
                        for m in range(3 if sparse else 5):
                            root = spray[m%2+1]
                            if m>1:
                                end = root+horizontal(b+2.41*m,r(.2,.68))+Z*r(-.14,.36)
                                bark.limb([root, end],[.012, .005],3,col)
                                root=end
                            pendant(root,b+m,min(root.z-GROUND-.45,h*r(.16,.54)),sparse)
                    else:
                        for i in range(3 if sparse else 6):
                            stem = spray[1].lerp(spray[2],i/6)
                            tip = stem+horizontal(b+2.4*i,r(.1,.43))+Z*r(.1,.48)
                            bark.limb([stem,tip],[.011,.003],3,col)
                            blossom = rng.random()<.35
                            for j2 in range(5):
                                base = stem.lerp(tip,r(.1,1))
                                span = horizontal(j2*2.4+b,r(.065,.142))+Z*r(-.05,.12)
                                grass.blade(base,span,r(.026,.051),pick(bloom if blossom else spring))

    if willow_only:
        # A single reusable crown for the WebGL runtime.
        tree(-.01,0,7.2,sparse=True)
        return bark,twigs,leaves

    # Gaps down the river reveal the shop fronts, and the crossing is free.
    roots = []
    for side, points in ((-1,[(-17,6.3),(-8.4,7.2),(6.5,6.5),(15,8.1),(24,6.4),(35,8.4),(47,7.5),(60,8.1),(76,7.8)]),
                         (1,[(-22,7.2),(-11.5,6.5),(8.4,7.9),(17.5,6.8),(28,7.7),(41,7.3),(55,8.5),(68,7.5)])):
        for i,(y,h) in enumerate(points):
            # Pull the foremost willow away from the left approach. Its
            # pendant sprays should reveal the span as the camera drops.
            x = side*r(10.38,11.92) - (.78 if side==-1 and i==1 else 0.)
            tree(x, y, h, i%3!=0, y>20 or y<-14)
            roots.append(Vector((x,y,GROUND-.05)))

    def rock(p, size):
        n = rng.randint(5,8)
        angle = r(0,TAU)
        rows = []
        color = pick(slate)*r(.75,1.17)
        for z, w in [(-.77,.6),(-.24,1),(.51,.87),(.86,.59)]:
            row = []
            for j in range(n):
                v = horizontal(angle+j*TAU/n,w*r(.78,1.1))+Z*(z+r(-.15,.15))
                row.append((p+Vector((v.x*size, v.y*size*1.49, v.z*size*.77)), color*(.7+.27*z)))
            rows.append(row)
        stones.rings(rows,n)

    def rush(p, size, waterside):
        col = pick(reeds)
        for i in range(rng.randint(13,27)):
            a = i*2.4
            root = p+horizontal(a, r(.01,.26)*size)
            span = horizontal(a,r(.18,.69)*size)
            apex = Z*(size*r(.61,1.44))
            shoulder = root+.31*span+.78*apex
            w = horizontal(a+TAU*.25,r(.017,.039)*size)
            i0 = len(grass.points)
            for point, gain in [(root-w,.51),(root+w,.61),(shoulder+w,1.),(shoulder-w,.87),
                                (root+span+apex,1.32)]:
                grass.vertex(point, col*gain)
            grass.faces.extend([(i0,i0+1,i0+2,i0+3),(i0+3,i0+2,i0+4)])
        if rng.random()<.28 and not waterside:
            for j in range(3):
                bud = p+Z*r(1.11,1.45)*size+horizontal(j*2.3,.33*size)
                grass.limb([p,bud],[.006,.003],3,col)
                for k in range(5):
                    grass.blade(bud,horizontal(k*TAU/5,.04)+Z*.021,.019,tint(0xe6d898))

    for side in (-1,1):
        y = -23.
        while y<58:
            y+=r(1.5,4.1)
            for i in range(rng.randint(4,9)):
                p = Vector((side*r(8.89,9.49),y+r(-1.4,1.4),r(-.09,.035)))
                rock(p,r(.17,.54))
                if i%2==0:
                    rush(p+horizontal(r(0,TAU),.23)-.054*Z,r(.39,1.06),True)
            for i in range(rng.randint(6,14)):
                p = Vector((side*r(9.53,10.26), y+r(-1.36,1.36), GROUND-.04))
                if abs(p.y)>2.65:
                    rush(p,r(.1,.4),False)

    # Low growth collects at the roots and cascades over a few irregular
    # joints between the quay stones. Leave the trafficked road clear.
    for point in roots:
        for _ in range(rng.randint(12,23)):
            p = point+horizontal(r(0,TAU),r(.24,1.18))
            if abs(p.x)>9.51:
                rush(p,r(.16,.39),False)
    for side in (-1,1):
        for center in (-15,-11,-7.2,-3.8,3.8,9.6,14.,22.,24.,31.):
            y0 = center+r(-.3,.3)
            for j in range(rng.randint(5,10)):
                length = r(.28,1.17)
                y = y0+r(-.6,.6)
                line = [Vector((9.55*side,y,GROUND-.04)),
                        Vector((9.34*side,y-.12,GROUND+.06)),
                        Vector((9.21*side,y-.1,GROUND-.08))]
                for k in range(1,6):
                    line.append(Vector((side*r(9.16,9.22),y+.13*math.sin(k*.83+j),GROUND-.08-length*k/5)))
                bark.limb(line,[.009]*len(line),3,wood[0])
                col = pick(spring)*r(.46,.8)
                for k, base in enumerate(line[1:]):
                    for sign in (-1,1):
                        endpoint = Vector((-side*r(.02,.09),sign*r(.055,.145),r(-.16,.06)))
                        grass.blade(base,endpoint,r(.035,.077),col*r(.82,1.24))
    collection = bpy.data.collections.new('Bian River · spring banks')
    bpy.context.scene.collection.children.link(collection)
    twig_mat = finish('Bark · rippled',bark=True)
    leaf_mat = finish('Spring leaves · transmitted light',leaf=True)
    return [bark.mesh(collection, 'Trees · scalloped bark', twig_mat),
            stones.mesh(collection, 'Boulders · waterworn',finish('River stones'),False),
            grass.mesh(collection, 'Reeds · grass and blossom',leaf_mat,False),
            twigs.mesh(collection, 'Willows · hanging stems',twig_mat),
            leaves.mesh(collection, 'Willows · narrow leaves',leaf_mat,False)]
