"""Architectural detailing for key campus landmarks. Geometry in metres."""
from studio import *
import bmesh
import os
from functools import lru_cache
from random import Random
rng=Random(3359)
pick=rng.choice
u=rng.uniform


def refine(parts):
    paints()
    bpy.context.view_layer.update()
    for key in ('furniture','other','walk'):remove_nearby_figures(parts[key])
    a=col('05  图书馆  |  幕墙、雨篷与台阶')
    library(a,parts['lib'])
    b=col('06  中心广场  |  校训石')
    motto(b,parts['square'])
    forecourt(b)
    east=col('07  东门  |  牌坊、桥面与晨曦路')
    gate(east,parts['gate'])
    path(east)
    first(col('08  教一楼  |  主楼与电气楼'),parts)
    sports(col('12  运动场  |  灯架、球场与围网'))

def image_map(t,pos,coords,name,value=False):
    n=node(t,'TexImage',pos)
    n.image=D.images.load(str(ROOT/'textures'/name),check_existing=True)
    if not n.image.packed_file:n.image.pack()
    if value:n.image.colorspace_settings.name='Non-Color'
    n.projection='BOX';n.projection_blend=.15
    plug(t,coords,n.inputs[0])
    return n.outputs[0]

def mineral(name,base,albedo,strength,scale,rough=.68,height=.015):
    m,t,p=get_mat(name,base,rough)
    pos=node(t,'NewGeometry',(-1450,120)).outputs['Position']
    mp=node(t,'VectorMath',(-1220,340),pos)
    mp.operation='SCALE';plug(t,1/scale,mp.inputs['Scale'])
    tex=image_map(t,(-930,430),mp.outputs[0],albedo+'_diff_2k.jpg')
    texture=mix(t,'MIX',(-478,399),strength,base,tex)
    plug(t,texture,p.inputs['Base Color'])
    relief(t,p,tex,height,.53)
    if albedo=='asphalt_02':
        band=image_map(t,(-930,-51),mp.outputs[0],'asphalt_02_rough_1k.jpg',True)
        plug(t,remap(t,(-450,-75),band,.22,.94,.43,.86),p.inputs['Roughness'])
    return m

def sheet(name,color,rough,metal,glow=None):
    m,t,p=get_mat(name,color,rough,metal)
    if glow:
        plug(t,glow[0],p.inputs['Emission Color'])
        plug(t,glow[1],p.inputs['Emission Strength'])
    return m

@lru_cache(None)
def paints():
    global stoneA,stoneB,granite,graphite,alu,metal,dark,brass,red,ivory,grey,paving,road,white,yellow,glass,spandrel,sod,light,tan
    stoneA=mineral('石灰岩 · 浅暖','cbc5b9','concrete_wall_007',.38,3.4)
    stoneB=mineral('花岗石 · 浅灰','b3b1ad','concrete_wall_007',.49,3.8)
    granite=mineral('花岗石 · 火烧面','999a97','concrete_wall_007',.45,2.4)
    paving=mineral('广场 · 拼缝铺装','cbbfaf','pavement_03',.51,4.6)
    road=mineral('道路 · 沥青','373940','asphalt_02',.64,4.2,height=.019)
    graphite=stone('深灰色石材','535553')
    alu=sheet('银灰色铝材','b4bbba',.32,.6)
    dark=sheet('幕墙 · 深色背衬','1d2a32',.56,.45)
    metal=sheet('拉丝不锈钢','a5adad',.215,.83)
    brass=sheet('匾额 · 铜金','f7b73a',.3,.65,('d79018',.20))
    red=sheet('铭文 · 朱砂','ab190e',.41,.12,('9c1608',.19))
    ivory=sheet('幕墙 · 氟碳涂层','e4e5e0',.36,.26)
    grey=sheet('幕墙 · 竖梃','6e7d83',.35,.54)
    white=stone('斑马线 · 米白','e1ddd1',.79,grain=37)
    yellow=stone('分道线 · 金黄','efb343',.67,grain=37)
    glass=[glaze('镀膜玻璃 · '+str(i+1),color,k,.48) for i,(color,k) in enumerate([
        ('547a87',.122),('607e8a',.103),('335968',.089),('6d919e',.166),('5f8091',.129),('607986',.22)])]
    spandrel=glaze('层间玻璃 · 遮蔽','416479',.24,.24)
    sod=stone('梯田草坡','62833c',.92,grain=12,bump=.146)
    light=sheet('暖光灯管','fcf3db',.35,0,('ffeec4',3.2))
    tan=sheet('穿孔阳极铝 · 香槟金','9f8060',.49,.39)

