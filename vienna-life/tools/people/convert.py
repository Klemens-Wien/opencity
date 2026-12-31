"""Microsoft-Rocketbox (MIT) -> kompaktes Spielformat.
avatar: python convert.py avatar <rbx> <out> Name...   anim: python convert.py anim <rbx> <out>"""
import bpy, sys, json, struct, numpy as np, glob, os
from mathutils import Matrix
from PIL import Image
mode, R, OUT = sys.argv[1:4]
B = ['Pelvis','Spine','Spine1','Spine2','Neck','Head']
for s in 'LR': B += [f'{s} Clavicle',f'{s} UpperArm',f'{s} Forearm',f'{s} Hand']+[f'{s} Finger{i}' for i in range(5)]
for s in 'LR': B += [f'{s} Thigh',f'{s} Calf',f'{s} Foot',f'{s} Toe0']
IX = {b:i for i,b in enumerate(B)}
par = {'Spine':'Pelvis','Spine1':'Spine','Spine2':'Spine1','Neck':'Spine2','Head':'Neck'}
for s in 'LR':
    par.update({f'{s} Clavicle':'Neck',f'{s} UpperArm':f'{s} Clavicle',f'{s} Forearm':f'{s} UpperArm',f'{s} Hand':f'{s} Forearm',f'{s} Thigh':'Pelvis',f'{s} Calf':f'{s} Thigh',f'{s} Foot':f'{s} Calf',f'{s} Toe0':f'{s} Foot'})
    par.update({f'{s} Finger{i}':f'{s} Hand' for i in range(5)})
PA = [-1]+[IX[par[b]] for b in B[1:]]
C = np.array([[1,0,0,0],[0,0,1,0],[0,-1,0,0],[0,0,0,1]],float)       # z-up -> y-up
def rotY(a): c,s=np.cos(a),np.sin(a); return np.array([[c,0,s,0],[0,1,0,0],[-s,0,c,0],[0,0,0,1]])
def ortho(M): 
    M=M.copy(); M[:3,:3]/=np.linalg.norm(M[:3,:3],axis=0); return M
def quat(M):
    q=Matrix(M[:3,:3].tolist()).to_quaternion(); return np.array([q.x,q.y,q.z,q.w])
def head(W): d=W[IX['L Toe0']][:3,3]-W[IX['L Foot']][:3,3]+W[IX['R Toe0']][:3,3]-W[IX['R Foot']][:3,3]; return np.arctan2(d[0],d[2])
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def imp(f): bpy.ops.import_scene.fbx(filepath=f)
def tga(f,n): 
    if not f: return None
    return Image.open(f).convert('RGBA' if 'opacity' in f else 'RGB').resize((n,n),Image.LANCZOS)
