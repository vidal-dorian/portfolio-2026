"""Scenes 3D du portfolio. Usage : python scenes.py <nom|all> [--final] <dossier>"""
import bpy, sys, math, random, numpy as np
from mathutils import Vector, noise
R=math.radians
def reset(world, strength=1):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True
    b=w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground')
    b.inputs[0].default_value=(*world,1); b.inputs[1].default_value=strength
    return s
def lin(h): 
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)
def mat(col, rough=.5, metal=0, emit=0, coat=0, sheen=0):
    m=bpy.data.materials.new('m'); m.use_nodes=True; p=m.node_tree.nodes['Principled BSDF']
    c=(*(lin(col) if isinstance(col,str) else col),1)
    p.inputs['Base Color'].default_value=c; p.inputs['Roughness'].default_value=rough; p.inputs['Metallic'].default_value=metal
    p.inputs['Coat Weight'].default_value=coat; p.inputs['Sheen Weight'].default_value=sheen
    if emit: p.inputs['Emission Color'].default_value=c; p.inputs['Emission Strength'].default_value=emit
    return m
def link(o,m=None):
    bpy.context.scene.collection.objects.link(o)
    if m: o.data.materials.append(m)
    return o
def mesh(name,v,f,m=None,smooth=False):
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.update()
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    return link(bpy.data.objects.new(name,me),m)
def box(c,s,m,bev=0,rot=(0,0,0),seg=3):
    x,y,z=[a/2 for a in s]
    o=mesh('b',[(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)],[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],m,bool(bev))
    o.location=c; o.rotation_euler=rot
    if bev:
        b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=seg; b.harden_normals=True
    return o
def plane(z,s,m): return mesh('p',[(-s,-s,z),(s,-s,z),(s,s,z),(-s,s,z)],[(0,1,2,3)],m)
def lathe(prof,m,loc=(0,0,0),n=64,rot=(0,0,0)):
    v=[];f=[]
    for r,z in prof:
        for i in range(n): a=2*math.pi*i/n; v.append((r*math.cos(a),r*math.sin(a),z))
    for j in range(len(prof)-1):
        for i in range(n): k=(i+1)%n; f.append((j*n+i,j*n+k,j*n+n+k,j*n+n+i))
    f.append(tuple(range(n))[::-1]); f.append(tuple((len(prof)-1)*n+i for i in range(n)))
    o=mesh('l',v,f,m,True); o.data.set_sharp_from_angle(angle=R(38)); o.location=loc; o.rotation_euler=rot
    return o
def ball(r,m,loc): return lathe([(max(.001,r*math.sin(math.pi*i/24)),-r*math.cos(math.pi*i/24)) for i in range(25)],m,loc,40)
def tube(pts,r,m,corner=.0,cyc=False):
    """polyligne aux coudes arrondis"""
    cu=bpy.data.curves.new('t','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=8; cu.use_fill_caps=True
    P=[Vector(p) for p in pts]; out=[]
    for i,p in enumerate(P):
        if corner and 0<i<len(P)-1:
            a=(P[i-1]-p); b=(P[i+1]-p); c=min(corner,a.length*.49,b.length*.49); a=p+a.normalized()*c; b=p+b.normalized()*c
            out+=[(1-t)**2*a+2*t*(1-t)*p+t*t*b for t in [k/10 for k in range(11)]]
        else: out.append(p)
    s=cu.splines.new('POLY'); s.points.add(len(out)-1)
    for q,p in zip(s.points,out): q.co=(*p,1)
    s.use_cyclic_u=cyc; s.use_smooth=True
    return link(bpy.data.objects.new('t',cu),m)
def area(loc,tgt,size,power,col=(1,1,1),sy=None):
    l=bpy.data.lights.new('a','AREA'); l.energy=power; l.color=col; l.size=size
    if sy: l.shape='RECTANGLE'; l.size_y=sy
    o=link(bpy.data.objects.new('a',l)); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
def sun(d,power,col=(1,1,1),ang=2):
    l=bpy.data.lights.new('s','SUN'); l.energy=power; l.color=col; l.angle=R(ang)
    o=link(bpy.data.objects.new('s',l)); o.rotation_euler=Vector(d).to_track_quat('-Z','Y').to_euler(); return o
def cam(loc,tgt,lens=35,f=None,focus=None):
    c=bpy.data.cameras.new('c'); c.lens=lens; c.clip_end=2000; o=link(bpy.data.objects.new('c',c)); o.location=loc
    o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); bpy.context.scene.camera=o
    if f: c.dof.use_dof=True; c.dof.aperture_fstop=f; c.dof.focus_distance=(Vector(focus or tgt)-Vector(loc)).length
