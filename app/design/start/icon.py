# The app icon: a dumbbell whose bar is a neon heartbeat. build/<name>.png, 1536 px. -- <name> <icon width>
# The image is 1.5 times as wide as the icon, like the adaptive layer of Android (108dp, visible 72dp)
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from gym import *
name,width=sys.argv[-2],float(sys.argv[-1])
plate=material('plate','B9C1CA',1,.34,.12,90,(1,60,1),var=.04)
# neon: pale core, saturated mint towards the edge
neon,nt,_=nodes('pulse'); em=nt.nodes.new('ShaderNodeEmission'); lw=nt.nodes.new('ShaderNodeLayerWeight'); ra=nt.nodes.new('ShaderNodeValToRGB'); L=nt.links.new
lw.inputs['Blend'].default_value=.5
for k,(p,c) in zip((0,1),((.04,(.30,1,.66,1)),(.34,(0,.84,.38,1)))): ra.color_ramp.elements[k].position=p; ra.color_ramp.elements[k].color=c
L(lw.outputs['Facing'],ra.inputs[0]); L(ra.outputs[0],em.inputs['Color']); L(em.outputs[0],next(n for n in nt.nodes if n.type=='OUTPUT_MATERIAL').inputs['Surface'])
back=material('back','121C28',0,.7); next(n for n in back.node_tree.nodes if n.type=='BSDF_PRINCIPLED').inputs['Specular IOR Level'].default_value=0
box((5,.1,5),(0,.42,0),back,0)
def disc(parent,x,r,w):
    # turned steel plate with chamfered edges and a groove around the rim
    h=w/2; g=.006
    lathe([(.0001,x-h),(r-.014,x-h),(r,x-h+.014),(r,x-g),(r-.007,x-g+.002),(r-.007,x+g-.002),(r,x+g),(r,x+h-.014),(r-.014,x+h),(.0001,x+h)],plate,parent=parent,bevel=.003)
for s in (-1,1):
    e=empty('side'); e.rotation_euler.z=-s*math.pi/2
    lathe([(.0001,.196),(.036,.196),(.044,.204),(.044,.225),(.0001,.225)],CHROME,parent=e,bevel=.003)
    disc(e,.272,.300,.100); disc(e,.374,.205,.084)
    lathe([(.0001,.41),(.036,.41),(.036,.436),(.028,.444),(.0001,.444)],CHROME,parent=e,bevel=.003)
P=[(-.20,0),(-.125,0),(-.05,-.17),(.045,.20),(.115,0),(.20,0)]
for p,q in zip(P,P[1:]): tube([(p[0],0,p[1]),(q[0],0,q[1])],.027,neon,smooth=False)
wash(0,.20,0,7,.08)
for s in (-1,1): wash(s*.12,-.12,0,1.3,.03)
area((-.5,-2.0,1.3),(0,0,0),1.6,.5,29,'EAF2FF'); area((0,-1.9,-1.5),(0,0,0),2,.7,25.5,'DCE8FF'); area((0,-3.4,.1),(0,0,0),2.4,1.1,25.5,'EAF2FF'); area((0,.1,1.5),(0,0,0),1.4,.2,8.5,'EAF2FF')
world('5B6B7D',.16); camera((0,-3,0),(0,0,0),50,ortho=width*1.5)
render(name,1536,1536,96,look='None',view='Standard',bloom=((.006,.35),(.022,.6),(.06,.9)),thr=.45)
