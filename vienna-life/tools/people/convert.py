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
if mode=='avatar':
    for name in sys.argv[4:]:
        reset(); d=glob.glob(f'{R}/Assets/Avatars/*/{name}')[0]; imp(f'{d}/Export/{name}.fbx')
        arm=next(o for o in bpy.data.objects if o.type=='ARMATURE'); me=next(o for o in bpy.data.objects if o.type=='MESH' and 'hipoly' in o.name)
        pf=next(b.name for b in arm.data.bones if b.name.endswith(' Pelvis'))[:-6]
        W=np.array([ortho(C@np.array(arm.matrix_world@arm.data.bones[pf+b].matrix_local)) for b in B]); Y=rotY(-head(W)); W=np.array([Y@w for w in W])
        full=Y@C; lods=[]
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
            M=full@np.array(o.matrix_world); P=(np.c_[co,np.ones(len(co))]@M.T)[:,:3]; Nn=no@np.linalg.inv(M[:3,:3]); Nn/=np.linalg.norm(Nn,axis=1,keepdims=True)+1e-9
            uv=np.mod(uv,1.0000001); tm=np.repeat(mi,3); L=li
            # Atlas 1536x1024: body 1024², head 512² oben rechts, opacity 512² unten rechts
            UV=np.zeros((len(L),2)); k=np.array([['body','head','opac'].index(x) for x in mk])[tm]; u=uv[L]
            UV[k==0]=u[k==0]*[2/3,1]; UV[k==1]=u[k==1]*[1/3,.5]+[2/3,.5]; UV[k==2]=u[k==2]*[1/3,.5]+[2/3,0]
            key=np.c_[lv[L],np.round(Nn[L]*60),np.round(UV*4096)].astype(int); _,f,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel()
            vi=lv[L][f]; lods.append(dict(p=P[vi].astype('<f4'),n=np.c_[np.round(Nn[L][f]*127),np.zeros(len(f))].astype('i1'),uv=np.round(np.clip(UV[f],0,1)*65535).astype('<u2'),j=wi[vi].astype('u1'),w=np.round(ww[vi]*255).astype('u1'),i=inv.astype('<u2')))
        hd=dict(name=name,h=float(max(l['p'][:,1].max() for l in lods)),bones=B,parents=PA,rest=[[*np.round((np.linalg.inv(W[PA[i]])@W[i] if PA[i]>=0 else W[i])[:3,3],5),*np.round(quat(np.linalg.inv(W[PA[i]])@W[i] if PA[i]>=0 else W[i]),5)] for i in range(len(B))],lods=[dict(v=len(l['p']),i=len(l['i'])) for l in lods])
        blob=b''
        for l in lods:
            for k in('p','n','uv','j','w','i'): blob+=l[k].tobytes(); blob+=b'\0'*(-len(blob)%4)
        js=json.dumps(hd,default=float).encode(); js+=b' '*(-len(js)%4); open(f'{OUT}/{name}.bin','wb').write(struct.pack('<I',len(js))+js+blob)
        tx=lambda k:next(iter(glob.glob(f'{d}/Textures/*_{k}.tga')),None)
        for kind in('color','normal'):
            A=Image.new('RGB',(1536,1024),(128,128,255) if kind=='normal' else (60,45,35)); al=Image.new('L',(1536,1024),255)
            for part,pos,n in(('body',(0,0),1024),('head',(1024,0),512),('opacity',(1024,512),512)):
                f=tx(f'{part}_{kind}'); 
                if not f: continue
                im=tga(f,n); 
                if im.mode=='RGBA': al.paste(im.getchannel('A'),pos); im=im.convert('RGB')
                A.paste(im,pos)
            if kind=='color': A.putalpha(al); A.save(f'{OUT}/{name}.webp',quality=84,method=6)
            else: A.resize((768,512),Image.LANCZOS).save(f'{OUT}/{name}_n.webp',quality=82,method=6)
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