def fog(m,col,near,far,mx=1.):
    """brume de distance ajoutee au materiau"""
    t=m.node_tree; n=t.nodes; out=n['Material Output']; src=out.inputs[0].links[0].from_socket
    cd=n.new('ShaderNodeCameraData'); mr=n.new('ShaderNodeMapRange'); mr.inputs[1].default_value=near; mr.inputs[2].default_value=far; mr.inputs[4].default_value=mx
    e=n.new('ShaderNodeEmission'); e.inputs[0].default_value=(*lin(col),1); x=n.new('ShaderNodeMixShader')
    t.links.new(cd.outputs['View Distance'],mr.inputs[0]); t.links.new(mr.outputs[0],x.inputs[0]); t.links.new(src,x.inputs[1]); t.links.new(e.outputs[0],x.inputs[2]); t.links.new(x.outputs[0],out.inputs[0]); return m
def sky(stops):
    """degrade vertical : [(hauteur, couleur)]"""
    t=bpy.context.scene.world.node_tree; n=t.nodes; g=n.new('ShaderNodeTexCoord'); s=n.new('ShaderNodeSeparateXYZ'); r=n.new('ShaderNodeValToRGB')
    t.links.new(g.outputs['Generated'],s.inputs[0]); t.links.new(s.outputs[2],r.inputs[0]); 
    b=[x for x in n if x.type=='BACKGROUND'][0]; t.links.new(r.outputs[0],b.inputs[0]); e=r.color_ramp.elements
    while len(e)<len(stops): e.new(.5)
    for k,(p,c) in zip(e,stops): k.position=p; k.color=(*lin(c),1)

