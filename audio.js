(function(){
  let ctx=null, master=null;
  let musicGain=null, musicOsc=null, musicOsc2=null;

  KARANLIK.audio = {ctx:null,master:null};

  KARANLIK.audio.init = function(){
    if (ctx) return;
    try { ctx = new (window.AudioContext||window.webkitAudioContext)(); } catch(e){ return; }
    master = ctx.createGain();
    master.gain.value = (KARANLIK.SETTINGS.volume||70)/100;
    master.connect(ctx.destination);
    KARANLIK.audio.ctx = ctx;
    KARANLIK.audio.master = master;
  };
  KARANLIK.audio.resume = function(){
    if (!ctx) KARANLIK.audio.init();
    if (ctx && ctx.state === 'suspended') ctx.resume();
  };
  KARANLIK.audio.setVolume = function(v){ if (master) master.gain.value = v/100; };

  function tone(freq,dur,type,vol,slideTo,pan){
    if (!ctx) return;
    const o=ctx.createOscillator(),g=ctx.createGain();
    o.type=type||'sine';
    o.frequency.setValueAtTime(freq,ctx.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo,ctx.currentTime+dur);
    g.gain.setValueAtTime(vol||0.1,ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+dur);
    o.connect(g);
    if (pan!==undefined && ctx.createStereoPanner){
      const p=ctx.createStereoPanner(); p.pan.value=Math.max(-1,Math.min(1,pan));
      g.connect(p); p.connect(master);
    } else g.connect(master);
    o.start(); o.stop(ctx.currentTime+dur);
  }
  function noise(dur,vol,filterFreq,pan){
    if (!ctx) return;
    const buf=ctx.createBuffer(1,ctx.sampleRate*dur,ctx.sampleRate);
    const d=buf.getChannelData(0);
    for (let i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*(1-i/d.length);
    const src=ctx.createBufferSource(); src.buffer=buf;
    const f=ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=filterFreq||800;
    const g=ctx.createGain(); g.gain.setValueAtTime(vol||0.1,ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+dur);
    src.connect(f); f.connect(g);
    if (pan!==undefined && ctx.createStereoPanner){
      const p=ctx.createStereoPanner(); p.pan.value=Math.max(-1,Math.min(1,pan));
      g.connect(p); p.connect(master);
    } else g.connect(master);
    src.start();
  }

  const SFX = {
    heartbeat(pan){tone(55,.12,'sine',.15,40,pan);setTimeout(()=>tone(50,.1,'sine',.12,35,pan),160);},
    pickup(){tone(660,.1,'square',.08,990);setTimeout(()=>tone(990,.15,'square',.06,1320),80);},
    flashlight(){tone(440,.05,'square',.05,220);},
    monsterGrowl(pan){noise(.5,.12,300,pan);tone(70,.4,'sawtooth',.06,45,pan);},
    jumpscare(){noise(.35,.35,2000);tone(180,.5,'sawtooth',.2,60);setTimeout(()=>tone(90,.6,'square',.15,40),80);},
    door(){noise(.4,.08,400);tone(120,.3,'sine',.05,80);},
    whisper(pan){noise(.8,.04,1200,pan);},
    win(){[523,659,784,1046].forEach((f,i)=>setTimeout(()=>tone(f,.25,'triangle',.12),i*140));},
    lose(){[330,220,165,110].forEach((f,i)=>setTimeout(()=>tone(f,.4,'sawtooth',.12,f*.7),i*200));},
    hurt(){tone(200,.2,'sawtooth',.15,80);},
    revive(){[440,660,880].forEach((f,i)=>setTimeout(()=>tone(f,.2,'sine',.1),i*100));},
    mark(){tone(880,.08,'sine',.08,1100);},
    plate(){tone(330,.15,'square',.1,440);},
  };
  KARANLIK.audio.SFX = SFX;

  KARANLIK.audio.panFor = function(dx,dz,yaw){ const ang=Math.atan2(dx,dz)-yaw; return Math.sin(ang); };

  function initMusic(){
    if (!ctx || musicGain) return;
    musicGain = ctx.createGain(); musicGain.gain.value = 0; musicGain.connect(master);
    musicOsc = ctx.createOscillator(); musicOsc.type='sawtooth'; musicOsc.frequency.value=55;
    const filt = ctx.createBiquadFilter(); filt.type='lowpass'; filt.frequency.value=200;
    musicOsc.connect(filt); filt.connect(musicGain); musicOsc.start();
    musicOsc2 = ctx.createOscillator(); musicOsc2.type='sine'; musicOsc2.frequency.value=82.5;
    const g2 = ctx.createGain(); g2.gain.value=0.5;
    musicOsc2.connect(g2); g2.connect(musicGain); musicOsc2.start();
  }
  KARANLIK.audio.setTension = function(level){
    if (!ctx) return;
    initMusic();
    if (musicGain) musicGain.gain.setTargetAtTime(level*0.18,ctx.currentTime,0.5);
    if (musicOsc) musicOsc.frequency.setTargetAtTime(55+level*55,ctx.currentTime,0.5);
  };

  KARANLIK.audio.updateLoop = function(dt,game){
    if (!ctx) return;
    game._ambient = (game._ambient||0)+dt;
    if (game._ambient > 1.0){
      game._ambient = 0;
      if (Math.random()<0.35) SFX.whisper(Math.random()*2-1);
    }
    game._hb = (game._hb||0)+dt;
    let tension = 0;
    if (game.monster && game.monster.active && game.camera){
      const dx = game.monster.x - game.camera.position.x;
      const dz = game.monster.z - game.camera.position.z;
      const d = Math.hypot(dx,dz);
      tension = Math.max(0,1-d/16);
      if (d<9 && game._hb>0.55){
        game._hb=0;
        SFX.heartbeat(KARANLIK.audio.panFor(dx,dz,game.yaw));
      }
    }
    KARANLIK.audio.setTension(tension);
  };

  KARANLIK.voice = {
    init(){return !!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia);},
    async enable(){
      if (KARANLIK.VOICE.enabled) return true;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({audio:true});
        KARANLIK.VOICE.stream = stream;
        KARANLIK.VOICE.enabled = true;
        return true;
      } catch(e){ return false; }
    },
    disable(){
      if (KARANLIK.VOICE.stream){
        KARANLIK.VOICE.stream.getTracks().forEach(t=>t.stop());
        KARANLIK.VOICE.stream = null;
      }
      KARANLIK.VOICE.peers.forEach(pc=>{try{pc.close();}catch(e){}});
      KARANLIK.VOICE.peers.clear();
      KARANLIK.VOICE.audioEls.forEach(a=>a.remove());
      KARANLIK.VOICE.audioEls.clear();
      KARANLIK.VOICE.enabled = false;
    },
    async connectTo(uid,isHost){
      if (!KARANLIK.VOICE.enabled||!KARANLIK.VOICE.stream) return;
      if (KARANLIK.VOICE.peers.has(uid)) return;
      const pc = new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
      KARANLIK.VOICE.peers.set(uid,pc);
      KARANLIK.VOICE.stream.getTracks().forEach(t=>pc.addTrack(t,KARANLIK.VOICE.stream));
      pc.ontrack = (e)=>{
        const audio = document.createElement('audio');
        audio.srcObject = e.streams[0]; audio.autoplay = true;
        audio.volume = (KARANLIK.VOICE.volume||80)/100;
        audio.dataset.uid = uid;
        KARANLIK.VOICE.audioEls.set(uid,audio);
        document.body.appendChild(audio);
      };
      pc.onicecandidate = (e)=>{
        if (e.candidate && KARANLIK.net){
          const t = isHost ? KARANLIK.net.conns.get(uid) : KARANLIK.net.conns.get('host');
          if (t&&t.open) t.send({type:'voiceIce',uid:KARANLIK.net.uid,candidate:e.candidate});
        }
      };
      if (isHost){
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        const t = KARANLIK.net.conns.get(uid);
        if (t&&t.open) t.send({type:'voiceOffer',uid:KARANLIK.net.uid,sdp:offer});
      }
    },
    async handleOffer(uid,sdp){
      if (!KARANLIK.VOICE.enabled||!KARANLIK.VOICE.stream) return;
      if (KARANLIK.VOICE.peers.has(uid)) return;
      const pc = new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
      KARANLIK.VOICE.peers.set(uid,pc);
      KARANLIK.VOICE.stream.getTracks().forEach(t=>pc.addTrack(t,KARANLIK.VOICE.stream));
      pc.ontrack = (e)=>{
        const audio = document.createElement('audio');
        audio.srcObject = e.streams[0]; audio.autoplay = true;
        audio.volume = (KARANLIK.VOICE.volume||80)/100;
        audio.dataset.uid = uid;
        KARANLIK.VOICE.audioEls.set(uid,audio);
        document.body.appendChild(audio);
      };
      pc.onicecandidate = (e)=>{
        if (e.candidate && KARANLIK.net){
          const t = KARANLIK.net.conns.get('host');
          if (t&&t.open) t.send({type:'voiceIce',uid:KARANLIK.net.uid,candidate:e.candidate});
        }
      };
      await pc.setRemoteDescription(sdp);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      const t = KARANLIK.net.conns.get('host');
      if (t&&t.open) t.send({type:'voiceAnswer',uid:KARANLIK.net.uid,sdp:answer});
    },
    async handleAnswer(uid,sdp){
      const pc = KARANLIK.VOICE.peers.get(uid);
      if (pc) await pc.setRemoteDescription(sdp);
    },
    async handleIce(uid,c){
      const pc = KARANLIK.VOICE.peers.get(uid);
      if (pc&&c){try{await pc.addIceCandidate(c);}catch(e){}}
    },
    updateSpatial(camera){
      if (!camera||!KARANLIK.net) return;
      KARANLIK.VOICE.audioEls.forEach((audio,uid)=>{
        const p = KARANLIK.net.players.get(uid);
        if (!p){audio.volume=0;return;}
        const d = Math.hypot(camera.position.x-p.x,camera.position.z-p.z);
        const base = (KARANLIK.VOICE.volume||80)/100;
        audio.volume = Math.max(0,base*(1-d/12));
      });
    },
  };
})();
