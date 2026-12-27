(function(){
  window.KARANLIK_UI = {
    selectedMap:null,selectedMode:'classic',

    init(){
      this.buildMapCards();
      this.bindEvents();
      this.updateLoginStats();
    },

    bindEvents(){
      const on=(id,fn)=>{const el=document.getElementById(id);if (el) el.onclick=fn;};
      on('createBtn',()=>{KARANLIK.audio.resume();this.doCreate();});
      on('joinBtn',()=>{KARANLIK.audio.resume();this.doJoin();});
      on('soloBtn',()=>{KARANLIK.audio.resume();this.doSolo();});
      on('storyBtn',()=>{KARANLIK.audio.resume();this.doStory();});
      on('settingsBtn',()=>this.openPanel('settings'));
      on('settingsClose',()=>this.closePanel('settings'));
      on('questsBtn',()=>this.openQuests());
      on('questsClose',()=>this.closePanel('questsPanel'));
      on('leaderBtn',()=>this.openLeaderboard());
      on('lbClose',()=>this.closePanel('leaderboard'));
      on('collectionBtn',()=>this.openCollection());
      on('collClose',()=>this.closePanel('collection'));
      on('startMapBtn',()=>KARANLIK.main.startFromMapSelect());
      on('backToLogin',()=>this.backToLogin());
      on('endBtn',()=>this.backToLogin());
      on('copyInvite',()=>this.copyInvite());
      on('voiceBtn',()=>this.toggleVoice());
      on('photoShot',()=>KARANLIK.main.screenshot());
      on('photoExit',()=>KARANLIK.main.togglePhotoMode());

      document.querySelectorAll('.modeBtn').forEach(b=>{
        b.onclick=()=>{
          document.querySelectorAll('.modeBtn').forEach(x=>x.classList.remove('selected'));
          b.classList.add('selected');
          this.selectedMode=b.dataset.mode;
        };
      });

      const bind=(id,key,fn)=>{
        const el=document.getElementById(id);if (!el) return;
        el.oninput=(e)=>{KARANLIK.SETTINGS[key]=+e.target.value;fn&&fn(+e.target.value);KARANLIK.saveSettings();};
      };
      bind('setVolume','volume',v=>KARANLIK.audio.setVolume(v));
      bind('setSens','sens');
      bind('setFov','fov',v=>{if (KARANLIK.world.camera){KARANLIK.world.camera.fov=v;KARANLIK.world.camera.updateProjectionMatrix();}});
      const qEl=document.getElementById('setQuality');
      if (qEl) qEl.onchange=(e)=>{KARANLIK.SETTINGS.quality=e.target.value;KARANLIK.saveSettings();};

      ['setVolume','setSens','setFov','setQuality'].forEach(id=>{
        const el=document.getElementById(id);
        if (el&&KARANLIK.SETTINGS[id.replace('set','').toLowerCase()]) el.value=KARANLIK.SETTINGS[id.replace('set','').toLowerCase()];
      });
    },

    openPanel(id){const el=document.getElementById(id);if (el) el.classList.remove('hidden');},
    closePanel(id){const el=document.getElementById(id);if (el) el.classList.add('hidden');},

    async doCreate(){
      const u=document.getElementById('usernameInput').value.trim();
      if (!u){this.setStatus('Kullanıcı adı gerekli');return;}
      const pass=document.getElementById('roomPassInput').value.trim()||null;
      this.setStatus('Oda oluşturuluyor...');
      try {
        const code=await KARANLIK.net.createRoom(u,pass);
        this.setStatus('Oda oluşturuldu! Kod: '+code);
        this.openMapSelect(true);
      } catch(err){this.setStatus('Hata: '+err.message);}
    },

    async doJoin(){
      const u=document.getElementById('usernameInput').value.trim();
      const code=document.getElementById('roomCodeInput').value.trim().toUpperCase();
      const pass=document.getElementById('roomPassInput').value.trim()||null;
      if (!u){this.setStatus('Kullanıcı adı gerekli');return;}
      if (!code){this.setStatus('Oda kodu gerekli');return;}
      this.setStatus('Bağlanılıyor...');
      try {
        await KARANLIK.net.joinRoom(u,code,pass);
        this.setStatus('Odaya katıldın!');
      } catch(err){this.setStatus('Bağlanamadı: '+err.message);}
    },

    doSolo(){
      const u=document.getElementById('usernameInput').value.trim()||'Gezgin';
      KARANLIK.net.uid=KARANLIK.net.getUID();
      KARANLIK.net.username=u;KARANLIK.net.isHost=true;KARANLIK.net.roomCode='SOLO';
      KARANLIK.net.players.clear();
      KARANLIK.net.players.set(KARANLIK.net.uid,{uid:KARANLIK.net.uid,username:u,x:4.5,z:4.5,yaw:0,isHost:true,lightOn:true,dead:false,hurt:0,role:'none'});
      this.openMapSelect(true);
    },

    doStory(){
      if (KARANLIK.net.roomCode&&KARANLIK.net.roomCode!=='SOLO'){this.toast('Hikaye tek oyunculu');return;}
      KARANLIK.net.uid=KARANLIK.net.getUID();
      KARANLIK.net.username=document.getElementById('usernameInput').value.trim()||'Gezgin';
      KARANLIK.net.isHost=true;KARANLIK.net.roomCode='SOLO';
      KARANLIK.net.players.clear();
      KARANLIK.net.players.set(KARANLIK.net.uid,{uid:KARANLIK.net.uid,username:KARANLIK.net.username,x:4.5,z:4.5,yaw:0,isHost:true,lightOn:true,dead:false,hurt:0,role:'none'});
      document.getElementById('login').classList.add('hidden');
      KARANLIK.story.start();
    },

    openMapSelect(isHost){
      document.getElementById('login').classList.add('hidden');
      document.getElementById('mapSelect').classList.remove('hidden');
      document.getElementById('roomInfo').classList.toggle('hidden',KARANLIK.net.roomCode==='SOLO');
      document.getElementById('players').classList.remove('hidden');
      this.updateRoomUI();this.updatePlayerList();
      document.getElementById('startMapBtn').disabled=!isHost;
      if (isHost&&!this.selectedMap){
        this.selectedMap=KARANLIK.MAPS[0];
        const first=document.querySelector('.mapCard');
        if (first) first.classList.add('selected');
      }
    },

    buildMapCards(){
      const grid=document.getElementById('mapGrid');
      grid.innerHTML='';
      KARANLIK.MAPS.forEach(mp=>{
        const card=document.createElement('div');
        card.className='mapCard';card.dataset.id=mp.id;
        card.innerHTML=`<div class="difficulty">${mp.difficulty}</div><div class="icon">${mp.icon}</div><div class="name">${mp.name}</div><div class="desc">${mp.desc}</div>`;
        card.onclick=()=>{
          document.querySelectorAll('.mapCard').forEach(c=>c.classList.remove('selected'));
          card.classList.add('selected');
          this.selectedMap=mp;
          document.getElementById('startMapBtn').disabled=false;
        };
        grid.appendChild(card);
      });
    },

    backToLogin(){
      if (KARANLIK.net.roomCode&&KARANLIK.net.roomCode!=='SOLO') KARANLIK.net.leave();
      else {KARANLIK.net.roomCode=null;KARANLIK.net.players.clear();KARANLIK.net.isHost=false;}
      KARANLIK.main.stopGame();
      ['endScreen','mapSelect','roomInfo','players','hud','crosshair','spectate','marks','storyOverlay','voiceBar'].forEach(id=>{
        const el=document.getElementById(id);if (el) el.classList.add('hidden');
      });
      document.getElementById('login').classList.remove('hidden');
      this.updateLoginStats();
    },

    copyInvite(){
      const url=location.origin+location.pathname+'?room='+KARANLIK.net.roomCode;
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(()=>this.toast('Davet kopyalandı'));
    },

    setStatus(m){document.getElementById('status').textContent=m;},

    toast(m){
      const el=document.getElementById('msg');
      el.textContent=m;el.classList.add('show');
      clearTimeout(el._t);el._t=setTimeout(()=>el.classList.remove('show'),2600);
    },

    showEgg(code){
      const el=document.getElementById('eggMsg');
      el.textContent='🥚 PASKALYA: '+code;
      el.classList.remove('hidden');
      setTimeout(()=>el.classList.add('hidden'),3000);
    },

    updateRoomUI(){
      if (!KARANLIK.net.roomCode) return;
      document.getElementById('roomCodeDisplay').textContent=KARANLIK.net.roomCode;
      document.getElementById('roomCount').textContent=KARANLIK.net.players.size+' / '+KARANLIK.CONFIG.MAX_PLAYERS;
      const vb=document.getElementById('voiceBar');
      if (vb) vb.classList.toggle('hidden',KARANLIK.net.roomCode==='SOLO');
    },

    updatePlayerList(){
      const el=document.getElementById('players');
      if (!el) return;
      el.classList.remove('hidden');
      let html='';
      KARANLIK.net.players.forEach((p,uid)=>{
        const me=uid===KARANLIK.net.uid?' me':'';
        const host=p.isHost?' [HOST]':'';
        const dead=p.dead?' dead':'';
        const role=p.role&&p.role!=='none'?` <span class="role">[${KARANLIK.ROLES.find(r=>r.id===p.role)?.name||''}]</span>`:'';
        html+=`<div class="${me}${dead}">${p.username}${host}${role}</div>`;
      });
      el.innerHTML=html;
      this.updateRoomUI();
    },

    updateHUD(d){
      const set=(id,v)=>{const el=document.getElementById(id);if (el) el.textContent=v;};
      set('hudLight',d.light?'AÇIK':'KAPALI');
      set('hudBattery',d.battery+'%');
      set('hudStamina',d.stamina);
      set('hudAlive',d.alive+' / '+d.total);
      set('hudSanity',d.sanity);
      set('hudRole',d.role);
      set('hudItems',d.items);
      const vb=document.getElementById('voiceBtn');
      if (vb&&KARANLIK.VOICE.enabled) vb.classList.toggle('ptt',KARANLIK.VOICE.ptt);
    },

    openQuests(){
      const el=document.getElementById('questList');
      el.innerHTML='';
      const addSection=(title,list)=>{
        const h=document.createElement('div');
        h.style.cssText='color:#644;font-size:11px;letter-spacing:3px;margin-top:8px';
        h.textContent=title;
        el.appendChild(h);
        list.forEach(q=>{
          const div=document.createElement('div');
          div.className='questItem'+(q.done?' done':'');
          const pct=Math.min(100,(q.progress/q.target)*100);
          div.innerHTML=`<span>${q.desc}</span><div class="qbar"><div class="qfill" style="width:${pct}%"></div></div><span>${q.progress}/${q.target}</span>`;
          el.appendChild(div);
        });
      };
      addSection('GÜNLÜK',KARANLIK.QUESTS);
      addSection('HAFTALIK',KARANLIK.WEEKLY);
      this.openPanel('questsPanel');
    },

    openLeaderboard(){
      const el=document.getElementById('lbList');
      const list=KARANLIK.leaderboard.get();
      el.innerHTML='';
      if (!list.length) el.innerHTML='<div class="lbRow">Henüz kayıt yok</div>';
      else list.slice(0,20).forEach((e,i)=>{
        const div=document.createElement('div');
        div.className='lbRow'+(i<3?' top'+(i+1):'');
        div.innerHTML=`<span>#${i+1} ${e.name}</span><span>${(e.time/1000).toFixed(1)}s · ${e.map}</span>`;
        el.appendChild(div);
      });
      this.openPanel('leaderboard');
    },

    openCollection(){
      const el=document.getElementById('collList');
      el.innerHTML='';
      KARANLIK.COLLECTIBLES.forEach(c=>{
        const got=KARANLIK.collected.has(c.id);
        const div=document.createElement('div');
        div.className='collRow'+(got?'':' locked');
        div.innerHTML=`<span class="cicon">${got?c.icon:'❓'}</span><span class="cname">${got?c.name:'???'}</span><span>${got?'✓':c.hint}</span>`;
        el.appendChild(div);
      });
      this.openPanel('collection');
    },

    async toggleVoice(){
      const btn=document.getElementById('voiceBtn');
      if (!KARANLIK.VOICE.enabled){
        const ok=await KARANLIK.voice.enable();
        if (ok){
          btn.textContent='🎤 AÇIK';btn.classList.add('on');
          this.toast('Sesli sohbet açık (V: bas-konuş)');
          if (KARANLIK.net.isHost&&KARANLIK.net.conns){
            KARANLIK.net.conns.forEach((c,uid)=>KARANLIK.voice.connectTo(uid,true));
          }
        } else btn.textContent='🎤 İZİN YOK';
      } else {
        KARANLIK.voice.disable();
        btn.textContent='🎤 KAPALI';btn.classList.remove('on','ptt');
      }
    },

    updateLoginStats(){
      const el=document.getElementById('loginStats');
      if (el) el.textContent=`KAÇIŞ ${KARANLIK.STATS.escapes} · YAKALANMA ${KARANLIK.STATS.caught} · BAŞARIM ${KARANLIK.unlocked.size}/${KARANLIK.ACHIEVEMENTS.length}`;
    },

    showEnd(won){
      document.getElementById('hud').classList.add('hidden');
      document.getElementById('crosshair').classList.add('hidden');
      document.getElementById('spectate').classList.add('hidden');
      document.getElementById('marks').classList.add('hidden');
      document.getElementById('endScreen').classList.remove('hidden');
      const t=document.getElementById('endTitle');
      const d=document.getElementById('endDetail');
      const s=document.getElementById('endStats');
      if (won){
        t.textContent='KAÇTIN!';t.className='win';
        d.textContent='Takım hayatta kaldı. Karanlık seni yenemedi.';
        KARANLIK.audio.SFX.win();
        KARANLIK.STATS.escapes++;KARANLIK.STATS.mapEscapes++;KARANLIK.saveStats();
        KARANLIK.unlock('first_escape');
        if (KARANLIK.net.players.size===6) KARANLIK.unlock('full_team');
        if (KARANLIK.world.mapDef?.id==='monastery') KARANLIK.unlock('nightmare');
        if (!KARANLIK.player.lightOn) KARANLIK.unlock('no_light');
        if (KARANLIK.world.mapDef?.id==='ship') KARANLIK.unlock('ship');
        const mapName=KARANLIK.world.mapDef?.name||'?';
        KARANLIK.leaderboard.add({name:KARANLIK.net.username||'Anonim',time:Math.round(KARANLIK.STATS._lastTime||0),map:mapName,ts:Date.now()});
      } else {
        t.textContent='KAYBETTİN';t.className='dead';
        d.textContent='Karanlık hepinizi yuttu.';
        KARANLIK.audio.SFX.lose();
        KARANLIK.STATS.caught++;KARANLIK.saveStats();
      }
      const upd=(list,saveFn)=>{
        list.forEach(q=>{
          if (q.done) return;
          if (q.stat==='escapes'&&won) q.progress++;
          if (q.stat==='caught'&&!won) q.progress++;
          if (q.stat==='playtime') q.progress=Math.floor((KARANLIK.STATS.playtime||0));
          if (q.stat==='mapEscapes'&&won) q.progress++;
          if (q.progress>=q.target){q.done=true;this.toast('GÖREV: '+q.desc);}
        });
        saveFn();
      };
      upd(KARANLIK.QUESTS,KARANLIK.saveQuests);
      upd(KARANLIK.WEEKLY,KARANLIK.saveWeekly);
      s.innerHTML=`KAÇIŞ: ${KARANLIK.STATS.escapes} · YAKALANMA: ${KARANLIK.STATS.caught} · CANLANDIRMA: ${KARANLIK.STATS.revives} · İŞARET: ${KARANLIK.STATS.marks}`;
    },
  };
})();