def remove_nearby_figures(part):
    # Remove entire small unconnected fixtures in the remade plaza.
    m=part.data
    co=np.empty((len(m.vertices),3),np.float32);m.vertices.foreach_get('co',co.ravel())
    vi=np.empty(len(m.loops),np.int32);m.loops.foreach_get('vertex_index',vi)
    faces=vi.reshape((-1,3))
    x,y,z=(co[faces].mean(axis=1)+np.array(tuple(part.matrix_world.translation))).T
    # Existing pedestrian geometry overlaps the stone when framed at low level.
    inside=(np.abs(x)<48)&(y<-54)&(y>-205)
    inside|=(np.abs(x)<17)&(y<-455)&(y>-565)
    if part.get("id")=='walk':
        inside=(np.abs(x)<26)&(y<-92)&(y>-197)
    if part.get("id")=='other':
        inside &= (z<3.1)
    # The plaza is refurnished below. Retain all the other streets.
    idx=np.where(inside)[0]
    if len(idx):
        bm=bmesh.new();bm.from_mesh(m);bm.faces.ensure_lookup_table()
        bmesh.ops.delete(bm,geom=[bm.faces[int(k)] for k in idx],context='FACES')
        bm.to_mesh(m);bm.free();m.update()

def inscription(collection,part,string,x,d,z,width,height,material,depth=.065,font='simkai.ttf',gaps=False):
    path=Path(os.environ.get('WINDIR','C:/Windows'))/'Fonts'/font
    if not path.exists():return
    # Convert only the composed caption to mesh. No font files are linked or redistributed.
    f=D.fonts.load(str(path),check_existing=True)
    curve=D.curves.new(string,'FONT');curve.body=string
    curve.font=f;curve.align_x='CENTER';curve.align_y='CENTER'
    curve.size=1;curve.space_character=1.37 if gaps else 1.03
    curve.extrude=.018;curve.bevel_depth=.0045;curve.bevel_resolution=2
    curve.resolution_u=9
    tmp=D.objects.new('排版',curve);collection.objects.link(tmp)
    bpy.context.view_layer.update()
    graph=bpy.context.evaluated_depsgraph_get()
    mesh=D.meshes.new_from_object(tmp.evaluated_get(graph))
    D.objects.remove(tmp,do_unlink=True);D.curves.remove(curve)
    if not f.users:D.fonts.remove(f)
    if not len(mesh.polygons):return
    mesh.name=string
    for art in part.children:
        if '标识' in art.name and (art.matrix_world.translation-Vector((x,-d,z))).length<1.76:
            art.hide_render=True;art.hide_set(True)
    pos=np.empty((len(mesh.vertices),3),'f');mesh.vertices.foreach_get('co',pos.ravel())
    mn,mx=pos.min(axis=0),pos.max(axis=0)
    pos=(pos-(mn+mx)*.5)/np.maximum(mx-mn,1e-6)*[width,height,depth]
    mesh.vertices.foreach_set('co',pos.astype('f').ravel())
    mesh.materials.append(material);mesh.update()
    ob=instance(mesh,collection,string,(x,-d,z));ob.rotation_euler.x=pi/2

