"""Rebuild the editable campus from Site.blend. Use with Blender in background."""
from pathlib import Path
import sys,bpy
sys.path.insert(0,str(Path(__file__).resolve().parent))
bpy.ops.wm.read_factory_settings(use_empty=True)
from studio import *

args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
dest=next((Path(a).resolve() for a in args if not a.startswith('--')),ROOT/'HBUT.blend')
dest.parent.mkdir(parents=True,exist_ok=True)
render_setup()
parts,pts=import_campus()
sun=environment()
from light import daylight
daylight(sun)
if '--base' not in args:
    from botany import forest
    forest(pts)
if '--base' not in args:
    from architecture import refine
    refine(parts)
    from waterside import build
    build()

c=col('00  机位  |  时间轴跳转')
shots=[
    ('library','图书馆 · 午后', (52,-162,11.7),(0,-37,13.4),34,.032),
    ('axis','校训石 · 中轴', (0,-197.6,3.35),(0,-43,9.56),39,.001),
    ('gate','东门 · 校名', (-4,-650,2.28),(-2,-610,4.7),30,.021),
    ('first','教一楼 · 晨曦路', (-3,-527,2.4),(0,-437,8.6),43,.015),
    ('electric','电气楼 · 北翼', (23,-514,3.12),(58,-466,9.26),28.5,.029),
    ('river','巡司河 · 滨水', (-309,-421,3.15),(-239,-406,4.19),37,.006),
    ('field','中区操场 · 俯览', (260,-458,197),(129,-289,8),26,.0),
    ('aerial','武昌南湖 · 校园鸟瞰',(-325,-789,470),(6,-168,11),35,.0),
]
S.frame_start=1;S.frame_end=len(shots)*25
for i,(code,name,eye,at,lens,shift) in enumerate(shots):
    data=D.cameras.new(name);data.lens=lens;data.clip_start=.14;data.clip_end=6500
    data.shift_y=shift;data.display_size=1.7
    cam=D.objects.new(f'{i+1:02d}  {name}',data)
    c.objects.link(cam)
    cam.location=eye;cam.rotation_euler=(Vector(at)-Vector(eye)).to_track_quat('-Z','Y').to_euler()
    cam['shot']=code;cam['target']=list(at)
    mark=S.timeline_markers.new(code,frame=1+i*25);mark.camera=cam
    if not i:S.camera=cam
S.frame_set(1)
from panoramas import cameras
cameras()
if '--base' not in args:
    from twilight import install
    install()
    from director import add_sequence
    add_sequence(S)
for area in bpy.context.screen.areas:
    if area.type=='VIEW_3D':
        v=area.spaces.active
        v.region_3d.view_perspective='CAMERA';v.region_3d.view_camera_zoom=13
        v.overlay.show_overlays=False;v.clip_end=6500;v.shading.color_type='MATERIAL'
        v.shading.show_cavity=True
S['说明']='湖北工业大学场景示意 · 按时间轴相机标记选择机位 · 渲染使用 Cycles。非测绘模型。'
S['数据']='© OpenStreetMap contributors, ODbL https://www.openstreetmap.org/copyright'
for img in D.images:
    if img.source=='FILE' and img.has_data and not img.packed_file:img.pack()
    if img.packed_file:img.filepath_raw='//textures/'+img.name+('' if Path(img.name).suffix in ['.hdr','.jpg','.png'] else '.png')
print("Saving studio",len(S.objects),len(D.materials),flush=True)
bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True,relative_remap=False)
