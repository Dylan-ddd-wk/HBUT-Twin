"""Build and render 2:1 equirectangular views. The centre meridian looks along +Y."""
from pathlib import Path
import sys, time, math, bpy, json
ROOT=Path(__file__).resolve().parent
S=bpy.context.scene

def cameras():
    places={
        'gate':(-2,-646,2.6),
        'first':(-1,-529,2.65),
        'electric':(23,-514,3.12),
        'axis':(0,-197.6,3.35),
        'library':(47.2,-111,9.3),
        'river':(-309,-421,3.15),
        'field':(181,-339,28),
        'aerial':(-107,-390,254)
    }
    c=bpy.data.collections.new('11  全景  |  360° 等距柱状投影')
    S.collection.children.link(c)
    for code,point in places.items():
        data=bpy.data.cameras.new('360 · '+code)
        data.type='PANO';data.panorama_type='EQUIRECTANGULAR'
        data.clip_end=6050;data.clip_start=.05
        ob=bpy.data.objects.new('360 · '+code,data)
        ob['panorama']=code;c.objects.link(ob)
        ob.rotation_euler=(math.pi/2,0,0);ob.location=point

def render():
    args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    out=Path(args[0]).resolve() if args else ROOT.parent/'panoramas'
    out.mkdir(exist_ok=True,parents=True)
    width=int(args[1]) if args else 6144
    samples=int(args[2]) if args else 16
    collection={o.get('panorama'):o for o in S.objects if 'panorama' in o}
    evening='--night' in args
    shots=[a for a in args[3:] if a!='--night'] or list(collection)
    if evening and not S.get('lighting_cut'): raise ValueError('Use the two-lighting studio for --night')
    S.frame_set(S['lighting_cut'] if evening else 1)
    S.render.resolution_x=width;S.render.resolution_y=width//2
    S.render.image_settings.file_format='JPEG'
    S.render.image_settings.quality=94
    S.cycles.samples=samples;S.cycles.adaptive_min_samples=min(5,max(2,samples//3))
    S.cycles.adaptive_threshold=.048 if samples<20 else .03
    S.cycles.use_auto_tile=True;S.cycles.tile_size=1536
    S.render.threads_mode='FIXED';S.render.threads=int(sys.argv[sys.argv.index('-t')+1]) if '-t' in sys.argv else 10
    S.render.use_persistent_data=width<=2400
    for k in list(S.timeline_markers):S.timeline_markers.remove(k)
    for shot in shots:
        S.camera=collection[shot]
        S.render.use_compositing=shot=='aerial'
        S.view_layers[0].use_pass_mist=shot=='aerial'
        S.render.filepath=str(out/(shot+'.jpg'))
        print('Rendering 360',shot,flush=True)
        t=time.monotonic()
        bpy.ops.render.render(write_still=True)
        print('Rendered 360',shot,round(time.monotonic()-t,2),'sec',flush=True)
    (out/'views.json').write_text(json.dumps({key:[round(n,3) for n in c.location] for key,c in collection.items()},ensure_ascii=False,indent=2),'utf8')
if __name__=='__main__':render()

