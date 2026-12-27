(function(){
  KARANLIK.story = {
    start(){
      KARANLIK.storyState.active=true;
      KARANLIK.storyState.chapterIndex=KARANLIK.STORY_PROGRESS;
      KARANLIK.storyState.phase='intro';
      this.showIntro();
    },
    showIntro(){
      const ch=KARANLIK.STORY[KARANLIK.storyState.chapterIndex];
      if (!ch){this.finish();return;}
      const el=document.getElementById('storyOverlay');
      el.classList.remove('hidden');
      el.querySelector('.storyTitle').textContent=ch.title;
      el.querySelector('.storyText').textContent=ch.intro;
      const btn=el.querySelector('.storyBtn');
      btn.textContent='BAŞLA';
      btn.onclick=()=>{
        el.classList.add('hidden');
        KARANLIK.storyState.phase='playing';
        KARANLIK.main.startWithMap(ch.map,Math.floor(Math.random()*100000),'classic');
      };
    },
    showOutro(){
      const ch=KARANLIK.STORY[KARANLIK.storyState.chapterIndex];
      const el=document.getElementById('storyOverlay');
      el.classList.remove('hidden');
      el.querySelector('.storyTitle').textContent=ch.title+' — TAMAMLANDI';
      el.querySelector('.storyText').textContent=ch.outro;
      KARANLIK.storyState.chapterIndex++;
      KARANLIK.STORY_PROGRESS=KARANLIK.storyState.chapterIndex;
      KARANLIK.saveStoryProgress();
      const btn=el.querySelector('.storyBtn');
      if (KARANLIK.storyState.chapterIndex>=KARANLIK.STORY.length){
        btn.textContent='BİTİR';
        btn.onclick=()=>{
          el.classList.add('hidden');
          KARANLIK.storyState.active=false;
          KARANLIK.unlock('story');
          KARANLIK_UI.toast('HİKAYE TAMAMLANDI!');
          KARANLIK_UI.backToLogin();
        };
      } else {
        btn.textContent='SONRAKİ BÖLÜM';
        btn.onclick=()=>{
          el.classList.add('hidden');
          KARANLIK.storyState.phase='intro';
          KARANLIK.story.showIntro();
        };
      }
    },
    onGameEnd(won){
      if (!KARANLIK.storyState.active) return false;
      if (KARANLIK.storyState.phase!=='playing') return false;
      if (won){
        KARANLIK.main.stopGame();
        KARANLIK.storyState.phase='outro';
        this.showOutro();
      } else {
        KARANLIK_UI.toast('Bölümü tekrar dene');
        KARANLIK.storyState.phase='intro';
        this.showIntro();
      }
      return true;
    },
  };
})();
