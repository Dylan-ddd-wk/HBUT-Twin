"""Pack a local, portable copy of the Blender campus after building and testing it."""
from pathlib import Path
from zipfile import ZipFile, ZIP_STORED, ZIP_DEFLATED
import json, os, shutil, hashlib, re

ROOT=Path(__file__).resolve().parents[1]
DELIVERY=ROOT.parent
DIRECTORIES='assets blender data dist film guide licenses media models panoramas renders src test tools'.split()
FILES='README.md SOURCES.md START.html LICENSE package.json package-lock.json build.mjs .gitignore .gitattributes'.split()

def digest(file):
    h=hashlib.sha256()
    with file.open('rb') as f:
        for chunk in iter(lambda:f.read(2**20),b''):h.update(chunk)
    return h.hexdigest()

def publish_local(src,name):
    dest=DELIVERY/name
    temp=dest.with_suffix(dest.suffix+'.pending')
    shutil.copy2(src,temp)
    if digest(src)!=digest(temp):raise IOError(dest)
    os.replace(temp,dest)
    print('Copied',dest.name,dest.stat().st_size,flush=True)

def includes():
    for p in FILES:yield ROOT/p
    for folder in DIRECTORIES:
        for p in sorted((ROOT/folder).rglob('*')):
            if not p.is_file():continue
            if any(part in ('__pycache__','.git','node_modules','artifacts') for part in p.relative_to(ROOT).parts):continue
            if p.name in ('Thumbs.db','.DS_Store') or re.search(r'(\.pending|\.blend\d+|\.tmp|\.log|\.pyc|\.bak)$',p.name):continue
            if p.is_symlink() or not p.resolve().is_relative_to(ROOT):raise ValueError('Unexpected linked file '+str(p))
            yield p

def bundle():
    os.chdir(ROOT)
    audit=json.loads((ROOT/'blender/studio-check.json').read_text('utf8'))
    assert not audit['missing'] and audit['sequence']['end']==600 and audit['engine']=='CYCLES'
    glb=ROOT/'models/HBUT-Map.glb'
    doc=ROOT/'dist/index.html'
    movie=ROOT/'film/HBUT.mp4'
    mobile=ROOT/'dist/mobile.html'
    assert 8_000_000<mobile.stat().st_size<doc.stat().st_size
    assert doc.stat().st_size>40_000_000 and glb.stat().st_size>20_000_000 and movie.stat().st_size>2_000_000
    for path in ('guide/panorama.jpg','guide/compare.jpg','guide/river.jpg','guide/home.jpg','film/HBUT.zh.vtt'):
        assert (ROOT/path).stat().st_size>0
    for folder,ext in [('renders','png'),('panoramas','jpg')]:
        for mode in ('','dusk'):
            assert len(list((ROOT/folder/mode).glob('*.'+ext)))==8
    assert len(list((ROOT/'media').glob('*.webp')))==55
    files=list(includes())
    assert ROOT/'blender/Site.blend' in files and ROOT/'blender/campus.glb' not in files
    name='湖北工业大学数字孪生校园·Blender版.zip'
    dest=DELIVERY/name;temp=dest.with_suffix('.zip.pending')
    prefix='HBUT-Blender/'
    hashes={}
    with ZipFile(temp,'w',allowZip64=True,compresslevel=6) as z:
        for file in files:
            rel=file.relative_to(ROOT).as_posix()
            method=ZIP_STORED if file.suffix in ('.jpg','.png','.webp','.gz','.blend','.mp4') else ZIP_DEFLATED
            z.write(file,prefix+rel,compress_type=method)
            hashes[rel]=digest(file)
        manifest='\n'.join(sha+'  '+n for n,sha in sorted(hashes.items()))+'\n'
        z.writestr(prefix+'SHA256SUMS.txt',manifest.encode('utf8'),compress_type=ZIP_DEFLATED)
    with ZipFile(temp) as z:
        assert z.testzip() is None
        assert len(z.namelist())==len(hashes)+1
        for n,h in hashes.items():
            with z.open(prefix+n) as file:
                result=hashlib.sha256()
                for chunk in iter(lambda:file.read(2**20),b''):result.update(chunk)
                if result.hexdigest()!=h:raise IOError(n)
    os.replace(temp,dest)
    print('Verified',dest.name,dest.stat().st_size,len(files),'source files',flush=True)
    publish_local(doc,'湖北工业大学数字孪生校园·Blender版.html')
    publish_local(mobile,'湖北工业大学数字孪生校园·轻量版.html')
    publish_local(glb,'湖北工业大学校园模型·Blender精细版.glb')
    publish_local(movie,'湖北工业大学校园漫游·Blender版.mp4')

if __name__=='__main__':bundle()
