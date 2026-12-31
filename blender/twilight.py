"""One editable Blender studio with a daylight pass and an evening pass.
Switch between the two via camera markers on the timeline. There are no render
handlers, drivers, external lights, or embedded Python required for playback.
"""
from pathlib import Path
import sys,bpy,json
sys.path.insert(0,str(Path(__file__).resolve().parent))
from studio import *

def switch(prop,key,evening):
    # One-frame lighting change at the cut. No interpolation over daytime shots.
    prop.keyframe_insert(data_path=key,frame=200)
    setattr(prop,key,evening)
    prop.keyframe_insert(data_path=key,frame=201)

def lamp(c,title,x,d,z,power,kelvin,radius=.54,aim=None,shape=None):
    data=D.lights.new(title,'AREA' if aim else 'POINT')
    data.color=rgb(kelvin)[:3]
    if aim:
        if shape:
            data.shape='RECTANGLE'
            data.size=shape[0];data.size_y=shape[1]
        else:
            data.shape='DISK';data.size=radius
        data.spread=radians(121)
    else:data.shadow_soft_size=radius
    ob=D.objects.new(title,data)
    c.objects.link(ob)
    ob.location=(x,-d,z)
    if aim:
        target=Vector((aim[0],-aim[1],aim[2]))
        ob.rotation_euler=(target-ob.location).to_track_quat('-Z','Y').to_euler()
    data.energy=0
    switch(data,'energy',power)
    return ob

def dusk_sky():
    sun=next(o for o in S.objects if o.type=='LIGHT' and o.data.type=='SUN')
    switch(sun.data,'energy',.48)
    switch(sun.data,'color',(1.,.512,.318))
    switch(sun.data,'angle',radians(6.5))
    switch(sun,'rotation_euler',Vector((.74,.36,-.15)).to_track_quat('-Z','Y').to_euler())
    t=S.world.node_tree
    bg=t.nodes['天光强度']
    lit=bg.inputs[0].links[0].from_socket
    v=node(t,'TexCoord',(-1550,-200)).outputs['Generated']
    z=node(t,'SeparateXYZ',(-1290,-200),v).outputs['Z']
    tone=remap(t,(-1010,-200),z,-.055,.436,0,1)
    blue=ramp(t,(-722,-241),tone,[(0.,(.68,.39,.39,1)),(.18,(.50,.54,.94,1)),
                                 (.53,(.24,.455,1.,1)),(1.,(.19,.32,.81,1))])
    tint=mix(t,'MULTIPLY',(-347,-100),1,lit,blue)
    tint=mix(t,'ADD',(-145,-380),1,tint,(.061,.111,.24,1))
    blend=mix(t,'MIX',(70,18),0,lit,tint)
    blend.node.label='傍晚天空色温'
    switch(blend.node.inputs[0],'default_value',1.)
    bg.location=(380,346)
    next(n for n in t.nodes if n.type=='OUTPUT_WORLD').location=(676,346)
    plug(t,blend,bg.inputs[0])
    switch(bg.inputs[1],'default_value',.477)
    post=getattr(S,'compositor_node_group',None) or getattr(S,'compositing_node_group',None)
    if post:
        for n in post.nodes:
            if n.bl_idname=='ShaderNodeMix' and n.data_type=='RGBA':
                switch(n.inputs[7],'default_value',(.084,.116,.195,1))

def glow(m,colour,strength):
    p=m.node_tree.nodes.get('Principled BSDF')
    if not p:return
    if colour:p.inputs['Emission Color'].default_value=rgb(colour)
    switch(p.inputs['Emission Strength'],'default_value',strength)