def gesicht(P,fw,bw,vi):
    """Verschiebungen in der Ruhelage: Lidschluss, Kiefer, Lächeln, Brauen (0,02 mm je Schritt); dazu Augenmitten"""
    D=np.zeros((len(P),16)); eye=[]
    def drehx(p,c,a):  # um die Querachse; a>0 dreht nach unten vorne
        d=p-c; ca,sa=np.cos(a)[:,None],np.sin(a)[:,None]; return c+np.c_[d[:,0:1],d[:,1:2]*ca-d[:,2:3]*sa,d[:,1:2]*sa+d[:,2:3]*ca]
    for k,s in enumerate('LR'):
        e=fw[s+'Eye']>.5; q=P[e]; c=(q.min(0)+q.max(0))/2; rad=np.ptp(q[:,0])/2; c[2]=q[:,2].max()-rad; eye.append([*np.round(c,5),round(float(rad),5)]); D[e,3]=k+1  # Augen sind Halbkugeln
        nah=np.linalg.norm(P-c,axis=1)<rad*1.7; wi=lambda p:np.arctan2(p[:,1]-c[1],p[:,2]-c[2]); mid=np.abs(P[:,0]-c[0])<rad*.5
        to,bo=[np.minimum(1,x*nah/(x*nah).max()) for x in(fw[s+'EyeBlinkTop'],fw[s+'EyeBlinkBottom'])]
        A=wi(P[(to>.8)&mid]); B=wi(P[(bo>.8)&mid]); auf=max(.3,min(.8,float(A.min()-B.max()))) if len(A) and len(B) else .5
        for w,a in((to,auf*.9),(bo,-auf*.2)):
            m=w>.01; n=drehx(P[m],c,a*w[m]); d=n-c; l=np.linalg.norm(d,axis=1,keepdims=True); n=c+d*np.maximum(1,1+(rad*1.05/l-1)*np.minimum(1,w[m][:,None]*1.2)); D[m,0:3]+=n-P[m]
    J=bw('MJaw'); w=fw['MJaw']+fw['MBottomLip']+fw['MTongue']+fw['LMouthBottom']+fw['RMouthBottom']+.45*(fw['LMasseter']+fw['RMasseter'])+.5*(fw['LMouthCorner']+fw['RMouthCorner']); w=np.minimum(w,1); m=w>.01; D[m,4:7]=drehx(P[m],J,.19*w[m])-P[m]; D[:,7]=np.minimum(1,fw['MBottomLip']+fw['MUpperLip']+fw['LUpperlip']+fw['RUpperlip']+fw['LMouthCorner']*.6+fw['RMouthCorner']*.6+(fw['LMouthBottom']+fw['RMouthBottom'])*.4)
    for s,x in(('L',np.sign(bw('LMouthCorner')[0]-bw('RMouthCorner')[0])),('R',-np.sign(bw('LMouthCorner')[0]-bw('RMouthCorner')[0]))):
        for b,v in(('MouthCorner',(.0052*x,.0052,-.0022)),('Cheek',(.0018*x,.0034,.0016)),('Caninus',(.0018*x,.0022,.0)),('MouthBottom',(.0022*x,.0010,0)),('EyeBlinkBottom',(0,.0013,0)),('Upperlip',(.0012*x,.0012,0))): D[:,8:11]+=fw[s+b][:,None]*np.array(v)
        D[:,12:15]+=(fw[s+'InnerEyebrow']+fw[s+'OuterEyebrow']*.8)[:,None]*np.array((0,.0052,.0006))
    D[:,12:15]+=fw['MMiddleEyebrow'][:,None]*np.array((0,.0036,0))
    Q=D[vi]; Q=Q.copy(); k=[i for i in range(16) if i not in(3,7,11,15)]; Q[:,k]*=5e4; Q[:,[3,7]]*=1000
    return np.round(np.clip(Q,-32000,32000)),dict(eye=eye,v=len(vi))