def motto(c,part):
    part.hide_render=True;part.hide_set(True)
    # Warm freestanding stone with a slightly uneven crest and a broad, flat inscription face.
    rock=stone('校训石 · 黄蜡石','d8b080',.66,grain=18,bump=.018)
    t=rock.node_tree;p=t.nodes.get('Principled BSDF')
    pos=node(t,'NewGeometry',(-1860,-182))
    v=noise(t,(-1540,-653),pos.outputs['Position'],.961,7,.63,.42)
    stone_colors=ramp(t,(-1170,-720),v,[(.225,'855b37'),(.39,'b4804d'),(.48,'dfb986'),(.529,'f1d6ab'),(.579,'dbb38c'),(.61,'eddfc5'),(.77,'bd9361')])
    scale=node(t,'VectorMath',(-1480,-1035),pos.outputs['Position']);scale.operation='SCALE'
    scale.inputs['Scale'].default_value=.41
    detail=image_map(t,(-1050,-1050),scale.outputs[0],'rock_face_03_diff_2k.jpg')
    plug(t,mix(t,'MIX',(-380,-812),.219,stone_colors,detail),p.inputs['Base Color'])
    relief(t,p,mix(t,'MULTIPLY',(-420,-1120),.65,v,detail),.063,.5).location=(-96,-823)
    prof=[(-6.08,.038),(-6.03,.51),(-5.87,.936),(-5.62,1.729),(-5.32,1.96),(-5.08,2.023),
          (-4.46,2.27),(-3.3,2.38),(-2.22,2.43),(-1.47,2.53),(-.59,2.55),(.32,2.66),(.97,2.63),
          (2.42,2.497),(2.91,2.38),(4.06,2.346),(4.89,2.16),(5.23,2.034),(5.56,1.62),
          (5.67,1.1),(5.93,.57),(6.02,.05)]
    b=Batch()
    for q,(d,sz,offset) in enumerate([(178.44,.876,0),(178.32,.968,0),(178.12,1,-.02),(177.42,1.016,.012),(176.19,.964,.079),(175.72,.838,.043)]):
        for i,(x,z) in enumerate(prof):
            b.v.append((x*sz+offset,-d+(0 if q==0 else u(-.072,.072)),z*sz+(0 if q==0 else u(-.092,.056))))
    L=len(prof)
    # The first perimeter faces the camera at negative Y.
    b.f.append(tuple(reversed(range(L))));b.mi.append(b.idx(rock))
    b.f.append(tuple(range(5*L,6*L)));b.mi.append(b.idx(rock))
    for j in range(5):
        for i in range(L):
            a=j*L+i;k=j*L+(i+1)%L
            b.f.append((a,k,k+L,a+L));b.mi.append(b.idx(rock))
    ob=b.finish('校训石 · 自然石面',c,.075)
    for f in ob.data.polygons:
        if len(f.vertices)==4:f.use_smooth=True
    inscription(c,part,'厚德博学  求实创新',0,178.46,1.18,9.39,.93,red,.042,'simkai.ttf')
    b=Batch()
    b.B(0,177,.002,18.5,7.4,.067,grass_mat())
    for k in range(2):
        side=1-2*k
        b.B(9.25*side,177,.079,.18,7.67,.157,stoneB)
        b.B(0,177+3.73*side,.07,18.6,.21,.14,stoneB)
    b.finish('草坪与收边',c,.016)
    # Actual grass blades along the foreground strip, using a single linked patch.
    b=Batch()
    shades=[sheet('小草 '+str(j),t,.85,0) for j,t in enumerate(('456327','7b923b','597028','98a24e'))]
    for j in range(800):
        x=u(-.5,.5);d=u(-.5,.5);h=u(.04,.14)
        b.face(((x-.007,d,.016),(x+.007,d,.016),(x+.013+u(-.03,.03),d+u(-.04,.04),h)),pick(shades))
    me=b.mesh('草叶 · 一平方米')
    for i in range(-9,9):
        for j in range(-3,4):
            if abs(i+.5)<5.2 and abs(j)<1.5:continue
            instance(me,c,'草叶',(i+.5,-177+j,.018),angle=pick((0,pi/2,pi,1.5*pi)))

@lru_cache(None)
def grass_mat():
    return stone('草地 · 草甸','637e31',.92,grain=9,bump=.071)

def curtain(b,center,depth,bottom,span,h,count,levels,core=False,side=0):
    # Separate insulating panels, spandrels, aluminium caps and gaskets.
    pitch=span/count;step=h/levels
    def piece(k,dd,z,w,l,height,colour):
        if side:b.B(side*(depth+dd),center+k,z,l,w,height,colour)
        else:b.B(center+k,depth+dd,z,w,l,height,colour)
    piece(0,0,bottom+h*.5,span,.078,h,dark)
    for row in range(levels):
        z=bottom+row*step
        for i in range(count):
            x=(i+.5)*pitch-span*.5
            gl=pick(glass[:3] if core else glass[:5])
            piece(x,.048,z+step*.5,pitch-.024,.037,step-.064,gl)
            if not core:
                piece(x,.074,z+step*.144,pitch-.055,.03,step*.238,spandrel)
                if rng.random()<.108:
                    piece(x,.073,z+step*.675,pitch-.115,.025,step*.58,glass[5])
                if i%3==1 and row>0 and rng.random()<.38:
                    piece(x,.101,z+step*.847,pitch-.08,.032,step*.216,glass[2])
            if not core or i%2==0:piece(x,.105,z+step*.769,pitch,.052,.041,grey)
        piece(0,.13,z+.048,span,.119,.09,grey)
        if not core:
            piece(0,.121,z+step*.265,span,.09,.061,alu)
            piece(0,.125,z+step*.772,span,.111,.052,alu)
            piece(0,.146,z+step-.22,span,.141,.09,dark)
    for j in range(count+1):
        x=j*pitch-span*.5
        piece(x,.134,bottom+h/2,.066 if j%3 else .097,.129,h,grey if core else alu)

