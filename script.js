const $=id=>document.getElementById(id);
const buddy=$('buddy'), frame=$('penguinFrame'), stage=$('stage');
const base=$('penguinBase'), waveImage=$('waveAnimation'), walkImage=$('walkAnimation'), diveImage=$('diveAnimation'), reenterImage=$('reenterAnimation');
let sleeping=false, moodTimer=0,lastInput=0,waveTimer=0,walking=false,walkTimer=0,walkFrameTimer=0,walkRaf=0,walkDirection=1,walkPosition=0,walkLastTime=0,diveTimer=0,diveFrameTimer=0,diving=false;
let idleSince=Date.now(), idleStage=0, manuallySleeping=false;
const moodLabels={content:'content',happy:'feeling chirpy',focused:'in the zone',sleepy:'getting sleepy',sleeping:'fast asleep'};
function setMood(m){$('mood').textContent=moodLabels[m]||m;$('moodDot').dataset.mood=m;}
let gaze={x:0,y:0}, blinkStarted=0, blinkUntil=0;
let nextBlink=performance.now()+2400;
const EYE_ASSETS='./assets/penguin%20eye/';
const gazeFrames={
  'tl':EYE_ASSETS+'eye%20top%20left.png',
  'tr':EYE_ASSETS+'eye%20top%20right.png',
  'bl':EYE_ASSETS+'eye%20bottom%20left.png',
  'br':EYE_ASSETS+'eye%20bottom%20right.png'
};
const blinkFrames=[
  EYE_ASSETS+'blink1.png',
  EYE_ASSETS+'blink2.png',
  EYE_ASSETS+'blink3.png',
  EYE_ASSETS+'blink4.png',
  EYE_ASSETS+'blink5.png'
];
const original='./assets/penguin.png';
let currentFrame='';
function preload(src){const img=new Image();img.src=src;}
const walkFrames=Array.from({length:8},(_,i)=>'./assets/walk%20animation/frame-'+(i+1)+'.png');
const diveFrames=Array.from({length:8},(_,i)=>'./assets/dive/frame-'+(i+1)+'.png');
[...Object.values(gazeFrames),...blinkFrames,waveImage.src,reenterImage.src,...walkFrames,...diveFrames].forEach(preload);
function gazeAsset(){
  const x=gaze.x,y=gaze.y;
  if(x===0&&y===0)return original;
  const horizontal=x===0?-1:x;
  const vertical=y===0?-1:y;
  return gazeFrames[vertical<0?(horizontal<0?'tl':'tr'):(horizontal<0?'bl':'br')];
}
function showFrame(src){
  if(currentFrame===src)return;
  currentFrame=src;
  base.src=src;
}
function render(now){
  requestAnimationFrame(render);
  if(now>nextBlink&&now>blinkUntil&&!sleeping){
    blinkStarted=now;blinkUntil=now+350;
    nextBlink=now+2600+Math.random()*2500;
  }
  if(sleeping){
    showFrame(blinkFrames[2]);
  }else if(now<blinkUntil){
    const index=Math.min(blinkFrames.length-1,Math.floor((now-blinkStarted)/70));
    showFrame(blinkFrames[index]);
  }else{
    showFrame(gazeAsset());
  }
}
requestAnimationFrame(render);

