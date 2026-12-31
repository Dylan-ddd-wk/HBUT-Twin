"""Render actual Cycles animation frames from the editable sequence in HBUT.blend.
blender -b blender/HBUT.blend -t 10 -P blender/film.py -- artifacts/motion 768 5 proof
"""
import os,bpy,sys,struct,time
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from director import TAKES,LENGTH,test_sequence

def valid(path,w,h):
    if not path.is_file() or path.stat().st_size < w*h*.035:return False
    with path.open('rb') as f:
        if struct.unpack('>II',f.read(24)[16:])!=(w,h):return False
        f.seek(-8,2)
        return f.read(4)==b'IEND'

def select(s,label):
    if label=='proof':
        return [t*LENGTH+u for t in range(len(TAKES)) for u in (1,(LENGTH+1)//2,LENGTH)]
    if label=='all':return range(s.frame_start,s.frame_end+1)
    if ':' in label:
        a,b=map(int,label.split(':'))
        return range(a,b+1)
    return list(map(int,label.split(',')))

def configure(s,w,spp):
    r=s.render
    r.resolution_x=w;r.resolution_y=round(w*9/16)
    r.resolution_percentage=100;r.use_file_extension=True
    r.image_settings.file_format='PNG';r.image_settings.color_mode='RGB'
    r.image_settings.color_depth='8';r.image_settings.compression=23
    r.use_border=False;r.use_persistent_data=True
    r.threads_mode='FIXED'
    r.threads=int(sys.argv[sys.argv.index('-t')+1]) if '-t' in sys.argv else 10
    tile=int(os.getenv('HBUT_FILM_TILE','0'))
    s.cycles.use_auto_tile=bool(tile)
    if tile:s.cycles.tile_size=tile
    s.cycles.samples=spp;s.cycles.use_animated_seed=False
    s.cycles.adaptive_min_samples=min(5,max(2,spp//3))
    s.cycles.adaptive_threshold=.037 if spp>=10 else .072

def main():
    dest,width,samples,list_spec=sys.argv[sys.argv.index('--')+1:]
    out=Path(dest).resolve();out.mkdir(exist_ok=True,parents=True)
    movie=next(s for s in bpy.data.scenes if s.get('hbut_film'))
    bpy.context.window.scene=movie
    test_sequence(movie)
    configure(movie,int(width),int(samples))
    r=movie.render;w=r.resolution_x;h=r.resolution_y
    for f in select(movie,list_spec):
        if not movie.frame_start<=f<=movie.frame_end:raise ValueError(f)
        file=out/f'{f:04d}.png'
        if valid(file,w,h):continue
        t=time.monotonic()
        movie.frame_set(f)
        key=TAKES[(f-1)//LENGTH][0]
        r.use_compositing=key in ('field','aerial')
        movie.view_layers[0].use_pass_mist=r.use_compositing
        tmp=out/f'.frame-{f:04d}.png'
        r.filepath=str(tmp)
        print('Rendering',key,f,w,h,'px',samples,'spp',flush=True)
        bpy.ops.render.render(write_still=True,scene=movie.name)
        if not valid(tmp,w,h):raise RuntimeError('Bad render '+str(f))
        os.replace(tmp,file)
        print('Ready',key,f,round(time.monotonic()-t,2),'sec',flush=True)

if __name__=='__main__':main()
