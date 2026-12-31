"""HBUT | Cycles studio and metre-scale modelling primitives. Blender 5.3."""
from pathlib import Path
from math import sin,cos,radians,pi,sqrt,atan2
from mathutils import Vector, Matrix
from random import Random
import bpy, math, sys, json, gc
import numpy as np

ROOT = Path(__file__).resolve().parent
D = bpy.data
S = bpy.context.scene
R = Random(19052)
tau = 2*pi
Z = Vector((0,0,1))
def col(label):
    c=D.collections.new(label)
    S.collection.children.link(c)
    return c

def rgb(code):
    if not isinstance(code,str):return code
    c=bytes.fromhex(code.lstrip('#'))[:3]
    return tuple(((v/255+.055)/1.055)**2.4 if v>10 else v/3294.6 for v in c)+(1,)

def node(tree,kind,pos,*args,**kw):
    n=tree.nodes.new("ShaderNode"+kind)
    n.location=pos
    for i,v in enumerate(args):
        if v is not None: plug(tree,v,n.inputs[i])
    for k,v in kw.items():plug(tree,v,n.inputs[k.replace('_',' ')])
    return n

def plug(t,value,s):
    if isinstance(value,bpy.types.NodeSocket):
        t.links.new(value,s)
    else:
        if isinstance(value,str):value=rgb(value)
        s.default_value=value

def mix(t,op,pos,fac,c1,c2):
    n=node(t,'MixRGB',pos,fac,c1,c2)
    n.blend_type=op
    return n.outputs[0]

def op(t,mode,pos,*args):
    n=node(t,'Math',pos,*args)
    n.operation=mode
    return n.outputs[0]

def ramp(t,pos,value,items,style='LINEAR'):
    n=node(t,'ValToRGB',pos,value)
    a=n.color_ramp;a.interpolation=style
    a.elements.remove(a.elements[1])
    for i,(f,c) in enumerate(items):
        e=a.elements.new(f) if i else a.elements[0]
        e.position=f;e.color=rgb(c)
    return n.outputs[0]

def remap(t,pos,v,a,b,c,d):
    n=node(t,'MapRange',pos,v,a,b,c,d)
    n.clamp=True
    return n.outputs[0]

def noise(t,pos,v,scale,detail=4,rough=.65,dist=0):
    n=node(t,'TexNoise',pos,Vector=v,Scale=scale,Detail=detail,Roughness=rough,Distortion=dist)
    return n.outputs['Fac']

def relief(t,p,x,d=.012,f=.4):
    n=node(t,'Bump',(60,-430),Strength=f,Distance=d,Height=x)
    plug(t,n.outputs[0],p.inputs['Normal'])
    return n

def get_mat(label,colour='dedbd3',rough=.66,metal=0):
    m=D.materials.new(label)
    t=m.node_tree
    p=t.nodes.get('Principled BSDF')
    if not p:
        m.use_nodes=True
        t=m.node_tree;p=t.nodes.get('Principled BSDF')
    p.location=(330,300);t.nodes['Material Output'].location=(830,280)
    m.diffuse_color=rgb(colour)
    for k,v in [('Base Color',colour),('Roughness',rough),('Metallic',metal)]:
        plug(t,v,p.inputs[k])
    return m,t,p

def stone(label,colour,rough=.63,metal=0,grain=25,bump=.01):
    m,t,p=get_mat(label,colour,rough,metal)
    pos=node(t,'NewGeometry',(-1260,50)).outputs['Position']
    v=noise(t,(-940,260),pos,grain,3)
    l=noise(t,(-940,650),pos,.8,4)
    tex=mix(t,'MULTIPLY',(-650,500),.48,l,v)
    light=remap(t,(-421,460),tex,.1,.72,.71,1.18)
    plug(t,mix(t,'MULTIPLY',(-78,405),1,colour,light),p.inputs['Base Color'])
    if bump:relief(t,p,v,bump,.32)
    return m

def glaze(label,colour,rough=.115,metal=.7):
    m,t,p=get_mat(label,colour,rough,metal)
    pos=node(t,'NewGeometry',(-1100,90)).outputs['Position']
    v=noise(t,(-826,430),pos,.47,3,.5,.22)
    relief(t,p,v,.009,.6)
    plug(t,.3,p.inputs['Coat Weight']);plug(t,.098,p.inputs['Coat Roughness'])
    return m

