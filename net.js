(function(){
  const C = KARANLIK.CONFIG;
  KARANLIK.net = {
    uid:null,username:'',isHost:false,roomCode:null,roomPass:null,
    players:new Map(),conns:new Map(),peer:null,_netTimer:0,

    init(){ this.uid = this.getUID(); },

    getUID(){
      let u=localStorage.getItem('karanlik_uid');
      if (!u){u='u_'+Math.random().toString(36).slice(2,10)+Date.now().toString(36);localStorage.setItem('karanlik_uid',u);}
      return u;
    },

    generateRoomCode(){
      const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';let c='';
      for (let i=0;i<6;i++) c+=chars[Math.floor(Math.random()*chars.length)];
      return c;
    },

    serializePlayers(){
      return [...this.players.values()].map(p=>({
        uid:p.uid,username:p.username,x:p.x,z:p.z,yaw:p.yaw,
        isHost:p.isHost,lightOn:p.lightOn,dead:p.dead,hurt:p.hurt,role:p.role,
      }));
    },

    broadcast(data){
      if (!this.isHost) return;
      this.conns.forEach(c=>{if (c.open) c.send(data);});
    },

    sendToHost(data){
      const hc=this.conns.get('host');
      if (hc&&hc.open) hc.send(data);
    },

    async createRoom(username,pass){
      this.username=username;this.uid=this.getUID();this.isHost=true;
      this.roomPass=pass||null;
      const roomCode=this.generateRoomCode();this.roomCode=roomCode;
      const peer=await new Promise((resolve,reject)=>{
        const p=new Peer('karanlik-'+roomCode,{debug:1});
        p.on('open',()=>resolve(p));
        p.on('error',(err)=>{if (err.type==='unavailable-id') this.createRoom(username,pass);else reject(err);});
      });
      this.peer=peer;
      this.players.set(this.uid,{uid:this.uid,username,x:1.5*C.CELL,z:1.5*C.CELL,yaw:0,isHost:true,lightOn:true,dead:false,hurt:0,role:'fixer'});
      peer.on('connection',(conn)=>{
        conn.on('data',(data)=>{
          if (data.type==='join'){
            if (this.roomPass&&data.pass!==this.roomPass){conn.send({type:'wrongPass'});conn.close();return;}
            if (this.players.size>=C.MAX_PLAYERS){conn.send({type:'roomFull'});conn.close();return;}
            const uid=data.uid;
            this.conns.set(uid,conn);
            this.players.set(uid,{uid,username:data.username,x:1.5*C.CELL,z:1.5*C.CELL,yaw:0,isHost:false,lightOn:true,dead:false,hurt:0,role:'none'});
            conn.send({type:'joined',roomCode:this.roomCode,players:this.serializePlayers()});
            this.broadcast({type:'playerJoined',uid,username:data.username});
            KARANLIK_UI.updatePlayerList();
          } else this.handleData(data);
        });
        conn.on('close',()=>{
          const e=[...this.conns.entries()].find(([,c])=>c===conn);
          if (e){this.conns.delete(e[0]);this.players.delete(e[0]);this.broadcast({type:'playerLeft',uid:e[0]});KARANLIK_UI.updatePlayerList();}
        });
      });
      KARANLIK_UI.updateRoomUI();
      return roomCode;
    },

    async joinRoom(username,roomCode,pass){
      this.username=username;this.uid=this.getUID();this.isHost=false;this.roomCode=roomCode;
      const peer=await new Promise((resolve,reject)=>{
        const p=new Peer(undefined,{debug:1});
        p.on('open',()=>resolve(p));p.on('error',reject);
      });
      this.peer=peer;
      const conn=peer.connect('karanlik-'+roomCode,{reliable:true});
      conn.on('open',()=>conn.send({type:'join',uid:this.uid,username,pass}));
      conn.on('data',(data)=>{
        if (data.type==='joined'){
          this.players.clear();
          data.players.forEach(p=>this.players.set(p.uid,p));
          const me=data.players.find(p=>p.uid===this.uid);
          if (me&&me.role) KARANLIK.player.role=me.role;
          this.conns.set('host',conn);
          KARANLIK_UI.updateRoomUI();
          KARANLIK_UI.updatePlayerList();
          KARANLIK_UI.openMapSelect(false);
        } else if (data.type==='wrongPass'){KARANLIK_UI.setStatus('Şifre yanlış!');this.leave();}
        else if (data.type==='roomFull'){KARANLIK_UI.setStatus('Oda dolu!');this.leave();}
        else this.handleData(data);
      });
      conn.on('close',()=>{KARANLIK_UI.toast('Bağlantı koptu');this.leave();});
      return true;
    },

    handleData(data){
      if (data.type==='state'){
        const p=this.players.get(data.uid);
        if (p){p.x=data.x;p.z=data.z;p.yaw=data.yaw;p.lightOn=data.lightOn;p.dead=!!data.dead;p.hurt=data.hurt||0;}
        if (data.uid!==this.uid&&!KARANLIK.world.remoteMeshes.has(data.uid)) KARANLIK.world.createRemoteAvatar(data.uid,data);
      } else if (data.type==='playerJoined'){
        if (!this.players.has(data.uid)){
          this.players.set(data.uid,{uid:data.uid,username:data.username,x:1.5*C.CELL,z:1.5*C.CELL,yaw:0,isHost:false,lightOn:true,dead:false,hurt:0,role:'none'});
          KARANLIK.world.createRemoteAvatar(data.uid,this.players.get(data.uid));
          KARANLIK_UI.updatePlayerList();
        }
      } else if (data.type==='playerCaught'){
        const p=this.players.get(data.uid);if (p) p.dead=true;
        KARANLIK_UI.updatePlayerList();
        KARANLIK_UI.toast((p?p.username:'Bir oyuncu')+' yakalandı!');
      } else if (data.type==='playerHurt'){
        const p=this.players.get(data.uid);if (p) p.hurt=data.hurt;
      } else if (data.type==='playerRevived'){
        const p=this.players.get(data.uid);if (p) p.hurt=0;
        if (data.uid===this.uid){KARANLIK.player.hurt=0;KARANLIK.player.dead=false;}
        KARANLIK_UI.toast((p?p.username:'Bir oyuncu')+' canlandı!');
      } else if (data.type==='playerLeft'){
        this.players.delete(data.uid);KARANLIK.world.removeRemoteAvatar(data.uid);
        KARANLIK_UI.updatePlayerList();
      } else if (data.type==='mark'){
        KARANLIK.world.addMark(data.x,data.z,data.uid);
      } else if (data.type==='gameStart'){
        KARANLIK.main.startWithMap(data.mapId,data.seed,data.mode);
      } else if (data.type==='gameEnd'){
        KARANLIK.main.endGame(data.won);
      } else if (data.type==='platePressed'){
        if (KARANLIK.world.plateMesh) KARANLIK.world.plateMesh.material.emissiveIntensity=3;
        KARANLIK_UI.toast('Baskı plakası aktif!');
      } else if (data.type==='voiceOffer'){
        KARANLIK.voice.handleOffer(data.uid,data.sdp);
      } else if (data.type==='voiceAnswer'){
        KARANLIK.voice.handleAnswer(data.uid,data.sdp);
      } else if (data.type==='voiceIce'){
        KARANLIK.voice.handleIce(data.uid,data.candidate);
      } else if (data.type==='egg'){
        KARANLIK_UI.showEgg(data.code);
      }
    },

    sync(dt){
      this._netTimer+=dt;
      if (this._netTimer<0.05) return;
      this._netTimer=0;
      const cam=KARANLIK.world.camera;
      if (!cam) return;
      const data={
        type:'state',uid:this.uid,x:cam.position.x,z:cam.position.z,
        yaw:KARANLIK.player.yaw,lightOn:KARANLIK.player.lightOn,
        dead:KARANLIK.player.dead,hurt:KARANLIK.player.hurt,
      };
      if (this.isHost) this.broadcast(data); else this.sendToHost(data);
    },

    leave(){
      this.conns.forEach(c=>{try{c.close();}catch(e){}});this.conns.clear();
      if (this.peer&&!this.peer.destroyed){try{this.peer.destroy();}catch(e){}}
      this.peer=null;this.players.clear();this.isHost=false;this.roomCode=null;
      if (KARANLIK.world){
        KARANLIK.world.remoteMeshes.forEach(r=>KARANLIK.world.scene.remove(r.mesh));
        KARANLIK.world.remoteMeshes.clear();
      }
      KARANLIK.voice.disable();
    },
  };
})();
