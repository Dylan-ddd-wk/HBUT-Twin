"""Render the 24-second camera sequence. Run in ordinary Python 3.10+.
python blender/animate.py --threads 10 --samples 12
python blender/animate.py --verify-only
"""
import argparse, json, os, shutil, struct, subprocess, time, zlib
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
FPS=25
COUNT=600
NAMES=['校园鸟瞰','东门','教一楼','电气楼','图书馆广场','中区操场','巡司河畔','图书馆']
IDS=['aerial','gate','first','electric','axis','field','river','library']
WIDTH=1920
HEIGHT=1080
def png_ok(p):
    if not p.is_file() or p.stat().st_size<WIDTH*HEIGHT*.035:return False
    with p.open('rb') as f:
        data=f.read()
    if data[:8]!=b'\x89PNG\r\n\x1a\n' or struct.unpack('>II',data[16:24])!=(WIDTH,HEIGHT):return False
    i=8
    while i+12<=len(data):
        length=int.from_bytes(data[i:i+4],'big')
        end=i+8+length
        if end+4>len(data):return False
        if zlib.crc32(data[i+4:end])!=int.from_bytes(data[end:end+4],'big'):return False
        if data[i+4:i+8]==b'IEND':return end+4==len(data)
        i=end+4
    return False

def run_render(blender,blend,tmp,opts):
    if not blender or not blend.is_file():raise FileNotFoundError('Missing Blender or .blend')
    priority=getattr(subprocess,'BELOW_NORMAL_PRIORITY_CLASS',0)
    for chapter,id in enumerate(IDS):
        start=chapter*75+1
        end=start+74
        # Single process per shot, persistent geometry within a shot.
        for attempt in range(4):
            flag=ROOT/'artifacts'/'render.pause'
            if flag.is_file():
                print('Waiting for render.pause to be removed',flush=True)
                while flag.is_file():time.sleep(2)
            invalid=[]
            for i in range(start,end+1):
                p=tmp/f'{i:04d}.png'
                if not png_ok(p):
                    if p.exists():p.replace(tmp/f'bad-{i:04d}-{time.time_ns()}.png')
                    invalid.append(i)
            if not invalid:
                print('Verified 75 frames',id,flush=True)
                break
            if attempt==3:raise RuntimeError(f'Incomplete {id}, resume from {invalid[0]}')
            t=max(1,opts.threads-2*attempt)
            print('Rendering',id,len(invalid),'frames using',t,'threads',flush=True)
            cmd=[blender,'-b',str(blend),'-t',str(t),'--python-exit-code','1','-P',str(ROOT/'blender/film.py'),'--',
                 str(tmp),str(WIDTH),str(opts.samples),','.join(map(str,invalid))]
            env=dict(os.environ)
            if attempt:env['HBUT_FILM_TILE']='960' if attempt==1 else '640'
            proc=subprocess.run(cmd,creationflags=priority,env=env)
            if proc.returncode:print('Blender exited',proc.returncode,flush=True)

def write_captions(out):
    lines=['WEBVTT','']
    for i,name in enumerate(NAMES):
        lines.extend([str(i+1),f'00:00:{3*i:02d}.000 --> 00:00:{3*i+2:02d}.960',name,''])
    out.write_text('\n'.join(lines)+'\n','utf8')

def verify(ff,dest):
    # Decode every video frame, and test luminance, motion and continuity.
    cmd=[ff,'-v','error','-xerror','-threads','3','-i',str(dest),'-filter_threads','2',
        '-map','0:v:0','-vf','scale=96:54:flags=area,format=gray','-threads','2','-fps_mode','passthrough','-f','rawvideo','pipe:1']
    frames=subprocess.check_output(cmd)
    size=96*54
    if len(frames)!=size*COUNT:raise RuntimeError('Incorrect frame count: '+str(len(frames)/size))
    result=[]
    for i in range(8):
        prev=None
        differences=[];means=[]
        for j in range(i*75,i*75+75):
            pixels=frames[size*j:size*(j+1)]
            mean=sum(pixels)/size
            if not 6<mean<242 or max(pixels)-min(pixels)<52:raise RuntimeError(f'Invalid exposure at {j+1}')
            means.append(mean)
            if prev is not None:
                delta=sum(abs(x-y) for x,y in zip(pixels,prev))/size
                if delta<=.001 or delta>15:raise RuntimeError(f'Check motion between {j} and {j+1}: {delta}')
                differences.append(delta)
            prev=pixels
        result.append({'shot':IDS[i],'min_luma':round(min(means),2),'max_luma':round(max(means),2),
            'min_difference':round(min(differences),4),'max_difference':round(max(differences),4)})
    print('Verified all frames, 8 motion paths',flush=True)
    (ROOT/'artifacts').mkdir(exist_ok=True)
    (ROOT/'artifacts/film-audit.json').write_text(json.dumps(result,indent=2),'utf8')

def main():
    os.chdir(ROOT)
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--blender',default=os.getenv('BLENDER_PATH','blender'))
    p.add_argument('--ffmpeg',default=os.getenv('FFMPEG_PATH','ffmpeg'))
    p.add_argument('--blend',default='blender/HBUT.blend')
    p.add_argument('--threads',type=int,default=10)
    p.add_argument('--samples',type=int,default=12)
    p.add_argument('--verify-only',action='store_true')
    p.add_argument('--frames',type=Path)
    p.add_argument('--output',type=Path,default=ROOT/'film'/'HBUT.mp4')
    opts=p.parse_args()
    if not 1<=opts.threads<=1024 or opts.samples<1:raise ValueError('Check thread and sample counts')
    ff=shutil.which(opts.ffmpeg)
    if not ff:raise FileNotFoundError('Set FFMPEG_PATH or --ffmpeg')
    dest=opts.output.resolve()
    if opts.verify_only:return verify(ff,dest)
    dest.parent.mkdir(exist_ok=True,parents=True)
    tmp=(opts.frames or ROOT/'artifacts'/f'film-{WIDTH}-{opts.samples}').resolve()
    tmp.mkdir(exist_ok=True,parents=True)
    run_render(shutil.which(opts.blender),Path(opts.blend).resolve(),tmp,opts)
    captions=dest.with_suffix('.zh.vtt')
    write_captions(captions)
    stage=dest.with_suffix('.pending.mp4')
    subprocess.run([ff,'-hide_banner','-v','error','-xerror','-y','-threads','2','-framerate',str(FPS),'-start_number','1',
      '-i',str(tmp/'%04d.png'),'-i',str(captions),'-map','0:v:0','-map','1:s:0','-frames:v',str(COUNT),'-an',
      '-filter_threads','2','-vf','scale=in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p',
      '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
      '-c:v','libx264','-preset','medium','-crf','16','-g','75','-threads',str(min(opts.threads,10)),
      '-c:s','mov_text','-metadata:s:s:0','language=zho','-disposition:s:0','0',
      '-metadata','title=湖北工业大学 · 校园漫游','-metadata','comment=Blender Cycles · 独立建模展示 · © OpenStreetMap contributors',
      '-movflags','+faststart',str(stage)],check=True)
    verify(ff,stage)
    os.replace(stage,dest)
    print('Finished',dest,dest.stat().st_size,flush=True)
if __name__=='__main__':main()
