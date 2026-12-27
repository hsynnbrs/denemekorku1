(function(){
  const C=KARANLIK.CONFIG;
  const game={
    phase:'login',camera:null,scene:null,renderer:null,
    pointerLocked:false,lastTime:0,gameTime:0,
    aliveCount:0,monster:{active:false,x:0,z:0},
    yaw:0,pitch:0,spectateTarget:null,
    _surviveTimer:0,_surviveGoal:120,
    recorder:null,recordedChunks:[],photoMode:false,_filterIdx:0,_filtersUsed:new Set(),
    _shake:0,_bossRage:0,_bossRageCd:0,
  };
  KARANLIK.main=game;

  game.init=function(){
    KARANLIK.net.init();
    KARANLIK.audio.init();

    game.renderer=new THREE.WebGLRenderer({canvas:document.getElementById('canvas'),antialias:true});
    game.renderer.setSize(window.innerWidth,window.innerHeight);
    game.renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5));
    game.renderer.toneMapping=THREE.ACESFilmicToneMapping;

    game.scene=new THREE.Scene();
    game.scene.background=new THREE.Color(0x000000);
    game.scene.fog=new THREE.Fog(0x000000,2,18);

    game.camera=new THREE.PerspectiveCamera(KARANLIK.SETTINGS.fov||72,window.innerWidth/window.innerHeight,0.1,60);
    game.camera.position.set(0,C.PLAYER_H,0);

    game.scene.add(new THREE.AmbientLight(0x1a1a22,0.35));

    const fl=new THREE.SpotLight(0xffe8b0,2.2,C.FLASHLIGHT_RANGE,C.FLASHLIGHT_ANGLE,0.45,1.2);
    fl.position.set(0.25,-0.15,0);
    fl.target.position.set(0,0,-1);
    game.camera.add(fl);game.camera.add(fl.target);
    game.scene.add(game.camera);

    KARANLIK.world.init(game.scene,game.camera,game.renderer);
    KARANLIK.world.flashlight=fl;

    window.addEventListener('resize',()=>{
      game.camera.aspect=window.innerWidth/window.innerHeight;
      game.camera.updateProjectionMatrix();
      game.renderer.setSize(window.innerWidth,window.innerHeight);
    });

    document.addEventListener('pointerlockchange',()=>{
      game.pointerLocked=document.pointerLockElement===document.getElementById('canvas');
    });
    document.addEventListener('mousemove',(e)=>{
      if (!game.pointerLocked) return;
      const s=0.0022*((KARANLIK.SETTINGS.sens||5)/5);
      KARANLIK.player.yaw-=e.movementX*s;
      KARANLIK.player.pitch-=e.movementY*s;
      KARANLIK.player.pitch=Math.max(-Math.PI/2+.05,Math.min(Math.PI/2-.05,KARANLIK.player.pitch));
    });

    document.addEventListener('keydown',(e)=>{
      if (game.phase!=='playing') return;
      switch(e.code){
        case 'KeyW': KARANLIK.player.move.forward=1; break;
        case 'KeyS': KARANLIK.player.move.forward=-1; break;
        case 'KeyD': KARANLIK.player.move.right=1; break;
        case 'KeyA': KARANLIK.player.move.right=-1; break;
        case 'ShiftLeft': KARANLIK.player.running=true; break;
        case 'KeyC': KARANLIK.player.crouching=!KARANLIK.player.crouching; break;
        case 'KeyF': KARANLIK.player.lightOn=!KARANLIK.player.lightOn; KARANLIK.audio.SFX.flashlight(); break;
        case 'KeyB': KARANLIK.player.useBattery(); break;
        case 'KeyH': KARANLIK.player.useSanity(); break;
        case 'KeyQ': game.placeMark(); break;
        case 'KeyR': game.tryRevive(); break;
        case 'KeyE': game.tryHide(); break;
        case 'KeyP': game.togglePhotoMode(); break;
        case 'KeyG': game.saveClip(); break;
        case 'KeyV': KARANLIK.VOICE.ptt=true; KARANLIK_UI.toast('Konuşuyorsun...'); break;
        case 'Tab': e.preventDefault(); game.cycleSpectate(); break;
        case 'F12': e.preventDefault(); game.screenshot(); break;
      }
    });
    document.addEventListener('keyup',(e)=>{
      switch(e.code){
        case 'KeyW': case 'KeyS': KARANLIK.player.move.forward=0; break;
        case 'KeyD': case 'KeyA': KARANLIK.player.move.right=0; break;
        case 'ShiftLeft': KARANLIK.player.running=false; break;
        case 'KeyV': KARANLIK.VOICE.ptt=false; break;
      }
    });

    KARANLIK_UI.init();

    // Klip kaydı
    try {
      const stream=game.renderer.domElement.captureStream(30);
      game.recorder=new MediaRecorder(stream,{mimeType:'video/webm'});
      game.recorder.ondataavailable=(e)=>{if (e.data.size>0){game.recordedChunks.push(e.data);if (game.recordedChunks.length>120) game.recordedChunks.shift();}};
      game.recorder.start();
    } catch(e){}

    // Mobil
    const isMobile=/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)||window.innerWidth<768;
    if (isMobile){document.getElementById('mobileControls').classList.remove('hidden');game.initMobile();}

    // Davet linki
    const params=new URLSearchParams(location.search);
    const room=params.get('room');
    if (room){
      document.getElementById('roomCodeInput').value=room;
      KARANLIK_UI.setStatus('Oda kodunu girdin, adını yazıp KATIL\'a bas.');
    }

    // Paskalya: kullanıcı adına KARANLIK yaz
    document.getElementById('usernameInput').addEventListener('input',(e)=>{
      if (e.target.value.toUpperCase()==='KARANLIK'){
        KARANLIK_UI.showEgg('GİZLİ KOD');
        e.target.value='';
      }
    });

    // Sezon
    const season=KARANLIK.getSeason();
    if (season) setTimeout(()=>KARANLIK_UI.toast('SEZON: '+season.name),1000);

    game.lastTime=performance.now();
    requestAnimationFrame(game.loop);
  };

  game.initMobile=function(){
    const base=document.getElementById('joyBase');
    const knob=document.getElementById('joyKnob');
    let joyId=null,joyCenter={x:0,y:0};
    base.addEventListener('touchstart',(e)=>{
      const t=e.changedTouches[0];
      joyId=t.identifier;
      const rect=base.getBoundingClientRect();
      joyCenter={x:rect.left+rect.width/2,y:rect.top+rect.height/2};
      e.preventDefault();
    },{passive:false});
    base.addEventListener('touchmove',(e)=>{
      for (const t of e.changedTouches){
        if (t.identifier!==joyId) continue;
        const dx=t.clientX-joyCenter.x,dy=t.clientY-joyCenter.y;
        const max=50,len=Math.hypot(dx,dy)||1;
        const nx=dx/len*Math.min(max,len),ny=dy/len*Math.min(max,len);
        knob.style.transform=`translate(calc(-50% + ${nx}px), calc(-50% + ${ny}px))`;
        KARANLIK.player.move.right=nx/max;
        KARANLIK.player.move.forward=-ny/max;
      }
      e.preventDefault();
    },{passive:false});
    const endJoy=(e)=>{
      for (const t of e.changedTouches){
        if (t.identifier===joyId){
          joyId=null;
          knob.style.transform='translate(-50%,-50%)';
          KARANLIK.player.move.right=0;
          KARANLIK.player.move.forward=0;
        }
      }
    };
    base.addEventListener('touchend',endJoy);
    base.addEventListener('touchcancel',endJoy);

    let lookId=null,lastX=0,lastY=0;
    document.addEventListener('touchstart',(e)=>{
      if (e.target.closest('#joyBase')||e.target.closest('.mBtn')) return;
      for (const t of e.changedTouches){
        if (lookId===null){lookId=t.identifier;lastX=t.clientX;lastY=t.clientY;}
      }
    },{passive:true});
    document.addEventListener('touchmove',(e)=>{
      for (const t of e.changedTouches){
        if (t.identifier!==lookId) continue;
        const dx=t.clientX-lastX,dy=t.clientY-lastY;
        lastX=t.clientX;lastY=t.clientY;
        const s=0.004*((KARANLIK.SETTINGS.sens||5)/5);
        KARANLIK.player.yaw-=dx*s;
        KARANLIK.player.pitch-=dy*s;
        KARANLIK.player.pitch=Math.max(-Math.PI/2+.05,Math.min(Math.PI/2-.05,KARANLIK.player.pitch));
      }
    },{passive:true});
    const endLook=(e)=>{
      for (const t of e.changedTouches) if (t.identifier===lookId) lookId=null;
    };
    document.addEventListener('touchend',endLook);
    document.addEventListener('touchcancel',endLook);

    document.querySelectorAll('.mBtn').forEach(btn=>{
      const code=btn.dataset.key;
      btn.addEventListener('touchstart',(e)=>{
        e.preventDefault();
        document.dispatchEvent(new KeyboardEvent('keydown',{code}));
      },{passive:false});
    });
  };

  game.startWithMap=function(mapId,seed,mode){
    let mapDef=KARANLIK.MAPS.find(m=>m.id===mapId)||KARANLIK.MAPS[0];
    if (KARANLIK.storyState.active){
      const ch=KARANLIK.STORY[KARANLIK.storyState.chapterIndex];
      if (ch) mapDef=KARANLIK.MAPS.find(m=>m.id===ch.map)||mapDef;
    }
    KARANLIK.player.reset();
    game.aliveCount=[...KARANLIK.net.players.values()].filter(p=>!p.dead).length;
    KARANLIK.net.players.forEach(p=>{p.dead=false;p.hurt=0;});
    game.phase='playing';game.gameTime=0;game._surviveTimer=0;game.mode=mode||'classic';
    game._shake=0;game._bossRage=0;game._bossRageCd=0;
    KARANLIK.STATS._startTime=performance.now();

    KARANLIK.world.build(mapDef,seed,game.mode);

    game.camera.position.set(1.5*C.CELL,C.PLAYER_H,1.5*C.CELL);
    KARANLIK.player.yaw=0;KARANLIK.player.pitch=0;

    if (KARANLIK.world.monsterMesh){
      game.monster.active=true;
      game.monster.x=KARANLIK.world.monsterMesh.position.x;
      game.monster.z=KARANLIK.world.monsterMesh.position.z;
    }

    ['mapSelect','endScreen','spectate','storyOverlay'].forEach(id=>{
      const el=document.getElementById(id);if (el) el.classList.add('hidden');
    });
    document.getElementById('hud').classList.remove('hidden');
    document.getElementById('crosshair').classList.remove('hidden');
    document.getElementById('roomInfo').classList.toggle('hidden',KARANLIK.net.roomCode==='SOLO');
    document.getElementById('players').classList.remove('hidden');

    document.getElementById('canvas').requestPointerLock();
    KARANLIK.audio.resume();
    KARANLIK_UI.toast(mapDef.name+' — BAŞLADI');
  };

  game.startFromMapSelect=function(){
    const mp=KARANLIK_UI.selectedMap;
    if (!mp){KARANLIK_UI.toast('Harita seç!');return;}
    const mode=KARANLIK_UI.selectedMode;
    const seed=KARANLIK.net.roomCode==='SOLO'?Math.floor(Math.random()*100000):hashCode(KARANLIK.net.roomCode+mp.id+mode);
    if (KARANLIK.net.isHost){
      KARANLIK.net.broadcast({type:'gameStart',mapId:mp.id,seed,mode});
      game.startWithMap(mp.id,seed,mode);
    }
  };

  game.stopGame=function(){
    game.phase='login';game.monster.active=false;
    document.exitPointerLock();
    if (game.recorder&&game.recorder.state==='recording'){try{game.recorder.stop();}catch(e){}}
    if (game.photoMode){document.getElementById('canvas').style.filter='';game.photoMode=false;document.getElementById('photoMode').classList.add('hidden');}
    document.getElementById('hidePrompt').classList.add('hidden');
  };

  game.onPlayerCaught=function(reason){
    if (game.phase!=='playing') return;
    KARANLIK.audio.SFX.jumpscare();
    KARANLIK.player.dead=true;
    game.aliveCount=Math.max(0,game.aliveCount-1);
    KARANLIK.net.broadcast({type:'playerCaught',uid:KARANLIK.net.uid});
    game.phase='spectating';
    document.exitPointerLock();
    const sp=document.getElementById('spectate');
    sp.classList.remove('hidden');
    sp.textContent='Yakalandın — kalanları izliyorsun (Tab: geçiş)';
    if (game.aliveCount<=0) game.endGame(false);
  };

  game.onPlayerHurt=function(){
    KARANLIK.player.hurt++;
    KARANLIK.audio.SFX.hurt();
    KARANLIK.net.broadcast({type:'playerHurt',uid:KARANLIK.net.uid,hurt:KARANLIK.player.hurt});
    if (KARANLIK.player.hurt>=2) game.onPlayerCaught('yaralanma');
    else {
      KARANLIK_UI.toast('YARALANDIN! ('+KARANLIK.player.hurt+'/2)');
      KARANLIK.player.sanity=Math.max(0,KARANLIK.player.sanity-15);
    }
  };

  game.placeMark=function(){
    const cam=game.camera;
    const yaw=KARANLIK.player.yaw;
    const dist=3;
    const x=cam.position.x+Math.sin(yaw)*-dist;
    const z=cam.position.z+Math.cos(yaw)*-dist;
    KARANLIK.world.addMark(x,z,KARANLIK.net.uid);
    KARANLIK.net.broadcast({type:'mark',x,z,uid:KARANLIK.net.uid});
    KARANLIK.STATS.marks++;KARANLIK.saveStats();
    KARANLIK.unlock('mark');
  };

  game.tryRevive=function(){
    let revived=false;
    KARANLIK.net.players.forEach((p,uid)=>{
      if (uid===KARANLIK.net.uid||!p.hurt||p.dead) return;
      const d=Math.hypot(game.camera.position.x-p.x,game.camera.position.z-p.z);
      if (d<2.5){
        KARANLIK.net.broadcast({type:'playerRevived',uid});
        p.hurt=0;revived=true;
        KARANLIK.STATS.revives++;KARANLIK.saveStats();
        KARANLIK.unlock('revive');
        KARANLIK.audio.SFX.revive();
        KARANLIK_UI.toast(p.username+' canlandı!');
      }
    });
    if (!revived) KARANLIK_UI.toast('Yakında yaralı yok');
  };

  game.tryHide=function(){
    if (KARANLIK.player.hidden){KARANLIK.player.exitHide();return;}
    const spot=KARANLIK.world.findNearestHideSpot(game.camera.position.x,game.camera.position.z);
    if (spot) KARANLIK.player.enterHide(spot);
    else KARANLIK_UI.toast('Yakında saklanma yeri yok');
  };

  game.togglePhotoMode=function(){
    game.photoMode=!game.photoMode;
    document.getElementById('photoMode').classList.toggle('hidden',!game.photoMode);
    if (game.photoMode){
      document.exitPointerLock();
      document.getElementById('hud').classList.add('hidden');
      document.getElementById('crosshair').classList.add('hidden');
      KARANLIK.unlock('photo');
    } else {
      document.getElementById('hud').classList.remove('hidden');
      document.getElementById('crosshair').classList.remove('hidden');
      document.getElementById('canvas').requestPointerLock();
    }
  };

  game.cycleFilter=function(){
    if (!game.photoMode) return;
    const filters=['none','grayscale(1)','sepia(1)','contrast(1.8) brightness(.6)','hue-rotate(180deg)'];
    game._filterIdx=(game._filterIdx+1)%filters.length;
    document.getElementById('canvas').style.filter=filters[game._filterIdx];
    game._filtersUsed.add(game._filterIdx);
    if (game._filtersUsed.size>=5) KARANLIK.unlock('golge');
  };

  game.saveClip=function(){
    if (!game.recorder||game.recordedChunks.length===0){KARANLIK_UI.toast('Klip yok');return;}
    const blob=new Blob(game.recordedChunks,{type:'video/webm'});
    const url=URL.createObjectURL(blob);
    const a=document.createElement('a');
    a.href=url;a.download='karanlik-klip.webm';a.click();
    KARANLIK_UI.toast('Klip kaydedildi');
  };

  game.screenshot=function(){
    const url=game.renderer.domElement.toDataURL('image/png');
    const a=document.createElement('a');
    a.href=url;a.download='karanlik.png';a.click();
    KARANLIK_UI.toast('Ekran görüntüsü alındı');
  };

  game.cycleSpectate=function(){
    const alive=[...KARANLIK.net.players.values()].filter(p=>!p.dead);
    if (!alive.length) return;
    const idx=alive.findIndex(p=>p.uid===game.spectateTarget);
    game.spectateTarget=alive[(idx+1)%alive.length].uid;
  };

  game.endGame=function(won){
    if (game.phase==='dead'||game.phase==='won') return;
    game.phase=won?'won':'dead';
    game.monster.active=false;
    document.exitPointerLock();
    KARANLIK.net.broadcast({type:'gameEnd',won});
    if (won) KARANLIK.STATS._lastTime=performance.now()-(KARANLIK.STATS._startTime||performance.now());
    if (KARANLIK.storyState.active){
      KARANLIK.story.onGameEnd(won);
      return;
    }
    KARANLIK_UI.showEnd(won);
  };

  game.loop=function(t){
    requestAnimationFrame(game.loop);
    if (game.phase!=='playing'&&game.phase!=='spectating') return;
    const dt=Math.min((t-game.lastTime)/1000,0.05);
    game.lastTime=t;game.gameTime+=dt;

    if (game.phase==='playing'){
      KARANLIK.player.update(dt,game);
      game.updateMonster(dt);
      game.updateExit(dt);
      game.updatePlate(dt);
      game.updateRemote(dt);
      KARANLIK.world.updateMarks();
      KARANLIK.audio.updateLoop(dt,game);
      // Saklanma prompt
      if (!KARANLIK.player.hidden){
        const spot=KARANLIK.world.findNearestHideSpot(game.camera.position.x,game.camera.position.z);
        document.getElementById('hidePrompt').classList.toggle('hidden',!spot);
      } else document.getElementById('hidePrompt').classList.add('hidden');
      KARANLIK.STATS.playtime+=dt;
      if (game.mode==='survive'){
        game._surviveTimer+=dt;
        if (game._surviveTimer>=game._surviveGoal) game.endGame(true);
      }
      // Sarsıntı
      if (game._shake>0){
        game._shake-=dt;
        game.camera.position.x+=(Math.random()-0.5)*game._shake*0.2;
        game.camera.position.y=C.PLAYER_H+(Math.random()-0.5)*game._shake*0.15;
      } else game.camera.position.y=C.PLAYER_H;
    } else {
      game.updateSpectate(dt);
    }
    KARANLIK.net.sync(dt);
    game.renderer.render(game.scene,game.camera);
  };

  game.updateMonster=function(dt){
    if (!game.monster.active||!KARANLIK.world.monsterMesh) return;
    const cam=game.camera;
    const mm=KARANLIK.world.monsterMesh;
    const w=KARANLIK.world;
    const type=w.mapDef.monsterType||'normal';
    const def=KARANLIK.MONSTER_TYPES[type]||KARANLIK.MONSTER_TYPES.normal;

    if (type==='mimic'){
      const dx=cam.position.x-mm.position.x,dz=cam.position.z-mm.position.z;
      const dist=Math.hypot(dx,dz);
      if (w.mimicDisguise){
        w.mimicDisguise.position.copy(mm.position);
        w.mimicDisguise.position.y=C.PLAYER_H;
        w.mimicDisguise.rotation.y=Math.atan2(dx,dz);
      }
      if (dist<KARANLIK.MONSTER_AI.mimic.disguiseDistance){
        if (w.mimicDisguise) w.mimicDisguise.visible=false;
        if (mm.material.color.getHex()!==0x33aa33){
          mm.material.color.setHex(0x33aa33);
          mm.material.emissive.setHex(0x115511);
        }
      } else {
        if (w.mimicDisguise) w.mimicDisguise.visible=true;
      }
      if (dist<KARANLIK.MONSTER_AI.mimic.attackDistance){
        if (KARANLIK.player.hurt===0) game.onPlayerHurt();
        else game.onPlayerCaught('taklitçi');
        return;
      }
      const step=def.speed*0.7*dt;
      if (dist>0.5){
        const nx=mm.position.x+(dx/dist)*step;
        const nz=mm.position.z+(dz/dist)*step;
        if (!w.isWall(nx,mm.position.z)) mm.position.x=nx;
        if (!w.isWall(mm.position.x,nz)) mm.position.z=nz;
      }
      return;
    }

    if (type==='twin'&&w.monsterMesh2){
      const m2=w.monsterMesh2;
      const dx1=cam.position.x-mm.position.x,dz1=cam.position.z-mm.position.z;
      const dist1=Math.hypot(dx1,dz1);
      const dx2=cam.position.x-m2.position.x,dz2=cam.position.z-m2.position.z;
      const dist2=Math.hypot(dx2,dz2);
      const t=game.gameTime;
      const targetX=cam.position.x+Math.cos(t*0.5)*6;
      const targetZ=cam.position.z+Math.sin(t*0.5)*6;
      const tdx=targetX-m2.position.x,tdz=targetZ-m2.position.z;
      const tdist=Math.hypot(tdx,tdz)||1;
      const step2=def.speed*0.8*dt;
      const nx2=m2.position.x+(tdx/tdist)*step2;
      const nz2=m2.position.z+(tdz/tdist)*step2;
      if (!w.isWall(nx2,m2.position.z)) m2.position.x=nx2;
      if (!w.isWall(m2.position.x,nz2)) m2.position.z=nz2;
      if (dist1<1.0||dist2<1.0){
        if (KARANLIK.player.hurt===0) game.onPlayerHurt();
        else game.onPlayerCaught('ikiz');
        return;
      }
      const step1=def.speed*dt;
      if (dist1>0.5){
        const nx1=mm.position.x+(dx1/dist1)*step1;
        const nz1=mm.position.z+(dz1/dist1)*step1;
        if (!w.isWall(nx1,mm.position.z)) mm.position.x=nx1;
        if (!w.isWall(mm.position.x,nz1)) mm.position.z=nz1;
      }
      return;
    }

    if (type==='boss'){
      const dx=cam.position.x-mm.position.x,dz=cam.position.z-mm.position.z;
      const dist=Math.hypot(dx,dz);
      const bossCfg=KARANLIK.MONSTER_AI.boss;
      game._bossRageCd-=dt;
      if (game._bossRage>0){
        game._bossRage-=dt;
        mm.material.emissive.setHex(0xff0000);
        mm.material.emissiveIntensity=1.5+Math.sin(game.gameTime*20)*0.5;
      } else {
        mm.material.emissive.setHex(def.emissive);
        mm.material.emissiveIntensity=0.8;
      }
      if (dist<bossCfg.shockwaveRadius&&game._bossRageCd<=0&&game._bossRage<=0){
        game._bossRage=bossCfg.rageDuration;
        game._bossRageCd=bossCfg.rageCooldown;
        KARANLIK.audio.SFX.monsterGrowl(KARANLIK.audio.panFor(dx,dz,game.yaw));
        game._shake=0.5;
        KARANLIK_UI.toast('EFENDİ ÖFKELENDİ!');
      }
      if (w.bossRing) w.bossRing.position.copy(mm.position);
      if (dist<1.2){
        if (KARANLIK.player.hurt===0) game.onPlayerHurt();
        else game.onPlayerCaught('boss');
        return;
      }
      const spd=def.speed*(game._bossRage>0?1.6:1.0);
      const step=spd*dt;
      const nx=mm.position.x+(dx/dist)*step;
      const nz=mm.position.z+(dz/dist)*step;
      if (!w.isWall(nx,mm.position.z)) mm.position.x=nx;
      if (!w.isWall(mm.position.x,nz)) mm.position.z=nz;
      return;
    }

    // normal / fast / blind
    const dx=cam.position.x-mm.position.x,dz=cam.position.z-mm.position.z;
    const dist=Math.hypot(dx,dz);
    if (dist<1.0){
      if (KARANLIK.player.hurt===0) game.onPlayerHurt();
      else game.onPlayerCaught('canavar');
      return;
    }
    const toM=new THREE.Vector3(mm.position.x-cam.position.x,0,mm.position.z-cam.position.z).normalize();
    const fwd=new THREE.Vector3(0,0,-1).applyQuaternion(cam.quaternion);fwd.y=0;fwd.normalize();
    const angle=fwd.angleTo(toM);
    const seen=type!=='blind'&&dist<C.FLASHLIGHT_RANGE&&angle<C.FLASHLIGHT_ANGLE&&KARANLIK.player.lightOn;
    let shouldMove=!seen;
    if (type==='blind'){
      const noise=KARANLIK.player.noiseRadius||0;
      shouldMove=dist<noise;
    }
    if (shouldMove){
      const spd=w.mapDef.monsterSpeed||C.MONSTER_BASE_SPEED;
      const step=spd*dt;
      const nx=mm.position.x+(dx/dist)*step;
      const nz=mm.position.z+(dz/dist)*step;
      if (!w.isWall(nx,mm.position.z)) mm.position.x=nx;
      if (!w.isWall(mm.position.x,nz)) mm.position.z=nz;
    }
    game.monster.x=mm.position.x;game.monster.z=mm.position.z;
  };

  game.updateExit=function(dt){
    if (!KARANLIK.world.exitMesh) return;
    KARANLIK.world.exitMesh.rotation.y+=dt*0.8;
    const d=Math.hypot(game.camera.position.x-KARANLIK.world.exitMesh.position.x,game.camera.position.z-KARANLIK.world.exitMesh.position.z);
    if (d<1.3&&!KARANLIK.player.dead){
      KARANLIK.net.broadcast({type:'gameEnd',won:true});
      game.endGame(true);
    }
  };

  game.updatePlate=function(){
    if (!KARANLIK.world.plateMesh||KARANLIK.world.platePressed) return;
    const d=Math.hypot(game.camera.position.x-KARANLIK.world.plateMesh.position.x,game.camera.position.z-KARANLIK.world.plateMesh.position.z);
    if (d<1.0){
      KARANLIK.world.platePressed=true;
      KARANLIK.world.plateMesh.material.emissiveIntensity=3;
      KARANLIK.net.broadcast({type:'platePressed'});
      KARANLIK.audio.SFX.plate();
      KARANLIK_UI.toast('Baskı plakası aktif!');
    }
  };

  game.updateRemote=function(dt){
    KARANLIK.world.remoteMeshes.forEach((r,uid)=>{
      const p=KARANLIK.net.players.get(uid);if (!p) return;
      r.mesh.position.x+=(p.x-r.mesh.position.x)*Math.min(1,dt*10);
      r.mesh.position.z+=(p.z-r.mesh.position.z)*Math.min(1,dt*10);
      r.mesh.rotation.y=p.yaw||0;
      r.mesh.visible=!p.dead;
    });
  };

  game.updateSpectate=function(dt){
    const alive=[...KARANLIK.net.players.values()].filter(p=>!p.dead);
    if (!alive.length) return;
    if (!game.spectateTarget||!alive.find(p=>p.uid===game.spectateTarget)) game.spectateTarget=alive[0].uid;
    const target=KARANLIK.net.players.get(game.spectateTarget);
    if (!target) return;
    const r=KARANLIK.world.remoteMeshes.get(game.spectateTarget);
    if (r){
      game.camera.position.lerp(new THREE.Vector3(r.mesh.position.x,C.PLAYER_H,r.mesh.position.z),Math.min(1,dt*2));
      game.camera.lookAt(r.mesh.position.x,C.PLAYER_H,r.mesh.position.z);
    }
  };

  function hashCode(s){let h=0;for (let i=0;i<s.length;i++){h=((h<<5)-h)+s.charCodeAt(i);h|=0;}return Math.abs(h);}

  window.addEventListener('load',()=>game.init());
})();