def rodez():
    reset((1,1,1),1.0); sky([(0,'#f3b185'),(.06,'#f0a57e'),(.2,'#b58ba0'),(.55,'#3b5688')])
    rnd=random.Random(4)
    H='#eda583'
    def h(x,y):
        butte=17*math.exp(-(((x-9)/26)**2+((y-92)/17)**2)**1.4)
        n=noise.fractal(Vector((x*.022,y*.022,3.1)),1,2,5)
        far=max(0,(y-120)/130)
        return butte+n*(4+13*far)+far*14-6*math.exp(-((y-55)/16)**2)
    N=420; xs=np.linspace(-190,190,N); ys=np.linspace(8,420,N); 
    v=[(x*(.35+y/260),y,h(x*(.35+y/260),y)) for y in ys for x in xs]
    f=[(j*N+i,j*N+i+1,j*N+N+i+1,j*N+N+i) for j in range(N-1) for i in range(N-1)]
    g=fog(mat('#4a5a34',.95),H,70,360,.96); mesh('t',v,f,g,True)
    # haies et bosquets
    tree=fog(mat('#26371f',.95),H,70,360,.96); tv=[];tf=[]
    for _ in range(5200):
        y=rnd.uniform(16,240); x=rnd.uniform(-1,1)*(22+y*.62)
        if noise.noise(Vector((x*.05,y*.07,9)))<.08 or ((x-9)/20)**2+((y-90)/13)**2<1: continue
        r=rnd.uniform(.5,1.25); z=h(x,y); b=len(tv); k=7
        for zz,rr in ((0,.55),(.5,1),(1.15,.85),(1.7,.3)):
            for i in range(k): a=2*math.pi*i/k+zz; q=rr*r*rnd.uniform(.8,1.15); tv.append((x+q*math.cos(a),y+q*math.sin(a),z+zz*r))
        for j in range(3):
            for i in range(k): i2=(i+1)%k; tf.append((b+j*k+i,b+j*k+i2,b+j*k+k+i2,b+j*k+k+i))
        tf.append(tuple(b+3*k+i for i in range(k)))
    mesh('a',tv,tf,tree,True)
    wall=[fog(mat(c,.9),H,70,360,.9) for c in ('#c99a80','#d8b79c','#b5806a')]; roof=fog(mat('#5d4650',.8),H,70,360,.9); stone=fog(mat('#c9806a',.9),H,70,360,.8)
    for _ in range(330):
        a=rnd.uniform(0,6.28); q=rnd.random()**.6; x=9+21*q*math.cos(a); y=90+13*q*math.sin(a); s=rnd.uniform(1.1,2.1); z=h(x,y); hh=rnd.uniform(1.6,3.1); rz=rnd.choice((0,.2,-.25,1.57))
        box((x,y,z+hh/2-.5),(s*1.5,s,hh+1),rnd.choice(wall),rot=(0,0,rz))
        o=mesh('r',[(-s*.8,-s*.56,0),(s*.8,-s*.56,0),(s*.8,s*.56,0),(-s*.8,s*.56,0),(-s*.8,0,s*.5),(s*.8,0,s*.5)],[(0,1,5,4),(2,3,4,5),(0,4,3),(1,2,5)],roof); o.location=(x,y,z+hh); o.rotation_euler=(0,0,rz)
    # cathedrale : nef et clocher
    z=h(9,90)
    box((14.5,90,z+4),(13,5,9),stone); o=mesh('r',[(-6.6,-2.7,0),(6.6,-2.7,0),(6.6,2.7,0),(-6.6,2.7,0),(-6.6,0,2.6),(6.6,0,2.6)],[(0,1,5,4),(2,3,4,5),(0,4,3),(1,2,5)],roof); o.location=(14.5,90,z+8.5)
    for i in range(6):
        for sy in(-3.1,3.1): box((9.5+i*2,90+sy,z+3.6),(.45,1.2,8),stone)
    box((6,87,z+6.5),(4.6,4.6,15),stone); 
    for a,b in((-1,-1),(1,-1),(1,1),(-1,1)): box((6+a*2.2,87+b*2.2,z+8),(.9,.9,18.5),stone); lathe([(.5,0),(.02,2)],stone,(6+a*2.2,87+b*2.2,z+17.2),8)
    lathe([(1.9,0),(1.9,5),(2.05,5),(2.05,5.4),(1.35,5.4),(1.3,7.4),(.7,8),(.1,9.4)],stone,(6,87,z+14),8)
    sun((-.86,.35,-.2),5.5,(1,.62,.36),1.5); cam((-10,-2,14),(1,90,22.5),40)
def serveurs():
    reset(lin('#0a2a6b'),.12); rnd=random.Random(2)
    body=mat('#0c1424',.35,.6); face=mat('#13203a',.45,.5); door=mat('#0a0f1c',.25,.7)
    led=[mat('#38a8ff',.5,emit=14),mat('#dff2ff',.5,emit=12),mat('#1746ff',.5,emit=16)]
    for side in(-1,1):
        for r in range(17):
            y=r*1.25; X=side*1.75; box((X+side*.6,y,1.55),(1.2,1.2,3.1),body,.02)
            z=.22
            while z<2.95:
                u=rnd.choice((.09,.09,.18,.27)); x=X-side*.015
                box((x,y,z+u/2),(.06,1.04,u-.018),face,.006)
                if rnd.random()<.82:
                    n=rnd.randint(2,11); m=rnd.choice(led)
                    if rnd.random()<.24: box((x-side*.034,y,z+u/2),(.006,.86,.014),m)
                    else:
                        for i in range(n): 
                            if rnd.random()<.8: box((x-side*.034,y-.44+i*.045,z+u/2),(.008,.022,.016),m)
                z+=u
    plane(0,60,mat('#0b1428',.13,.2)); 
    for i in range(40): box((0,i*.62-1,.001),(3.4,.012,.004),mat('#02040a',.6))
    box((0,11,3.7),(6,28,.1),mat('#0b1220',.8))
    for r in range(9): box((0,r*2.5+.6,3.6),(1.5,.16,.05),mat('#7fc0ff',.5,emit=9))
    box((0,21.6,1.8),(5,.1,3.6),mat('#2f7dff',.5,emit=3.2))
    cam((-.62,-2.3,1.28),(.42,8,1.5),24)
