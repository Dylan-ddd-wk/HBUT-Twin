"""Render overlapping, cropped Cycles regions. FFmpeg removes the denoiser margins
and joins lossless RGB tiles without projection changes or resampling.
Usage: blender -b blender/HBUT.blend -t 11 --python-exit-code 1 -P blender/tiles.py -- pano 6144 16 gate
"""
import bpy, math, os, sys, shutil, subprocess, json, time, struct
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
S=bpy.context.scene
R=S.render

def valid(path,width,height):
    if not path.is_file() or path.stat().st_size < width*height*.012:return False
    with path.open('rb') as f:
        if struct.unpack('>II',f.read(24)[16:24])!=(width,height):return False
        f.seek(-8,2)
        return f.read(4)==b'IEND'

def render(shot,is360,width,samples,dusk=False):
    # A pause between jobs keeps the previous tiles intact while an artist
    # checks a preview. The stop file is local to this project's scratch folder.
    flag=ROOT/'artifacts'/'render.pause'
    if flag.is_file():
        print('Waiting for render.pause to be removed',flush=True)
        while flag.is_file():time.sleep(2)
    height=width//2 if is360 else round(width*9/16)
    nx=math.ceil(width/int(os.getenv('HBUT_TILE','1580')))
    ny=math.ceil(height/int(os.getenv('HBUT_TILE','1580')))
    ffmpeg=os.getenv('FFMPEG_PATH') or shutil.which('ffmpeg')
    if not ffmpeg:raise RuntimeError('Set FFMPEG_PATH to the ffmpeg executable')
    base=('night' if dusk else 'panoramas') if is360 else ('dusk' if dusk else 'renders')
    folder=ROOT/('panoramas' if is360 else 'renders')
    out=Path(os.getenv('HBUT_OUTPUT',folder/'dusk' if dusk else folder)).resolve()
    out.mkdir(exist_ok=True,parents=True)
    dest=out/(shot+('.jpg' if is360 else '.png'))
    work=Path(os.getenv('HBUT_TILES',ROOT/'artifacts'/'tiles'))/f'{base}-{shot}-{width}-{samples}-{nx}x{ny}'
    work.mkdir(parents=True,exist_ok=True)
    eyes={o['panorama']:o for o in S.objects if 'panorama' in o}
    if is360:
        if dusk and not S.get('lighting_cut'):raise ValueError('Missing twilight rig')
        S.frame_set(S['lighting_cut'] if dusk else 1)
        for k in list(S.timeline_markers):S.timeline_markers.remove(k)
        S.camera=eyes[shot]
        (out/'views.json').write_text(json.dumps({k:[round(n,3) for n in c.location] for k,c in eyes.items()},ensure_ascii=False,indent=2),'utf8')
    else:
        mark=S.timeline_markers[('dusk-' if dusk else '')+shot]
        S.frame_set(mark.frame);S.camera=mark.camera
    R.resolution_x=width;R.resolution_y=height;R.resolution_percentage=100
    R.use_compositing=shot=='aerial' or (not is360 and shot=='field')
    S.view_layers[0].use_pass_mist=R.use_compositing
    R.image_settings.file_format='PNG';R.image_settings.color_mode='RGB'
    R.image_settings.color_depth='8';R.image_settings.compression=21
    R.use_border=True;R.use_crop_to_border=True;R.use_persistent_data=True
    R.threads_mode='FIXED';R.threads=int(os.getenv('HBUT_THREADS','11'))
    S.cycles.use_auto_tile=False;S.cycles.samples=samples
    S.cycles.adaptive_min_samples=min(6,max(2,samples//3))
    S.cycles.adaptive_threshold=.042 if is360 else .028
    args=[ffmpeg,'-v','error','-y','-filter_complex_threads','2']
    filters=[];layout=[];j=0;margin=56
    print('Processing',shot,width,height,nx,ny,flush=True)
    t=time.monotonic()
    for iy in range(ny):
        for ix in range(nx):
            x0=ix*width//nx;x1=(ix+1)*width//nx
            y0=iy*height//ny;y1=(iy+1)*height//ny
            l=max(0,x0-margin);r=min(width,x1+margin)
            u=max(0,y0-margin);d=min(height,y1+margin)
            R.border_min_x=(l+.01)/width;R.border_max_x=min(1,(r+.01)/width)
            R.border_min_y=(height-d+.01)/height;R.border_max_y=min(1,(height-u+.01)/height)
            path=work/f'{ix}-{iy}.png'
            R.filepath=str(path)
            if not valid(path,r-l,d-u):
                print('Part',j+1,'of',nx*ny,r-l,d-u,flush=True)
                bpy.ops.render.render(write_still=True)
                if not valid(path,r-l,d-u):raise RuntimeError('Unexpected tile output: '+str(path))
            args+=['-threads','1','-i',str(path)]
            filters.append(f'[{j}:v]crop={x1-x0}:{y1-y0}:{x0-l}:{y0-u}[c{j}]')
            layout.append(f'{x0}_{y0}')
            j+=1
    filters.append(''.join(f'[c{i}]' for i in range(j))+(f'xstack=inputs={j}:layout='+'|'.join(layout) if j>1 else 'null')+'[result]')
    target=work/dest.name
    args+=['-filter_complex',';'.join(filters),'-map','[result]','-frames:v','1','-threads','2']
    if is360:args+=['-q:v','1','-pix_fmt','yuvj444p','-huffman','optimal']
    else:args+=['-pix_fmt','rgb24','-compression_level','5']
    if os.getenv('HBUT_MANIFEST'):
        # Hand off only after all tiles exist. The parent joins them after Blender
        # has exited so that the compositor does not compete with Cycles for RAM.
        Path(os.environ['HBUT_MANIFEST']).write_text(json.dumps({
            'args':args+[str(target)],'output':str(dest),'target':str(target),
            'grid':[nx,ny],'shape':[width,height]},ensure_ascii=False),'utf8')
        print('Tiles ready',dest.name,round(time.monotonic()-t,1),'s',flush=True)
        return
    subprocess.run(args+[str(target)],check=True)
    if target.stat().st_size < width*height*.035:raise ValueError('Compressed frame is suspiciously small')
    shutil.copyfile(target,dest)
    print('Rendered',dest.name,dest.stat().st_size,round(time.monotonic()-t,1),'sec',flush=True)

if __name__=='__main__':
    mode,width,spp,shot=sys.argv[sys.argv.index('--')+1:]
    if mode not in ('pano','night','still','dusk'):raise ValueError('Expected pano, night, still or dusk')
    render(shot,mode in ('pano','night'),int(width),int(spp),mode in ('dusk','night'))