def library(c,part):
    b=Batch()
    for s in (-1,1):
        curtain(b,s*24.7,49.689,6.43,28.36,24.74,18,6)
        for z,l,n in [(30,38.9,25),(-2,23.95,15)]:curtain(b,z,39.05,6.43,l,24.74,n,6,side=s)
        for j in range(7):
            z=6.18+j*4.18
            b.B(24.7*s,50.51,z+.12,30.19,.17,.079,grey)
            b.B(24.7*s,50.51,z+.35,30.19,.12,.066,ivory)
            b.B(24.7*s,50.45,z+.045,30.17,.32,.078,alu)
        for j in range(3):
            b.B(24.7*s,50.22,32.25+.198*j,30.35,.523,.114,grey)
        b.B(24.7*s,49.71,32.91,30.58,1.83,.13,alu)
        # Vertical screens and soffit ribs celebrate the end of each slab.
        for i in range(9):
            b.B(s*(12.1+i*3.11),49.8,4.66,.32,1.89,3.4,stoneB)
        for j in range(12):
            b.B(s*(10.31+j*2.28),52.632,1.97,2.266,.189,3.14,granite)
        for j in range(5):
            b.B(10.14*s,45.2+j*.88,19.05,.41,.147,25.61,ivory)
        for j in range(6):
            b.B(s*10.15,47.25,8.04+j*4.18,.255,5.6,.18,grey)
    curtain(b,0,43.415,5.37,19.19,25.993,14,11,True)
    # Fine crown ribs and a shallow curved skylight.
    for j in range(25):
        x=-9.6+j*.8
        z=31.45+.997*(1-(x/9.6)**2)
        b.B(x,35.82,z,.769,16.46,.13,glass[3])
        b.B(x-.39,35.82,z+.06,.067,16.5,.125,ivory)
        b.B(x,43.96,(31.33+z)/2,.79,.126,z-31.21,spandrel)
        b.B(x,44,z+.1,.832,.28,.141,alu)
    b.finish('图书馆 · 玻璃单元与铝合金竖梃',c)
    # The original signs are replaced by extruded meshes for close views.
    for j,char in enumerate('图书馆'):
        inscription(c,part,char,0,43.898,27.42-4.86*j,3.04,3.24,red,.319,'STXINGKA.TTF')
    inscription(c,part,'L I B R A R Y',0,43.83,11.32,8.14,.869,brass,.193,'times.ttf')
    b=Batch()
    b.B(0,52.56,5.81,16,.29,3.58,dark)
    for j in range(12):
        x=(j-5.5)*1.285
        b.B(x,52.74,5.838,1.223,.102,3.35,glass[0 if j%3 else 3])
        b.B(x-.613,52.827,5.889,.059,.161,3.42,metal)
        if j in [1,2,4,5,6,7,9,10]:
            b.B(x+(.41 if j in [1,4,6,9] else -.41),52.94,5.48,.037,.069,.85,brass)
    for h in (4.34,6.97,7.36):b.B(0,52.84,h,15.8,.17,.091,alu)
    b.B(0,52.69,7.844,21.87,6.35,.19,grey)
    for i in range(25):
        x=(i-12)*.884
        b.B(x,52.78,7.675,.079,6.53,.204,alu)
        if not i%3:b.B(x,53.49,7.55,.04,4.81,.035,light)
    b.B(0,56,7.75,21.91,.21,.411,alu)
    b.B(0,55.99,7.588,21.85,.224,.063,tan)
    for s in (-1,1):
        for j in range(2):
            x=s*(7.86+1.74*j)
            b.B(x,54.58,5.8,.32,.5,3.62,alu)
            b.span((x,-55.72,7.9),(x,-50.5,10.26),.045,metal,.036,n=10)
        # Guard rails run parallel to the stair ends and intermediate landings.
        for x in [s*14.34,s*5.12,s*20.44,s*27.56]:
            length=13 if abs(x)<15 else 7
            rise=4.2 if abs(x)<15 else 3.52
            def pt(a,dz):return (x,-52-length*a,.22+rise*(1-a)+dz)
            for j in range(11):
                t=j*.1
                b.span(pt(t,-.21),pt(t,1.014),.047,metal,n=8)
                b.span(pt(t,-.14),pt(t,.14),.089,alu,n=8)
            for h in [.455,1.02]:b.span(pt(0,h),pt(1,h),.053 if h>1 else .032,metal,n=10)
        for i in range(10):
            b.B(24*s,52+.7*i+.683,.116+3.52*(1-i/10),7.39,.092,.043,granite)
        for j in range(8):
            x=s*(15.08+.614*j)
            b.B(x,52.58,3.82,.593,1.72,.195,stoneA)
        # Retaining walls and grass terraces.
        for j in range(5):
            y=53.2+1.94*j;z=3.397-.614*j
            b.B(s*33.42,y,z*.5,9.9,1.96,z,stoneB)
            b.B(s*33.42,y,z+.03,9.7,1.83,.15,sod)
            b.B(s*33.42,y+.91,z,.0+9.96,.14,.17,stoneA)
            b.B(s*17.44,y,z*.5,5.71,1.96,z,stoneB)
            b.B(s*17.44,y,z+.02,5.51,1.82,.19,sod)
    for i in range(19):
        z=.132+4.2*(1-i/19)
        b.B(0,52+13*(i+.94)/19,z,28.985,.11,.029,granite)
    b.finish('图书馆 · 门厅、雨篷与台阶',c,.013)