$('scale').addEventListener('input',e=>{$('scaleValue').value=e.target.value+'%';buddy.style.setProperty('--buddy-scale',e.target.value/100);});
$('showWpm').addEventListener('change',e=>$('wpmCard').hidden=!e.target.checked);
function react(label){if(typeof appState!=='undefined'&&appState.settings.quietMode)return;const m=label==='typing away…'?'focused':label==='hello there'||label==='having a good day'?'happy':label==='quietly waiting'?'sleepy':'content';setMood(m);clearTimeout(moodTimer);moodTimer=setTimeout(()=>{if(!sleeping)setMood(lastInput&&Date.now()-lastInput<2500?'focused':'content');},2200);}
function wakeBuddy(){sleeping=false;manuallySleeping=false;idleSince=Date.now();idleStage=0;buddy.classList.remove('sleeping');}
function wave(){if(diving)return;wakeBuddy();stopWalking();clearTimeout(waveTimer);frame.classList.add('is-waving');react('hello there');playTone(620,.08);waveTimer=setTimeout(()=>frame.classList.remove('is-waving'),2600);}
document.querySelectorAll('[data-action]').forEach(btn=>btn.addEventListener('click',()=>{
 const a=btn.dataset.action;
 if(a==='wave')wave();
 if(a==='dive')playDive();
 if(a==='walk'){if(walking)stopWalking();else{wakeBuddy();startWalking(true);}}
 if(a==='happy'){wave();react('having a good day');}
 if(a==='sleep'){sleeping=true;manuallySleeping=true;buddy.classList.add('sleeping');clearTimeout(waveTimer);frame.classList.remove('is-waving');setMood('sleeping');}
 if(a==='reset'){wakeBuddy();clearTimeout(waveTimer);frame.classList.remove('is-waving');setMood('content');}
}));
const statsOverlay=$('statsOverlay');
function openStats(){
  const duration=start?Math.max(0,Math.floor((Date.now()-start)/1000)):0;
  $('dashCurrent').innerHTML=$('liveWpm').textContent+' <i>WPM</i>';
  $('dashPeak').innerHTML=(window.typingBuddyPeak||0)+' <i>WPM</i>';
  refreshEconomy();
  $('dashWords').textContent=economy.lifetimeWords;
  $('dashSpaces').textContent=economy.spacebarPresses;
  $('dashKeys').textContent=economy.keysPressed;
  $('dashUnique').textContent=Object.keys(economy.letterCounts).length+' / 26';
  $('dashChars').textContent=economy.lifetimeChars;
  const activeSeconds=Math.floor(economy.lifetimeActiveMs/1000);
  $('dashDuration').textContent=String(Math.floor(activeSeconds/3600)).padStart(2,'0')+':'+String(Math.floor(activeSeconds%3600/60)).padStart(2,'0')+'h';
  $('dashLetters').textContent=Object.values(economy.letterCounts).reduce((a,b)=>a+b,0);
  $('dashBackspaces').textContent=economy.backspaces;
  $('dashTopLetters').textContent=Object.entries(economy.letterCounts).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([k])=>k.toUpperCase()).join(' · ')||'—';
  $('dashStreak').textContent=lastInput&&Date.now()-lastInput<2500?Math.floor(duration/60)+'m':'0m';
  const points=window.typingBuddySamples||[0];
  const max=Math.max(20,...points);
  $('statsLine').setAttribute('points',points.map((v,i)=>{const x=520*(i/Math.max(1,points.length-1));const y=130-(v/max)*110;return x+','+y;}).join(' '));
  statsOverlay.hidden=false;
}
function closeStats(){statsOverlay.hidden=true;}
buddy.addEventListener('click',e=>{if(!buddy.classList.contains('dragging'))openStats();});
$('closeStats').addEventListener('click',closeStats);
statsOverlay.addEventListener('click',e=>{if(e.target===statsOverlay)closeStats();});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeStats();});
let dragging=false,offsetX=0,offsetY=0;
buddy.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;dragging=true;buddy.classList.add('dragging');const r=buddy.getBoundingClientRect();offsetX=e.clientX-r.left-r.width/2;offsetY=e.clientY-r.top-r.height/2;buddy.setPointerCapture(e.pointerId);});
buddy.addEventListener('pointermove',e=>{if(!dragging)return;const r=stage.getBoundingClientRect();buddy.style.left=(e.clientX-r.left-offsetX)+'px';buddy.style.top=(e.clientY-r.top-offsetY)+'px';buddy.style.transform='translate(-50%,-50%)';});
buddy.addEventListener('pointerup',()=>{dragging=false;buddy.classList.remove('dragging');});
stage.addEventListener('pointermove',e=>{
  const r=frame.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
  const dx=(e.clientX-cx)/Math.max(1,r.width/2),dy=(e.clientY-cy)/Math.max(1,r.height/2);
  gaze={x:Math.abs(dx)<.10?0:dx<0?-1:1,y:Math.abs(dy)<.10?0:dy<0?-1:1};
});
// Keep the last eye pose when the pointer leaves the stage; do not fall back to the lower-resolution base sprite.

