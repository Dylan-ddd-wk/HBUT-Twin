"""Instanced trees. Trunk origins follow the glTF model, crowns and planting beds are illustrative."""
from studio import *
from random import Random
rng=Random(27160)
rr,u,pick=rng.random,rng.uniform,rng.choice

def leafpaint(name,color):
    m,t,p=get_mat(name,color,.7)
    p.inputs['Specular IOR Level'].default_value=.22
    p.inputs['Sheen Weight'].default_value=.09
    # Share detail meshes but vary their hue and brightness per planted instance.
    obj=node(t,'ObjectInfo',(-822,424))
    k=remap(t,(-551,558),obj.outputs['Random'],0,1,.68,1.25)
    leaf=mix(t,'MULTIPLY',(-209,547),1,color,k)
    plug(t,leaf,p.inputs['Base Color'])
    # Thin leaves scatter light even on the face away from the key.
    trans=node(t,'BsdfTranslucent',(332,607),Color=leaf)
    sh=node(t,'MixShader',(672,389),.22,p.outputs['BSDF'],trans.outputs[0])
    t.nodes['Material Output'].location=(952,380)
    plug(t,sh.outputs[0],t.nodes['Material Output'].inputs[0])
    return m

def vector(a,r,h):return Vector((cos(a)*r,sin(a)*r,h))
def wiggle(q):return Vector((u(-q,q),u(-q,q),u(-q,q)*.68))

def spray(batch,point,rad,n,palette,leafsize,prob):
    # Folded leaf sprays, deliberately irregular in plan and elevation.
    shade=rng.randint(0,len(palette)-2)
    for j in range(n):
        a=u(0,tau);e=u(-1.2,1.2);r=rad*rr()**.35
        mid=point+vector(a,cos(e)*r,.85*r*sin(e))
        theta=a+u(-1,1);l=u(.63,1.35)*leafsize
        along=vector(theta,l,l*u(-.75,.77))
        side=vector(theta+pi/2,l*u(.39,.76),l*u(-.5,.5))
        s=shade
        if rr()<.24:s=rng.randrange(len(palette)-1)
        if rr()<prob:s+=1
        batch.face((tuple(mid-along),tuple(mid-side),tuple(mid+along),tuple(mid+side)),palette[s])

def deciduous(i,bark,palette,full=False):
    b=Batch();ro=u(0,tau);height=u(8.6,10.25)
    spread=u(2.8,3.65);tall=i%4==0
    if tall:spread*=.79
    foot=Vector((0,0,-.09));fork=vector(ro,.11,u(2.1,3.31))
    top=vector(ro+1.5,.4,height-.75)
    b.span(foot,fork,.215,bark,.142,n=9)
    for j in range(5):b.span(vector(j*1.265,u(.33,.57),-.08),fork*.29,.092,bark,.044,n=5)
    trunk=[fork]
    for j in range(1,7):
        x=fork.lerp(top,j/6)+wiggle(.19)
        b.span(trunk[-1],x,.148-.019*j,bark,.129-.019*j)
        trunk.append(x)
    # The large and small crowns use the same branch grammar at two densities.
    n=18 if full else 14
    for j in range(n):
        t=j/n
        a=j*2.3999+ro+u(-.29,.29)
        h=(height-4.45)*t+3.86+u(-.56,.54)
        r=(.70+.3*sin(t*pi))*(1-.80*t**3)*spread*u(.74,1.11)
        if j==n-1:r=.29
        A=trunk[int(t*5.7)];C=vector(a,r,h)
        B=A.lerp(C,.54)+wiggle(.31);B.z-=.29
        b.span(A,B,.081,bark,.055,n=6);b.span(B,C,.055,bark,.021,n=5)
        for k in range(5 if full else 4):
            ang=a+k*2.4+u(-.47,.47)
            delta=vector(ang,u(.6,1.15),u(-.43,1.11))
            F=C.lerp(B,.37);G=C+delta
            b.span(F,G,.028,bark,.008,n=4)
            for q in range(6 if full else 5):
                off=wiggle(.6)
                point=G+off
                b.span(G-off*.38,point,.012,bark,.004,n=3)
                spray(b,point,u(.39,.66),29 if full else 18,palette,.156 if full else .219,.41+.25*t)
    return b.mesh(('香樟 · 近景 ' if full else '行道树 · ')+str(i+1))

def evergreen(i,bark,palette):
    b=Batch()
    b.span((0,0,-.06),(0,0,10.1),.197,bark,.023,n=8)
    for j in range(42):
        a=2.4*j+u(-.31,.31);t=j/42
        h=2.1+t*7.93
        r=u(1.26,2.25)*(1-t)**.63
        pt=vector(a,0,h);end=vector(a,r,h+u(-.61,.65))
        b.span(pt,end,.039,bark,.012,n=5)
        for k in range(5):
            f=pt.lerp(end,(k+1)/5)+vector(a+pi*.5,(-1)**k*.22,.17)
            spray(b,f,.51,21,palette,.146,.38)
    return b.mesh('水杉 · '+str(i+1))