def surface(m,glass=False):
    t=m.node_tree;p=t.nodes['Principled BSDF']
    p.location=(390,320);t.nodes['Material Output'].location=(815,290)
    vtx=p.inputs['Base Color'].links[0].from_socket
    vtx.node.location=(-1300,620)
    pos=node(t,'NewGeometry',(-1540,130)).outputs['Position']
    if glass:
        a=noise(t,(-980,60),pos,.29,3,.4,.2)
        tone=mix(t,'MULTIPLY',(-606,510),1,vtx,(.48,.44,.44,1))
        plug(t,tone,p.inputs['Base Color'])
        plug(t,.676,p.inputs['Metallic']);plug(t,.137,p.inputs['Roughness'])
        plug(t,.38,p.inputs['Coat Weight']);plug(t,.13,p.inputs['Coat Roughness'])
        relief(t,p,a,.009,.43)
    else:
        a=noise(t,(-1080,167),pos,.37,5,.66,.1)
        b=noise(t,(-1080,-255),pos,7.6,3,.66)
        v=remap(t,(-588,196),mix(t,'MULTIPLY',(-812,202),.48,a,b),.14,.67,.51,.98)
        c=mix(t,'MULTIPLY',(-295,463),1,vtx,v)
        plug(t,c,p.inputs['Base Color'])
        plug(t,.69,p.inputs['Roughness'])
        relief(t,p,b,.014,.37)

def ground(m,track=False):
    t=m.node_tree;p=t.nodes['Principled BSDF']
    p.location=(520,90);t.nodes['Material Output'].location=(1010,290)
    tex=p.inputs['Base Color'].links[0].from_socket
    tex.node.location=(-1800,860)
    pos=node(t,'NewGeometry',(-1840,120)).outputs['Position']
    a=noise(t,(-1320,40),pos,.12,7,.67,.2)
    b=noise(t,(-1320,-365),pos,6.4,3,.65,.24)
    aa=mix(t,'MULTIPLY',(-959,40),.51,a,b)
    ch=node(t,'SeparateColor',(-1280,640),tex)
    g=op(t,'SUBTRACT',(-1055,620),ch.outputs[1],ch.outputs[0])
    lawn=remap(t,(-800,633),g,.03,.15,0,1)
    grassnoise=remap(t,(-671,125),aa,.222,.59,.44,1.6)
    lawnbase=mix(t,'MULTIPLY',(-507,830),1,tex,(.40,.54,.31,1) if track else (.236,.39,.21,1))
    lawntex=mix(t,'MULTIPLY',(-277,773),1,lawnbase,grassnoise)
    roadnoise=remap(t,(-442,114),aa,.21,.575,.52,.78) if not track else remap(t,(-442,114),aa,.21,.575,.56,.97)
    road=mix(t,'MULTIPLY',(-193,390),1,tex,roadnoise)
    tone=mix(t,'MIX',(116,693),lawn,road,lawntex)
    plug(t,tone,p.inputs['Base Color'])
    relief(t,p,b,.063,.44)
    plug(t,.86,p.inputs['Roughness'])

class Batch:
    """Collect meshes using Blender axes. Map dimensions are in metres."""
    def __init__(self):
        self.v=[];self.f=[];self.mi=[];self.materials=[];self.indices={}
    def idx(self,m):
        if m not in self.indices:
            self.indices[m]=len(self.materials)
            self.materials.append(m)
        return self.indices[m]
    def face(self,vs,m):
        i=len(self.v)
        self.v.extend(vs)
        self.f.append(tuple(range(i,i+len(vs))));self.mi.append(self.idx(m))
    def box(self,c,whd,m,a=0):
        x,y,z=c;w,d,h=(j*.5 for j in whd);i=len(self.v)
        co,si=cos(a),sin(a)
        self.v.extend([(x+u*co-v*si,y+v*co+u*si,z+t) for t in (-h,h) for u,v in ((-w,-d),(w,-d),(w,d),(-w,d))])
        self.f.extend([tuple(i+k for k in f) for f in ((3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7))])
        self.mi.extend([self.idx(m)]*6)
    def B(self,x,d,z,w,l,h,m,a=0):
        self.box((x,-d,z),(w,l,h),m,-a)
    def span(self,u,v,r,m,r2=None,n=6,caps=False):
        u=Vector(u);v=Vector(v)
        if r2 is None:r2=r
        t=(v-u).normalized();right=t.orthogonal().normalized()
        up=t.cross(right)
        i=len(self.v)
        vec=[right*cos(j*tau/n)+up*sin(j*tau/n) for j in range(n)]
        self.v.extend(tuple(u+i*r) for i in vec)
        self.v.extend(tuple(v+i*r2) for i in vec)
        self.f.extend((i+j,i+(j+1)%n,i+n+(j+1)%n,i+n+j) for j in range(n))
        self.mi.extend([self.idx(m)]*n)
        if caps:
            self.f.append(tuple(range(i+n-1,i-1,-1)))
            self.f.append(tuple(range(i+n,i+2*n)))
            self.mi.extend([self.idx(m)]*2)
    def mesh(self,name):
        m=D.meshes.new(name)
        m.from_pydata(self.v,[],self.f)
        for mat in self.materials:m.materials.append(mat)
        m.polygons.foreach_set("material_index",np.asarray(self.mi,dtype=np.int32))
        m.update()
        return m
    def finish(self,name,c,bevel=0):
        obj=D.objects.new(name,self.mesh(name));c.objects.link(obj)
        if bevel:
            mod=obj.modifiers.new('倒角 · 高光','BEVEL')
            mod.width=bevel;mod.segments=2;mod.harden_normals=True
            mod.limit_method='ANGLE';mod.angle_limit=.64
        return obj

