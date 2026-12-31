"""Add a second, editable camera sequence. All geometry and lighting are shared.
Blender 5.3, no playback dependencies, scripted drivers or render handlers.
blender -b my-stills.blend -P blender/director.py -- my-film.blend
"""
from pathlib import Path
import bpy,sys
from mathutils import Vector

# Camera path and focus point are quadratic Bézier curves in world metres.
# The tilt of the film back is independent of the camera tilt.
TAKES=[
    ('aerial','南湖 · 校园鸟瞰',35,0,
     [(-379,-817,488),(-331,-789,465),(-281,-765,443)],
     [(-15,-182,9),(6,-169,11),(19,-154,14)]),
    ('gate','东门 · 初见',29,.021,
     [(-4.1,-651.6,2.29),(-3.55,-648.22,2.73),(-2.05,-643.3,3.71)],
     [(-2,-610,4.44),(-2,-610,4.83),(-2,-610,5.2)]),
    ('first','教一楼 · 晨曦路',41,.014,
     [(-5.25,-535.3,2.98),(-3.1,-527,2.7),(-1.1,-517.4,2.65)],
     [(-.36,-437,9.2),(0,-437,8.6),(.3,-437,8.1)]),
    ('electric','电气楼 · 北翼',26.3,.031,
     [(22.5,-514.36,2.77),(23.1,-511.7,3.11),(24.6,-508.8,3.55)],
     [(57,-465.5,9.57),(58,-465,9.84),(59,-464.5,10.02)]),
    ('axis','广场 · 校训石',39,.001,
     [(-1.2,-199.46,3.16),(0,-198.6,3.23),(1.2,-197.8,3.34)],
     [(-.4,-43,8.07),(0,-43,8.76),(.26,-43,9.4)]),
    ('field','中区操场 · 华灯初上',26,0,
     [(277,-437,186),(257,-453,194),(231,-471,206)],
     [(127,-296,8),(129,-289,8),(131,-284,9)]),
    ('river','巡司河 · 柳岸',37,.006,
     [(-313,-423.4,2.47),(-309,-421,3.12),(-303.4,-420.2,3.8)],
     [(-244,-406,4.08),(-239,-406,4.19),(-237,-405,4.47)]),
    ('library','图书馆 · 晚自习',34,.032,
     [(63,-164,10.22),(52,-162,12.0),(39,-160,14.85)],
     [(3,-37,13.36),(0,-37,13.4),(-2,-37,13.67)])
]
LENGTH=75

def interp(points,u):
    a,b,c=map(Vector,points)
    return (1-u)**2*a+2*u*(1-u)*b+u*u*c

def curves(action):
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                yield from bag.fcurves

def timing():
    # The default studio uses integral key poses at 200 and 201. Move the cut
    # a fraction of a frame so both timelines have an abrupt lighting switch.
    changed=0
    for act in bpy.data.actions:
        for fc in curves(act):
            keys=fc.keyframe_points
            if len(keys)!=2 or keys[0].co[0]!=200 or keys[1].co[0]!=201: continue
            keys[1].co_ui=(200.46,keys[1].co[1])
            fc.update()
            changed+=1
    return changed

