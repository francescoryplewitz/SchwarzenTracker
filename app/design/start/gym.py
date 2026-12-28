# Shared parts: materials, olympic barbell with real measures, lights, render with bloom
import bpy, bmesh, math, os
import numpy as np
from mathutils import Vector, Matrix
HERE=os.path.dirname(os.path.abspath(__file__)); BUILD=HERE+'/build'
FONT=HERE+'/BarlowCondensed-SemiBold.ttf'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
def srgb(h):
    c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return [x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c]+[1]
def link(ob,parent=None):
    scene.collection.objects.link(ob); ob.parent=parent; return ob
def empty(name): return link(bpy.data.objects.new(name,None))
def nodes(name):
    m=bpy.data.materials.new(name); m.use_nodes=True
    return m,m.node_tree,next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
def material(name,color,metal,rough,bump=0,bscale=200,stretch=(1,1,1),var=0,coat=0):
    m,nt,b=nodes(name); L=nt.links.new
    b.inputs['Base Color'].default_value=srgb(color); b.inputs['Metallic'].default_value=metal
    b.inputs['Roughness'].default_value=rough; b.inputs['Coat Weight'].default_value=coat
    tc=nt.nodes.new('ShaderNodeTexCoord')
    if bump:
        mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=stretch
        n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=bscale; n.inputs['Detail'].default_value=6
        bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.001
        L(tc.outputs['Object'],mp.inputs[0]); L(mp.outputs[0],n.inputs['Vector']); L(n.outputs[0],bp.inputs['Height']); L(bp.outputs[0],b.inputs['Normal'])
    if var:
        n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=11; n.inputs['Detail'].default_value=9
        r=nt.nodes.new('ShaderNodeMapRange')
        for k,v in zip(('From Min','From Max','To Min','To Max'),(.3,.7,rough-var,rough+var)): r.inputs[k].default_value=v
        L(tc.outputs['Object'],n.inputs['Vector']); L(n.outputs[0],r.inputs['Value']); L(r.outputs[0],b.inputs['Roughness'])
    return m
def glow(name,color,strength):
    m,nt,b=nodes(name)
    b.inputs['Base Color'].default_value=(0,0,0,1); b.inputs['Emission Color'].default_value=color; b.inputs['Emission Strength'].default_value=strength
    return m
RUBBER=material('rubber','14181D',0,.5,.5,520,var=.1)
STEEL=material('steel','C3C9D0',1,.2,.1,60,(1,40,1),var=.06)
CHROME=material('chrome','D5DAE0',1,.12,var=.05)
KNURL=material('knurl','9AA3AD',1,.28,var=.05)
MINT=material('mint','00A884',0,.38,.15,500)
WHITE=material('white','D9DEE3',0,.55,.2,500)
BLACKSTEEL=material('blacksteel','20262D',.8,.35,.3,300,var=.08)
NEON=glow('neon',(0,.82,.50,1),8)
def grid(name,co,rows,cols,mat,parent,smooth=True):
    i=np.arange((rows-1)*cols); r,c=i//cols,i%cols; n=(c+1)%cols
    q=np.stack([r*cols+c,r*cols+n,(r+1)*cols+n,(r+1)*cols+c],1)
    me=bpy.data.meshes.new(name); me.from_pydata(co.tolist(),[],q.tolist())
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-6); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    me.polygons.foreach_set('use_smooth',[smooth]*len(me.polygons)); me.materials.append(mat)
    return link(bpy.data.objects.new(name,me),parent)
def lathe(profile,mat,y=0,parent=None,seg=256,bevel=.0015,name='lathe'):
    a=np.linspace(0,2*np.pi,seg,endpoint=False)
    co=np.concatenate([np.stack([r*np.cos(a),np.full(seg,yy+y),r*np.sin(a)],1) for r,yy in profile])
    ob=grid(name,co,len(profile),seg,mat,parent)
    if bevel:
        b=ob.modifiers.new('b','BEVEL'); b.width,b.segments,b.angle_limit=bevel,3,math.radians(20)
    ob.modifiers.new('n','WEIGHTED_NORMAL'); return ob
