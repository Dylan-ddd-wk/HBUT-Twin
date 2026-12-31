"""Cycles impostors for the live map. Eight plant forms, four viewing elevations.
All variants are generated with the same Blender geometry as the main studio.
"""
import bpy,sys,os,time,subprocess,shutil
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
bpy.ops.wm.read_factory_settings(use_empty=True)
from studio import *
import botany,waterside

args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
width=int(args[0]) if args else 512
spp=int(args[1]) if len(args)>1 else 14
art=ROOT.parent/'artifacts'/f'plants-{width}-{spp}'
art.mkdir(exist_ok=True,parents=True)
media=ROOT.parent/'media'
media.mkdir(exist_ok=True)
ff=os.getenv('FFMPEG_PATH') or shutil.which('ffmpeg')
assert ff,'Set FFMPEG_PATH to the ffmpeg executable'
render_setup()
sun=environment()
S.world.node_tree.nodes['Background'].inputs['Color'].links and S.world.node_tree.links.remove(S.world.node_tree.nodes['Background'].inputs['Color'].links[0])
bg=S.world.node_tree.nodes['Background']
bg.inputs[0].default_value=(.66,.79,.97,1);bg.inputs[1].default_value=1.46
sun.data.energy=4.5;sun.data.angle=radians(4.5)
sun.data.color=(1,.86,.69)
sun.rotation_euler=Vector((.68,.51,-.84)).to_track_quat('-Z','Y').to_euler()
S.render.threads=int(os.getenv('HBUT_BAKE_THREADS','4'))
S.render.image_settings.color_mode='RGBA'
S.render.film_transparent=True
S.render.resolution_x=width;S.render.resolution_y=width
S.render.use_persistent_data=True
S.render.use_compositing=False
S.cycles.samples=spp;S.cycles.adaptive_threshold=.045
S.cycles.adaptive_min_samples=min(5,spp)
S.cycles.max_bounces=2
S.view_settings.exposure=.51
cam=D.cameras.new('树种 · 正交')
cam.type='ORTHO';cam.ortho_scale=13.6
camera=D.objects.new('多角度采集',cam)
S.collection.objects.link(camera);S.camera=camera
bark=stone('香樟树皮','664a35',.86,grain=4,bump=.046)
waterside.design.graphite=bark
pal=[
 ['1b3819','335123','4b712c','638538','87ad45'],
 ['0e3521','20452a','346332','577938','76984b'],
 ['283c14','3d5b1c','638529','77913a','afb24d'],
 ['613110','934222','bc6025','cf7f2f','ecad38'],
 ['113424','294633','285431','52753a','698847'],
 ['213916','314c1c','56721e','73942b','8eb338'],
 ['17292a','23512f','386e38','518535','91a344'],
 ['323714','5c6021','798221','b3a337','c8b648']
]
lib=[[botany.leafpaint('叶 · '+c,c) for c in row] for row in pal]
spray=botany.spray
def small_leaves(b,p,rad,n,palette,size,prob):
    # Subdivide the sprays for close street views.
    spray(b,p,rad,round(n*2.45),palette,size*.60,prob)
botany.spray=small_leaves
def tree(i):
    if i==4:return botany.evergreen(i,bark,lib[i])
    if i==5:return botany.bush(i,lib[i])
    if i==6:return waterside.willow(i)
    return botany.deciduous(i,bark,lib[i],True)

start=time.monotonic()
for i in range(8):
    mesh=tree(i)
    ob=D.objects.new(mesh.name,mesh);S.collection.objects.link(ob)
    if i==5:ob.scale=(4.92,4.92,6.4)
    if i==6:ob.scale=(.83,.83,1.06)
    # Frame all crops about the same pivot, five metres above the roots.
    mid=Vector((0,0,5.0))
    for j,tilt in enumerate((0,24,46,77)):
        path=art/f'{i*4+j:02d}.png'
        if '--force' not in args and path.is_file() and path.stat().st_size>5000:continue
        theta=radians(tilt)
        camera.location=mid+Vector((0,-32*cos(theta),32*sin(theta)))
        camera.rotation_euler=(mid-camera.location).to_track_quat('-Z','Y').to_euler()
        S.render.filepath=str(path)
        print('Plant',i,j,flush=True)
        bpy.ops.render.render(write_still=True)
        if path.stat().st_size<5000:raise RuntimeError('Missing cutout '+str(path))
    D.objects.remove(ob,do_unlink=True)
    D.meshes.remove(mesh)
print('Nursery',round(time.monotonic()-start,1),'seconds',flush=True)
subprocess.run([ff,'-v','error','-threads','1','-y','-i',str(art/'%02d.png'),
  '-filter_threads','2','-vf','format=rgba,tile=4x8:nb_frames=32,format=yuva420p',
  '-frames:v','1','-c:v','libwebp','-compression_level','4','-quality','89','-threads','2',
  str(media/'trees.webp')],check=True)

