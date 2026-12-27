(function(){
  const C = KARANLIK.CONFIG;
  KARANLIK.player = {
    battery:100,lightOn:true,crouching:false,running:false,
    yaw:0,pitch:0,sanity:100,inventory:[],hurt:0,dead:false,keys:0,
    move:{forward:0,right:0},stamina:100,hidden:false,hideSpot:null,hideTimer:0,
    role:'none',noiseRadius:0,_stepTimer:0,_noisyCooldown:false,

    reset(){
      this.battery=100;this.lightOn=true;this.crouching=false;this.running=false;
      this.yaw=0;this.pitch=0;this.sanity=100;this.inventory=[];this.hurt=0;this.dead=false;
      this.keys=0;this.move={forward:0,right:0};this.stamina=C.MAX_STAMINA;
      this.hidden=false;this.hideSpot=null;this.hideTimer=0;this.role='none';
      this.noiseRadius=0;_stepTimer=0;this._noisyCooldown=false;
    },

    addItem(i){ if (this.inventory.length<3) this.inventory.push(i); },
    useBattery(){
      if (this.inventory.includes('battery')){
        this.inventory.splice(this.inventory.indexOf('battery'),1);
        this.battery=C.MAX_BATTERY;
        if (KARANLIK.audio) KARANLIK.audio.SFX.pickup();
        return true;
      }
      return false;
    },
    useSanity(){
      if (this.inventory.includes('sanity')){
        this.inventory.splice(this.inventory.indexOf('sanity'),1);
        this.sanity=Math.min(100,this.sanity+40);
        if (KARANLIK.audio) KARANLIK.audio.SFX.pickup();
        return true;
      }
      return false;
    },

    enterHide(spot){
      this.hidden=true;this.hideSpot=spot;this.hideTimer=C.HIDE_DURATION;
      KARANLIK.STATS.hidden++;KARANLIK.saveStats();
      KARANLIK.unlock('hider');
      document.getElementById('hidePrompt').classList.add('hidden');
      document.getElementById('crosshair').classList.add('hidden');
      KARANLIK_UI.toast('Saklandın ('+this.hideTimer.toFixed(0)+'s)');
    },
    exitHide(){
      this.hidden=false;this.hideSpot=null;
      document.getElementById('crosshair').classList.remove('hidden');
      KARANLIK_UI.toast('Saklanmadan çıktın');
    },

    update(dt,game){
      const cam=game.camera;
      const w=KARANLIK.world;
      if (!game.pointerLocked||this.dead) return;

      if (this.hidden){
        this.hideTimer-=dt;
        if (this.hideTimer<=0) this.exitHide();
        return;
      }

      // Dayanıklılık
      if (this.running && this.move.forward!==0){
        this.stamina=Math.max(0,this.stamina-C.STAMINA_DRAIN*dt);
        if (this.stamina<=0) this.running=false;
      } else {
        this.stamina=Math.min(C.MAX_STAMINA,this.stamina+C.STAMINA_REGEN*dt);
      }

      // Hareket
      const speed=(this.crouching?C.PLAYER_SPEED*C.CROUCH_MULT:(this.running?C.PLAYER_SPEED*C.RUN_MULT:C.PLAYER_SPEED))*dt;
      const sy=Math.sin(this.yaw),cy=Math.cos(this.yaw);
      const dx=(sy*-this.move.forward+cy*this.move.right)*speed;
      const dz=(cy*-this.move.forward-sy*this.move.right)*speed;
      const nx=cam.position.x+dx,nz=cam.position.z+dz;
      if (w.canMoveTo(nx,cam.position.z)) cam.position.x=nx;
      if (w.canMoveTo(cam.position.x,nz)) cam.position.z=nz;
      cam.rotation.order='YXZ';
      cam.rotation.y=this.yaw;cam.rotation.x=this.pitch;

      // Fener
      const fl=w.flashlight;
      if (fl){
        fl.visible=this.lightOn&&this.battery>0;
        if (fl.visible){
          const b=this.battery/C.MAX_BATTERY;
          fl.intensity=(1.2+b*1.2)+Math.sin(game.gameTime*12)*0.15*b;
          fl.color.setHex(b<0.25?0xffaa44:0xffe8b0);
        }
      }
      if (this.lightOn&&this.battery>0){
        this.battery=Math.max(0,this.battery-C.BATTERY_DRAIN*dt);
        if (this.battery<=0){this.lightOn=false;KARANLIK_UI.toast('PİL BİTTİ');}
      }

      // Gürültü
      this._stepTimer+=dt;
      const si=this.running?0.32:(this.crouching?0.75:0.5);
      if (this._stepTimer>si){
        this._stepTimer=0;
        this.noiseRadius=this.crouching?2:(this.running?12:6);
      }
      // Bozuk zemin
      if (w.noisyTiles){
        for (const t of w.noisyTiles){
          const d=Math.hypot(cam.position.x-t.x,cam.position.z-t.z);
          if (d<0.9&&!this._noisyCooldown){
            this._noisyCooldown=true;
            this.noiseRadius=15;
            KARANLIK.audio.SFX.door();
            setTimeout(()=>{this._noisyCooldown=false;},1500);
          }
        }
      }

      // Koleksiyon
      if (w.collectibleMeshes){
        for (let i=w.collectibleMeshes.length-1;i>=0;i--){
          const m=w.collectibleMeshes[i];
          const d=Math.hypot(cam.position.x-m.position.x,cam.position.z-m.position.z);
          if (d<1.0){
            const cid=m.userData.collectibleId;
            if (KARANLIK.collect(cid)){
              const cdef=KARANLIK.COLLECTIBLES.find(c=>c.id===cid);
              KARANLIK_UI.toast('KOLEKSİYON: '+(cdef?cdef.name:cid));
              KARANLIK.audio.SFX.pickup();
            }
            w.scene.remove(m);
            w.collectibleMeshes.splice(i,1);
          }
        }
      }

      // Akıl
      let drain=this.lightOn?0.15:C.SANITY_DRAIN_DARK;
      if (w.monsterMesh){
        const d=Math.hypot(cam.position.x-w.monsterMesh.position.x,cam.position.z-w.monsterMesh.position.z);
        if (d<8) drain+=C.SANITY_DRAIN_MONSTER*(1-d/8);
      }
      drain*=(w.mapDef.sanityMul||1);
      this.sanity=Math.max(0,Math.min(100,this.sanity+(drain>0?-drain*dt:C.SANITY_REGEN*dt)));

      if (this.sanity<50&&Math.random()<dt*0.3) this.spawnHallucination();

      // HUD
      KARANLIK_UI.updateHUD({
        light:this.lightOn&&this.battery>0,
        battery:Math.round(this.battery),
        stamina:Math.round(this.stamina),
        alive:game.aliveCount,
        total:KARANLIK.net.players.size,
        sanity:Math.round(this.sanity),
        role:KARANLIK.ROLES.find(r=>r.id===this.role)?.name||'—',
        items:this.inventory.map(i=>({battery:'🔋',sanity:'💊'}[i]||'?')).join(' ')||'—',
      });

      const v=document.getElementById('vignette');
      if (v){
        const s=1-this.sanity/100;
        v.style.background=`radial-gradient(ellipse at center, transparent ${40-s*20}%, rgba(0,0,0,${0.6+s*0.35}) 100%)`;
      }

      if (this.sanity<=0&&!this.dead){
        this.dead=true;
        game.onPlayerCaught('akıl');
      }

      // Sesli sohbet uzamsal
      if (KARANLIK.VOICE&&KARANLIK.VOICE.enabled) KARANLIK.voice.updateSpatial(cam);
    },

    spawnHallucination(){
      const cam=KARANLIK.world.camera;
      if (!cam) return;
      const geo=new THREE.ConeGeometry(0.3,1.6,6);
      const mat=new THREE.MeshBasicMaterial({color:0x442244,transparent:true,opacity:0.4});
      const mesh=new THREE.Mesh(geo,mat);
      const ang=Math.random()*Math.PI*2;
      const dist=6+Math.random()*6;
      mesh.position.set(cam.position.x+Math.sin(ang)*dist,0.8,cam.position.z+Math.cos(ang)*dist);
      KARANLIK.world.scene.add(mesh);
      setTimeout(()=>KARANLIK.world.scene.remove(mesh),800);
    },
  };
})();
