"""CarConcept (CC-BY 4.0, Eric Chadwick / DGG) -> kompaktes Format public/cars/hero.bin; Logos werden entfernt."""
import bpy,sys,json,struct,math,numpy as np,mathutils
src,out=sys.argv[-2:]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=src)
raw=open(src,'rb').read(); n=struct.unpack('<I',raw[12:16])[0]; J=json.loads(raw[20:20+n])
img=None
for im in bpy.data.images:
    print(im.name,im.size[:])
ao=[i for i in bpy.data.images if i.name.lower().startswith(('occlusion','ao','car_o'))]
M=['paint1','paint2','glass','mirror','black','int1','int2','int3','metal','head','brake','signal','dash','rim1','rim2','tire','disc','caliper','carpet','mech','plate']
def mat(nm):
    n=(nm or '').lower()
    for k,v in (('paint 1','paint1'),('paint 2','paint2'),('glass','glass'),('mirror','mirror'),('interior 1','int1'),('interior 2','int2'),('interior 3','int3'),('hardware','metal'),('headlight','head'),('brakelight','brake'),('signallight','signal'),('dashboard','dash'),('rim1','rim1'),('rim2','rim2'),('tire','tire'),('disc','disc'),('brake','caliper'),('floormat','carpet'),('mechanical','mech'),('license','plate'),('panel','int1')):
        if n.startswith(k): return v
    return 'black'
DEC={'Wipers':.08,'Rim':.42,'BrakePad':.12,'SeatsFrame':.35,'BodyPanelsColor2':.6,'BodyHoodTopgrill':.5,'BodyHoodInterior':.4,'BodyRearPanelsColor1':.75,'BodyHood':.75,'InteriorDoor':.6,'Handle':.6,'InteriorMid':.6,'BodyPillars':.6,'Windshield':.6,'Window':.6,'Rearwindow':.6}
dg=bpy.context.evaluated_depsgraph_get
parts={}; piv={}
def part(o):
    q=o
    while q:
        n=q.name
        if n.startswith('InteriorSteeringCylinder'): return 'steer'
        for a,b in (('BodyDoorLColor1','doorL'),('BodyDoorRColor1','doorR'),('BodyHood','hood'),('WheelFrontL','wheel'),('WheelFrontR','x'),('WheelRear','x')):
            if n==a or (a.startswith('Wheel') and n.startswith(a)): return b
        q=q.parent
    return 'body'
for o in bpy.data.objects:
    if o.name in('BodyDoorLColor1','BodyDoorRColor1','BodyHood','WheelFrontL','WheelFrontR','WheelRearL','WheelRearR','InteriorSteeringCylinder'):
        t=o.matrix_world.translation; piv[o.name]=[t.x,t.z,-t.y]
for o in list(bpy.data.objects):
    if o.type!='MESH' or 'Emblem' in o.name or o.name in('License Plate',): continue
    p=part(o)
    if p=='x': continue
    for k,r in DEC.items():
        if k in o.name: m=o.modifiers.new('d','DECIMATE'); m.ratio=r; break
    e=o.evaluated_get(dg()); me=e.to_mesh(); me.calc_loop_triangles(); W=o.matrix_world; N3=W.to_3x3().inverted().transposed()
    uv=me.uv_layers[0].data if me.uv_layers else None; nl=me.corner_normals
    names=[s.material.name if s.material else '' for s in o.material_slots] or ['']
    for t in me.loop_triangles:
        mm=mat(names[min(t.material_index,len(names)-1)]); key=(p,mm if not (p=='wheel' and mm=='caliper') else 'caliper'); L=parts.setdefault(key,[])
        for li in t.loops:
            v=W@me.vertices[me.loops[li].vertex_index].co; nn=(N3@nl[li].vector).normalized(); u=uv[li].uv if uv else (0,0); L.append((v.x,v.z,-v.y,nn.x,nn.z,-nn.y,u[0],1-u[1]))
    e.to_mesh_clear()
wc=piv['WheelFrontL']; hdr=dict(mats=M,pivots=piv,parts=[]); blob=b''
pad=lambda b:b+b'\0'*(-len(b)%4)
for (p,m),L in sorted(parts.items()):
    a=np.array(L,np.float32)
    if p=='wheel': a[:,:3]-=np.array(wc,np.float32)
    q=np.concatenate([np.round(a[:,:3]*8000),np.round(a[:,3:6]*30),np.round(a[:,6:8]*(2048 if m=='dash' else 0))],1).astype(np.int32)
    _,i0,inv=np.unique(q,axis=0,return_index=True,return_inverse=True); inv=inv.reshape(-1); b=a[i0]
    P=np.clip(np.round(b[:,:3]*10000),-32767,32767).astype('<i2'); N=np.zeros((len(b),4),'i1'); N[:,:3]=np.round(b[:,3:6]*127); 
    e=dict(part=p,mat=M.index(m),v=len(b),i=len(inv)); hdr['parts'].append(e)
    blob+=pad(P.tobytes())+N.tobytes()
    if m=='dash': e['uv']=1; blob+=b[:,6:8].astype('<f4').tobytes()
    blob+=pad(inv.astype('<u4' if len(b)>65535 else '<u2').tobytes())
h=json.dumps(hdr,separators=(',',':')).encode(); h+=b' '*(-len(h)%4); open(out,'wb').write(struct.pack('<I',len(h))+h+blob)
for e in hdr['parts']: print(e['part'],M[e['mat']],e['v'],e['i']//3)
print(piv,'tris',sum(e['i'] for e in hdr['parts'])//3,'bytes',4+len(h)+len(blob))
A=np.concatenate([np.array(L)[:,:3] for (p,m),L in parts.items() if p!='wheel']); print('bbox',A.min(0),A.max(0))
