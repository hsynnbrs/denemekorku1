window.KARANLIK = window.KARANLIK || {};

KARANLIK.CONFIG = {
  MAX_PLAYERS:6, CELL:3, WALL_H:3.2, PLAYER_H:1.6, PLAYER_R:0.35,
  PLAYER_SPEED:3.2, RUN_MULT:1.55, CROUCH_MULT:0.55,
  FLASHLIGHT_ANGLE:0.52, FLASHLIGHT_RANGE:16,
  SANITY_DRAIN_DARK:1.2, SANITY_DRAIN_MONSTER:4.5, SANITY_REGEN:0.6,
  MONSTER_BASE_SPEED:1.35, MAX_BATTERY:100, BATTERY_DRAIN:1.8,
  MAX_STAMINA:100, STAMINA_DRAIN:18, STAMINA_REGEN:12,
  HIDE_RANGE:2.5, HIDE_DURATION:8, RECORD_SECONDS:10,
};

KARANLIK.MAPS = [
  {id:'hospital',name:'HASTANE',icon:'🏥',desc:'Karanlık koridorlar, terk edilmiş ameliyathaneler',difficulty:'NORMAL',mazeW:21,mazeH:21,monsterSpeed:1.35,sanityMul:1.0,fogNear:2,fogFar:18,monsterType:'normal'},
  {id:'haunted',name:'PERİLİ EV',icon:'👻',desc:'Gıcırdayan kapılar, konuşan duvarlar',difficulty:'ZOR',mazeW:19,mazeH:19,monsterSpeed:1.5,sanityMul:1.2,fogNear:2,fogFar:15,monsterType:'mimic'},
  {id:'bunker',name:'SIĞINAK',icon:'☢️',desc:'Dar tüneller, boğucu karanlık',difficulty:'KOLAY',mazeW:17,mazeH:17,monsterSpeed:1.2,sanityMul:0.9,fogNear:1.5,fogFar:14,monsterType:'blind'},
  {id:'factory',name:'FABRİKA',icon:'⚙️',desc:'Paslı makineler, metalik yankılar',difficulty:'ZOR',mazeW:23,mazeH:23,monsterSpeed:1.55,sanityMul:1.1,fogNear:2,fogFar:20,monsterType:'fast'},
  {id:'monastery',name:'MANASTIR',icon:'✝️',desc:'Kutsal olmayan dualar, yankılanan çanlar',difficulty:'KABUS',mazeW:21,mazeH:23,monsterSpeed:1.65,sanityMul:1.3,fogNear:2,fogFar:16,monsterType:'boss'},
  {id:'school',name:'OKUL',icon:'🏫',desc:'Sınıflar, koridorlar, kilitli dolaplar',difficulty:'NORMAL',mazeW:21,mazeH:19,monsterSpeed:1.4,sanityMul:1.0,fogNear:2,fogFar:17,monsterType:'fast'},
  {id:'ship',name:'GEMİ',icon:'🚢',desc:'Dar güverteler, su basmış bölümler',difficulty:'ZOR',mazeW:19,mazeH:23,monsterSpeed:1.45,sanityMul:1.15,fogNear:1.8,fogFar:15,monsterType:'twin'},
];

KARANLIK.ROLES = [
  {id:'none',name:'GEZGİN',desc:'Özel yetenek yok'},
  {id:'fixer',name:'TAMİRCİ',desc:'Elektrik panosunu tamir eder'},
  {id:'scout',name:'GÖZCÜ',desc:'Canavarın yönünü görür'},
  {id:'lockpick',name:'ŞİFRECİ',desc:'Kilitleri hızlı açar'},
];

KARANLIK.QUESTS_POOL = [
  {id:'escape1',desc:'1 kez kaç',target:1,stat:'escapes'},
  {id:'escape3',desc:'3 kez kaç',target:3,stat:'escapes'},
  {id:'caught2',desc:'2 kez yakalan',target:2,stat:'caught'},
  {id:'revive1',desc:'1 kez canlandır',target:1,stat:'revives'},
  {id:'mark3',desc:'3 işaret koy',target:3,stat:'marks'},
  {id:'play600',desc:'10 dakika oyna',target:600,stat:'playtime'},
];

KARANLIK.WEEKLY_POOL = [
  {id:'w_escape5',desc:'Bu hafta 5 kez kaç',target:5,stat:'escapes'},
  {id:'w_caught5',desc:'Bu hafta 5 kez yakalan',target:5,stat:'caught'},
  {id:'w_revive3',desc:'Bu hafta 3 kez canlandır',target:3,stat:'revives'},
  {id:'w_mark10',desc:'Bu hafta 10 işaret koy',target:10,stat:'marks'},
  {id:'w_play1800',desc:'Bu hafta 30 dakika oyna',target:1800,stat:'playtime'},
  {id:'w_all_maps',desc:'Tüm haritalarda kaç',target:7,stat:'mapEscapes'},
];