def tuyaux():
    reset(lin('#ff7a1a'),.55); rnd=random.Random(11)
    O=[mat('#ff6a0a',.28,coat=.6),mat('#f0560a',.32,coat=.5),mat('#ff8a2b',.3,coat=.5)]; W=mat('#fff3e0',.25,coat=.7); D=mat('#8f2a06',.4)
    mesh('w',[(-40,6,-30),(40,6,-30),(40,6,30),(-40,6,30)],[(0,1,2,3)],mat('#ff6d10',.6))
    def fl(p,ax,r,m):
        ro={'x':(0,R(90),0),'z':(0,0,0)}[ax]; lathe([(r*1.02,-.17),(r*1.42,-.17),(r*1.42,-.02),(r*1.36,0),(r*1.42,.02),(r*1.42,.17),(r*1.02,.17)],m,p,48,ro)
    # arrivees a gauche, regroupement a droite
    k=0
    for i,z in enumerate((3.35,2.15,.95,-.35,-1.6,-2.9)):
        y=(-1.5,.6,-2.2,1.2,-1.1,.3)[i]; xv=(-1.1,.45,-2.4,-.7,1.0,-2.1)[i]; zt=(1.25,.75,.25,-.25,-.75,-1.25)[i]; m=W if i==2 else O[i%3]; r=(.5,.42,.46,.5,.4,.46)[i]
        tube([(-14,y,z),(xv,y,z),(xv,y,zt),(xv+1.2,y,zt),(xv+1.2,-.2,zt),(4.6,-.2,zt)],r,m,.8)
        fl((-4.2-i*.5,y,z),'x',r,m); fl((xv,y,(z+zt)/2),'z',r,m) if abs(z-zt)>1.9 else 0
    lathe([(1.4,0),(2.35,.0),(2.35,.35),(2.1,.4),(2.1,1.7),(2.35,1.75),(2.35,2.1),(1.6,2.7),(1.45,2.9),(1.45,12)],O[0],(4.2,-.2,0),96,(0,R(90),0))
    for a in range(16): lathe([(.13,0),(.13,.16),(.05,.2)],W,(4.16,-.2+2.14*math.cos(a*math.pi/8),2.14*math.sin(a*math.pi/8)),6,(0,R(-90),0))
    for i in range(7): 
        x=-9+i*2.6; tube([(x,4,-14),(x,4,14)],.55,O[1])
    area((-5,-9,9),(0,0,0),5,1700,(1,.93,.82)); area((9,-7,-4),(3,0,0),4,260,(1,.6,.4))
    cam((-1.2,-15,1.6),(1.1,0,0),40)