const area=$('typingArea');let start=0,chars=0;window.typingBuddyPeak=0;window.typingBuddySamples=[];
const KEY='typingBuddyEconomyV1';
let economy={coins:0,lifetimeChars:0,lifetimeMeasuredChars:0,lifetimeActiveMs:0,lifetimeWords:0,keysPressed:0,spacebarPresses:0,backspaces:0,letterCounts:{},owned:[],equipped:null,stockDate:'',stock:[]};try{economy={...economy,...JSON.parse(localStorage.getItem(KEY)||'{}')};}catch{} economy.lifetimeMeasuredChars=Number(economy.lifetimeMeasuredChars)||0;economy.lifetimeActiveMs=Number(economy.lifetimeActiveMs)||0;economy.lifetimeWords=Number(economy.lifetimeWords)||Math.floor((Number(economy.lifetimeChars)||0)/5);economy.keysPressed=Number(economy.keysPressed)||0;economy.spacebarPresses=Number(economy.spacebarPresses)||0;economy.backspaces=Number(economy.backspaces)||0;economy.letterCounts=economy.letterCounts&&typeof economy.letterCounts==='object'?economy.letterCounts:{};
function saveEconomy(){localStorage.setItem(KEY,JSON.stringify(economy));}
function lifetimeWpm(){return economy.lifetimeActiveMs>0?Math.round((economy.lifetimeMeasuredChars/5)/(economy.lifetimeActiveMs/60000)):0;}
function refreshEconomy(){ $('coinBalance').textContent=economy.coins;$('homeCoins').textContent=economy.coins;$('homeWords').textContent=economy.lifetimeWords;$('homeAverage').textContent=lifetimeWpm()+' WPM';const words=Math.floor(economy.lifetimeChars/5),progress=words%100;$('goalProgress').textContent=progress+' / 100 words';$('goalFill').style.width=progress+'%';$('wpmNumber').textContent=lifetimeWpm();$('dashAverage').innerHTML=lifetimeWpm()+' <i>WPM</i>'; }
function awardTyping(delta){const before=economy.lifetimeChars;economy.lifetimeChars+=delta;const coins=Math.floor(economy.lifetimeChars/10)-Math.floor(before/10);economy.coins+=coins;addXp(delta);saveEconomy();refreshEconomy();}
function insertedText(oldText,newText){let start=0;while(start<oldText.length&&start<newText.length&&oldText[start]===newText[start])start++;let suffix=0;while(suffix<oldText.length-start&&suffix<newText.length-start&&oldText[oldText.length-1-suffix]===newText[newText.length-1-suffix])suffix++;return {at:start,text:newText.slice(start,newText.length-suffix)};}
let previousAreaValue='';
area.addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;const key=e.key;if(key===' ')economy.spacebarPresses++;if(key==='Backspace'||key==='Delete')economy.backspaces++;if(key.length===1){economy.keysPressed++;if(/^[a-z]$/i.test(key))economy.letterCounts[key.toLowerCase()]=(economy.letterCounts[key.toLowerCase()]||0)+1;}else if(key==='Enter'||key==='Tab')economy.keysPressed++;saveEconomy();});

