"""River, stone revetments, planting, parapets and a continuous city horizon."""
from studio import *
from botany import leafpaint,vector,wiggle
import architecture as design
r=Random(34152)
u,pick=r.uniform,r.choice

def pond():
    m,t,p=get_mat('巡司河 · 水面波纹','193832',.062,.17)
    plug(t,1.333,p.inputs['IOR'])
    plug(t,.6,p.inputs['Coat Weight']);plug(t,.074,p.inputs['Coat Roughness'])
    plug(t,1.335,p.inputs['Coat IOR'])
    pos=node(t,'NewGeometry',(-1500,-40)).outputs['Position']
    axis=node(t,'VectorMath',(-1250,30),pos,(.56,2.2,1))
    axis.operation='MULTIPLY'
    wave=noise(t,(-919,84),axis.outputs[0],1.39,3,.54,.157)
    tiny=noise(t,(-902,-385),axis.outputs[0],5.2,3,.56,.136)
    relief(t,p,mix(t,'MIX',(-507,-74),.245,wave,tiny),.045,.46)
    low=noise(t,(-881,509),pos,.036,3,.55,.4)
    plug(t,ramp(t,(-532,440),low,[(.08,'0c2925'),(.58,'2b4943'),(.88,'416058')]),p.inputs['Base Color'])
    return m

def willow(i):
    b=Batch()
    bark=design.graphite
    greens=[leafpaint('柳叶 · '+q,q) for q in ['2f4e26','507031','68803a','415d32','4c6c28']]
    knot=vector(.55*i,.44,2.21)
    b.span((0,0,-.12),knot,.31,bark,.173,n=9)
    for j in range(15):
        h=j*2.4+u(-.2,.2)
        q=vector(h,u(2.16,4.8),u(4.53,7.82))
        t=(q+knot)*.5+Z*.67+wiggle(.42)
        b.span(knot,t,.117,bark,.07)
        b.span(t,q,.07,bark,.024,n=5)
        for f in range(7):
            p=q+wiggle(1.28)
            b.span(q*.6+t*.4,p,.034,bark,.012,n=4)
            for g in range(4):
                a=h+f*.74+g
                base=p+wiggle(.415);prev=base
                length=min(u(1.6,5.4),base.z-.43)
                color=pick(greens)
                dr=u(.2,.84)
                for k in range(13):
                    z=(k+1)/13
                    tip=base+vector(a,dr*sqrt(z)+.07*sin(10*z),-length*z)
                    b.span(prev,tip,.008,greens[0],.003,n=3)
                    for side in [-1,1]:
                        sidevec=vector(a+2.4*k+side,u(.102,.24),-.21)
                        v=tip+sidevec
                        orth=vector(a+side+2.4*k+pi/2,.061,0)
                        b.face((tuple(prev),tuple(v+orth),tuple(v-Z*.144),tuple(v-orth)),color)
                    prev=tip
    return b.mesh('垂柳 · '+str(i+1))

def reeds():
    b=Batch()
    leaves=[leafpaint('菖蒲 · '+q,q) for q in ['4c6127','767b2f','869143','545b21']]
    for n in range(120):
        a=u(0,tau);p=vector(a,u(0,.58),0)
        v=p+vector(a,u(.05,.32),u(.18,.73))
        orth=vector(a+pi/2,.029,0)
        b.face((tuple(p+orth),tuple(p-orth),tuple(v)),pick(leaves))
    return b.mesh('菖蒲')