def bush(i,palette):
    b=Batch()
    for j in range(52):
        a=j*2.399;h=u(-.32,.92);r=sqrt(1-h*h)*u(.62,.91)
        spray(b,vector(a,r,.51+h*.59),u(.19,.38),31,palette,.09,.39+h*.20)
    return b.mesh('杜鹃与黄杨 · '+str(i+1))

def forest(pts):
    canopy=col('03  景观  |  香樟、银杏与水杉')
    garden=col('04  花园  |  树阵与绿篱')
    bark=stone('香樟 · 树皮','584633',.89,grain=9,bump=.053)
    pal=[
        ['183821','354f24','5c752d','78933d','96a94d'],
        ['193626','2b532d','40672e','577d31','90a54a'],
        ['393f1d','6e681d','959223','b3a637','d5bd50'],
        ['17382b','294931','385e31','607c42','769254'],
        ['642e17','933b1d','b85b28','cb7c37','e4a648'],
        ['25361b','3d5527','4b681e','6b8c2a','879b32'],
        ['273a18','414d1d','647431','759031','9dbb41'],
        ['35152c','652732','7d2c34','9e4934','b66246']
    ]
    lib=[[leafpaint('叶片 '+str(i+1)+' · '+str(j+1),c) for j,c in enumerate(colors)] for i,colors in enumerate(pal)]
    near=[deciduous(i,bark,lib[p],True) for i,p in enumerate([0,1,5,6,2,3,4])]
    base=[deciduous(i,bark,lib[p]) for i,p in enumerate([0,1,5,6,2,3,4,1,3])]
    spires=[evergreen(i,bark,lib[p]) for i,p in enumerate([3,1,5])]
    hedge=[bush(i,lib[p]) for i,p in enumerate([0,1,5,6,7])]
    def tree(x,d,h,style=None):
        if style=='spire':
            mesh=pick(spires)
        else:
            pool=near if (abs(x)<70 and ((60<d<201) or d>408)) or (-355<x< -151 and d>363) else base
            j=style if style is not None else pick([0,0,0,1,1,1,1,2,2,2,3,3,3,4,5,5,5,5,5,6])
            mesh=pool[j]
        s=h/9.7
        instance(mesh,canopy,mesh.name,(x,-d,0),(s*u(.89,1.13),s*u(.9,1.13),s),u(0,tau))
    def shrub(x,d,r,h,j=None):
        mesh=hedge[j] if j is not None else pick(hedge[:4])
        instance(mesh,garden,'绿篱',(x,-d,.028),(r,r*.91,h/1.32),u(0,tau))
    for x,y,h in pts:
        d=-y
        if 22<x<61 and 445<d<515:continue
        # Keep the river course open where the coarse source used a painted bank.
        style=None
        if abs(d-74)<12 and abs(x)>55:style='spire'
        if abs(x)<34 and d>442:style=pick([0,1,3,5])
        if style is None and rr()<.106:style='spire'
        tree(x,d,h,style)
    for side in [-1,1]:
        for i in range(5):
            shrub(32+side*7.5+i*2.58,447.01,1.56,1.28,1)
        for d in [105,173]:
            for j in range(8):shrub(side*37,d-18+j*5.42,u(1.23,1.92),u(1.56,2.23))
        for j in range(31):
            shrub(side*12.22,462+j*2.12,1.28,1.19,3)
            if j%2==0:shrub(side*15.4,462+j*2.08,2.18,2.83,2)
        for off in (86,186):
            for i in range(19):
                shrub(side*(10+i*1.74),off,.98,.73,4 if i%6==0 else 2)
        for j in range(5):
            x=side*(29.1+j*3.91)
            shrub(x,63.2,1.9,1.48)
            shrub(x-.72,64.83,1.34,.87,4)
        for j in range(10):
            x=side*(9.7+j*3.33)
            shrub(x,80.7,1.49,u(1.2,1.48),0)
        for j in range(5):
            tree(side*(36.4+j*3.53),u(53,61),u(6.9,9.1),pick([1,3,5]))
        for d in (91,125,151,187):tree(side*32.1,d,u(7.7,10.5),pick([1,3,4,0]))
        for j in range(16):
            tree(-2+side*(19.4+4.2*j),u(605,609),u(7.2,12.3),pick([1,0,5,3]))
            shrub(-2+side*(19.7+4.21*j),610,u(2.3,2.9),u(1.2,2.5),1)
        for j in range(11):
            shrub(-2+side*(17.4+1.75*j),613.1,1.13,.98,3)
    for i in range(24):
        a=i*tau/24;shrub(-164+15.7*cos(a),364+15.7*sin(a),1.77,2.41,3)
    print('Landscape |',len(canopy.objects),'trees',len(garden.objects),'shrubs',flush=True)