def secours():
    reset(lin('#a9e6b8'),.5); wall=mat('#7fd39a',.7); mesh('w',[(-40,0,-30),(40,0,-30),(40,0,30),(-40,0,30)],[(0,1,2,3)],wall)
    fr=mat('#0a9a55',.35,coat=.4); wh=mat('#fbfdf8',.4,coat=.3); bl=mat('#15181a',.5); rd=mat('#e23a22',.35,coat=.4); og=mat('#ff8b1f',.4,coat=.3); bu=mat('#1d43d8',.4); ye=mat('#ffd21f',.4)
    S=2.0; P=2.75
    def frame(x,z,full,c=fr):
        for a,b,w,h in((0,S/2,S+.16,.16),(0,-S/2,S+.16,.16),(S/2,0,.16,S-.16),(-S/2,0,.16,S-.16)): box((x+a,-.3,z+b),(w,.6,h),c,.04)
        if full: box((x,-.2,z),(S-.1,.3,S-.1),wh,.03)
    cols=range(-3,4)
    full={(0,0):'cone',(1,1):'croix',(2,0):'extinct',(-1,1):'bulle',(-2,0):'croix',(1,-1):'coeur',(-1,-1):'perso',(3,1):'cone',(-3,1):'extinct',(3,-1):'bulle',(-3,-1):'coeur',(2,-1):'x'}
    for c in cols:
        for r in(-1,0,1):
            x=c*P; z=r*P; k=full.get((c,r)); frame(x,z,k and k!='x',(fr,bu,fr)[(c+r)%3] )
            if c<3 and (c+r)%2==0: box((x+P/2,-.12,z),(P-S-.1,.14,.14),(bu,fr,ye)[(c-r)%3],.03)
            if r<1 and (c*2+r)%3!=1: box((x,-.12,z+P/2),(.14,.14,P-S-.1),(ye,fr,bu)[(c+r)%3],.03)
            y=-.35
            if k=='croix':
                box((x,-.55,z),(1.3,.5,.44),fr,.05); box((x,-.55,z),(.44,.49,1.3),fr,.05)
            if k=='cone':
                box((x,-.75,z-.66),(1.25,.8,.12),og,.03); lathe([(.42,0),(.33,.3)],og,(x,-.75,z-.6)); lathe([(.33,0),(.24,.32)],wh,(x,-.75,z-.3)); lathe([(.24,0),(.15,.3)],og,(x,-.75,z+.02)); lathe([(.15,0),(.09,.22),(.05,.26)],wh,(x,-.75,z+.32))
            if k=='extinct':
                lathe([(.3,0),(.34,.05),(.34,.95),(.27,1.1),(.12,1.17),(.12,1.27)],rd,(x-.08,-.75,z-.75)); box((x-.02,-.75,z+.6),(.44,.12,.09),bl,.02,(0,.25,0)); tube([(x-.05,-.75,z+.52),(x+.45,-.75,z+.5),(x+.5,-.78,z-.1),(x+.42,-.8,z-.5)],.05,bl,.2); box((x-.08,-1.09,z-.25),(.34,.03,.36),wh)
            if k=='bulle': box((x,-.5,z+.12),(1.3,.35,.82),fr,.16,seg=6); mesh('q',[(x-.4,-.62,z-.25),(x+.05,-.62,z-.25),(x-.45,-.62,z-.66),(x-.4,-.34,z-.25),(x+.05,-.34,z-.25),(x-.45,-.34,z-.66)],[(0,2,1),(3,4,5),(0,1,4,3),(1,2,5,4),(2,0,3,5)],fr); [box((x+i*.32,-.7,z+.12),(.14,.1,.14),wh,.03) for i in(-1,0,1)]
            if k=='perso':
                ball(.25,bl,(x,-.6,z+.5)); box((x,-.55,z-.1),(.62,.34,.75),bl,.12,seg=5); box((x-.17,-.55,z-.55),(.25,.32,.6),bl,.08); box((x+.17,-.55,z-.55),(.25,.32,.6),bl,.08)
            if k=='coeur':
                tube([(x-.8,-.5,z),(x-.35,-.5,z),(x-.18,-.5,z+.55),(x+.08,-.5,z-.5),(x+.25,-.5,z+.15),(x+.38,-.5,z),(x+.8,-.5,z)],.075,rd,.05)
    area((-7,-9,9),(0,0,0),3.5,1500,(1,.97,.9)); area((8,-9,-3),(0,0,0),5,180,(.8,1,.9))
    cam((-3.6,-9.6,-1.2),(.75,0,.1),36,5.6,(1.5,-.5,0))