def instance(mesh,collection,name,point,scale=(1,1,1),angle=0):
    ob=D.objects.new(name,mesh)
    collection.objects.link(ob)
    ob.location=point;ob.scale=scale;ob.rotation_euler[2]=angle
    return ob

def import_campus():
    """Append the native, packed Blender collection. No GLB import is needed."""
    path=ROOT/'Site.blend'
    with D.libraries.load(str(path),link=False) as (source,target):
        target.collections=[n for n in source.collections if n.startswith('01 ')]
    if len(target.collections)!=1:raise ValueError('Missing campus base collection in Site.blend')
    base=target.collections[0]
    if base.get('hbut_base_version')!=1:raise ValueError('Unsupported campus base')
    S.collection.children.link(base)
    planting=next(o for o in base.objects if o.get('hbut_positions'))
    mesh=planting.data
    pts=np.empty(len(mesh.vertices)*3,dtype=np.float32)
    mesh.vertices.foreach_get("co",pts)
    pts=pts.reshape((-1,3))
    D.objects.remove(planting,do_unlink=True)
    D.meshes.remove(mesh)
    parts={o.get('id'):o for o in base.objects if o.get('id')}
    for key in ('lib','gate','track','square','t1','electric','walk','other','furniture'):
        if key not in parts:raise ValueError('Missing site object: '+key)
    bpy.context.view_layer.update()
    print('Native campus | planting positions',len(pts),flush=True)
    return parts,pts

def environment():
    w=D.worlds.new('武汉 · 初秋晴空')
    S.world=w
    if not w.node_tree:w.use_nodes=True
    t=w.node_tree
    bg=t.nodes['Background'];bg.location=(465,240)
    t.nodes['World Output'].location=(730,240)
    # Daylight for reflections and indirect illumination. Sun is separate.
    sky=node(t,'TexSky',(-721,358))
    sky.sky_type='SINGLE_SCATTERING';sky.sun_disc=False
    sky.sun_elevation=radians(31);sky.sun_rotation=radians(133);sky.air_density=1.05
    sky.aerosol_density=1.32;sky.ozone_density=1.17
    sky.name="天光";sky.label='天光 · 无太阳光斑'
    v=node(t,'TexCoord',(-1850,-50)).outputs['Generated']
    xyz=node(t,'SeparateXYZ',(-1640,20),v)
    hf=op(t,'ABSOLUTE',(-1420,20),xyz.outputs['Z'])
    height=op(t,'ADD',(-1210,-10),hf,.057)
    scale=op(t,'DIVIDE',(-998,-11),1,height)
    p=node(t,'VectorMath',(-735,-160),v)
    p.operation='SCALE';plug(t,scale,p.inputs['Scale'])
    cells=noise(t,(-532,-211),p.outputs['Vector'],.93,7,.595,.49)
    cloud=remap(t,(-282,-205),cells,.485,.658,0,.8)
    horizon=remap(t,(-519,133),hf,.01,.21,.17,1)
    clouds=op(t,'MULTIPLY',(-38,-8),cloud,horizon)
    light=mix(t,'MIX',(166,233),clouds,sky.outputs[0],(3.12,3.19,3.33,1))
    plug(t,light,bg.inputs['Color'])
    bg.inputs[1].default_value=.42
    sun=D.lights.new('阳光 · 西侧','SUN')
    sun.energy=5.7;sun.angle=radians(1.65);sun.color=(1,.798,.566)
    ob=D.objects.new('太阳 · 暖色侧光',sun)
    ob.rotation_euler=Vector((.735,.52,-.60)).to_track_quat('-Z','Y').to_euler()
    ob.location=(-58,-148,98)
    S.collection.objects.link(ob)
    return ob

def render_setup():
    S.render.engine='CYCLES'
    cy=S.cycles
    cy.device='CPU'
    cy.samples=24
    cy.use_adaptive_sampling=True;cy.adaptive_threshold=.032
    cy.adaptive_min_samples=5;cy.use_denoising=True
    cy.denoiser='OPENIMAGEDENOISE'
    cy.max_bounces=4;cy.diffuse_bounces=2;cy.glossy_bounces=2
    cy.transmission_bounces=2;cy.transparent_max_bounces=5
    cy.sample_clamp_indirect=3.5;cy.blur_glossy=.45
    S.render.resolution_percentage=100;S.render.resolution_x=2560;S.render.resolution_y=1440
    S.render.film_transparent=False;S.render.image_settings.file_format='PNG'
    S.render.image_settings.color_mode='RGB';S.render.image_settings.color_depth='8'
    S.render.image_settings.compression=25
    S.render.threads_mode='FIXED';S.render.threads=12
    S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast'
    S.view_settings.exposure=-.17
    S.render.filepath='//../renders/'
    S.render.use_file_extension=True
    S.render.use_persistent_data=False
    S.render.fps=25
    bpy.context.preferences.filepaths.save_version=0
    S.unit_settings.system='METRIC'

