# The gym with the people as a flat picture for shadow and reflection: build/<name>.png. -- <start|menu> <width px> <samples>
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from gym import *
from layout import SCALE,LEFT,TOP,FRAMES
NAME,W,S=sys.argv[sys.argv.index('--')+1:]; W,S=int(W),int(S)
box((9,.2,7),(0,1.7,3),brick(),0); box((9,14,.1),(0,-4,-.05),material('floor','1A2129',0,.24,.3,190,var=.14),0)
if NAME=='start':
    N=glow('tt',(0,.82,.5,1),9); cu=bpy.data.curves.new('title','FONT'); cu.body,cu.font='SCHWARZENTRACKER',bpy.data.fonts.load(FONT); cu.align_x=cu.align_y='CENTER'; cu.space_character=1.2
    o=link(bpy.data.objects.new('title',cu)); bpy.context.view_layer.update(); cu.size=1.92/o.dimensions.x; cu.fill_mode,cu.bevel_depth,cu.bevel_resolution='NONE',.0037,3; cu.materials.append(N); o.location=(-.06,1.55,2.525); o.rotation_euler=(math.pi/2,0,0)
# heartbeat on the brick wall
g=glow('pulse',(0,.82,.5,1),6); y=1.56
for s in (-1,1):
    P=[(-.08+s*(q+(.15 if s>0 and .5<q<1 else 0)),y,1.34+z) for q,z in ((1.16,0),(.86,0),(.81,.07),(.75,-.16),(.67,.26),(.60,-.09),(.55,0),(.15,0))]
    for p,q in zip(P,P[1:]): tube([p,q],.0095,g,smooth=False)
    wash(-.08+s*(.75+.15*(s>0)),1.3,1.36,9)
wash(-.06,1.1,1.75,24)
for x in (-.65,-.06,.53): wash(x,1.3,2.5,4)
if NAME=='menu':
    for x in (-.65,-.06,.53): wash(x,1.1,3.3,5)
b=barbell(); b.location=(.0,.62,.225); b.rotation_euler.z=math.radians(-47)
g=np.random.default_rng(1); vs=[];fs=[]
for cx,cy,n,sp in ((-.55,.10,1300,.12),(.55,1.1,700,.12)):
    for _ in range(n):
        an=g.uniform(0,6.283); d=abs(g.normal(0,sp)); r=.001+.0035*g.random()**4; c=np.array([cx+d*math.cos(an),cy+d*math.sin(an),.0008]); k0=len(vs)
        vs+=[tuple(c+[r*math.cos(k*1.26)*(.6+.5*g.random()),r*math.sin(k*1.26)*(.6+.5*g.random()),0]) for k in range(5)]+[tuple(c+[0,0,r*.7])]; fs+=[(k0+k,k0+(k+1)%5,k0+5) for k in range(5)]
me=bpy.data.meshes.new('chalk'); me.from_pydata(vs,[],fs); me.materials.append(WHITE); link(bpy.data.objects.new('chalk',me))
# light for the barbell only, so the wall stays dark
only=bpy.data.collections.new('barbell')
for o in b.children_recursive: only.objects.link(o)
for l in (area((-1.5,-1.6,1.3),(-.5,.2,.2),.3,1.2,75,'DCE8FF'),area((1.7,-1.2,1.1),(.5,1.1,.2),.3,1.2,75,'DCE8FF'),area((-.2,-.4,2.4),(0,.6,.2),.8,.4,45,'2BFFC4')): l.light_linking.receiver_collection=only
area((-.8,-1.5,3.2),(0,0,0),.7,.7,7,'DCE8FF')
hz=bpy.data.materials.new('haze'); nt=(setattr(hz,'use_nodes',True) or hz.node_tree); nt.nodes.clear(); ou=nt.nodes.new('ShaderNodeOutputMaterial'); v=nt.nodes.new('ShaderNodeVolumePrincipled'); v.inputs['Density'].default_value=.016; v.inputs['Anisotropy'].default_value=.3; nt.links.new(v.outputs[0],ou.inputs['Volume']); box((6,6,4),(0,-1.4,2.001),hz,0)
# the photo as a plane in the room, exactly where icons.py puts the original on top
VIEW,EYE,SHIFT=1.8,1.2,-.27; px=1206/VIEW; im=bpy.data.images.load(HERE+'/people-full.webp'); w,h=(n*SCALE/px for n in im.size)
bpy.ops.mesh.primitive_plane_add(size=1,location=(-.06+(LEFT-603)/px+w/2,0,EYE+SHIFT*VIEW+(1311-TOP)/px-h/2),rotation=(math.pi/2,0,0)); p=bpy.context.object; p.scale=(w,h,1)
m,nt,_=nodes('people'); tx=nt.nodes.new('ShaderNodeTexImage'); tx.image=im; em=nt.nodes.new('ShaderNodeEmission'); tr=nt.nodes.new('ShaderNodeBsdfTransparent'); mx=nt.nodes.new('ShaderNodeMixShader'); L=nt.links.new
L(tx.outputs['Color'],em.inputs['Color']); L(tx.outputs['Alpha'],mx.inputs[0]); L(tr.outputs[0],mx.inputs[1]); L(em.outputs[0],mx.inputs[2]); L(mx.outputs[0],next(n for n in nt.nodes if n.type=='OUTPUT_MATERIAL').inputs['Surface']); p.data.materials.append(m)
world('5B6B7D',.015); _,top,width,height=FRAMES[NAME]; view=width/px
camera((-.06,-6.5,EYE),(-.06,0,EYE),36*6.5/view,8,(-.06,0,1.2),shift_y=(SHIFT*VIEW+(1311-top-height/2)/px)/view)
render(NAME,W,round(W*height/width),S,bloom=((.008,.5),(.03,.35),(.09,.25)),thr=.6)