def rugby():
    reset((1,1,1),.9); sky([(0,'#ffd27a'),(.08,'#ffbf4d'),(.35,'#f7a02c'),(1,'#d97d1c')]); rng=np.random.default_rng(3)
    F='#ffc65e'; plane(0,90,fog(mat('#3d5a12',.9),F,14,70,.9))
    n=420000; y=-5.4+30*rng.random(n)**2.1; x=rng.uniform(-1,1,n)*(1.6+(y+6)*.62); hh=rng.uniform(.07,.17,n); a=rng.uniform(0,6.28,n); lean=rng.normal(0,.045,(n,2)); w=.007+.0006*(y+5)
    b=np.stack([x,y,np.zeros(n)],1); d=np.stack([np.cos(a)*w,np.sin(a)*w,np.zeros(n)],1); t=b+np.concatenate([lean,hh[:,None]],1)
    v=np.stack([b-d,b+d,t],1).reshape(-1,3); me=bpy.data.meshes.new('h'); me.vertices.add(3*n); me.vertices.foreach_set('co',v.ravel().astype('f')); me.loops.add(3*n); me.loops.foreach_set('vertex_index',np.arange(3*n,dtype='i')); me.polygons.add(n); me.polygons.foreach_set('loop_start',np.arange(0,3*n,3,dtype='i')); me.update()
    link(bpy.data.objects.new('h',me),fog(mat('#6f9a1c',.6),F,14,70,.9))
    # ligne de craie
    ck=fog(mat('#fff8e6',.9),F,14,70,.8); box((0,1.6,.075),(60,.22,.1),ck)
    # ballon
    N=640;M=480;A=1.0;B=.64;v=[];f=[]
    for j in range(M+1):
        u=-1+2*j/M; ph=u*math.pi/2; r=B*math.cos(ph)**.93 if abs(u)<1 else 0
        for i in range(N): th=2*math.pi*i/N; g=1-.012*math.exp(-((((th*4/(2*math.pi))+.5)%1-.5)/.02)**2); v.append((A*math.sin(ph),r*math.cos(th)*g,r*math.sin(th)*g))
    f=[(j*N+i,j*N+(i+1)%N,(j+1)*N+(i+1)%N,(j+1)*N+i) for j in range(M) for i in range(N)]
    o=mesh('bal',v,f,None,True); wh=mat('#fffaf0',.42,coat=.25); rd=mat('#d3221c',.42,coat=.25); bk=mat('#17181a',.45,coat=.2); [o.data.materials.append(m) for m in(wh,rd,bk)]
    idx=[]
    for j in range(M):
        u=abs(-1+2*(j+.5)/M)
        for i in range(N):
            q=((i+.5)/N*4)%1; s=abs(q-.5)*2; idx.append(2 if u>.9 else 1 if u>.45+.42*(1-s)**1.2 else 0)
    o.data.polygons.foreach_set('material_index',idx); o.location=(.95,-.9,.66); o.rotation_euler=(R(28),R(-24),R(28))
    # poteaux
    p=fog(mat('#fffdf4',.4),F,14,75,.55)
    for x in(-2.8,2.8): tube([(x+3.4,17,0),(x+3.4,17,15)],.11,p); lathe([(.32,0),(.32,2)],fog(mat('#d3221c',.6),F,14,75,.5),(x+3.4,17,0),24)
    tube([(.6,17,3.1),(6.2,17,3.1)],.1,p)
    sun((-.75,-.35,-.42),5.5,(1,.78,.48),2); area((-5,-7,4),(1,-1,.6),4,220,(1,.93,.85))
    cam((-1.1,-6.1,.62),(.55,0,1.0),38,2.8,(.9,-1.5,.7))