def lamp(b,x,d,h=4.25):
    for r,z,l,m in [(.163,0,.41,graphite),(.096,.37,h-.65,grey),(.154,h-.28,.16,metal),(.173,h-.12,.435,light),(.24,h+.31,.052,graphite)]:
        b.span((x,-d,z),(x,-d,z+l),r,m,n=10,caps=True)
    for i in (-1,1):b.B(x+.162*i,d,h+.09,.025,.027,.456,graphite)
    b.span((x,-d,h+.36),(x,-d,h+.52),.248,graphite,.076,n=12,caps=True)

def forecourt(c):
    b=Batch()
    # Forecourt seams and granite edging, retaining the cross-axis through the lawns.
    b.B(0,72,.012,101,16.8,.036,paving)
    b.B(0,125,.013,14.87,90,.048,paving)
    b.B(0,143,.009,101,10.27,.077,paving)
    b.B(0,177,.011,23.22,14.51,.038,paving)
    b.B(0,201,.014,14.87,33.58,.045,paving)
    for s in (-1,1):
        for off in [6.11,7.35]:
            b.B(s*off,125,.047,.145,88.84,.024,granite)
        for d in [65.25,79.31,138.4,147.7]:
            b.B(s*28,d,.063,40.6,.23,.032,granite)
        for j in range(4):
            lamp(b,s*8.61,89+33.43*j,3.43)
        for j in range(4):
            for i in range(5):
                d=90.34+j*28+i*1.57
                b.B(s*10.82,d,.134,3.65,1.48,.25,stoneB)
                b.B(s*10.82,d,.264,3.45,1.35,.077,sod)
        for d in [84,202,159,126]:
            for x in (18,32,43):
                for i in range(5):b.B(s*x,d+.123*i,.554,2.52,.113,.082,tan)
                for i in [-1,1]:b.B(s*x+.92*i,d+.235,.28,.126,.58,.49,graphite)
    # Circular inlay, and a recessed, quieter centre.
    for r,z,m in [(7.41,.067,granite),(6.9,.076,stoneA),(5.9,.087,granite),(5.55,.092,paving)]:
        b.span((0,-143,.02),(0,-143,z),r,m,n=96,caps=True)
    b.finish('广场 · 铺装与庭院灯',c,.011)
    # Anatomical bronze busts, with tapered necks, sloping shoulders and stone plinths.
    bronze=stone('铸铜 · 深棕绿锈','5d493b',.48,.48,6,.033)
    copper=stone('铸铜 · 棕褐','75604a',.55,.45,9,.017)
    b=Batch()
    for s in (-1,1):
        for j,d in enumerate((104,121,132,160,181)):
            x=21*s;a=.5*pi*(-s)+u(-.27,.27)
            b.B(x,d,.126,1.94,1.88,.24,graphite)
            b.B(x,d,.87,1.28,1.04,1.4,granite)
            b.B(x,d,1.578,1.37,1.16,.112,graphite)
            b.B(x-s*.65,d,1.11,.041,.475,.55,tan)
            pt=lambda xx,yy,zz:(x+xx*cos(a)+yy*sin(a),-d+xx*sin(a)-yy*cos(a),zz)
            m=pick((bronze,copper))
            for z,rx,ry,t in [(1.641,.42,.27,0),(1.82,.54,.28,0),(1.997,.479,.25,0),(2.1,.236,.211,0),
                 (2.17,.156,.144,.005),(2.261,.139,.165,.038),(2.31,.166,.19,.053),
                 (2.355,.181,.207,.046),(2.518,.197,.235,.013),(2.64,.2,.222,0),(2.748,.16,.186,-.024),(2.79,.081,.107,-.02),(2.809,.021,.023,-.02)]:
                i=len(b.v)
                for k in range(18):
                    p=tau*k/18
                    b.v.append(pt(rx*cos(p),ry*sin(p)+t,z))
                if z>1.642:
                    for k in range(18):
                        l=(k+1)%18
                        b.f.append((i+k-18,i+k,i+l,i+l-18));b.mi.append(b.idx(m))
            b.span(pt(0,.234,2.425),pt(0,.211,2.562),.053,m,.021,n=6,caps=True)
            for k in [-1,1]:
                b.span(pt(.027*k,.235,2.564),pt(.146*k,.173,2.562),.024,m,n=5)
                b.span(pt(.187*k,.014,2.403),pt(.194*k,.012,2.538),.043,m,n=6)
                b.span(pt(.203*k,.147,2.118),pt(.053*k,.272,1.785),.049,m,.029,n=5)
    b.finish('工业文化长廊 · 群像示意',c,.012)

