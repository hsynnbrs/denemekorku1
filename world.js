(function(){
  const C = KARANLIK.CONFIG;

  function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
  function shuffle(arr,rng){for(let i=arr.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]];}}

  KARANLIK.world = {
    maze:null,scene:null,camera:null,renderer:null,flashlight:null,ambient:null,
    monsterMesh:null,monsterMesh2:null,mimicDisguise:null,bossRing:null,
    exitMesh:null,keyMeshes:[],plateMesh:null,platePressed:false,
    mapDef:null,mapW:21,mapH:21,exitPos:{x:1,z:1},startPos:{x:1,z:1},
    remoteMeshes:new Map(),marks:[],hideSpots:[],noisyTiles:[],collectibleMeshes:[],
    monsterType:'normal',monsterDef:null,

    init(scene,camera,renderer){this.scene=scene;this.camera=camera;this.renderer=renderer;},

    generateMaze(w,h,seed){
      const rng=mulberry32(seed);
      const m=Array.from({length:h},()=>Array(w).fill(1));
      function carve(cx,cz){
        m[cz][cx]=0;
        const dirs=[[0,-2],[0,2],[-2,0],[2,0]];
        shuffle(dirs,rng);
        for (const [dx,dz] of dirs){
          const nx=cx+dx,nz=cz+dz;
          if (nx>0&&nx<w-1&&nz>0&&nz<h-1&&m[nz][nx]===1){
            m[cz+dz/2][cx+dx/2]=0; carve(nx,nz);
          }
        }
      }
      carve(1,1);
      for (let i=0;i<Math.floor(w*h*0.08);i++){
        const x=1+Math.floor(rng()*(w-2)),z=1+Math.floor(rng()*(h-2));
        if (m[z][x]===1){
          const nb=[[0,1],[0,-1],[1,0],[-1,0]].filter(([dx,dz])=>m[z+dz]&&m[z+dz][x+dx]===0);
          if (nb.length>=2) m[z][x]=0;
        }
      }
      return m;
    },

    findFarPath(m,sx,sz){
      let far={x:sx,z:sz},maxD=0;
      for (let z=1;z<m.length-1;z++) for (let x=1;x<m[0].length-1;x++) if (m[z][x]===0){
        const d=Math.hypot(x-sx,z-sz);
        if (d>maxD){maxD=d;far={x,z};}
      }
      return far;
    },

    isWall(wx,wz){
      if (!this.maze) return true;
      const gx=Math.floor(wx/C.CELL),gz=Math.floor(wz/C.CELL);
      if (gx<0||gz<0||gz>=this.maze.length||gx>=this.maze[0].length) return true;
      return this.maze[gz][gx]===1;
    },

    canMoveTo(x,z){
      const r=C.PLAYER_R;
      return !this.isWall(x-r,z-r)&&!this.isWall(x+r,z-r)&&!this.isWall(x-r,z+r)&&!this.isWall(x+r,z+r);
    },

    build(mapDef,seed,mode){
      this.mapDef=mapDef;
      const m=this.generateMaze(mapDef.mazeW,mapDef.mazeH,seed);
      this.maze=m;this.mapW=mapDef.mazeW;this.mapH=mapDef.mazeH;

      while (this.scene.children.length>0){
        const obj=this.scene.children[0];
        if (obj===this.camera){this.scene.remove(obj);continue;}
        this.scene.remove(obj);
      }
      this.scene.add(this.camera);
      this.remoteMeshes.forEach(r=>this.scene.remove(r.mesh));this.remoteMeshes.clear();
      this.monsterMesh=null;this.monsterMesh2=null;this.mimicDisguise=null;this.bossRing=null;
      this.exitMesh=null;this.keyMeshes=[];this.plateMesh=null;this.platePressed=false;
      this.marks=[];this.hideSpots=[];this.noisyTiles=[];this.collectibleMeshes=[];

      this.scene.fog=new THREE.Fog(0x000000,mapDef.fogNear,mapDef.fogFar);

      const wallMat=new THREE.MeshStandardMaterial({color:0x2a2a2e,roughness:.95});
      const floorMat=new THREE.MeshStandardMaterial({color:0x1a1a1c,roughness:1});
      const ceilMat=new THREE.MeshStandardMaterial({color:0x111113,roughness:1});

      const wallGeo=new THREE.BoxGeometry(C.CELL,C.WALL_H,C.CELL);
      const wallInst=new THREE.InstancedMesh(wallGeo,wallMat,mapDef.mazeW*mapDef.mazeH);
      const dummy=new THREE.Object3D();let idx=0;
      for (let z=0;z<mapDef.mazeH;z++) for (let x=0;x<mapDef.mazeW;x++) if (m[z][x]===1){
        dummy.position.set(x*C.CELL,C.WALL_H/2,z*C.CELL);dummy.updateMatrix();
        wallInst.setMatrixAt(idx++,dummy.matrix);
      }
      wallInst.count=idx;wallInst.instanceMatrix.needsUpdate=true;this.scene.add(wallInst);

      const floor=new THREE.Mesh(new THREE.PlaneGeometry(mapDef.mazeW*C.CELL,mapDef.mazeH*C.CELL),floorMat);
      floor.rotation.x=-Math.PI/2;floor.position.set(mapDef.mazeW*C.CELL/2,0,mapDef.mazeH*C.CELL/2);this.scene.add(floor);
      const ceil=new THREE.Mesh(new THREE.PlaneGeometry(mapDef.mazeW*C.CELL,mapDef.mazeH*C.CELL),ceilMat);
      ceil.rotation.x=Math.PI/2;ceil.position.set(mapDef.mazeW*C.CELL/2,C.WALL_H,mapDef.mazeH*C.CELL/2);this.scene.add(ceil);

      this.startPos={x:1,z:1};
      this.exitPos=this.findFarPath(m,1,1);

      if (mode!=='survive'){
        const exitGeo=new THREE.BoxGeometry(1.6,2.4,0.25);
        const exitMat=new THREE.MeshStandardMaterial({color:0x226622,emissive:0x00ff44,emissiveIntensity:1.5});
        this.exitMesh=new THREE.Mesh(exitGeo,exitMat);
        this.exitMesh.position.set(this.exitPos.x*C.CELL,1.2,this.exitPos.z*C.CELL);
        this.scene.add(this.exitMesh);
        const exitLight=new THREE.PointLight(0x00ff44,2,10);
        exitLight.position.copy(this.exitMesh.position);this.scene.add(exitLight);
      }

      if (mode==='classic'){
        const paths=[];
        for (let z=2;z<mapDef.mazeH-2;z++) for (let x=2;x<mapDef.mazeW-2;x++) if (m[z][x]===0) paths.push({x,z});
        if (paths.length){
          const p=paths[Math.floor(paths.length/2)];
          const plateGeo=new THREE.CylinderGeometry(0.8,0.8,0.15,16);
          const plateMat=new THREE.MeshStandardMaterial({color:0x553300,emissive:0x331100,emissiveIntensity:.8});
          this.plateMesh=new THREE.Mesh(plateGeo,plateMat);
          this.plateMesh.position.set(p.x*C.CELL,0.08,p.z*C.CELL);
          this.scene.add(this.plateMesh);
        }
      }

      // Saklanma noktaları
      {
        const paths=[];
        for (let z=2;z<mapDef.mazeH-2;z++) for (let x=2;x<mapDef.mazeW-2;x++) if (m[z][x]===0) paths.push({x,z});
        const spotCount=Math.min(8,Math.floor(paths.length/6));
        for (let i=0;i<spotCount;i++){
          const p=paths[(i*7+3)%paths.length];
          const boxGeo=new THREE.BoxGeometry(1.2,2.0,0.8);
          const boxMat=new THREE.MeshStandardMaterial({color:0x3a2a1a,roughness:.9});
          const box=new THREE.Mesh(boxGeo,boxMat);
          box.position.set(p.x*C.CELL+(Math.random()-.5),1.0,p.z*C.CELL+(Math.random()-.5));
          this.scene.add(box);
          this.hideSpots.push(box);
        }
        // Bozuk zemin
        for (let i=0;i<5;i++){
          const p=paths[(i*13+5)%paths.length];
          const tileGeo=new THREE.PlaneGeometry(1.5,1.5);
          const tileMat=new THREE.MeshStandardMaterial({color:0x442211,roughness:1});
          const tile=new THREE.Mesh(tileGeo,tileMat);
          tile.rotation.x=-Math.PI/2;
          tile.position.set(p.x*C.CELL,0.02,p.z*C.CELL);
          this.scene.add(tile);
          this.noisyTiles.push({x:p.x*C.CELL,z:p.z*C.CELL});
        }
        // Koleksiyon
        const mapCol={hospital:['c1'],haunted:['c2','c8'],factory:['c3'],monastery:['c4'],school:['c5'],ship:['c6'],bunker:['c7']};
        const ids=mapCol[mapDef.id]||[];
        ids.forEach((cid,i)=>{
          const p=paths[(i*17+9)%paths.length];
          const geo=new THREE.BoxGeometry(0.4,0.4,0.4);
          const mat=new THREE.MeshStandardMaterial({color:0xffcc00,emissive:0xffaa00,emissiveIntensity:1.5});
          const mesh=new THREE.Mesh(geo,mat);
          mesh.position.set(p.x*C.CELL,1.0,p.z*C.CELL);
          mesh.userData.collectibleId=cid;
          this.scene.add(mesh);
          this.collectibleMeshes.push(mesh);
        });
      }

      this.spawnMonster(mapDef);

      if (KARANLIK.net && KARANLIK.net.players){
        KARANLIK.net.players.forEach((p,uid)=>{
          if (uid!==KARANLIK.net.uid) this.createRemoteAvatar(uid,p);
        });
      }
    },

    spawnMonster(mapDef){
      const type=mapDef.monsterType||'normal';
      const def=KARANLIK.MONSTER_TYPES[type]||KARANLIK.MONSTER_TYPES.normal;
      this.monsterType=type;this.monsterDef=def;
      const mGeo=new THREE.ConeGeometry(def.radius,def.height,8);
      const mMat=new THREE.MeshStandardMaterial({color:def.color,emissive:def.emissive,emissiveIntensity:.8});
      this.monsterMesh=new THREE.Mesh(mGeo,mMat);
      this.monsterMesh.position.set(this.exitPos.x*C.CELL,def.height/2,this.exitPos.z*C.CELL);
      this.scene.add(this.monsterMesh);
      const eyeGeo=new THREE.SphereGeometry(0.06,6,6);
      const eyeMat=new THREE.MeshStandardMaterial({color:0xff0000,emissive:0xff0000,emissiveIntensity:2});
      const e1=new THREE.Mesh(eyeGeo,eyeMat);e1.position.set(-0.15,def.height/2-0.3,-0.3);this.monsterMesh.add(e1);
      const e2=new THREE.Mesh(eyeGeo,eyeMat);e2.position.set(0.15,def.height/2-0.3,-0.3);this.monsterMesh.add(e2);

      if (type==='twin'){
        const m2=new THREE.Mesh(mGeo,mMat.clone());
        m2.position.set(this.startPos.x*C.CELL,def.height/2,this.startPos.z*C.CELL);
        this.scene.add(m2);
        this.monsterMesh2=m2;
      }
      if (type==='mimic'){
        const g=new THREE.Group();
        const gGeo=new THREE.CapsuleGeometry(0.3,1.0,4,8);
        const gMat=new THREE.MeshStandardMaterial({color:0x3355aa,emissive:0x112244,emissiveIntensity:.5});
        g.add(new THREE.Mesh(gGeo,gMat));
        g.position.copy(this.monsterMesh.position);
        g.visible=true;
        this.scene.add(g);
        this.mimicDisguise=g;
      }
      if (type==='boss'){
        const ringGeo=new THREE.RingGeometry(1.0,1.4,32);
        const ringMat=new THREE.MeshBasicMaterial({color:0xff0000,side:THREE.DoubleSide,transparent:true,opacity:0.4});
        const ring=new THREE.Mesh(ringGeo,ringMat);
        ring.rotation.x=-Math.PI/2;
        ring.position.copy(this.monsterMesh.position);
        this.scene.add(ring);
        this.bossRing=ring;
      }
    },

    createRemoteAvatar(uid,p){
      if (this.remoteMeshes.has(uid)) return;
      const geo=new THREE.CapsuleGeometry(0.3,1.0,4,8);
      const mat=new THREE.MeshStandardMaterial({color:0x3355aa,emissive:0x112244,emissiveIntensity:.5});
      const mesh=new THREE.Mesh(geo,mat);
      mesh.position.set(p.x||1.5*C.CELL,C.PLAYER_H,p.z||1.5*C.CELL);
      this.scene.add(mesh);
      this.remoteMeshes.set(uid,{mesh});
    },

    removeRemoteAvatar(uid){
      const r=this.remoteMeshes.get(uid);
      if (r){this.scene.remove(r.mesh);this.remoteMeshes.delete(uid);}
    },

    addMark(x,z,uid){
      this.marks.push({x,z,uid,t:performance.now()});
      const el=document.createElement('div');
      el.className='mark';
      el.textContent='▼ '+(KARANLIK.net.players.get(uid)?.username||'?');
      el.dataset.uid=uid;
      document.getElementById('marks').appendChild(el);
      document.getElementById('marks').classList.remove('hidden');
      if (KARANLIK.audio) KARANLIK.audio.SFX.mark();
    },

    updateMarks(){
      const c=this.camera;
      document.querySelectorAll('.mark').forEach(el=>{
        const uid=el.dataset.uid;
        const m=this.marks.find(x=>x.uid===uid);
        if (!m){el.remove();return;}
        const v=new THREE.Vector3(m.x*C.CELL,2,m.z*C.CELL).project(c);
        if (v.z>1){el.style.display='none';return;}
        el.style.display='block';
        el.style.left=((v.x*0.5+0.5)*window.innerWidth)+'px';
        el.style.top=((-v.y*0.5+0.5)*window.innerHeight)+'px';
      });
    },

    findNearestHideSpot(x,z){
      if (!this.hideSpots) return null;
      let best=null,bestD=999;
      for (const s of this.hideSpots){
        const d=Math.hypot(s.position.x-x,s.position.z-z);
        if (d<bestD){bestD=d;best=s;}
      }
      return bestD<KARANLIK.CONFIG.HIDE_RANGE?best:null;
    },
  };
})();
