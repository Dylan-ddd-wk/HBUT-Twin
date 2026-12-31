"""Bake landmark detail for the interactive map. Compact, versioned and Y up.
Positions come directly from Blender geometry, before bevel subdivision. To keep
the map fast, signs retain their face and omit the hidden back and curved bevel.
"""
from pathlib import Path
import sys, bpy, numpy as np, gzip, json, struct
ROOT=Path(__file__).resolve().parent.parent
objects=bpy.context.scene.objects
owners={
  'lib':['图书馆 · 玻璃单元与铝合金竖梃','图书馆 · 门厅、雨篷与台阶','图','书','馆','L I B R A R Y'],
  'square':['校训石 · 自然石面','厚德博学  求实创新','草坪与收边','广场 · 铺装与庭院灯','工业文化长廊 · 群像示意'],
  'gate':['湖 北 工 业 大 学','东门 · 石构、题字与瓦作'],
  'ground':['南李路、厚德桥与晨曦路 · 路面与标线','南李路 · 街道与林地示意'],
  't1':['教一 · 幕墙与通道','湖北工业大学','HUBEI UNIVERSITY OF TECHNOLOGY'],
  'electric':['电 气 楼','ELECTRICAL BUILDING'],
  'river':['水岸 · 青石护坡','栈道、瓦垄与木栏杆','巡司河 · 天空与树影'],
  'track':['球场 · 场地设施']
}
glyphs={'湖 北 工 业 大 学','厚德博学  求实创新','湖北工业大学','HUBEI UNIVERSITY OF TECHNOLOGY',
        '电 气 楼','ELECTRICAL BUILDING','图','书','馆','L I B R A R Y'}
def rgba(m,ink):
    name=m.name
    kind=0
    if ink:kind=3
    elif any(n in name for n in ('玻璃','釉面')):kind=1
    elif '沥青' in name:kind=2
    elif '灯管' in name:kind=4
    elif '校训石' in name:kind=5
    elif '水面波纹' in name:kind=6
    elif '铺装' in name:kind=7
    elif any(n in name for n in ('花岗石','石灰岩','石材')):kind=8
    elif '草地' in name or '草坡' in name:kind=9
    col=np.array(m.diffuse_color[:3],np.float64)
    if kind==2:col=np.array([.172,.188,.206])
    if kind==6:col=np.array([.065,.32,.36])
    if kind==9:col=np.array([.217,.41,.103])
    if kind==1:col=col*.83
    return [int(n) for n in np.clip(np.rint(col*255),0,255)]+[kind]

def unpack(ob,text):
    m=ob.data
    m.calc_loop_triangles()
    pos=np.empty((len(m.vertices),3),'f');m.vertices.foreach_get('co',pos.ravel())
    tri=np.empty((len(m.loop_triangles),3),'i');m.loop_triangles.foreach_get('vertices',tri.ravel())
    mat=np.empty(len(tri),'i');m.loop_triangles.foreach_get('material_index',mat)
    basis=np.array(ob.matrix_world)
    x=pos@basis[:3,:3].T+basis[:3,3]
    x=x[:,[0,2,1]];x[:,2]*=-1
    if text:
        facing=pos[tri,2].min(axis=1)>pos[:,2].max()-.0001
        if not np.any(facing):raise RuntimeError('Text has no front faces '+ob.name)
        tri=tri[facing];mat=mat[facing]
    # Keep the map's 2D and web frame in exact agreement, +Z east.
    pts=np.rint(x*4096).astype('<i4')
    edge1=(pts[tri[:,1]]-pts[tri[:,0]]).astype('f')
    edge2=(pts[tri[:,2]]-pts[tri[:,0]]).astype('f')
    valid=np.any(np.cross(edge1,edge2)!=0,axis=1)
    tri=tri[valid];mat=mat[valid]
    used,inv=np.unique(tri.flatten(),return_inverse=True)
    pts=pts[used];tri=inv.reshape((-1,3)).astype('<u4')
    colors=np.array([rgba(ma,text) for ma in m.materials],dtype='u1')[mat]
    return pts,tri,colors

parts={}
for owner,names in owners.items():
    for name in names:
        ob=objects.get(name)
        if not ob:
            if name in glyphs:print('Skip missing font mesh',name);continue
            raise KeyError(name)
        isText=name in glyphs
        xyz,tri,col=unpack(ob,isText)
        if name.startswith('教一 ·'):
            mask=xyz[tri,0].mean(axis=1)>4096*20
            for val,place in ((True,'electric'),(False,'t1')):
                idx=mask==val
                used,inv=np.unique(tri[idx].flatten(),return_inverse=True)
                parts.setdefault(place,[]).append((xyz[used],inv.reshape((-1,3)).astype('<u4'),col[idx]))
        else:parts.setdefault(owner,[]).append((xyz,tri,col))
        if name.startswith('巡司河'):
            print('water',[(ma.name,rgba(ma,False)) for ma in ob.data.materials])
chunks=[]
desc=[]
for key,groups in parts.items():
    offset=0
    for xyz,tri,col in groups:
        tri+=offset;offset+=len(xyz)
    xyz,tri,col=[np.concatenate(arrays) for arrays in zip(*groups)]
    # Component-major packing improves locality and compresses repeated elevations.
    chunks.extend([xyz.T.tobytes(),tri.tobytes(),col.tobytes()])
    desc.append([key,len(xyz),len(tri)])
trees=[]
for ob in objects:
    if ob.type!='MESH' or ob.hide_render:continue
    name=ob.data.name
    if name.startswith(('香樟','行道树')):
        num=int(name.split()[-1].split('.')[0])
        kind=(0,1,2,0,7,1,3,1,2)[(num-1)%9]
    elif name.startswith('水杉'):kind=4
    elif name.startswith('杜鹃与黄杨'):kind=5
    elif name.startswith('垂柳'):kind=6
    else:continue
    x,y,z=ob.matrix_world.translation
    if abs(x)>700 or y<-720 or y>295:continue
    a,b,h=ob.matrix_world.to_scale()
    if kind==5:a/=4.92;b/=4.92;h/=6.4
    if kind==6:a/=.83;b/=.83;h/=1.06
    trees.append([round(x*100),round(z*100),round(-y*100),round((a+b)*500),round(h*1000),kind,round(ob.rotation_euler.z*100)])
print('Plant records:',len(trees))
raw=json.dumps({'version':1,'scale':4096,'parts':desc,'trees':trees},separators=(',',':')).encode('utf8')
meta=raw+b' '*((-len(raw))%4)
payload=struct.pack('<I',len(meta))+meta+b''.join(chunks)
encoded=gzip.compress(payload,compresslevel=7,mtime=0)
out=ROOT/'media'/'landmarks.bin.gz'
out.parent.mkdir(exist_ok=True)
out.write_bytes(encoded)
print('Map detail:',desc,'triangles',sum(d[-1] for d in desc),'bytes',len(encoded))