def add_sequence(studio):
    if not studio.get('lighting_cut'):raise ValueError('First install the twilight rig.')
    if any(s.get('hbut_film') for s in bpy.data.scenes):raise ValueError('Film already exists')
    studio.name='01  校园  |  定帧与全景'
    studio.frame_set(1)
    print('Retimed lighting curves',timing(),flush=True)
    movie=studio.copy()
    movie.name='02  漫游  |  24 秒'
    movie['hbut_film']=True
    movie['说明']='25 帧/秒 · 8 组移动镜头。第 376 帧切到暮色。相机曲线与构图可独立调整，建筑和灯光共享。'
    movie.frame_start=1;movie.frame_end=LENGTH*len(TAKES)
    movie['lighting_cut']=376
    for m in list(movie.timeline_markers):movie.timeline_markers.remove(m)
    r=movie.render
    r.fps=25;r.fps_base=1.0;r.frame_map_old=8;r.frame_map_new=15
    r.resolution_x=1920;r.resolution_y=1080;r.resolution_percentage=100
    r.filepath='//../artifacts/sequence/';r.use_persistent_data=True
    r.use_border=False;r.threads_mode='FIXED';r.threads=10
    movie.cycles.samples=12
    movie.cycles.adaptive_min_samples=4;movie.cycles.adaptive_threshold=.045
    movie.cycles.use_animated_seed=False
    post=next((k for k in ('compositing_node_tree','compositor_node_group') if hasattr(movie,k)),'compositing_node_group')
    source=getattr(studio,post)
    if source:
        graph=source.copy();setattr(movie,post,graph)
        graph.name='漫游 · 空气透视'
        for n in graph.nodes:
            if n.bl_idname=='CompositorNodeRLayers':n.scene=movie
    collection=bpy.data.collections.new('14  运动相机  |  25 fps')
    movie.collection.children.link(collection)
    # Camera markers switch on integer local frames, so under time remapping
    # they cannot represent every edit. Animate one camera, with exact cuts.
    data=bpy.data.cameras.new('漫游 · 变焦镜头')
    data.display_size=1.8;data.clip_start=.14;data.clip_end=6500
    cam=bpy.data.objects.new('漫游 · 主摄影机',data)
    collection.objects.link(cam);movie.camera=cam
    for i,(id,title,lens,shift,path,target) in enumerate(TAKES):
        first=i*LENGTH+1;end=first+LENGTH-1
        data.lens=lens;data.shift_y=shift
        for key in ('lens','shift_y'):
            data.keyframe_insert(data_path=key,frame=(first-.48)*8/15)
        previous=None
        for step in range(9):
            t=step/8
            u=t*(.68+.32*t*(3-2*t))
            at=interp(target,u)
            cam.location=interp(path,u)
            orient=(at-cam.location).to_track_quat('-Z','Y')
            cam.rotation_euler=orient.to_euler('XYZ',previous) if previous else orient.to_euler('XYZ')
            previous=cam.rotation_euler.copy()
            frame=(first+t*(LENGTH-1))*8/15
            for key in ('location','rotation_euler'):
                cam.keyframe_insert(data_path=key,frame=frame)
        movie.timeline_markers.new(f'{i+1:02d} {id}  {title}',frame=first)
    for fc in curves(data.animation_data.action):
        if fc.data_path not in ('lens','shift_y'):continue
        for key in fc.keyframe_points:key.interpolation='CONSTANT'
        fc.update()
    for fc in curves(cam.animation_data.action):
        if fc.data_path not in ('location','rotation_euler'):continue
        for j,k in enumerate(fc.keyframe_points):
            k.interpolation='CONSTANT' if j%9==8 else 'BEZIER'
            k.handle_left_type=k.handle_right_type='VECTOR' if j%9 in (0,8) else 'AUTO_CLAMPED'
        fc.update()
    data.animation_data.action.update_tag()
    cam.animation_data.action.update_tag()
    movie.frame_set(1);studio.frame_set(1)
    if bpy.context.window:bpy.context.window.scene=studio
    return movie

def test_sequence(s):
    sun=next(o for o in s.objects if o.type=='LIGHT' and o.data.type=='SUN')
    assert len(s.timeline_markers)==len(TAKES) and s.frame_end==LENGTH*len(TAKES)
    for i,(id,_,lens,shift,pts,focus) in enumerate(TAKES):
        first=i*LENGTH+1;last=first+LENGTH-1
        for f in [first,(first+last)//2,last]:
            s.frame_set(f)
            c=s.camera
            expect=interp(pts,(f-first)/(LENGTH-1))
            assert abs(c.data.lens-lens)<.0001 and abs(c.data.shift_y-shift)<.0001,(f,c.data.lens,lens)
            assert (c.location-expect).length<.025,(f,c.name,c.location,expect)
            assert abs(sun.data.energy-(6.25 if f<376 else .48))<.004,(f,sun.data.energy)
            forward=c.rotation_euler.to_quaternion()@Vector((0,0,-1))
            dest=interp(focus,(f-first)/(LENGTH-1))
            assert forward.angle(dest-c.location)<.001, (f,c.name)
    print('Camera and light checks passed for 24 endpoints and midpoints',flush=True)
    s.frame_set(1)

if __name__=='__main__':
    studio=bpy.context.scene
    dest=Path(sys.argv[-1]).resolve()
    if '--' not in sys.argv or dest.suffix.lower()!='.blend':raise ValueError('Supply the output .blend after --')
    scene=add_sequence(studio)
    bpy.context.window.scene=scene
    test_sequence(scene)
    bpy.context.window.scene=studio
    studio.frame_set(1)
    bpy.context.preferences.filepaths.save_version=0
    dest.parent.mkdir(exist_ok=True,parents=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True,relative_remap=False)