if mode=='avatar':
    for name in sys.argv[4:]:
        reset(); d=glob.glob(f'{R}/Assets/Avatars/*/{name}')[0]; imp(f'{d}/Export/{name}.fbx')
        arm=next(o for o in bpy.data.objects if o.type=='ARMATURE'); me=next(o for o in bpy.data.objects if o.type=='MESH' and 'hipoly' in o.name)
        pf=next(b.name for b in arm.data.bones if b.name.endswith(' Pelvis'))[:-6]
        W=np.array([ortho(C@np.array(arm.matrix_world@arm.data.bones[pf+b].matrix_local)) for b in B]); Y=rotY(-head(W)); W=np.array([Y@w for w in W])
        full=Y@C; lods=[]; face=None; bw=lambda b:(Y@ortho(C@np.array(arm.matrix_world@arm.data.bones[pf+b].matrix_local)))[:3,3]
        for lod,ratio in enumerate((1,.3)):
            o=me
            if ratio<1: m=o.modifiers.new('d','DECIMATE'); m.ratio=ratio; bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_move_to_index(modifier='d',index=0)
            for m in o.modifiers:
                if m.type=='ARMATURE': m.show_viewport=False
            ev=o.evaluated_get(bpy.context.evaluated_depsgraph_get()); ms=ev.to_mesh(); ms.calc_loop_triangles()
            nl=len(ms.loops); co=np.zeros(len(ms.vertices)*3); ms.vertices.foreach_get('co',co); co=co.reshape(-1,3)
            li=np.zeros(len(ms.loop_triangles)*3,int); ms.loop_triangles.foreach_get('loops',li); lv=np.zeros(nl,int); ms.loops.foreach_get('vertex_index',lv)
            no=np.zeros(nl*3); ms.corner_normals.foreach_get('vector',no); no=no.reshape(-1,3); uv=np.zeros(nl*2); ms.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
            mi=np.zeros(len(ms.loop_triangles),int); ms.loop_triangles.foreach_get('material_index',mi); mk=[('body' if 'body' in m.name else 'head' if 'head' in m.name else 'opac') for m in o.data.materials]
            G=[g.name.replace(pf,'') for g in o.vertex_groups]
            def tgt(n):
                if n in IX: return IX[n]
                for s in 'LR':
                    if n.startswith(f'{s} Finger'): return IX[n[:9]]
                return IX['Head']
            gm=[tgt(n) for n in G]; wi=np.zeros((len(ms.vertices),4),int); ww=np.zeros((len(ms.vertices),4))
            for v in ms.vertices:
                a={}
                for g in v.groups: a[gm[g.group]]=a.get(gm[g.group],0)+g.weight
                t=sorted(a.items(),key=lambda x:-x[1])[:4]; s=sum(x[1] for x in t) or 1
                for k,(i,w) in enumerate(t): wi[v.index,k]=i; ww[v.index,k]=w/s
            FB=['LEye','REye','LEyeBlinkTop','REyeBlinkTop','LEyeBlinkBottom','REyeBlinkBottom','MJaw','MBottomLip','MTongue','LMouthBottom','RMouthBottom','LMasseter','RMasseter','LMouthCorner','RMouthCorner','LCheek','RCheek','LInnerEyebrow','RInnerEyebrow','LOuterEyebrow','ROuterEyebrow','MMiddleEyebrow','LUpperlip','RUpperlip','MUpperLip','LCaninus','RCaninus']
            fw={b:np.zeros(len(ms.vertices)) for b in FB}
            for v in ms.vertices:
                for g in v.groups:
                    if G[g.group] in fw: fw[G[g.group]][v.index]+=g.weight
            M=full@np.array(o.matrix_world); P=(np.c_[co,np.ones(len(co))]@M.T)[:,:3]; Nn=no@np.linalg.inv(M[:3,:3]); Nn/=np.linalg.norm(Nn,axis=1,keepdims=True)+1e-9
            uv=np.mod(uv,1.0000001); tm=np.repeat(mi,3); L=li
            # Atlas 2560x1024: body 1024², head 1024², opacity 512² oben rechts
            UV=np.zeros((len(L),2)); k=np.array([['body','head','opac'].index(x) for x in mk])[tm]; u=uv[L]
            UV[k==0]=u[k==0]*[.4,1]; UV[k==1]=u[k==1]*[.4,1]+[.4,0]; UV[k==2]=u[k==2]*[.2,.5]+[.8,.5]
            key=np.c_[lv[L],np.round(Nn[L]*60),np.round(UV*4096)].astype(int); _,f,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel()
            vi=lv[L][f]
            if ratio==1: face=gesicht(P,fw,bw,vi)
            lods.append(dict(p=P[vi].astype('<f4'),n=np.c_[np.round(Nn[L][f]*127),np.zeros(len(f))].astype('i1'),uv=np.round(np.clip(UV[f],0,1)*65535).astype('<u2'),j=wi[vi].astype('u1'),w=np.round(ww[vi]*255).astype('u1'),i=inv.astype('<u2')))
        hd=dict(name=name,h=float(max(l['p'][:,1].max() for l in lods)),bones=B,parents=PA,rest=[[*np.round((np.linalg.inv(W[PA[i]])@W[i] if PA[i]>=0 else W[i])[:3,3],5),*np.round(quat(np.linalg.inv(W[PA[i]])@W[i] if PA[i]>=0 else W[i]),5)] for i in range(len(B))],lods=[dict(v=len(l['p']),i=len(l['i'])) for l in lods])
        hd['face']=face[1]; blob=b''
        for l in lods:
            for k in('p','n','uv','j','w','i'): blob+=l[k].tobytes(); blob+=b'\0'*(-len(blob)%4)
        blob+=face[0].astype('<i2').tobytes()
        js=json.dumps(hd,default=float).encode(); js+=b' '*(-len(js)%4); open(f'{OUT}/{name}.bin','wb').write(struct.pack('<I',len(js))+js+blob)
        tx=lambda k:next(iter(glob.glob(f'{d}/Textures/*_{k}.tga')),None)
        for kind in('color','normal'):
            A=Image.new('RGB',(2560,1024),(128,128,255) if kind=='normal' else (60,45,35)); al=Image.new('L',(2560,1024),255 if kind=='color' else 40)
            for part,pos,n in(('body',(0,0),1024),('head',(1024,0),1024),('opacity',(2048,0),512)):
                f=tx(f'{part}_{kind}'); sp=tx(f'{part}_specular')
                if kind=='normal' and sp: al.paste(Image.open(sp).convert('L').resize((n,n),Image.LANCZOS),pos)
                if not f: continue
                im=tga(f,n)
                if im.mode=='RGBA': kind=='color' and al.paste(im.getchannel('A'),pos); im=im.convert('RGB')
                A.paste(im,pos)
            if kind=='normal': A=A.resize((1280,512),Image.LANCZOS); al=al.resize((1280,512),Image.LANCZOS).point(lambda v:min(255,24+int(v*1.7)))   # getrennt verkleinern, sonst löscht der Glanz die Normalen
            A.putalpha(al)
            if kind=='color': A.save(f'{OUT}/{name}.webp',quality=84,method=6)
            else: A.save(f'{OUT}/{name}_n.webp',quality=82,method=6,alpha_quality=60,exact=True)
        print(name,[ (len(l['p']),len(l['i'])//3) for l in lods],round(hd['h'],2),flush=True)
else:
    clips={}; blob=b''
    for f in sorted(glob.glob(f'{R}/Assets/Animations/*/*.fbx')):
        n=os.path.basename(f)[:-8]; reset(); imp(f); arm=next(o for o in bpy.data.objects if o.type=='ARMATURE'); sc=bpy.context.scene
        a=arm.animation_data.action.frame_range; fr=range(int(a[0]),min(int(a[1]),int(a[0])+240)+1,2); Q=[];P=[]
        for t in fr:
            sc.frame_set(t); mw=np.array(arm.matrix_world); W=np.array([ortho(C@mw@np.array(arm.pose.bones['Bip01 '+b].matrix)) for b in B]); Q.append(W)
        W=np.array(Q); hs=np.unwrap([head(w) for w in W]); Y=rotY(-np.mean(hs)); W=np.einsum('ij,tbjk->tbik',Y,W); p=W[:,0,:3,3].copy(); T=(len(W)-1)*2/30
        v=(p[-1]-p[0])/max(T,1e-3); loco='walk' in n or 'run' in n
        if loco: p[:,[0,2]]-=np.outer(np.linspace(0,1,len(p)),(p[-1]-p[0])[[0,2]])
        p[:,[0,2]]-=p[:,[0,2]].mean(0)
        q=np.zeros((len(W),len(B),4))
        for t in range(len(W)):
            for i in range(len(B)):
                q[t,i]=quat(W[t,i] if PA[i]<0 else np.linalg.inv(W[t,PA[i]])@W[t,i])
                if t and q[t,i]@q[t-1,i]<0: q[t,i]*=-1
        clips[n]=dict(o=len(blob),n=len(W),dur=T,v=round(float(np.hypot(v[0],v[2])),3) if loco else 0); blob+=np.round(q*32767).astype('<i2').tobytes()+p.astype('<f4').tobytes(); print(n,len(W),clips[n]['v'],np.round(p.mean(0),2),flush=True)
    js=json.dumps(dict(bones=B,parents=PA,clips=clips)).encode(); js+=b' '*(-len(js)%4); open(f'{OUT}/anims.bin','wb').write(struct.pack('<I',len(js))+js+blob)
