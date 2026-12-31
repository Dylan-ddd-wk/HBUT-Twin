"""Render named cameras in a saved project. Arguments: outputDir width samples shot..."""
import bpy,sys,time
from pathlib import Path
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
S=bpy.context.scene
out=Path(args[0]).resolve() if args else Path(bpy.path.abspath('//../renders'))
out.mkdir(exist_ok=True,parents=True)
width=int(args[1]) if args else 2560
spp=int(args[2]) if args else 24
cameras={m.name:m for m in S.timeline_markers if m.camera}
shots=args[3:] or list(cameras)
S.render.resolution_x=width;S.render.resolution_y=round(width*9/16)
S.cycles.samples=spp
S.render.use_persistent_data=True
S.cycles.adaptive_min_samples=min(5,max(2,spp//3))
S.cycles.adaptive_threshold=.03 if spp>=16 else .065
for shot in shots:
    m=cameras[shot]
    S.frame_set(m.frame);S.camera=m.camera
    S.render.use_compositing=shot.removeprefix('dusk-') in ('aerial','field')
    S.view_layers[0].use_pass_mist=S.render.use_compositing
    S.render.filepath=str(out/(shot+'.png'))
    print("Starting",shot,flush=True)
    t=time.monotonic()
    bpy.ops.render.render(write_still=True)
    print("Rendered",shot,round(time.monotonic()-t,2),'sec',flush=True)
