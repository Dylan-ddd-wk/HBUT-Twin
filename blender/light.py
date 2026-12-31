"""Daylight rig and distance-based aerial perspective, for Blender 5.x."""
from studio import *

def daylight(sun):
    w=S.world
    t=w.node_tree
    t.nodes.clear()
    env=node(t,'TexEnvironment',(-800,420))
    env.image=D.images.load(str(ROOT/'textures/kloofendal_48d_partly_cloudy_puresky_4k.hdr'),check_existing=True)
    env.image.pack()
    env.label='Kloofendal 48d · Poly Haven'
    v=node(t,'TexCoord',(-1950,470)).outputs['Generated']
    mp=node(t,'Mapping',(-1590,480),Vector=v,Rotation=(0,0,radians(111)))
    mp.name='天空旋转'
    # Move more of the photographed clouds into the narrow architectural frame.
    world=node(t,'VectorMath',(-1190,420),mp.outputs[0],(0,0,.084))
    world.operation='ADD'
    plug(t,world.outputs[0],env.inputs[0])
    cap=node(t,'VectorMath',(-455,420),env.outputs[0],(3.25,3.25,3.25))
    cap.operation='MINIMUM'
    light=node(t,'HueSaturation',(-208,460),Color=cap.outputs[0],Saturation=1.2,Value=1.0)
    light.name='天光饱和度'
    bg=node(t,'Background',(75,440),Color=light.outputs[0],Strength=1.03)
    bg.name='天光强度'
    end=node(t,'OutputWorld',(365,444),bg.outputs[0])
    sun.data.energy=6.25;sun.data.angle=radians(1.22);sun.data.color=(1,.77,.53)
    sun.rotation_euler=Vector((.778,.51,-.54)).to_track_quat('-Z','Y').to_euler()
    S.view_settings.exposure=-.22
    S.world.mist_settings.start=57
    S.world.mist_settings.depth=5300
    S.world.mist_settings.falloff='QUADRATIC'
    S.view_layers[0].use_pass_mist=True
    t=D.node_groups.new('空气透视与高光 · 合成','CompositorNodeTree')
    if hasattr(S,'compositor_node_group'): S.compositor_node_group=t
    else:S.compositing_node_group=t
    t.interface.new_socket(name='Image',in_out='OUTPUT',socket_type='NodeSocketColor')
    render=t.nodes.new('CompositorNodeRLayers')
    render.location=(-800,400)
    render.scene=S
    # The sky comes with its own atmospheric perspective. Cap mist on distant rays.
    blend=node(t,'Mix',(-128,400));blend.data_type='RGBA'
    plug(t,render.outputs['Image'],blend.inputs[6])
    mist=render.outputs['Mist']
    haze=remap(t,(-513,80),mist,.00044,.27,0,.62)
    haze.node.name='远景衰减'
    sky=remap(t,(-505,-251),mist,.41,.999,1,0)
    plug(t,op(t,'MULTIPLY',(-285,-113),haze,sky),blend.inputs[0])
    blend.inputs[7].default_value=(.59,.69,.82,1)
    end=t.nodes.new('NodeGroupOutput');end.location=(612,414)
    plug(t,blend.outputs[2],end.inputs[0])

