"""Restartable high-resolution render driver. Use normal Python 3.10+ and Blender.
No third-party Python packages. Run from the project folder. Example:
python blender/render.py --blender blender --ffmpeg ffmpeg pano/gate still/gate
"""
import argparse,os,subprocess,shutil,json,tempfile,time,datetime
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
os.chdir(ROOT)
STOPS='gate axis library first electric river field aerial'.split()
def dimensions(path):
    """Read PNG IHDR or JPEG SOF markers without loading images into RAM."""
    with path.open('rb') as f:
        head=f.read(24)
        if head[:8]==b'\x89PNG\r\n\x1a\n' and head[12:16]==b'IHDR':
            return [int.from_bytes(head[i:i+4],'big') for i in (16,20)]
        if head[:2]!=b'\xff\xd8':return None
        f.seek(2)
        while f.read(1)==b'\xff':
            marker=f.read(1)
            while marker==b'\xff':marker=f.read(1)
            size=int.from_bytes(f.read(2),'big')
            if size<2 or not marker or marker in (b'\xda',b'\xd9'):return None
            if marker[0] in (192,193,194):
                data=f.read(5)
                return [int.from_bytes(data[3:5],'big'),int.from_bytes(data[1:3],'big')]
            f.seek(size-2,1)

def validate(path,shape,grid,ffmpeg):
    if not path.is_file() or path.stat().st_size<shape[0]*shape[1]*.035:return False
    if dimensions(path)!=shape:return False
    # Decode a luminance grid, checking every tile and not just the exit code.
    x,y=grid
    cmd=[ffmpeg,'-v','error','-threads','1','-filter_threads','1','-i',str(path),
         '-vf',f'scale={x*12}:{y*12}:flags=area','-pix_fmt','gray','-frames:v','1',
         '-threads','1','-f','rawvideo','pipe:1']
    r=subprocess.run(cmd,stdout=subprocess.PIPE)
    b=r.stdout
    if r.returncode or len(b)!=144*x*y or max(b)-min(b)<50:return False
    for j in range(y):
        for i in range(x):
            total=0
            for row in range(j*12,(j+1)*12):
                index=row*x*12+i*12
                total+=sum(b[index:index+12])
            if total<144*2.2:return False
    return True

def run(opts):
    if not Path(opts.blend).is_file():raise FileNotFoundError(opts.blend)
    if not 1<=opts.threads<=1024 or not 256<=opts.tile<=8192:
        raise ValueError('Use 1–1024 CPU threads and a tile size of 256–8192 px.')
    blender=shutil.which(opts.blender);ff=shutil.which(opts.ffmpeg)
    if not blender or not ff:raise FileNotFoundError('Set --blender and --ffmpeg or put both on PATH.')
    env=os.environ.copy()
    work=(ROOT/'artifacts'/'tiles').resolve()
    work.mkdir(exist_ok=True,parents=True)
    env.update({'FFMPEG_PATH':ff,'HBUT_THREADS':str(opts.threads),'HBUT_TILE':str(opts.tile),'HBUT_TILES':str(work)})
    jobs=opts.jobs or [k+'/'+s for k in ('pano','still','dusk','night') for s in STOPS]
    failures=[]
    for code in jobs:
        flag=ROOT/'artifacts'/'render.pause'
        if flag.is_file():
            print('Waiting for render.pause to be removed',flush=True)
            while flag.is_file():time.sleep(2)
        kind,key=code.split('/')
        if kind not in ('pano','night','still','dusk') or key not in STOPS:raise ValueError(code)
        pano=kind in ('pano','night')
        width,spp=(6144,16) if pano else (3840,24)
        height=width//2 if pano else round(width*9/16)
        ext='.jpg' if pano else '.png'
        rel={'pano':'panoramas','night':'panoramas/dusk','still':'renders','dusk':'renders/dusk'}[kind]
        output=Path(os.getenv('HBUT_OUTPUT',ROOT/rel)).resolve()
        dest=output/(key+ext)
        shape=[width,height]
        if not opts.force and validate(dest,shape,[4,2],ff):
            print('Already rendered:',code,flush=True);continue
        print(datetime.datetime.now().isoformat(timespec='seconds'),'Starting',code,flush=True)
        start=time.monotonic()
        cache=work/('fresh-'+str(time.time_ns())) if opts.force else work
        for attempt in range(3):
            try:
                tile=opts.tile if attempt<2 else min(opts.tile,810)
                child=dict(env,HBUT_TILE=str(tile),HBUT_THREADS=str(max(1,opts.threads-2*attempt)))
                child['HBUT_TILES']=str(cache)
                # The manifest is created by this exact process, never read from the project.
                with tempfile.TemporaryDirectory(prefix='hbut-batch-') as tmp:
                    p=Path(tmp)/'output.json'
                    child['HBUT_MANIFEST']=str(p)
                    proc=[blender,'-b',str(Path(opts.blend).resolve()),'-t',child['HBUT_THREADS'],
                          '--python-exit-code','1','-P',str(ROOT/'blender'/'tiles.py'),'--',kind,str(width),str(spp),key]
                    subprocess.run(proc,env=child,check=True,creationflags=getattr(subprocess,'BELOW_NORMAL_PRIORITY_CLASS',0))
                    meta=json.loads(p.read_text('utf8'))
                target=Path(meta['target'])
                if Path(meta['output'])!=dest or target.name!=dest.name or not target.resolve().is_relative_to(work):
                    raise ValueError('Unexpected output path')
                if meta['args'][0]!=ff or Path(meta['args'][-1])!=target or meta['shape']!=shape:raise ValueError('Unexpected metadata')
                subprocess.run(meta['args'],check=True)
                if not validate(target,shape,meta['grid'],ff):raise ValueError('Luminance or file validation failed')
                dest.parent.mkdir(exist_ok=True,parents=True)
                stage=dest.with_suffix(dest.suffix+'.pending')
                shutil.copyfile(target,stage)
                os.replace(stage,dest)
                print(datetime.datetime.now().isoformat(timespec='seconds'),'Ready',code,dest.stat().st_size,'bytes',round(time.monotonic()-start,2),'s',flush=True)
                break
            except (subprocess.SubprocessError,ValueError,OSError) as e:
                print('Failed pass',attempt+1,'for',code,str(e)[:250],flush=True)
                # A renderer interruption leaves verified tiles in the cache.
                # Failed assembly/brightness checks instead require new tiles.
                if not isinstance(e,subprocess.CalledProcessError) or e.cmd[0]!=blender:
                    cache=work/('fresh-'+str(time.time_ns()))
        else:failures.append(code)
    if failures:raise SystemExit('Incomplete renders: '+' '.join(failures))
    print('Finished',len(jobs),'jobs',flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--blender',default=os.getenv('BLENDER_PATH','blender'))
    p.add_argument('--ffmpeg',default=os.getenv('FFMPEG_PATH','ffmpeg'))
    p.add_argument('--blend',default='blender/HBUT.blend')
    p.add_argument('--threads',type=int,default=10)
    p.add_argument('--tile',type=int,default=1100)
    p.add_argument('--force',action='store_true',help='Ignore both final output and all cached tiles.')
    p.add_argument('jobs',nargs='*',help='pano/gate, night/river, still/library, dusk/field ... (default all)')
    run(p.parse_args())