def livraison():
    reset(lin('#dcecff'),.75); rnd=random.Random(8); g=mat('#a9cdf2',.7); plane(0,80,g)
    wh=[mat(c,.6) for c in('#f6f9ff','#e9f1fc','#dbe8fa')]; gr=mat('#7db7e8',.7); red=mat('#ff4a1c',.35,coat=.5); dk=mat('#16315e',.4)
    st=2.2
    route=[(-9,-1),(-3,-1),(-3,1),(0,1),(0,-1),(2,-1),(2,2),(4,2),(4,4),(9,4)]
    for i in range(-11,13):
        for j in range(-5,14):
            cx=(i+.5)*st; cy=(j+.5)*st
            if rnd.random()<.1: box((cx,cy,.04),(1.55,1.55,.1),gr,.04); [lathe([(.02,0),(.2,.12),(.24,.35),(.12,.62),(.01,.72)],wh[2],(cx+rnd.uniform(-.55,.55),cy+rnd.uniform(-.55,.55),.08),14) for _ in range(5)]; continue
            for a in(-.4,.4):
                for b in(-.4,.4):
                    if rnd.random()<.93:
                        h=rnd.choice((.45,.6,.8,1.0,1.3))+(1.1 if j>5 and rnd.random()<.4 else 0); s=rnd.uniform(.62,.74); box((cx+a,cy+b,h/2),(s,s,h),rnd.choice(wh),.025)
                        if rnd.random()<.35: box((cx+a+.1,cy+b,h+.05),(.2,.2,.12),wh[2],.01)
    tube([(x*st,y*st,.07) for x,y in route],.1,red,.35)
    for k,(x,y) in enumerate(((-3,1),(0,-1),(2,2),(4,4))): # etapes
        X=x*st;Y=y*st; lathe([(.02,0),(.09,.35),(.3,.95),(.42,1.25),(.44,1.5),(.36,1.76),(.2,1.92),(.02,1.98)],red,(X,Y,.1),48); ball(.17,wh[0],(X,Y-.36,1.62))
    vx,vy=.95*st,-1*st # camionnette
    box((vx-.12,vy,.44),(.85,.46,.52),wh[0],.05); box((vx+.44,vy,.36),(.34,.44,.36),red,.07); box((vx+.52,vy,.45),(.2,.38,.15),dk,.03); [lathe([(.1,0),(.1,.07)],dk,(vx+a,vy+b,.12),24,(R(90),0,0)) for a in(-.35,.4) for b in(-.2,.27)]
    sun((.62,.5,-.75),4.2,(1,.95,.86),1.2); cam((-3.2,-11.5,9.2),(1.5,1.2,0),40,4,(1.6,-1.5,.5))
def cinema():
    reset(lin('#3a0206'),.25); vel=mat('#c20d14',.75,sheen=.6); vel2=mat('#a30a10',.8,sheen=.5); bk=mat('#120406',.45); fl=mat('#2a0507',.8); gold=mat('#ffb04a',.4,emit=9)
    def seat(x,y,z,a):
        def B(c,s,m,b,rx=0): 
            cx,cy=c[0]*math.cos(a)-c[1]*math.sin(a),c[0]*math.sin(a)+c[1]*math.cos(a); return box((x+cx,y+cy,z+c[2]),s,m,b,(rx,0,a),6)
        B((0,.3,.98),(.6,.17,.86),vel,.08,R(-11)); B((0,.21,1.0),(.46,.13,.62),vel2,.06,R(-11)); B((0,.0,.5),(.6,.56,.18),vel,.08,R(5)); B((0,.02,.36),(.5,.46,.12),bk,.04)
        B((.36,.05,.7),(.1,.55,.07),bk,.03); B((.36,.12,.36),(.07,.42,.72),vel2,.03)
    Rr=16
    for r in range(9):
        rad=Rr+r*1.12; z=r*.34; n=26
        v=[];K=80
        for i in range(K+1): t=-1+2*i/K; v+=[(rad*math.sin(t)-.5*math.sin(t),rad*math.cos(t)-Rr-.5*math.cos(t),z),((rad+.62)*math.sin(t),(rad+.62)*math.cos(t)-Rr,z),(rad*math.sin(t)-.5*math.sin(t),rad*math.cos(t)-Rr-.5*math.cos(t),z-.34)]
        mesh('m',v,[(i*3,i*3+3,i*3+4,i*3+1) for i in range(K)]+[(i*3,i*3+2,i*3+5,i*3+3) for i in range(K)],fl)
        for i in range(-n,n+1):
            if i in(-5,-6): continue
            t=i*.8/rad; seat(rad*math.sin(t),rad*math.cos(t)-Rr,z,-t)
        t=-5.5*.8/rad; box(((rad-.5)*math.sin(t),(rad-.5)*math.cos(t)-Rr-.01,z-.05),(1.2,.02,.03),gold,rot=(0,0,-t))
    mesh('w',[(-30,12.5,-2),(30,12.5,-2),(30,12.5,16),(-30,12.5,16)],[(0,1,2,3)],mat('#5a0509',.9)); box((2.2,12.4,4.75),(1.0,.1,.5),mat('#fff2d8',.5,emit=22)); plane(-.35,40,fl)
    area((-3,-9,5),(1,4,1),7,1500,(1,.86,.78),4); area((2.2,12,5.5),(0,-6,1),.8,500,(1,.8,.6))
    cam((-4.4,-4.3,2.15),(1.5,3.4,1.35),32,4,(-.2,.6,1))