def study_rooms(m):
    t=m.node_tree
    p=t.nodes.get('Principled BSDF')
    if not p:return
    tint=m.name.startswith('镀膜玻璃')
    origin=node(t,'NewGeometry',(-1918,-830)).outputs['Position']
    xyz=node(t,'VectorMath',(-1719,-830),origin,(.21156,.241,.24252 if tint else .2381))
    xyz.operation='MULTIPLY'
    offset=node(t,'VectorMath',(-1490,-830),xyz.outputs[0],(.273,.153,.4406 if tint else .041))
    offset.operation='ADD'
    grid=offset.outputs[0]
    if tint:
        # Teaching blocks have different floor pitches from the library.
        d=node(t,'SeparateXYZ',(-1993,-1740),origin).outputs['Y']
        wing=op(t,'LESS_THAN',(-1727,-1619),d,-368.)
        lesson=node(t,'VectorMath',(-1703,-1158),origin,(.21156,.24038,.234192))
        lesson.operation='MULTIPLY'
        room=node(t,'VectorMath',(-1517,-1159),lesson.outputs[0],(.273,.142,.025))
        room.operation='ADD'
        # Use a linear interpolation on vectors. The coordinates can be negative.
        diff=node(t,'VectorMath',(-1418,-1861),room.outputs[0],grid);diff.operation='SUBTRACT'
        scaled=node(t,'VectorMath',(-1263,-1713),diff.outputs[0]);scaled.operation='SCALE'
        plug(t,wing,scaled.inputs['Scale'])
        g=node(t,'VectorMath',(-1332,-998),grid,scaled.outputs[0]);g.operation='ADD';grid=g.outputs[0]
    cell=node(t,'VectorMath',(-1255,-830),grid);cell.operation='FLOOR'
    v=node(t,'TexWhiteNoise',(-1044,-885),Vector=cell.outputs[0])
    v.noise_dimensions='3D'
    rooms=ramp(t,(-827,-1010),v.outputs['Value'],[
        (0,'000000'),(.287 if tint else .45,'5c5153'),(.497,'a58569'),(.576,'fac388'),(.722,'eda25b'),(.794,'f5d5aa'),(.922,'c2dcff')],'CONSTANT')
    rooms.node.label='教室 · 冷暖灯色'
    # Gentle subdivisions in the glazing stand in for the interior blinds.
    sz=node(t,'SeparateXYZ',(-1441,-1268),origin)
    z=sz.outputs['Z']
    edge=op(t,'SINE',(-1136,-1351),op(t,'MULTIPLY',(-1254,-1453),z,47.1))
    shade=remap(t,(-805,-1435),edge,-1,1,.69,1.03)
    floor=op(t,'FRACT',(-1120,-1624),node(t,'SeparateXYZ',(-1350,-1683),grid).outputs['Z'])
    depth=remap(t,(-880,-1648),floor,.23,.91,.23,1.29)
    shade=op(t,'MULTIPLY',(-612,-1362),shade,depth)
    color=mix(t,'MULTIPLY',(-328,-976),1,rooms,shade)
    # The recessed central curtain has its own dark, double-height atrium.
    x=op(t,'ABSOLUTE',(-1067,-1882),sz.outputs['X'])
    front=op(t,'LESS_THAN',(-811,-1886),x,10.16)
    dist=op(t,'ABSOLUTE',(-1067,-2066),op(t,'ADD',(-1288,-2066),sz.outputs['Y'],43.52))
    close=op(t,'LESS_THAN',(-791,-2066),dist,1.028)
    center=op(t,'MULTIPLY',(-603,-1842),front,close)
    color=mix(t,'MIX',(-110,-1110),center,color,(.007,.036,.069,1))
    plug(t,color,p.inputs['Emission Color'])
    switch(p.inputs['Emission Strength'],'default_value',.96 if tint else .774)
    if hasattr(m.cycles,'emission_sampling'):m.cycles.emission_sampling='NONE'