def arc_text(text,r,y,side,mat,parent,size=.03,center=90,gap=.006,flip=False,depth=.0012):
    f=bpy.data.fonts.load(FONT,check_existing=True); ls=[]
    for ch in text:
        cu=bpy.data.curves.new('t','FONT'); cu.body,cu.font,cu.size=ch,f,size; cu.extrude=depth; cu.bevel_depth=.0003
        cu.align_x='CENTER'; cu.align_y='CENTER'; cu.materials.append(mat); ob=link(bpy.data.objects.new('t',cu),parent); ls.append(ob)
    bpy.context.view_layer.update()
    w=[(o.dimensions.x if o.data.body!=' ' else size*.25)+gap for o in ls]; x=-sum(w)/2
    for o,wi in zip(ls,w):
        off=x+wi/2; x+=wi
        t=math.radians(center)+side*off/r*(-1 if flip else 1)
        rad=Vector((math.cos(t),0,math.sin(t))); up=-rad if flip else rad; n=Vector((0,side,0)); right=up.cross(n)
        o.matrix_local=Matrix((right,up,n)).transposed().to_4x4(); o.location=rad*r+Vector((0,y,0))
def bumper(y,parent,T=.062,R=.225,label='20',spin=0,ring=MINT,text=True):
    h=T/2; e=empty('bumper'); e.parent=parent; e.location.y=y; e.rotation_euler.y=math.radians(spin)
    half=[(.098,h-.010),(.112,h-.010),(.118,h-.007),(.176,h-.007),(.183,h),(.213,h),(.2185,h-.002),(R,h-.010)]
    lathe(half+[(r,-yy) for r,yy in half[::-1]]+[half[0]],RUBBER,parent=e,bevel=.002,name='rubber')
    # steel hub with a raised centre and bolts
    hub=[(.0254,h-.001),(.040,h-.001),(.044,h-.006),(.090,h-.006),(.094,h-.004),(.099,h-.004)]
    lathe(hub+[(r,-yy) for r,yy in hub[::-1]]+[hub[0]],STEEL,parent=e,bevel=.0012,name='hub')
    for s in (-1,1):
        if ring: lathe([(.186,s*(h-.001)),(.186,s*(h+.0006)),(.191,s*(h+.0006)),(.191,s*(h-.001))],ring,parent=e,bevel=0,name='ring')
        for k in range(6):
            t=math.radians(60*k); bpy.ops.mesh.primitive_cylinder_add(radius=.0062,depth=.005,vertices=6,rotation=(math.pi/2,0,0),location=(.068*math.cos(t),s*(h-.004),.068*math.sin(t)))
            b=bpy.context.object; b.data.materials.append(CHROME); b.parent=e; m=b.modifiers.new('b','BEVEL'); m.width,m.segments=.0008,2
        if text:
            arc_text('SCHWARZENTRACKER',.147,s*(h-.007),s,WHITE,e,size=.034)
            arc_text(label+' KG',.147,s*(h-.007),s,WHITE,e,size=.044,center=270,flip=True)
def clamp(y,side,parent):
    lathe([(.0252,-.018),(.0252,.018),(.040,.018),(.040,-.018),(.0252,-.018)],BLACKSTEEL,y,parent,bevel=.003,name='clamp')
    lathe([(.0401,-.006),(.0415,-.006),(.0415,.006),(.0401,.006),(.0401,-.006)],MINT,y,parent,bevel=.0008,name='clampring')
    for x in (-.01,.01):
        bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,.052)); b=bpy.context.object; b.scale=(.012,.026,.034); b.data.materials.append(BLACKSTEEL); b.parent=parent
        m=b.modifiers.new('b','BEVEL'); m.width,m.segments=.12,3
