"""Audit the original Cycles renders without editing or resampling the delivered files.
python tools/audit-images.py --available    # while the render is running
python tools/audit-images.py                # require the complete set
"""
import argparse,json,os,shutil,statistics,subprocess,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'blender'))
from render import dimensions,STOPS

def scan(ff,p,pano):
    w,h=dimensions(p)
    assert (w,h)==((6144,3072) if pano else (3840,2160)),(p,w,h)
    cmd=[ff,'-v','error','-xerror','-threads','1','-i',str(p),'-filter_threads','1',
         '-frames:v','1','-threads','1','-f','rawvideo','-pix_fmt','gray','pipe:1']
    pixels=subprocess.check_output(cmd)
    assert len(pixels)==w*h,(p,len(pixels))
    sample=pixels[::127]
    mean=sum(sample)/len(sample)
    stdev=statistics.pstdev(sample)
    assert 6<mean<242 and stdev>8,(p,mean,stdev)
    nx,ny=(6,3) if pano else (4,2)
    blocks=[]
    for y in range(0,h,h//ny):
        for x in range(0,w,w//nx):
            sub=b''.join(pixels[v*w+x:v*w+x+w//nx:19] for v in range(y,y+h//ny,17))
            blocks.append(sum(sub)/len(sub))
    assert min(blocks)>2.2,(p,min(blocks))
    def delta(a,b):
        return sum(abs(x-y) for x,y in zip(a,b))/len(a)
    def diff(column,n):
        def strip(j):
            if column:return pixels[j%w::w]
            return pixels[j*w:(j+1)*w]
        return delta(strip(n),strip(n-1))
    def edge(vert,index):
        v=diff(vert,index)
        base=statistics.median(diff(vert,index+i) for i in (-5,-4,-3,-2,-1,1,2,3,4,5))
        return (round(v,2),round(base,2),round((1+v)/(1+base),2))
    edges={'x'+str(x):edge(True,x) for x in range(0 if pano else w//nx,w,w//nx)}
    edges.update({'y'+str(y):edge(False,y) for y in range(h//ny,h,h//ny)})
    worst=max(edges,key=lambda k:edges[k][2])
    if edges[worst][2]>2.5 and edges[worst][0]>6:print('Review a possible seam',p,worst,edges[worst],flush=True)
    return {'size':[w,h],'mean':round(mean,2),'stdev':round(stdev,2),'darkest_region':round(min(blocks),2),
            'joins':edges,'worst_ratio':edges[worst][2]}

def main():
    os.chdir(ROOT)
    parser=argparse.ArgumentParser()
    parser.add_argument('--available',action='store_true')
    args=parser.parse_args()
    ff=shutil.which(os.getenv('FFMPEG_PATH','ffmpeg'))
    if not ff:raise FileNotFoundError('Set FFMPEG_PATH')
    data={}
    for folder in ('panoramas','renders'):
        pano=folder=='panoramas'
        for lighting in ('','dusk'):
            for key in STOPS:
                p=Path(folder)/lighting/(key+('.jpg' if pano else '.png'))
                if not p.exists() and args.available:continue
                data[p.as_posix()]=scan(ff,p,pano)
    if not args.available:assert len(data)==32
    if (Path('panoramas/dusk/views.json')).exists():
        assert json.loads(Path('panoramas/views.json').read_text('utf8'))==json.loads(Path('panoramas/dusk/views.json').read_text('utf8'))
    Path('artifacts').mkdir(exist_ok=True)
    Path('artifacts/master-check.json').write_text(json.dumps(data,indent=2),'utf8')
    print('Verified dimensions, decode, luminance and tile joins in',len(data),'masters')
if __name__=='__main__':main()