def river(c,site):
    water=pond()
    w=Batch()
    g=Batch()
    line=[Vector((x,-d,0)) for x,d in site['river']]
    def perp(j):
        x,y,z=(line[min(j+1,len(line)-1)]-line[max(j-1,0)]).normalized()
        return Vector((-y,x,0))
    def defined(j,d,h):
        return tuple(line[j]+perp(j)*d+Z*h)
    trees=[willow(i) for i in range(3)];weeds=reeds()
    shrub=[m for m in D.meshes if m.name.startswith('杜鹃与黄杨')]
    needle=[m for m in D.meshes if m.name.startswith('水杉')]
    broad=[m for m in D.meshes if m.name.startswith('行道树')]
    for j in range(len(line)-1):
        def A(d,h):return defined(j,d,h)
        def B(d,h):return defined(j+1,d,h)
        w.face([A(-18.26,.079),B(-18.26,.079),B(18.26,.079),A(18.26,.079)],water)
        L=(line[j+1]-line[j]).length
        if abs(line[j].x)>860 or L<.08:continue
        for s in (-1,1):
            cuts=max(1,round(L/2))
            for k in range(cuts):
                def point(a,d,h):
                    return Vector(A(d*s,h)).lerp(Vector(B(d*s,h)),a/cuts)
                x,_,_=point(k+.5,18,.23)
                if abs(x+1)<14 or abs(x+382)<7.8 or abs(x+553)<6.6 or 557<x<579:continue
                for d,h,d2,h2,m in [(17.9,.034,17.99,.324,design.granite),(17.99,.324,18.83,.33,design.stoneB),
                          (18.83,.33,21.85,.116,design.sod),(21.85,.116,23.53,.007,design.sod)]:
                    g.face([point(k,d,h),point(k+1,d,h),point(k+1,d2,h2),point(k,d2,h2)],m)
            n=max(1,round(L/3.86))
            for k in range(n):
                def where(d,h,extra=0):
                    return Vector(A(s*d,h)).lerp(Vector(B(s*d,h)),(k+.5+extra)/n)
                v=where(19,.27)
                x,d=v.x,-v.y
                if abs(x+1)<20 or abs(x+382)<12 or abs(x+553)<10 or 541<x<587:continue
                north=s>0
                openview=north and -282<x<-236
                if -335<x<-298 and not north:continue
                if r.random()<.72:
                    for q in range(3):
                        pt=where(u(16.97,17.82),.058,u(-.49,.49))
                        sc=u(.56,1.39)
                        instance(weeds,c,'菖蒲',pt,(sc,sc,u(.64,1.42)),u(0,tau))
                if openview:continue
                if r.random()<.61:
                    sc=u(.97,2.04)
                    instance(pick(shrub[:4]),c,'滨水灌木',where(19.16,.25), (sc,sc,u(.69,1.33)),u(0,tau))
                if r.random()<.145 and abs(x)<550:
                    sc=u(.94,1.56)
                    instance(pick(trees),c,'垂柳',where(19.87,.168),(sc,sc,sc),u(0,tau))
                if r.random()<.69 and abs(x)<614:
                    sc=u(1.28,2.15)
                    instance(pick(needle if r.random()<.63 else broad),c,'滨水林带',where(u(23.4,28.5),0),(1.08,1.08,sc),u(0,tau))
    w.finish('巡司河 · 天空与树影',c)
    g.finish('水岸 · 青石护坡',c)
    # Timber terrace with a light railing along the pavilion side.
    b=Batch()
    for i in range(121):
        x=-270+i*.241
        y=-402.6-.258*(x+270)
        b.B(x,-y,.371,.235,3.76,.176,design.tan,.251)
    for k in range(18):
        x=-270+1.69*k;d=404.27+.258*(x+270)
        b.B(x,d,.89,.089,.104,1.084,design.dark)
    for h in (.657,1.405):b.span((-270,-404.27,h),(-241.27,-411.687,h),.047,design.tan,n=8)
    for j in range(6):
        angle=j*pi/3
        def pos(a,rad,h):
            return (-255+cos(a)*rad,-393+sin(a)*rad,h)
        for k in range(14):
            a=angle
            v=lambda r:Vector(pos(a,4.12*r,6.716-2.027*r)).lerp(Vector(pos(a+pi/3,4.12*r,6.716-2.027*r)),k/14)
            b.span(v(.16),v(1.013),.017,design.dark,.078,n=6)
        b.span(pos(angle,3.98,4.7),pos(angle+pi/3,3.98,4.7),.116,design.graphite,n=7)
        b.span(pos(angle,2.56,2.95),pos(angle+pi/3,2.56,4.46),.075,design.tan,n=5)
        if j==4:continue
        for h in (1.058,1.586):b.span(pos(angle,2.72,h),pos(angle+pi/3,2.72,h),.084,design.tan,n=6)
    b.finish('栈道、瓦垄与木栏杆',c)