def gate(c,part):
    b=Batch()
    inscription(c,part,'湖 北 工 业 大 学',-2,611.638,8.61,13.56,1.17,brass,.075,'simkai.ttf',True)
    b.B(-2,611.528,8.607,16.78,.144,2.054,stoneA)
    for z in (7.63,9.553):b.B(-2,611.61,z,16.49,.04,.041,granite)
    for s in [-1,1]:
        # Profiled lintels, stone courses, finials and side relief panels.
        for off,h in [(14.88,10.4),(8.74,12.2)]:
            x=-2+s*off
            b.B(x,611,h/2,1.155,1.399,h,stoneB)
            for k in range(2,int(h/1.04)):
                b.B(x,611,1.042*k,1.159,1.406,.014,granite)
            for z,w,d,t,m in [(.195,1.72,1.727,.39,granite),(.46,1.571,1.63,.179,stoneB),
                 (.857,1.38,1.51,.718,stoneA),(1.231,1.494,1.66,.16,granite),(1.38,1.375,1.563,.125,stoneB),
                 (h-.222,1.2,1.532,.105,granite),(h-.12,1.33,1.532,.128,stoneB),
                 (h+.024,1.405,1.637,.12,stoneA),(h+.138,1.16,1.436,.077,stoneB)]:
                b.B(x,611,z,w,d,t,m)
            for dx in (-.475,.475):b.B(x+dx,611.704,h/2+.533,.03,.037,h-1.947,granite)
        x=-2+s*11.81
        b.B(x,611.622,7.89,4.87,.149,1.823,granite)
        b.B(x,611.699,7.89,4.629,.12,1.562,stoneA)
        for j in (-1,1):
            b.B(x,611.769,7.895+.695*j,4.43,.038,.042,stoneB)
            b.B(x+2.199*j,611.768,7.887,.045,.031,1.391,stoneB)
        for k in range(4):
            cx=x+(k-1.5)*1.038
            for q in range(30):
                def f(t):return (cx+.433*cos(t),-611.793,7.887+.458*sin(t))
                b.span(f(q*tau/30),f((q+1)*tau/30),.025,stoneB,n=5)
                def g(t):
                    r=.235+.075*cos(5*t)
                    return (cx+r*cos(t),-611.78,7.887+r*sin(t))
                b.span(g(q*tau/30),g((q+1)*tau/30),.052,stoneB,n=6)
        # Pier-side cut stone bollards with spherical finials.
        x=-2+9.77*s
        for k in range(12):
            h=k*pi/12
            b.span((x,-613.7,2.038-.473*cos(h)),(x,-613.7,2.038-.473*cos(h+pi/12)),.479*sin(h),stoneB,.479*sin(h+pi/12),n=18)
        b.B(x,613.7,1.29,1.14,1.14,.315,granite)
        for j in range(38):
            dx=-2+s*(15.79+j*1.018)
            b.B(dx,611.75,.557,.084,.084,1.1,alu)
            for i in range(4):b.B(dx+s*.2*i,611.75,.514,.032,.034,.978,metal)
        for z in (.16,1.03):b.B(-2+s*34.3,611.75,z,37.44,.051,.062,alu)
    tile=stone('琉璃瓦 · 赤陶','8b5537',.419,grain=7,bump=.016)
    for i in range(65):
        x=-2+(i-32)*.267
        b.span((x,-612.11,9.922),(x,-611,10.543),.085,tile,.088,n=10,caps=True)
        b.span((x,-612.14,9.92),(x,-612.12,9.929),.103,tile,n=12,caps=True)
    b.span((-10.82,-611,10.57),(6.82,-611,10.57),.138,tile,n=12,caps=True)
    b.finish('东门 · 石构、题字与瓦作',c,.015)