def planning():
    reset(lin('#bdeee6'),.55); rnd=random.Random(5); plane(0,90,mat('#19a596',.6)); cr=mat('#fff6e2',.35,coat=.4); co=mat('#ff6a4d',.35,coat=.4); ink=mat('#0d3b3b',.4,coat=.3); ye=mat('#ffd35c',.35,coat=.4); ln=mat('#128a7e',.7)
    for i in range(-16,24): box((i*1.5,8,.012),(.035,60,.03),ln)
    x=-9
    for r in range(15):
        y=r*1.45-3; L=rnd.uniform(3.2,6.6); m=(cr,co,cr,ink,cr,ye)[r%6]; H=.75
        box((x+L/2+3,y,H/2+.02),(L,.86,H),m,.14,seg=6)
        if r%2==0: l2=rnd.uniform(1.5,3.4); box((x+3-l2/2-.35,y,H/2+.02),(l2,.86,H),(ink,cr,co)[r//2%3],.14,seg=6)
        if r%3==1: l2=rnd.uniform(2,5); box((x+3+L+l2/2+.35,y,.13),(l2,.86,.22),cr,.08,seg=6)
        if r%4==2: o=box((x+3+L+1.1,y,.42),(.75,.75,.75),ye,.08,(R(0),0,R(45)))
        x+=rnd.uniform(.7,1.55)
    sun((.7,.45,-.62),4.3,(1,.95,.85),2); area((-8,-10,8),(0,0,0),6,300)
    cam((-5.4,-9.2,5.2),(.6,3.4,.1),36,4,(-1,-.6,.5))
S=dict(rodez=(rodez,0),serveurs=(serveurs,.4),tuyaux=(tuyaux,0),secours=(secours,0),rugby=(rugby,0),livraison=(livraison,-.6),cinema=(cinema,.2),planning=(planning,0))
if __name__=='__main__':
    final='--final' in sys.argv; a=[x for x in sys.argv[1:] if x!='--final']; names=S if a[0]=='all' else a[0].split(',')
    for n in names:
        S[n][0](); s=bpy.context.scene; r=s.render; r.engine='CYCLES'; c=s.cycles; c.device='CPU'; c.samples=48 if final else 16; c.use_adaptive_sampling=True; c.adaptive_threshold=.02; s.render.threads_mode='FIXED'; s.render.threads=4; c.use_denoising=True; c.max_bounces=6
        r.resolution_x,r.resolution_y=(1600,822) if final else (900,462); s.view_settings.view_transform='Standard'; s.view_settings.look='None'; s.view_settings.exposure=S[n][1]
        r.image_settings.file_format='PNG'; r.filepath=f'{a[1]}/{n}.png'; bpy.ops.render.render(write_still=True); print('OK',n,flush=True)