def knurled(y0,y1,parent,r=.014,pitch=.0032,depth=.0007):
    rows=int((y1-y0)/.0004); cols=300; y=np.linspace(y0,y1,rows)[:,None]; a=np.linspace(0,2*np.pi,cols,endpoint=False)[None]
    k=round(2*np.pi*r/pitch); u=a*k/(2*np.pi)+y/pitch; v=a*k/(2*np.pi)-y/pitch; tri=lambda t:np.abs((t%1)-.5)*2
    rr=r-depth+depth*np.minimum(1-tri(u)**3,1-tri(v)**3)
    grid('knurl',np.stack([rr*np.cos(a),np.broadcast_to(y,rr.shape),rr*np.sin(a)],2).reshape(-1,3),rows,cols,KNURL,parent,False)
def barbell(plates=2,ring=MINT):
    # olympic bar along Y: shaft 28 mm, 1310 mm between the collars, sleeves 50 mm
    e=empty('bar')
    for s in (-1,1):
        knurled(*sorted((s*.12,s*.44)),e); knurled(*sorted((s*.455,s*.60)),e)
        for a,b in ((.44,.455),(.60,.655)): lathe([(.0138,s*a),(.0138,s*b)],STEEL,parent=e,bevel=0)
        lathe([(.0138,s*.640),(.021,s*.640),(.021,s*.652),(.037,s*.655),(.037,s*.685),(.025,s*.688),(.025,s*1.095),(.022,s*1.1),(.018,s*1.1),(.018,s*1.097),(.0001,s*1.097)],CHROME,parent=e,bevel=.0012)
        y=.6865
        for i in range(plates):
            bumper(s*(y+.031),e,spin=(s*17+i*40)); y+=.0632
        clamp(s*(y+.018),s,e)
    lathe([(.0138,-.12),(.0138,.12)],STEEL,parent=e,bevel=0)
    return e
def tube(points,r,mat,parent=None,cyclic=False,smooth=True,caps=True):
    cu=bpy.data.curves.new('tube','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=8; cu.resolution_u=24
    sp=cu.splines.new('BEZIER' if smooth else 'POLY')
    pts=sp.bezier_points if smooth else sp.points
    pts.add(len(points)-1)
    for p,q in zip(pts,points):
        p.co=q if smooth else (*q,1)
        if smooth: p.handle_left_type=p.handle_right_type='AUTO'
    sp.use_cyclic_u=cyclic; cu.materials.append(mat)
    for q in ([points[0],points[-1]] if smooth else points) if caps and not cyclic else []:
        bpy.ops.mesh.primitive_uv_sphere_add(radius=r,segments=48,ring_count=24,location=q); b=bpy.context.object; b.data.materials.append(mat); b.parent=parent; bpy.ops.object.shade_smooth()
    return link(bpy.data.objects.new('tube',cu),parent)
def area(loc,target,sx,sy,power,color='FFFFFF',name='area'):
    l=bpy.data.lights.new(name,'AREA'); l.shape='RECTANGLE'; l.size,l.size_y,l.energy=sx,sy,power; l.color=srgb(color)[:3]
    ob=link(bpy.data.objects.new(name,l)); ob.location=loc; ob.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return ob
def camera(loc,target,lens,fstop=None,focus=None,shift_y=0,ortho=None):
    c=bpy.data.cameras.new('cam'); c.lens=lens; c.sensor_fit='HORIZONTAL'; c.clip_start=.01; c.shift_y=shift_y
    if ortho: c.type='ORTHO'; c.ortho_scale=ortho
    if fstop: c.dof.use_dof=True; c.dof.aperture_fstop=fstop; c.dof.focus_distance=(Vector(focus)-Vector(loc)).length
    ob=link(bpy.data.objects.new('cam',c)); ob.location=loc; ob.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); scene.camera=ob
def world(color,strength):
    w=bpy.data.worlds.new('w'); scene.world=w; w.use_nodes=True; bg=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND')
    bg.inputs[0].default_value=srgb(color); bg.inputs[1].default_value=strength