def path(c):
    b=Batch()
    # Road paint lives a few mm above the wearing course.
    b.B(-2,624,.052,209,20,.073,road,.19)
    b.B(-2,610.01,.056,26.511,16.9,.064,road)
    b.face([(-10.01,-611.973,.348),(-10.01,-615.448,.093),(6.19,-615.448,.093),(6.19,-611.973,.348)],road)
    b.B(-3.134,635.75,.045,170,5,.086,paving,.19)
    b.B(-4.134,643.32,.046,170,11,.08,road,.19)
    for s in (-1,1):
        b.B(-2,624+s*9.46,.098,206,.151,.017,white,.19)
        b.B(-2,624+s*.142,.091,206,.115,.017,yellow,.19)
        for i in range(-12,13):
            b.B(-2+i*7.2,624+s*4.66+i*7.2*.1923,.108,3.2,.15,.012,white,.19)
        b.B(-2+s*11.599,613.31,.113,4.37,3.31,.065,paving)
        for j in range(12):
            b.B(-2+s*(.562+j*1.182),618.78+((j+.5)*.229*s),.095,.536,3.7,.009,white,.19)
        for j in range(12):
            b.B(-1.5+s*10.11+(j-5.5)*(-.083),567.91+j*3.861,.421,3.42,3.834,.069,paving,.0217)
    b.B(-1.5,589,.31,16.281,45.84,.075,road,.0217)
    b.B(-1.5,589,.357,.193,45.84,.019,yellow,.0217)
    for s in (-1,1):b.B(-1.5+s*7.72,589,.358,.123,45.87,.021,white,.0217)
    b.B(-1,510.5,.036,23,111,.063,road)
    b.B(-.565,413.5,.029,14.9,82.92,.04,road,.012)
    b.B(.51,310,.034,14.93,124,.03,road,.0073)
    b.B(-.565,413.5,.062,.162,82.89,.022,yellow,.012)
    b.B(.51,310,.062,.162,123.97,.022,yellow,.0073)
    for s in (-1,1):
        b.B(-1+s*10.89,510.5,.078,.128,110.64,.013,white)
        b.B(-1+s*.144,510.5,.079,.083,110.45,.013,yellow)
        b.B(-1+s*11.6,510.5,.152,.28,110.7,.247,granite)
        for j in range(17):b.B(-1+s*5.51,458.2+j*6.3,.079,.132,2.8,.015,white)
        for d in (468,496,525,553):lamp(b,-1+s*12.12,d,5.12)
    for d in [463,559]:
        for i in range(19):b.B(-1+(i-9)*1.13,d,.091,.527,3.87,.016,white)
    b.finish('南李路、厚德桥与晨曦路 · 路面与标线',c)

def first(c,parts):
    # New rain screens, recessed ribbon glazing and orthogonal tile reveals.
    b=Batch()
    for s in [-1,1]:
        for z in (0,1,2,3):
            h=4.244*z
            b.B(s*29.72,434.512,h+1.078,35.26,.255,1.464,ivory)
            b.B(s*29.72,434.656,h+1.736,35.26,.16,.115,grey)
            b.B(s*29.72,434.491,h+2.971,35.26,.24,2.349,pick(glass))
            for i in range(27):
                x=s*(12.89+1.311*i)
                b.B(x,434.681,h+2.964,.066,.141,2.44,alu)
            b.B(s*29.72,434.648,h+3.633,35.26,.119,.091,alu)
        for j in range(20):
            b.B(s*11.52,439.741,.594+1.149*j,6.298,.258,1.135,stoneA)
        for j in [-1,0,1]:b.B(s*11.52+1.562*j,439.89,11.55,.019,.055,22.87,granite)
        for i in range(5):
            x=s*(i+.5)*1.633
            for j in range(8):
                b.B(x,452.061,7.87+j*1.568,1.617,.069,1.554,stoneA)
        # Upper edge and detailed corner around the north wing.
        x=s*69
        for i in range(14):
            b.B(x,487.533,.805+i*1.563,16.914,.109,1.548,stoneA)
        for j in range(9):b.B(x+1.842*(j-4),487.588,11,.013,.014,21.83,granite)
        for f in range(5):
            z=4.27*f
            b.B(s*60.17,466,z+1.01,.29,42.61,1.39,ivory)
            b.B(s*60.046,466,z+1.716,.216,42.639,.104,grey)
            for j in range(20):
                d=446.8+j*2.08
                b.B(s*60.219,d,z+2.92,.116,2.063,2.31,pick(glass[2:]))
                b.B(s*60.113,d-1.01,z+2.92,.166,.093,2.35,grey)
            b.B(s*60.057,466,z+3.69,.147,42.66,.092,grey)
        b.B(s*60.036,466,21.75,.352,42.692,.725,ivory)
        b.B(s*69,487.643,22.1,17.28,.37,.221,ivory)
    b.B(0,452.099,6.95,16.91,.21,.176,tan)
    b.B(40.8,470,.031,38.17,54,.049,grass_mat())
    b.B(54.17,471,.045,5.32,55,.077,road)
    for xx in [51.47,56.93]:
        b.B(xx,471,.105,.2,55,.18,stoneB)
    b.B(65.3,491,.049,17.67,7.04,.083,paving)
    b.B(40.8,500.93,.027,41.83,4.16,.042,paving)
    b.B(47.9,470.97,.054,7.16,1.52,.077,paving)
    for i in range(9):
        b.B(59.61,450+i*4.1,10.94,.16,.231,21.437,stoneB)
    for i in range(5):
        b.B(59.61,466,1.16+4.27*i,.37,42.72,.785,ivory)
        for j in range(42):
            b.B(59.397,445.66+j*.993,1.16+4.27*i,.057,.066,.785,grey)
    b.B(59.33,466,21.999,.92,43.36,.14,metal)
    for x in [27.55,36.49,45.21]:
        lamp(b,x,498.35,3.4)
    for i in range(7):
        b.B(57.06,445.99+i*5.85,.372,1.371,4.76,.72,sod)
    for j in range(16):
        b.B(58.438,451.44+2.35*j,.121,3.372,.105,.025,white)
    for i in range(9):
        for j in range(4):
            b.B(59.781,448.893+i*4.566,1.34+4.29*j,.44,.811,.494,alu)
            b.B(59.543,448.893+i*4.566,1.34+4.29*j,.042,.635,.38,grey)
            for k in range(4):b.B(59.51,448.893+i*4.566,1.213+4.29*j+k*.071,.021,.599,.018,ivory)
    for k in range(5):
        b.B(39.372+2.261*k,490.53,.16,2.113,1.329,.24,stoneB)
        b.B(39.372+2.261*k,490.53,.309,1.968,1.166,.105,sod)
    shrubs=[m for m in D.meshes if m.name.startswith('杜鹃与黄杨')]
    for i in range(26):
        scale=u(.58,1.14)
        instance(pick(shrubs[:4]),c,'电气楼 · 黄杨',(56.87,-446.14-1.62*i,.252),(1.03,.978,scale),u(0,tau))
    for i in range(10):
        instance(pick(shrubs),c,'电气楼 · 灌木',(38.82+1.092*i,-490.56,.297),(.65,.58,u(.58,.84)),u(0,tau))
    trees=[m for m in D.meshes if m.name.startswith('香樟 · 近景')]
    instance(trees[1],c,'电气楼 · 香樟',(36.53,-450,.024),(.97,.92,1.02),.57)
    instance(trees[3],c,'电气楼 · 香樟',(72,-498,.024),(1.32,1.31,1.29),.28)
    b.B(59.66,446.3,11.6,1.014,5.91,23.08,stoneA)
    for i in range(5):
        for j in range(20):
            b.B(59.08,444.0+1.128*i,.67+1.14*j,.185,1.107,1.125,stoneA)
    b.B(59.266,446.3,23.19,1.86,6.23,.15,alu)
    for j in range(10):b.B(0,449.77-j*2.966,6.737,11.83,.19,.049,light)
    b.finish('教一 · 幕墙与通道',c,.009)
    inscription(c,parts['t1'],'湖北工业大学',0,452.159,15.59,12.41,1.98,brass,.121,'simkai.ttf',True)
    inscription(c,parts['t1'],'HUBEI UNIVERSITY OF TECHNOLOGY',0,452.179,13.441,12.33,.48,red,.11,'times.ttf')
    inscription(c,parts['electric'],'电 气 楼',69,487.718,15.98,6.53,1.542,dark,.167,'simhei.ttf')
    inscription(c,parts['electric'],'ELECTRICAL BUILDING',69,487.71,14.43,6.45,.426,dark,.104,'times.ttf')