KARANLIK.ACHIEVEMENTS = [
  {id:'first_escape',name:'İLK KAÇIŞ',desc:'İlk kez kaç'},
  {id:'no_light',name:'KARANLIKTA',desc:'Fener kullanmadan kaç'},
  {id:'full_team',name:'TAM KADRO',desc:'6 kişiyle kaç'},
  {id:'nightmare',name:'KABUS',desc:'Manastır\'da kaç'},
  {id:'revive',name:'KURTARICI',desc:'Bir arkadaşını canlandır'},
  {id:'mark',name:'İZ BIRAKAN',desc:'İlk işareti koy'},
  {id:'hider',name:'SAKLANAN',desc:'Bir kez saklan'},
  {id:'photo',name:'FOTOĞRAFÇI',desc:'Fotoğraf modunu kullan'},
  {id:'ship',name:'DENİZCİ',desc:'Gemi haritasında kaç'},
  {id:'story',name:'HİKAYECİ',desc:'Hikaye modunu bitir'},
];

KARANLIK.COLLECTIBLES = [
  {id:'c1',name:'KIRIK GAZETE',icon:'📰',hint:'Hastane koridorunda'},
  {id:'c2',name:'KANLI NOT',icon:'📝',hint:'Perili Ev\'de'},
  {id:'c3',name:'PASLI ANAHTAR',icon:'🔑',hint:'Fabrika\'da'},
  {id:'c4',name:'KUTSAL HAÇ',icon:'✝️',hint:'Manastır\'da'},
  {id:'c5',name:'ÖĞRENCİ KİMLİĞİ',icon:'🪪',hint:'Okul\'da'},
  {id:'c6',name:'GEMİCİ DEFTERİ',icon:'📓',hint:'Gemi\'de'},
  {id:'c7',name:'SIĞINAK KODU',icon:'🔢',hint:'Sığınak\'ta'},
  {id:'c8',name:'BEBEK FOTOĞRAFI',icon:'🖼️',hint:'Perili Ev\'de'},
];

KARANLIK.STORY = [
  {id:'ch1',title:'BÖLÜM 1: UYANIŞ',map:'hospital',intro:'Gözlerini açtığında soğuk bir hastane koridorundasın. Kapılar kilitli. Bir şey seni izliyor...',outro:'Koridorun sonundaki ışık seni çağırıyor. Ama bu sefer kaçmak yetmeyecek.'},
  {id:'ch2',title:'BÖLÜM 2: KIRIK EV',map:'haunted',intro:'Bu evde bir zamanlar bir aile yaşardı. Şimdi sadece fısıltılar var.',outro:'Aynanın arkasında bir not buldun: "O her yerde. Işığı kapatma."'},
  {id:'ch3',title:'BÖLÜM 3: DERİN',map:'bunker',intro:'Sığınağın derinliklerinde bir şey uyanıyor. Nefesini tut.',outro:'Sığınağın son kapısı açıldı. Ama yukarıda daha kötüsü var.'},
  {id:'ch4',title:'BÖLÜM 4: PAS',map:'factory',intro:'Makineler hâlâ çalışıyor. Ama onları çalıştıran sen değilsin.',outro:'Fabrikanın çıkışında bir gemi bileti buldun. Limana gitmelisin.'},
  {id:'ch5',title:'BÖLÜM 5: SON YOLCULUK',map:'ship',intro:'Gemi hareket ediyor. Ama sen binmedin. Bu bir kâbus.',outro:'Gemi karaya oturdu. Sabah oldu. Ama karanlık hâlâ seninle...'},
];

KARANLIK.MONSTER_TYPES = {
  normal:{name:'GÖLGE',speed:1.0,color:0x990000,emissive:0x440000,height:2.0,radius:0.5},
  fast:{name:'KOŞUCU',speed:1.15,color:0xaa4400,emissive:0x551100,height:1.6,radius:0.35},
  blind:{name:'KÖR',speed:0.9,color:0x444466,emissive:0x222244,height:2.2,radius:0.55},
  mimic:{name:'TAKLİTÇİ',speed:1.0,color:0x33aa33,emissive:0x115511,height:1.7,radius:0.4},
  twin:{name:'İKİZ',speed:1.1,color:0xaa33aa,emissive:0x551155,height:1.8,radius:0.45},
  boss:{name:'EFENDİ',speed:1.3,color:0xaa0000,emissive:0x660000,height:2.6,radius:0.7},
};