def context(c,site):
    # Contextual residential and laboratory blocks are schematic silhouettes.
    buff=[design.sheet('远景 · '+q,q,.76,0) for q in ('a69f93','979692','9a988d','a6a29a','969e9d')]
    g=design.sheet('远景 · 窗','434e55',.39,.17)
    b=Batch()
    b.B(0,-50,-.273,14300,14300,.33,design.sheet('远郊','87918b',.89,0))
    b.B(0,-741,-.014,2345,890,.084,design.grass_mat())
    b.B(-830,115,-.008,522,793,.069,design.grass_mat())
    b.B(542,-110,.007,295,361,.058,design.grass_mat())
    b.B(0,896,.012,2110,352,.044,design.grass_mat())
    b.B(907,290,.006,483,857,.034,design.grass_mat())
    b.B(-885,559,.012,542,745,.04,design.grass_mat())
    for x in [-939,-806,-688,706,812,933]:
        b.B(x,432,.046,12,1167,.034,design.road)
    for d in [765,867,963]:
        b.B(0,d,.04,1840,14,.063,design.road)
    for d in [-193,-103,-12]:
        b.B(534,d,.061,291,11,.054,design.road)
    for z in [-930,-642,-490,-366,-274]:
        b.B(0,z,.031,2707,13.5,.032,design.road)
    for i in range(-8,8):b.B(i*148,-783,.032,13.3,981,.048,design.road)
    b.finish('城市地坪 · 远景衔接',c)
    homes=[]
    for n in range(8):
        b=Batch();L=pick([24,31,36,41]);floors=pick([6,8,11,14,18,26])
        h=floors*3.13
        b.B(0,0,h/2,L,14,h,pick(buff))
        b.B(0,0,h+.24,L+.33,14.46,.478,design.stoneB)
        b.B(L*.19,0,h+1.78,7.62,8,3.49,pick(buff))
        for k in range(floors):
            z=1.6+3.13*k
            for s in (-1,1):
                b.B(0,s*7.04,z,L-1.63,.113,1.429,g)
                b.B(0,s*7.14,z-.79,L-.8,.4,.16,design.stoneA)
                b.B(s*(L/2+.034),2.36,z,.194,3.19,1.548,g)
        for k in range(int(L/3.62)):
            x=-L/2+.91+k*3.62
            b.B(x,0,h/2,.78,14.48,h,pick(buff))
        homes.append(b.mesh('远景楼座 '+str(n+1)))
    grove=[m for m in D.meshes if m.name.startswith('行道树')]
    for i in range(-10,11):
        for j in range(-11,11):
            x=104*i+u(1,18);d=94*j+u(-21,9)
            if -656<x<689 and -309<d<739 and not (x>436 and d<32):continue
            if d>470 and d<704:continue
            tall=u(.58,1.28) if d>40 else u(.42,.91)
            for k in [-1,1]:
                p=x+k*23.1
                instance(pick(homes),c,'街区体量 · 示意',(p,-d,0),(1,1,tall),.06 if j%2 else -.08)
                if (-634<p<687 and -815<d<-361) or (405<p<744 and -315<d<35):
                    for n in range(3):instance(pick(grove),c,'背景林',(p+n*9,-d-13-u(1,34),0),(1.5,1.62,u(.91,1.91)),u(0,tau))
    for i in range(46):
        x=418+u(-22,55)
        d=-259+i*6.56
        instance(pick(grove),c,'北侧绿带',(x,-d,0),(1.72,1.77,u(1.3,2.43)),u(0,tau))
    for j in range(5):
        for i in range(111):
            x=-437+i*8.56+u(-3,3)
            d=-264-j*6.45+u(-2.8,2.8)+.057*x
            instance(pick(grove),c,'防护绿带',(x,-d,0),(u(1.16,2),u(1.17,2),u(.84,1.67)),u(0,tau))
    for i in range(5):
        for j in range(32):
            x=-484+i*18+u(-5,5)
            d=-181+11.6*j
            instance(pick(grove),c,'西侧林带',(x,-d,0),(2,1.6,u(1.0,1.84)),u(0,tau))
    # A planted verge beyond Nanli Road keeps the rear hemisphere coherent.
    b=Batch()
    b.B(-10,691,.063,381,85,.065,design.grass_mat(),.19)
    b.B(-10,664,.107,366,4,.08,design.paving,.19)
    b.B(-10,701,.11,351,11,.082,design.road,.19)
    for s in [-1,1]:
        b.B(s*231,673+.19*s*231,.041,276,69,.031,design.grass_mat(),.19)
        b.B(s*145,624+.19*s*145,.067,83,19,.077,design.road,.19)
    for j in range(-14,15):
        for k in [651,675,713]:
            x=10*j+u(-1.1,1.1);d=k+.192*x+u(-1.2,1.2)
            instance(pick(grove),c,'南李路 · 行道树',(x,-d,0),(1.26,1.23,u(1.04,1.66)),u(0,tau))
        if j%2==0:design.lamp(b,10*j,650+.19*10*j,5.68)
    for j in range(-7,8):
        x=j*43
        if abs(x)<20:continue
        instance(pick(homes[:5]),c,'路南 · 远景',(x,-732-abs(x)*.021,.1),(1.27,1.4,u(.42,.76)),.04)
    b.finish('南李路 · 街道与林地示意',c)
    # Low-detail distant buildings fade into the atmospheric perspective.
    b=Batch()
    for i in range(-24,25):
        for j in range(-24,25):
            if abs(i)<9 and abs(j)<9 or r.random()<.23:continue
            x=i*143+u(-38,38);d=j*143+u(-38,38)
            for q in range(3):
                h=u(12,74)
                b.B(x+q*42,d,h/2,u(19,36),u(27,62),h,pick(buff),.08)
    b.finish('远景 · 天际线体量',c)

def build():
    site=json.loads((ROOT.parent/'src/site.json').read_text('utf8'))
    river(col('09  巡司河  |  滨水生态带'),site)
    context(col('10  天际线  |  校外示意'),site)