def sports(c):
    b=Batch()
    paint=sheet('场地 · 篮球架','0a5c5b',.51,.34)
    net=sheet('球网','cfdbda',.72,0)
    for s in (-1,1):
        x=139+52.5*s
        for k in range(26):
            d=295-3.659+k*.293
            b.span((x,-d,2.534),(x+s*2.137,-d,.126),.009,net,n=4)
        for j in range(10):
            t=j*.11
            b.span((x+2.14*s*t,-291.34,2.534-t*2.406),(x+2.14*s*t,-298.66,2.534-t*2.406),.012,net,n=4)
        for j in range(6):
            d=253.4+j*16.63
            x=29+s*13.1
            b.B(x,d,.367,1.43,1.01,.68,paint)
            b.span((x,-d,.61),(x-.63*s,-d,3.34),.105,paint,n=8)
            b.span((x-.63*s,-d,3.34),(x-1.6*s,-d,3.15),.091,paint,n=8)
            b.B(x-1.71*s,d,3.494,.124,1.79,1.054,white)
            b.B(x-1.79*s,d,3.514,.035,1.159,.664,paint)
            for k in range(14):
                def rim(t):return (x-2.06*s+.216*cos(t),-d+.216*sin(t),3.09)
                b.span(rim(k*tau/14),rim((k+1)*tau/14),.029,red,n=4)
        for i in range(20):
            b.B(139+(i-9.5)*8.62,295+s*50.86,1.011,.123,.097,2,metal)
        for i in range(4):
            b.B(139,295+s*50.86,.15+.59*i,164.67,.05,.059,metal)
    for x,d in [(57,246),(221,246),(57,343),(221,343)]:
        for j in range(36):b.B(x,d-.452,.58*j+.39,.718,.121,.067,metal)
        for i in (-1,1):b.B(x+.332*i,d-.477,10.71,.044,.072,20.936,metal)
        b.B(x,d,19.29,5.08,1.71,.145,graphite)
        for i in range(11):b.B(x-2.5+i*.5,d-.69,19.82,.043,.043,1.034,metal)
        b.B(x,d-.69,20.34,5.089,.044,.061,metal)
    b.finish('球场 · 场地设施',c)