area.addEventListener('input',()=>{
 const now=Date.now();if(!start)start=now;if(sleeping)wakeBuddy();idleSince=now;idleStage=0;setMood('focused');const previous=chars;const oldValue=previousAreaValue;const newValue=area.value;const diff=insertedText(oldValue,newValue);chars=newValue.length;if(lastInput&&now-lastInput<=2500)economy.lifetimeActiveMs+=now-lastInput;if(chars>previous){const added=chars-previous;economy.lifetimeMeasuredChars+=added;awardTyping(added);}if(diff.text){let count=0;for(let i=0;i<diff.text.length;i++){if(!/\\s/.test(diff.text[i])&&(diff.at+i===0||/\\s/.test(newValue[diff.at+i-1])))count++;}if(count){const beforeWords=economy.lifetimeWords;economy.lifetimeWords+=count;economy.coins+=(Math.floor(economy.lifetimeWords/100)-Math.floor(beforeWords/100))*25;saveEconomy();refreshEconomy();}}previousAreaValue=newValue;lastInput=now;saveEconomy();refreshEconomy();$('typedChars').textContent=chars;
 const elapsed=Math.max((now-start)/60000,1/60),wpm=Math.round((chars/5)/elapsed);
 $('liveWpm').textContent=wpm;window.typingBuddyPeak=Math.max(window.typingBuddyPeak,wpm);if(!window.typingBuddySamples.length||now-(window.typingBuddyLastSample||0)>1000){window.typingBuddySamples.push(wpm);window.typingBuddySamples=window.typingBuddySamples.slice(-30);window.typingBuddyLastSample=now;}react('typing away…');
});
setInterval(()=>{const idleFor=Date.now()-idleSince;if(idleFor>2500){$('liveWpm').textContent='0';}if(manuallySleeping)return;if(idleFor>=60000&&idleStage<2){sleeping=true;idleStage=2;buddy.classList.add('sleeping');frame.classList.remove('is-waving');setMood('sleeping');}else if(idleFor>=30000&&idleStage<1){idleStage=1;if(!sleeping)setMood('sleepy');}},1000);
$('clearText').addEventListener('click',()=>{area.value='';previousAreaValue='';start=0;chars=0;lastInput=0;idleSince=Date.now();idleStage=0;$('typedChars').textContent='0';$('liveWpm').textContent='0';$('wpmNumber').textContent='0';});

document.querySelectorAll('[data-page]').forEach(button=>button.addEventListener('click',()=>{
 const page=button.dataset.page;
 document.querySelectorAll('.nav-tab').forEach(tab=>tab.classList.toggle('active',tab.dataset.page===page));
 document.querySelectorAll('[data-page-content]').forEach(section=>{
   const active=section.dataset.pageContent===page;
   section.hidden=!active;
   section.classList.toggle('active',active);
 });
}));
function showMenuPage(page){
 document.querySelectorAll('.nav-tab').forEach(tab=>tab.classList.toggle('active',tab.dataset.page===page));
 document.querySelectorAll('[data-page-content]').forEach(section=>{
   const active=section.dataset.pageContent===page;
   section.hidden=!active;
   section.classList.toggle('active',active);
 });
}
const originalOpenStats=openStats;
openStats=function(){originalOpenStats();showMenuPage('home');};
refreshEconomy();




