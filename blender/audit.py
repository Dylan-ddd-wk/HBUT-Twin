"""Read-only check for a portable studio .blend. Run after reopening, not during creation."""
from pathlib import Path
import bpy,json,sys
S=bpy.context.scene
images=[im for im in bpy.data.images if im.source=='FILE']
packed=[im for im in images if im.packed_file]
missing=[i.name for i in images if not i.packed_file and (not i.filepath or not Path(bpy.path.abspath(i.filepath)).is_file())]
detail={}
for c in bpy.data.collections:
    if c.name[:2] not in ('05','06','07','08','09','10','12'):continue
    names=set()
    for o in c.objects:
        if o.type!='MESH' or o.hide_render or o.data.name in names:continue
        names.add(o.data.name)
        detail[o.name]={'triangles':len(o.data.loop_triangles),'verts':len(o.data.vertices),'mats':len(o.data.materials)}
summary={'version':bpy.app.version_string,'engine':S.render.engine,'objects':len(S.objects),
         'materials':len(bpy.data.materials),'images':len(images),'packed':len(packed),'missing':missing,
         'markers':{m.name:m.frame for m in S.timeline_markers if m.camera and not m.name.startswith('dusk-')},
         'evening':{m.name.removeprefix('dusk-'):m.frame for m in S.timeline_markers if m.camera and m.name.startswith('dusk-')},
         'panoramas':[o['panorama'] for o in S.objects if 'panorama' in o]}
print(json.dumps(summary,ensure_ascii=False),flush=True)
print(' | '.join(f"{k} {v['triangles']:,}" for k,v in detail.items())[:1800])
assert S.render.engine=='CYCLES' and not missing and len(summary['markers'])==8
assert set(summary['markers'])==set(summary['panoramas'])
if S.get('lighting_cut'):
    assert summary['evening']=={k:v+200 for k,v in summary['markers'].items()}
    sun=next(o for o in S.objects if o.type=='LIGHT' and o.data.type=='SUN')
    for name,frame in summary['markers'].items():
        S.frame_set(frame)
        assert sun.data.energy>5.9 and S.camera['shot']==name
        S.frame_set(frame+200)
        assert sun.data.energy<.6 and S.camera['shot']==name
    S.frame_set(1)
assert len(packed)==len(images) and len(packed)>=6, 'Unpacked dependencies'
assert not [f for f in bpy.data.fonts if f.filepath!='<builtin>' and f.users>0 and not f.packed_file]
assert not bpy.data.libraries, 'External .blend links present'
for obj in S.objects:
    if 'panorama' in obj:
        assert obj.data.type=='PANO' and obj.data.panorama_type=='EQUIRECTANGULAR'
        assert abs(obj.rotation_euler.x-1.5707963)<.0001
films=[sc for sc in bpy.data.scenes if sc.get('hbut_film')]
if films:
    sys.path.insert(0,str(Path(__file__).resolve().parent))
    from director import test_sequence
    assert len(films)==1
    film=films[0]
    bpy.context.window.scene=film
    test_sequence(film)
    r=film.render
    assert r.engine=='CYCLES' and (r.resolution_x,r.resolution_y,r.fps)==(1920,1080,25)
    summary['sequence']={'fps':r.fps,'start':film.frame_start,'end':film.frame_end,
                         'camera':film.camera.name,'cuts':{m.name:m.frame for m in film.timeline_markers}}
    bpy.context.window.scene=S
    S.frame_set(1)
if '--' in sys.argv:
    dest=Path(sys.argv[-1]).resolve()
    dest.parent.mkdir(exist_ok=True,parents=True)
    dest.write_text(json.dumps({**summary,'details':detail},ensure_ascii=False,indent=2),'utf8')
print('Portable studio verified',flush=True)