KARANLIK.MONSTER_AI = {
  mimic:{disguiseDistance:8,attackDistance:1.2},
  twin:{switchInterval:5},
  boss:{rageSpeed:2.0,rageDuration:4,rageCooldown:12,shockwaveRadius:3.5},
};

KARANLIK.VOICE = {enabled:false,ptt:false,stream:null,peers:new Map(),audioEls:new Map(),volume:80};
KARANLIK.EGGS = [
  {code:'KARANLIK',name:'GİZLİ KOD'},
  {code:'BOSLUK',name:'BOŞLUK'},
  {code:'YANKI',name:'YANKI'},
  {code:'GOLGE',name:'GÖLGE'},
];

function lsGet(k,def){try{const v=localStorage.getItem(k);return v?JSON.parse(v):def;}catch(e){return def;}}
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}

KARANLIK.SETTINGS = Object.assign({volume:70,sens:5,fov:72,quality:'med'}, lsGet('karanlik_settings',{}));
KARANLIK.saveSettings = ()=>lsSet('karanlik_settings',KARANLIK.SETTINGS);

KARANLIK.STATS = Object.assign({escapes:0,caught:0,revives:0,marks:0,playtime:0,hidden:0,mapEscapes:0}, lsGet('karanlik_stats',{}));
KARANLIK.saveStats = ()=>lsSet('karanlik_stats',KARANLIK.STATS);

KARANLIK.unlocked = new Set(lsGet('karanlik_ach',[]));
KARANLIK.unlock = function(id){
  if (KARANLIK.unlocked.has(id)) return;
  KARANLIK.unlocked.add(id);
  lsSet('karanlik_ach',[...KARANLIK.unlocked]);
  if (window.KARANLIK_UI) KARANLIK_UI.toast('BAŞARIM: '+id);
};

KARANLIK.collected = new Set(lsGet('karanlik_collection',[]));
KARANLIK.collect = function(id){
  if (KARANLIK.collected.has(id)) return false;
  KARANLIK.collected.add(id);
  lsSet('karanlik_collection',[...KARANLIK.collected]);
  return true;
};

KARANLIK.LEADERBOARD_KEY = 'karanlik_leaderboard';
KARANLIK.leaderboard = {
  get:()=>lsGet(KARANLIK.LEADERBOARD_KEY,[]),
  save:(l)=>lsSet(KARANLIK.LEADERBOARD_KEY,l.slice(0,50)),
  add(e){const l=this.get();l.push(e);l.sort((a,b)=>a.time-b.time);this.save(l.slice(0,50));},
};

KARANLIK.todayKey = ()=>{const d=new Date();return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();};
KARANLIK.weekKey = ()=>{const d=new Date();const o=new Date(d.getFullYear(),0,1);const w=Math.ceil((((d-o)/86400000)+o.getDay()+1)/7);return d.getFullYear()+'-W'+w;};

function genQuests(pool,key,saveKey){
  const saved = lsGet(saveKey,null);
  if (saved && saved.key === key) return saved.list;
  const seed = [...key].reduce((a,c)=>a+c.charCodeAt(0),0);
  const p = [...pool]; const list = [];
  for (let i=0;i<3 && p.length;i++){
    const idx = (seed*(i+1)) % p.length;
    const q = p.splice(idx,1)[0];
    list.push({...q,progress:0,done:false});
  }
  lsSet(saveKey,{key,list});
  return list;
}
KARANLIK.QUESTS = genQuests(KARANLIK.QUESTS_POOL,KARANLIK.todayKey(),'karanlik_quests');
KARANLIK.saveQuests = ()=>lsSet('karanlik_quests',{key:KARANLIK.todayKey(),list:KARANLIK.QUESTS});
KARANLIK.WEEKLY = genQuests(KARANLIK.WEEKLY_POOL,KARANLIK.weekKey(),'karanlik_weekly');
KARANLIK.saveWeekly = ()=>lsSet('karanlik_weekly',{key:KARANLIK.weekKey(),list:KARANLIK.WEEKLY});

KARANLIK.STORY_PROGRESS = parseInt(localStorage.getItem('karanlik_story_progress')||'0');
KARANLIK.saveStoryProgress = ()=>localStorage.setItem('karanlik_story_progress',String(KARANLIK.STORY_PROGRESS));

KARANLIK.getSeason = function(){
  const m = new Date().getMonth()+1;
  if (m === 10) return {id:'halloween',name:'CADILAR BAYRAMI',color:'#ff6600'};
  if (m === 12) return {id:'christmas',name:'NOEL',color:'#66ccff'};
  return null;
};

KARANLIK.storyState = {active:false,chapterIndex:0,phase:'idle'};