def render(name,w,h,samples,look='AgX - Medium High Contrast',bloom=((.008,.5),(.03,.4),(.09,.35)),thr=.55,view='AgX'):
    scene.render.engine='CYCLES'; p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.get_devices()
    for d in p.devices: d.use=True
    scene.cycles.device='GPU'; scene.cycles.samples=samples; scene.cycles.use_denoising=True
    scene.view_settings.view_transform=view; scene.view_settings.look=look
    r=scene.render; r.resolution_x,r.resolution_y,r.resolution_percentage=w,h,100; r.image_settings.file_format='PNG'; r.image_settings.color_mode='RGB'; r.filepath=f'{BUILD}/{name}.png'
    bpy.ops.render.render(write_still=True)
    if not bloom: return
    im=bpy.data.images.load(r.filepath); a=np.array(im.pixels[:],np.float64).reshape(h,w,4)
    hot=np.clip(a[...,1]-thr,0,1)[...,None]*np.clip(a[...,:3]-a[...,:1]*.75,0,1)
    fy,fx=np.fft.fftfreq(h)[:,None],np.fft.fftfreq(w)[None]; g=0
    for s,k in bloom:
        f=np.exp(-2*(np.pi*s*w)**2*(fx**2+fy**2)); g=g+k*np.stack([np.fft.ifft2(np.fft.fft2(hot[...,c])*f).real for c in range(3)],2)
    a[...,:3]=1-(1-np.clip(a[...,:3],0,1))*(1-np.clip(g,0,1)); im.pixels.foreach_set(a.astype(np.float32).ravel()); im.filepath_raw=r.filepath; im.file_format='PNG'; im.save()
def brick(c1='55616E',c2='3B4651',scale=1):
    m,nt,b=nodes('brick'); L=nt.links.new; N=nt.nodes.new
    tc=N('ShaderNodeTexCoord'); mp=N('ShaderNodeMapping'); mp.inputs['Rotation'].default_value=(math.pi/2,0,0)
    br=N('ShaderNodeTexBrick')
    for k,v in {'Scale':scale,'Brick Width':.25,'Row Height':.078,'Mortar Size':.007,'Mortar Smooth':.35,'Color1':srgb(c1),'Color2':srgb(c2),'Mortar':srgb('2A333C')}.items(): br.inputs[k].default_value=v
    n=N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=28*scale; n.inputs['Detail'].default_value=10
    mu=N('ShaderNodeMath'); mu.operation='MULTIPLY'; mu.inputs[1].default_value=.55
    ma=N('ShaderNodeMath'); ma.operation='MULTIPLY_ADD'; ma.inputs[1].default_value=-1
    bp=N('ShaderNodeBump'); bp.inputs['Strength'].default_value=.9; bp.inputs['Distance'].default_value=.012/scale
    L(tc.outputs['Object'],mp.inputs[0]); L(mp.outputs[0],br.inputs['Vector']); L(tc.outputs['Object'],n.inputs['Vector']); L(n.outputs[0],mu.inputs[0]); L(br.outputs['Fac'],ma.inputs[0]); L(mu.outputs[0],ma.inputs[2]); L(ma.outputs[0],bp.inputs['Height']); L(bp.outputs[0],b.inputs['Normal']); L(br.outputs['Color'],b.inputs['Base Color'])
    b.inputs['Roughness'].default_value=.55; return m
def wash(x,y,z,p,size=.12):
    l=bpy.data.lights.new('wash','POINT'); l.energy,l.shadow_soft_size,l.color=p,size,(0,.85,.55)
    o=link(bpy.data.objects.new('wash',l)); o.location=(x,y,z); o.visible_camera=False; o.visible_glossy=False
def box(size,loc,mat,bevel=.001):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object; o.scale=size; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(mat)
    if bevel: b=o.modifiers.new('b','BEVEL'); b.width,b.segments=bevel,4
    return o