// Persistent companion progression, challenges, insights and preferences.
const APP_KEY='typingBuddyCompanionV2';
const loadApp=()=>{try{return JSON.parse(localStorage.getItem(APP_KEY)||'{}')}catch{return {}}};
const priorApp=loadApp();
let appState={xp:Number(priorApp.xp)||0,sessions:Number(priorApp.sessions)||0,history:Array.isArray(priorApp.history)?priorApp.history:[],settings:{sound:false,reducedMotion:false,highContrast:false,largeText:false,quietMode:false,...(priorApp.settings||{})},achievements:priorApp.achievements||{},daily:priorApp.daily||{}};
let appLastInput=0,appLastLength=0;
const localDay=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
const challenges=[
 {id:'words',title:'A few good paragraphs',description:'Type 100 words today.',target:100,unit:'words',xp:30,coins:15},
 {id:'characters',title:'Keep the keys moving',description:'Type 500 characters today.',target:500,unit:'characters',xp:30,coins:15},
 {id:'minutes',title:'A focused little session',description:'Spend 5 active minutes typing today.',target:5,unit:'minutes',xp:35,coins:20},
 {id:'letters',title:'Letter explorer',description:'Type 200 letters today.',target:200,unit:'letters',xp:30,coins:15}
];
function saveApp(){localStorage.setItem(APP_KEY,JSON.stringify(appState));}
function addXp(chars){if(chars>0){appState.xpRemainder=(appState.xpRemainder||0)+chars;const earned=Math.floor(appState.xpRemainder/5);if(earned){appState.xp+=earned;appState.xpRemainder-=earned;saveApp();}}}
function dailyChallenge(){const today=localDay();if(appState.daily.date!==today){const n=Math.floor(new Date().setHours(0,0,0,0)/86400000)%challenges.length;appState.daily={date:today,id:challenges[n].id,progress:0,activeMs:0,claimed:false,startWords:economy.lifetimeWords,startChars:economy.lifetimeChars,startLetters:Object.values(economy.letterCounts).reduce((a,b)=>a+b,0)};saveApp();}return challenges.find(x=>x.id===appState.daily.id)||challenges[0];}
function finishChallenge(challenge){if(appState.daily.claimed)return;appState.daily.claimed=true;appState.xp+=challenge.xp;economy.coins+=challenge.coins;saveApp();saveEconomy();playTone(880,.16);if(!appState.settings.quietMode)setMood('happy');}
function renderDaily(){const c=dailyChallenge(),p=Math.min(c.target,appState.daily.progress||0);$('dailyTitle').textContent=c.title;$('dailyDescription').textContent=c.description;$('dailyReward').textContent='+'+c.xp+' XP · +'+c.coins+' coins';$('dailyProgress').textContent=appState.daily.claimed?'Completed today':p+' / '+c.target+' '+c.unit;$('dailyFill').style.width=(p/c.target*100)+'%';}
function updateDaily(){const c=dailyChallenge();if(appState.daily.claimed)return;let p=0;if(c.unit==='words')p=economy.lifetimeWords-(appState.daily.startWords||0);else if(c.unit==='characters')p=economy.lifetimeChars-(appState.daily.startChars||0);else if(c.unit==='letters')p=Object.values(economy.letterCounts).reduce((a,b)=>a+b,0)-(appState.daily.startLetters||0);else p=(appState.daily.activeMs||0)/60000;appState.daily.progress=Math.max(0,p);if(p>=c.target)finishChallenge(c);saveApp();renderDaily();}
const achievements=[
 ['first100','First hundred','Type 100 lifetime words.',()=>economy.lifetimeWords>=100],
 ['words500','Getting into it','Type 500 lifetime words.',()=>economy.lifetimeWords>=500],
 ['words1000','A thousand words','Type 1,000 lifetime words.',()=>economy.lifetimeWords>=1000],
 ['speed40','Finding your pace','Reach 40 WPM in a session.',()=>window.typingBuddyPeak>=40],
 ['speed60','Quick flippers','Reach 60 WPM in a session.',()=>window.typingBuddyPeak>=60],
 ['letters26','Whole alphabet','Use all 26 letters.',()=>Object.keys(economy.letterCounts).length>=26],
 ['coins100','Pocket change','Hold 100 coins.',()=>economy.coins>=100],
 ['daily1','Daily regular','Complete a daily challenge.',()=>!!appState.daily.claimed]
];
function renderProgress(){const level=Math.floor(appState.xp/100)+1,part=appState.xp%100;$('levelNumber').textContent=level;$('levelName').textContent=level<3?'Getting started':level<6?'Regular typer':level<10?'Confident typist':'Keyboard natural';$('xpText').textContent=part+' / 100 XP';$('xpFill').style.width=part+'%';$('totalXp').textContent=appState.xp;$('achievementList').innerHTML=achievements.map(([id,title,desc])=>{const done=!!appState.achievements[id];return '<article class="achievement '+(done?'unlocked':'')+'"><span class="achievement-mark">'+(done?'✓':'✧')+'</span><div><b>'+title+'</b><small>'+desc+'</small></div><span class="achievement-status">'+(done?'UNLOCKED':'LOCKED')+'</span></article>';}).join('');}
function checkAchievements(){let changed=false;for(const [id,, ,test] of achievements){if(!appState.achievements[id]&&test()){appState.achievements[id]=Date.now();changed=true;}}if(changed){saveApp();renderProgress();playTone(740,.12);}}
function renderInsights(){const keyTotal=Math.max(1,economy.keysPressed),accuracy=Math.max(0,Math.round((1-economy.backspaces/keyTotal)*100));$('insightAccuracy').textContent=accuracy+'%';$('dashAccuracy').textContent=accuracy+'%';$('insightSession').textContent=(appState.sessions?Math.round(economy.lifetimeActiveMs/60000/appState.sessions):0)+' min';const letters=Object.entries(economy.letterCounts).sort((a,b)=>b[1]-a[1]);$('insightLetter').textContent=letters[0]?letters[0][0].toUpperCase():'—';const samples=window.typingBuddySamples||[];if(samples.length>2){const avg=samples.reduce((a,b)=>a+b,0)/samples.length,sd=Math.sqrt(samples.reduce((a,b)=>a+(b-avg)**2,0)/samples.length);$('insightConsistency').textContent=sd<6?'Steady':sd<13?'Variable':'Still finding a rhythm';}else $('insightConsistency').textContent='Not enough data';const max=letters.length?letters[0][1]:1;$('letterBars').innerHTML=letters.slice(0,8).map(([l,n])=>'<div class="letter-bar"><b>'+l.toUpperCase()+'</b><span><i style="width:'+(n/max*100)+'%"></i></span><small>'+n+'</small></div>').join('')||'<p>Start typing to build your letter profile.</p>';const days=Array.from({length:7},(_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);const k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');return {label:d.toLocaleDateString(undefined,{weekday:'short'}),count:Number(appState.history.find(x=>x.date===k)?.chars||0)};});const maxDay=Math.max(1,...days.map(x=>x.count));$('activityBars').innerHTML=days.map(d=>'<div class="activity-day"><span>'+d.label+'</span><i><b style="height:'+(d.count/maxDay*100)+'%"></b></i><small>'+d.count+'</small></div>').join('');}
function recordHistory(delta,elapsed){const day=localDay();let row=appState.history.find(x=>x.date===day);if(!row){row={date:day,chars:0,activeMs:0};appState.history.push(row);}row.chars+=delta;row.activeMs+=elapsed;appState.history=appState.history.slice(-30);saveApp();}
function playTone(freq=520,duration=.06){if(!appState.settings.sound)return;try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const ctx=new C(),osc=ctx.createOscillator(),gain=ctx.createGain();osc.frequency.value=freq;gain.gain.setValueAtTime(.03,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+duration);osc.connect(gain);gain.connect(ctx.destination);osc.start();osc.stop(ctx.currentTime+duration);osc.onended=()=>ctx.close();}catch{}}
function applySettings(){document.body.classList.toggle('high-contrast',appState.settings.highContrast);document.body.classList.toggle('large-text',appState.settings.largeText);for(const [id,key] of Object.entries({soundEnabled:'sound',reducedMotion:'reducedMotion',highContrast:'highContrast',largeText:'largeText',quietMode:'quietMode'}))$(id).checked=!!appState.settings[key];}
for(const [id,key] of Object.entries({soundEnabled:'sound',reducedMotion:'reducedMotion',highContrast:'highContrast',largeText:'largeText',quietMode:'quietMode'}))$(id).addEventListener('change',e=>{appState.settings[key]=e.target.checked;saveApp();applySettings();if(key==='reducedMotion'||key==='quietMode'){stopWalking();scheduleWalk();}});
$('exportData').addEventListener('click',()=>{const blob=new Blob([JSON.stringify({version:2,economy,appState},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='typing-buddy-backup-'+localDay()+'.json';a.click();URL.revokeObjectURL(url);$('dataMessage').textContent='Backup exported.';});
$('importData').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{const data=JSON.parse(await file.text());if(!data.economy||!data.appState)throw new Error('This is not a Typing Buddy backup.');economy={...economy,...data.economy};appState={...appState,...data.appState};saveEconomy();saveApp();applySettings();refreshEconomy();renderDaily();renderProgress();renderInsights();$('dataMessage').textContent='Backup imported.';}catch(err){$('dataMessage').textContent=err.message||'Could not import that backup.';}e.target.value='';});
$('resetData').addEventListener('click',()=>{if(confirm('Reset all Typing Buddy preview data, including coins and achievements? Export a backup first if you want to keep it.')){localStorage.removeItem(KEY);localStorage.removeItem(APP_KEY);location.reload();}});
function playDive(){
 if(diving)return;
 wakeBuddy();stopWalking();clearTimeout(waveTimer);frame.classList.remove('is-waving','is-facing');
 diving=true;frame.classList.add('is-diving');setMood('content');
 let n=0;diveImage.src=diveFrames[0];clearInterval(diveFrameTimer);
 diveFrameTimer=setInterval(()=>{n++;if(n<diveFrames.length)diveImage.src=diveFrames[n];},115);
 clearTimeout(diveTimer);
 diveTimer=setTimeout(()=>{
  clearInterval(diveFrameTimer);frame.classList.remove('is-diving');frame.classList.add('is-reentering');
  diveTimer=setTimeout(()=>{frame.classList.remove('is-reentering');diving=false;showFrame(gazeAsset());setMood('content');},1800);
 },920);
}
function updateWalkControl(){const button=document.querySelector('[data-action="walk"]');if(!button)return;button.textContent=walking?'Stop walking':'Walk';button.setAttribute('aria-pressed',String(walking));button.classList.toggle('active',walking);}
function stopWalking(){if(!walking)return;walking=false;clearInterval(walkFrameTimer);cancelAnimationFrame(walkRaf);walkRaf=0;walkLastTime=0;frame.style.setProperty('--facing-scale',frame.style.getPropertyValue('--walk-direction')||'1');frame.classList.remove('is-walking');frame.classList.add('is-facing');updateWalkControl();}
function startWalking(manual=false){
 if(diving)return;
 if(appState.settings.reducedMotion||appState.settings.quietMode||walking||sleeping||frame.classList.contains('is-waving')||document.hidden)return;
 const box=stage.getBoundingClientRect(),r=buddy.getBoundingClientRect();
 if(box.width<250)return;
 const min=95,max=box.width-95;
 walkPosition=Math.max(min,Math.min(max,r.left-box.left+r.width/2));
 walkDirection=walkPosition>=(min+max)/2?-1:1;
 walking=true;frame.classList.add('is-walking');
 let n=0;walkImage.src=walkFrames[0];clearInterval(walkFrameTimer);
 walkFrameTimer=setInterval(()=>{n=(n+1)%walkFrames.length;walkImage.src=walkFrames[n];},115);
 updateWalkControl();
 function move(now){
  if(!walking)return;
  if(!walkLastTime)walkLastTime=now;
  const dt=Math.min((now-walkLastTime)/1000,.05);walkLastTime=now;
  const bounds=stage.clientWidth-95;
  walkPosition+=walkDirection*65*dt;
  if(walkPosition>=bounds){walkPosition=bounds;walkDirection=-1;}
  if(walkPosition<=95){walkPosition=95;walkDirection=1;}
  buddy.style.left=walkPosition+'px';buddy.style.top='47%';buddy.style.transform='translate(-50%,-50%)';
  frame.style.setProperty('--walk-direction',walkDirection<0?1:-1);
  walkRaf=requestAnimationFrame(move);
 }
 walkRaf=requestAnimationFrame(move);
}
function scheduleWalk(){clearTimeout(walkTimer);if(!appState.settings.reducedMotion&&!appState.settings.quietMode)walkTimer=setTimeout(()=>{if(!walking)startWalking();scheduleWalk();},14000+Math.random()*12000);}
stage.addEventListener('pointerdown',stopWalking);document.addEventListener('visibilitychange',()=>{if(document.hidden)stopWalking();else scheduleWalk();});
area.addEventListener('input',()=>{const now=Date.now(),len=area.value.length,delta=Math.max(0,len-appLastLength),elapsed=appLastInput&&now-appLastInput<2500?now-appLastInput:0;appLastLength=len;appLastInput=now;if(!appLastInput||now-appLastInput>5*60*1000){appState.sessions++;appState.lastSessionDate=localDay();}if(delta){recordHistory(delta,elapsed);if(appState.daily.id==='minutes'&&!appState.daily.claimed)appState.daily.activeMs=(appState.daily.activeMs||0)+elapsed;updateDaily();}renderInsights();checkAchievements();});
document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.page==='insights')renderInsights();if(b.dataset.page==='progress')renderProgress();if(b.dataset.page==='home')renderDaily();}));
const priorOpenStats=openStats;openStats=function(){priorOpenStats();renderDaily();renderProgress();renderInsights();};
applySettings();renderDaily();renderProgress();renderInsights();checkAchievements();scheduleWalk();