def install():
    if S.get('lighting_cut'):raise ValueError('Evening rig already installed')
    S.frame_set(1)
    c=col('13  蓝调时刻  |  室内、庭院与桥灯')
    dusk_sky()
    for m in list(D.materials):
        if m.name.startswith(('幕墙与窗玻璃','镀膜玻璃')):study_rooms(m)
        if m.name=='暖光灯管':glow(m,None,14.5)
        if m.name=='铭文 · 朱砂':
            t=m.node_tree;p=t.nodes['Principled BSDF']
            geo=node(t,'NewGeometry',(-1204,-265))
            z=node(t,'SeparateXYZ',(-962,-264),geo.outputs['Position']).outputs['Z']
            sign=op(t,'GREATER_THAN',(-757,-275),z,7.8)
            fac=node(t,'Value',(-756,-538)).outputs[0];fac.default_value=0
            switch(fac,'default_value',1.)
            fac=op(t,'MULTIPLY',(-533,-262),sign,fac)
            plug(t,mix(t,'MIX',(-342,-253),fac,'9c1608','ff370b'),p.inputs['Emission Color'])
            glow(m,None,.92)
        if m.name=='匾额 · 铜金':glow(m,None,2.11)
    gold='ffbf7c';ivory='ffe7bf';silk='ffe1a9';cool='dce8ff'
    # Portal lighting and canopy, directed away from the camera.
    lamp(c,'东门 · 门额',-2,616.9,7.65,267,gold,aim=(-2,611,8.84),shape=(14.8,1.85))
    for s in [-1,1]:
        for dx in [8.74,14.88]:
            x=-2+s*dx
            lamp(c,'东门 · 洗墙',x,613.33,.31,142,ivory,.39,(x,611,5.91))
        lamp(c,'东门 · 树丛',s*19,611,.7,109,silk,.23,(s*19,606.3,4.11))
        lamp(c,'图书馆 · 入口',s*4.8,54,7.35,570,ivory,aim=(s*4.8,55,2.98),shape=(6.,3.))
        lamp(c,'图书馆 · 台阶',s*10,60,.8,107,gold,.65,(s*10,57,4.54))
        lamp(c,'图书馆 · 草坪',s*29.58,64,.36,184,ivory,.33,(s*32,59,3.62))
        lamp(c,'校训石 · 草地投光',s*2.76,181.34,.41,48,silk,aim=(s*2.57,177,1.55),shape=(4.2,.51))
        lamp(c,'门楼 · 柱顶',-2+s*11.45,615.49,7.07,153,gold,aim=(-2+s*11.51,611,7.6),shape=(3.8,1.15))
        for j in range(4):
            lamp(c,'广场灯',s*8.18,89+33.43*j,3.33,141,ivory,.38)
        for d in [468,496,525,553]:
            lamp(c,'晨曦路',-1+s*11.53,d,5.02,254,ivory,.42)
        for d in [452,514,536]:
            lamp(c,'行道树投光',s*17,d,.36,141,'fce399',.43,(s*16,d+1,5.06))
        for d in (340,380,410):
            lamp(c,'梧桐大道',s*8.6,d,5.42,126,ivory,.52)
    for i in range(-2,3):
        lamp(c,'南李路',20*i,650+.19*20*i,5.86,166,silk,.61)
    lamp(c,'教一 · 题字',0,458.6,9.25,415,gold,aim=(0,452,14),shape=(13.,1.5))
    lamp(c,'教一 · 通道',0,442,6.45,817,ivory,aim=(0,442,0),shape=(9.,18.))
    lamp(c,'电气楼 · 入口',69,492.5,3.54,459,ivory,aim=(69,487.6,2.67),shape=(5.,2.))
    lamp(c,'电气楼 · 立面',69,495,11.25,626,ivory,aim=(69,487,15),shape=(12.,2.))
    for x in (27.55,36.49,45.21):lamp(c,'电气楼 · 花园',x,498.86,3.33,124,ivory,.34)
    for d in (450,463,476,487):
        lamp(c,'电气楼 · 绿篱下照',57.8,d,.85,41,gold,.62,(59.4,d,4.99))
    for i in range(6):
        a=i*pi/3
        lamp(c,'滨河 · 檐下',-255+cos(a)*2.6,393-sin(a)*2.6,4.29,83,gold,.3)
    lamp(c,'滨河 · 亭中',-255,393,3.72,363,ivory,.57)
    for j in range(6):
        x=-270+5.69*j
        lamp(c,'栈道 · 栏杆灯',x,404.27+.258*(x+270),1.72,19,gold,.133).visible_glossy=False
    for i in range(11):
        x=-317+11.12*i;d=386.5+.253*(x+317)
        lamp(c,'柳岸 · 步道',x,d,3.5,107,ivory,.45).visible_glossy=False
    for x,d in [(-295.,394.5),(-283,398.4),(-235,410.5),(-220,414.),(-202.,418.),(-187.,420.)]:
        lamp(c,'水岸 · 树冠',x,d,.46,86,'ffe399',1.,(x,d-.41,6.5))
    # Night-only lens meshes sit exactly over the bridge/stadium fixtures.
    mat,t,p=get_mat('灯罩 · 琥珀光','ffe1a1')
    p.inputs['Emission Color'].default_value=rgb('ffda91');p.inputs['Emission Strength'].default_value=8.2
    lenses=Batch()
    for j in range(6):
        x=-270+5.69*j;y=-404.27-.258*(x+270)
        lenses.span((x,y,1.407),(x,y,1.65),.102,mat,n=10,caps=True)
    for j in range(6):
        a=j*pi/3
        x=-255+cos(a)*2.65;y=-393+sin(a)*2.65
        lenses.span((x,y,4.1),(x,y,4.48),.105,mat,n=12,caps=True)
    for s in (-1,1):
        for h in [6.65,31.28]:lenses.B(24.66*s,50.63,h,29.39,.052,.038,mat)
        for h in [3.54,1.54]:lenses.B(24.13*s,60.7-h*2.,h,6.73,.054,.037,mat)
    site=json.loads((ROOT.parent/'src'/'site.json').read_text('utf8'))
    for road in site['roads']:
        if road['kind']!='bridge':continue
        a,b=road['p'][0],road['p'][-1]
        angle=atan2(a[0]-b[0],b[1]-a[1])
        for j in range(3):
            for s in [-1,1]:
                t=(j+.5)/3;r=road['w']*.34*s
                x=a[0]*(1-t)+t*b[0]+cos(angle)*r
                d=a[1]*(1-t)+t*b[1]+sin(angle)*r
                lamp(c,road['name'],x-.63*s,d,6.23,319,silk,.4)
                lenses.span((x,-d,6.37),(x,-d,6.86),.27,mat,n=10,caps=True)
    placed=[]
    for road in site['roads']:
        if road['kind'] not in ('street','promenade','plaza'):continue
        for a,b in zip(road['p'],road['p'][1:]):
            dx=b[0]-a[0];dd=b[1]-a[1];span=math.hypot(dx,dd)
            if span<8:continue
            n=max(1,round(span/30))
            for i in range(n):
                t=(i+.5)/n
                side=1 if i%2 else -1
                x=a[0]+t*dx-dd/span*side*road['w']*.315
                d=a[1]+t*dd+dx/span*side*road['w']*.315
                if abs(x)<31 and d>442:continue
                if any((x-X)**2+(d-D)**2<21**2 for X,D in placed):continue
                placed.append((x,d))
                light=lamp(c,'街道 · 琥珀光',x,d,6.09,497,'ffdaac',1.09,(x,d,0))
                light.data.spread=radians(145)
    for a,b in [(57,246),(221,246),(57,343),(221,343)]:
        lamp(c,'中区操场 · 泛光',a,b,21.18,14381,cool,aim=(a*.35+139*.65,b*.45+295*.55,0),shape=(3.7,2.))
        for j in range(-2,3):
            lenses.B(a+.71*j,b+.614,21.43,.49,.11,1.83,mat)
    ob=lenses.finish('桥梁及球场 · 夜间灯罩',c)
    ob.hide_render=True;switch(ob,'hide_render',False)
    ob.hide_viewport=True;switch(ob,'hide_viewport',False)
    for marker in list(S.timeline_markers):
        m=S.timeline_markers.new('dusk-'+marker.name,frame=marker.frame+200)
        m.camera=marker.camera
    S.frame_end=400
    S['lighting_cut']=201
    S['说明']='湖北工业大学校园示意。时间轴 1–200 为日景，201–400 为蓝调时刻。数字与灯光均为演示。按时间轴相机标记切换机位。'
    S.frame_set(1)
    print('Twilight ready',len(c.objects),'lights and fixtures',flush=True)

if __name__=='__main__':
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    dest=Path(args[0]).resolve() if args else ROOT.parent/'artifacts'/'HBUT-Lights.blend'
    install()
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True,relative_remap=False)

