const $=id=>document.getElementById(id);
const buddy=$('buddy'), frame=$('penguinFrame'), stage=$('stage');
const base=$('penguinBase'), waveImage=$('waveAnimation'), walkImage=$('walkAnimation'), jumpImage=$('jumpAnimation'), spinImage=$('spinAnimation'), diveImage=$('diveAnimation'), reenterImage=$('reenterAnimation');
let sleeping=false, moodTimer=0,lastInput=0,waveTimer=0,walking=false,running=false,jumping=false,spinning=false,combatActionTimer=0,combatFrameTimer=0,combatCooldownUntil=0,walkTimer=0,walkFrameTimer=0,walkRaf=0,walkDirection=1,walkPosition=0,walkLastTime=0,diveTimer=0,diveFrameTimer=0,diving=false;
let readingState='stowed',readingFrames=[],readingDurations=[],readingIndex=0,readingTimer=0,readingToken=0;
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
const runFrames=Array.from({length:8},(_,i)=>'./assets/running/frame-'+(i+1)+'.png');
// Use known-good frames until transparent exports for the replacement WebP are regenerated.
runFrames[2]='./assets/running/frame-2.png';
runFrames[3]='./assets/running/frame-5.png';
const jumpFrames=Array.from({length:8},(_,i)=>'./assets/jump/frame-'+(i+1)+'.png');
const spinFrames=Array.from({length:8},(_,i)=>'./assets/spin%20attack/frame-'+(i+1)+'.png');
[...Object.values(gazeFrames),...blinkFrames,waveImage.src,reenterImage.src,...walkFrames,...runFrames,...jumpFrames,...spinFrames,...diveFrames].forEach(preload);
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
  if(readingState!=='stowed')return;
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
$('showWpm').addEventListener('change',e=>{if(typeof appState!=='undefined'){appState.settings.overheadDisplay=e.target.checked?'wpm':'off';saveApp();applySettings();}else $('wpmCard').hidden=!e.target.checked;});
function react(label){if(typeof appState!=='undefined'&&appState.settings.quietMode)return;const m=label==='typing away…'?'focused':label==='hello there'||label==='having a good day'?'happy':label==='quietly waiting'?'sleepy':'content';setMood(m);clearTimeout(moodTimer);moodTimer=setTimeout(()=>{if(!sleeping)setMood(lastInput&&Date.now()-lastInput<2500?'focused':'content');},2200);}
function wakeBuddy(){sleeping=false;manuallySleeping=false;idleSince=Date.now();idleStage=0;buddy.classList.remove('sleeping');}
function wave(){if(diving||readingState!=='stowed')return;wakeBuddy();stopWalking();clearTimeout(waveTimer);frame.classList.add('is-waving');react('hello there');playTone(620,.08);waveTimer=setTimeout(()=>frame.classList.remove('is-waving'),2600);}
document.querySelectorAll('[data-action]').forEach(btn=>btn.addEventListener('click',()=>{
 const a=btn.dataset.action;
 if(a==='wave')wave();
 if(a==='annoy'){wakeBuddy();addSnowballAnger(60000);setMood('annoyed');throwSnowballAt(cursorPoint||{x:stage.clientWidth*.78,y:stage.clientHeight*.42},false);}
 if(a==='dance')playDance(true);
 if(a==='read')toggleReading();
 if(a==='dive')playDive();
 if(a==='walk'){if(walking&&!running)stopWalking();else{wakeBuddy();startWalking(true,65,'walk');}}
 if(a==='run'){if(walking&&running)stopWalking();else{wakeBuddy();startWalking(true,145,'run');}}
 if(a==='jump')playCombatAnimation('jump');
 if(a==='spin')playCombatAnimation('spin');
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
buddy.addEventListener('pointerdown',e=>{if(snowballFightActive||e.target.closest('button'))return;dragging=true;buddy.classList.add('dragging');const r=buddy.getBoundingClientRect();offsetX=e.clientX-r.left-r.width/2;offsetY=e.clientY-r.top-r.height/2;buddy.setPointerCapture(e.pointerId);});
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
function refreshEconomy(){ $('coinBalance').textContent=economy.coins;const words=Math.floor(economy.lifetimeChars/5),progress=words%100;$('goalProgress').textContent=progress+' / 100 words';$('goalFill').style.width=progress+'%';$('wpmNumber').textContent=lifetimeWpm();$('dashAverage').innerHTML=lifetimeWpm()+' <i>WPM</i>'; }
function awardTyping(delta){const before=economy.lifetimeChars;economy.lifetimeChars+=delta;const coins=Math.floor(economy.lifetimeChars/10)-Math.floor(before/10);economy.coins+=coins;addXp(delta);saveEconomy();refreshEconomy();}
function insertedText(oldText,newText){let start=0;while(start<oldText.length&&start<newText.length&&oldText[start]===newText[start])start++;let suffix=0;while(suffix<oldText.length-start&&suffix<newText.length-start&&oldText[oldText.length-1-suffix]===newText[newText.length-1-suffix])suffix++;return {at:start,text:newText.slice(start,newText.length-suffix)};}
let previousAreaValue='';
area.addEventListener('keydown',e=>{if(e.ctrlKey||e.metaKey||e.altKey)return;const key=e.key;if(typeof recentSnowballKeys!=='undefined'&&(key.length===1||key==='Backspace'||key==='Delete'||key==='Enter'))recentSnowballKeys++;if(key===' ')economy.spacebarPresses++;if(key==='Backspace'||key==='Delete'){economy.backspaces++;if(typeof snowballAngerUntil!=='undefined'){recentSnowballErrors++;addSnowballAnger(2600);if(recentSnowballErrors/Math.max(1,recentSnowballKeys)>.25)addSnowballAnger(6500);}}if(key.length===1){economy.keysPressed++;if(/^[a-z]$/i.test(key))economy.letterCounts[key.toLowerCase()]=(economy.letterCounts[key.toLowerCase()]||0)+1;}else if(key==='Enter'||key==='Tab')economy.keysPressed++;saveEconomy();});

area.addEventListener('input',()=>{
 const now=Date.now();if(!start)start=now;if(sleeping)wakeBuddy();idleSince=now;idleStage=0;setMood('focused');const previous=chars;const oldValue=previousAreaValue;const newValue=area.value;const diff=insertedText(oldValue,newValue);chars=newValue.length;if(lastInput&&now-lastInput<=2500)economy.lifetimeActiveMs+=now-lastInput;if(chars>previous){const added=chars-previous;economy.lifetimeMeasuredChars+=added;awardTyping(added);}if(diff.text){let count=0;for(let i=0;i<diff.text.length;i++){if(!/\\s/.test(diff.text[i])&&(diff.at+i===0||/\\s/.test(newValue[diff.at+i-1])))count++;}if(count){const beforeWords=economy.lifetimeWords;economy.lifetimeWords+=count;economy.coins+=(Math.floor(economy.lifetimeWords/100)-Math.floor(beforeWords/100))*25;saveEconomy();refreshEconomy();}}previousAreaValue=newValue;lastInput=now;saveEconomy();refreshEconomy();$('typedChars').textContent=chars;
 const elapsed=Math.max((now-start)/60000,1/60),wpm=Math.round((chars/5)/elapsed);
 $('liveWpm').textContent=wpm;window.typingBuddyPeak=Math.max(window.typingBuddyPeak,wpm);if(!window.typingBuddySamples.length||now-(window.typingBuddyLastSample||0)>1000){window.typingBuddySamples.push(wpm);window.typingBuddySamples=window.typingBuddySamples.slice(-30);window.typingBuddyLastSample=now;}react('typing away…');
});
setInterval(()=>{const now=Date.now(),idleFor=now-idleSince;if(sessionActive&&sessionLastInput&&now-sessionLastInput>=(Number(appState.settings.sessionTimeoutSec)||60)*1000)endTypingSession();if(idleFor>2500){$('liveWpm').textContent='0';renderOverhead();}if(manuallySleeping)return;if(idleFor>=60000&&idleStage<2){sleeping=true;idleStage=2;buddy.classList.add('sleeping');frame.classList.remove('is-waving');setMood('sleeping');}else if(idleFor>=30000&&idleStage<1){idleStage=1;if(!sleeping)setMood('sleepy');}},1000);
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
let appState={xp:Number(priorApp.xp)||0,sessions:Number(priorApp.sessions)||0,history:Array.isArray(priorApp.history)?priorApp.history:[],settings:{sound:false,reducedMotion:false,highContrast:false,largeText:false,quietMode:false,sessionTimeoutSec:60,overheadDisplay:'wpm',overheadLabel:'',homeWidgets:['words','average','coins','sessions'],...(priorApp.settings||{})},achievements:priorApp.achievements||{},daily:priorApp.daily||{}};
if(!Array.isArray(appState.settings.homeWidgets))appState.settings.homeWidgets=['words','average','coins','sessions'];
let appLastInput=0,appLastLength=0,sessionActive=false,sessionLastInput=0;
let ambientParticles=[],ambientLastFrame=0,ambientSpawnCarry=0;
const ambientCanvas=$('ambientCanvas'),ambientCtx=ambientCanvas.getContext('2d');
const AMBIENT_LIMIT=34;
function resizeAmbientCanvas(){
 const rect=stage.getBoundingClientRect(),dpr=Math.min(2,window.devicePixelRatio||1);
 ambientCanvas.width=Math.max(1,Math.round(rect.width*dpr));ambientCanvas.height=Math.max(1,Math.round(rect.height*dpr));
 ambientCtx.setTransform(dpr,0,0,dpr,0,0);
}
window.addEventListener('resize',resizeAmbientCanvas,{passive:true});
resizeAmbientCanvas();
function ambientOrigin(){
 const r=buddy.getBoundingClientRect(),s=stage.getBoundingClientRect();
 return {x:r.left-s.left+r.width/2,y:r.top-s.top+r.height*.48};
}
function sampleAmbientPosition(){
 const origin=ambientOrigin();
 // Gaussian radial sampling creates a soft, irregular field rather than a hard-edged box.
 const u=Math.max(.0001,Math.random()),v=Math.random();
 const radius=Math.min(2.45,Math.sqrt(-2*Math.log(u)))*42;
 const angle=v*Math.PI*2;
 return {x:origin.x+Math.cos(angle)*radius,y:origin.y+Math.sin(angle)*radius*.72};
}
function spawnAmbientParticle(type){
 const p=sampleAmbientPosition(),styles={
  snow:{life:5+Math.random()*5,size:1+Math.random()*1.4,vx:-5+Math.random()*10,vy:8+Math.random()*13,kind:'dot'},
  fireflies:{life:4+Math.random()*4,size:1.3+Math.random()*1.2,vx:-3+Math.random()*6,vy:-3+Math.random()*6,kind:'glow'},
  sparkles:{life:1.1+Math.random()*1.4,size:1+Math.random()*1.5,vx:-2+Math.random()*4,vy:-5-Math.random()*5,kind:'star'},
  notes:{life:2.5+Math.random()*2,size:5+Math.random()*2,vx:-4+Math.random()*8,vy:-10-Math.random()*7,kind:'note'}
 };
 const style=styles[type];if(!style)return;
 ambientParticles.push({...p,...style,age:0,phase:Math.random()*Math.PI*2,drift:Math.random()*2-1});
 if(ambientParticles.length>AMBIENT_LIMIT)ambientParticles.shift();
}
function drawAmbientParticle(p){
 const life=p.age/p.life,fade=Math.min(1,p.age/.55,(1-life)*2.8),alpha=Math.max(0,fade)*.48;
 ambientCtx.save();ambientCtx.globalAlpha=alpha;
 if(p.kind==='dot'){
  ambientCtx.fillStyle='#e8f7ff';ambientCtx.fillRect(Math.round(p.x),Math.round(p.y),p.size,p.size);
 }else if(p.kind==='glow'){
  ambientCtx.shadowBlur=9;ambientCtx.shadowColor='#d8f5b5';ambientCtx.fillStyle='#e8ffd0';ambientCtx.beginPath();ambientCtx.arc(p.x,p.y,p.size,0,Math.PI*2);ambientCtx.fill();
 }else if(p.kind==='star'){
  ambientCtx.strokeStyle='#e9f5ff';ambientCtx.lineWidth=1;ambientCtx.beginPath();ambientCtx.moveTo(p.x-p.size,p.y);ambientCtx.lineTo(p.x+p.size,p.y);ambientCtx.moveTo(p.x,p.y-p.size);ambientCtx.lineTo(p.x,p.y+p.size);ambientCtx.stroke();
 }else{
  ambientCtx.fillStyle='#e7f3ff';ambientCtx.font='10px sans-serif';ambientCtx.fillText('♪',p.x,p.y);
 }
 ambientCtx.restore();
}
function ambientLoop(now){
 requestAnimationFrame(ambientLoop);
 const dt=Math.min(.05,Math.max(0,(now-(ambientLastFrame||now))/1000));ambientLastFrame=now;
 const type=appState.settings.ambientEffect||'off';
 ambientCtx.clearRect(0,0,ambientCanvas.width,ambientCanvas.height);
 if(type==='off'||appState.settings.reducedMotion||document.hidden){ambientParticles.length=0;ambientSpawnCarry=0;return;}
 const rates={snow:2.4,fireflies:1.1,sparkles:2.0,notes:.8};
 ambientSpawnCarry+=dt*rates[type];
 while(ambientSpawnCarry>=1){spawnAmbientParticle(type);ambientSpawnCarry-=1;}
 const width=stage.clientWidth,height=stage.clientHeight;
 ambientParticles=ambientParticles.filter(p=>p.age<p.life&&p.x>-12&&p.x<width+12&&p.y>-18&&p.y<height+18);
 for(const p of ambientParticles){
  p.age+=dt;p.phase+=dt*1.7;p.x+=(p.vx+Math.sin(p.phase)*p.drift*5)*dt;p.y+=p.vy*dt;
  drawAmbientParticle(p);
 }
}
requestAnimationFrame(ambientLoop);

const HOME_WIDGETS=[
 {id:'words',label:'Lifetime words',value:()=>economy.lifetimeWords},
 {id:'average',label:'Average speed',value:()=>lifetimeWpm()+' WPM'},
 {id:'peak',label:'Session peak',value:()=>window.typingBuddyPeak+' WPM'},
 {id:'coins',label:'Coins',value:()=> '✦ '+economy.coins},
 {id:'sessions',label:'Sessions',value:()=>appState.sessions},
 {id:'active',label:'Active typing time',value:()=>{const m=Math.floor(economy.lifetimeActiveMs/60000);return m<60?m+' min':Math.floor(m/60)+'h '+m%60+'m';}},
 {id:'accuracy',label:'Estimated accuracy',value:()=>Math.max(0,Math.round((1-economy.backspaces/Math.max(1,economy.keysPressed))*100))+'%'}
];
function renderHomeWidgets(){
 const chosen=appState.settings.homeWidgets.filter(id=>HOME_WIDGETS.some(w=>w.id===id));
 $('homeWidgets').innerHTML=chosen.map(id=>{const w=HOME_WIDGETS.find(x=>x.id===id);return '<article class="home-widget"><small>'+w.label.toUpperCase()+'</small><b>'+w.value()+'</b></article>';}).join('')||'<p class="empty-widgets">No widgets selected. Edit widgets to add some.</p>';
 $('homeWidgetChoices').innerHTML=HOME_WIDGETS.map(w=>'<label><input type="checkbox" data-home-widget="'+w.id+'" '+(chosen.includes(w.id)?'checked':'')+'> '+w.label+'</label>').join('');
}
$('editHomeWidgets').addEventListener('click',()=>{const panel=$('homeWidgetEditor'),open=panel.hidden;panel.hidden=!open;$('editHomeWidgets').setAttribute('aria-expanded',String(open));});
$('homeWidgetChoices').addEventListener('change',e=>{const id=e.target.dataset.homeWidget;if(!id)return;const set=new Set(appState.settings.homeWidgets);if(e.target.checked)set.add(id);else set.delete(id);appState.settings.homeWidgets=HOME_WIDGETS.map(w=>w.id).filter(k=>set.has(k));saveApp();renderHomeWidgets();});
function renderOverhead(){
 const mode=appState.settings.overheadDisplay||'wpm',label=(appState.settings.overheadLabel||'').trim();
 const values={wpm:$('liveWpm').textContent,average:lifetimeWpm(),peak:window.typingBuddyPeak||0,coins:economy.coins,mood:$('mood').textContent,status:sessionActive?'typing':'taking a break'};
 const defaults={wpm:'WPM',average:'AVG WPM',peak:'PEAK WPM',coins:'COINS',mood:'MOOD',status:'STATUS'};
 $('wpmCard').hidden=mode==='off';
 if(mode!=='off'){$('wpmNumber').textContent=values[mode]??0;$('wpmCard').querySelector('span').textContent=label||defaults[mode]||'WPM';}
 $('showWpm').checked=mode!=='off';
}
function endTypingSession(){
 if(!sessionActive)return;
 sessionActive=false;sessionLastInput=0;saveApp();renderHomeWidgets();renderInsights();renderOverhead();
}
function beginOrContinueSession(now){
 const timeout=(Number(appState.settings.sessionTimeoutSec)||60)*1000;
 if(sessionActive&&sessionLastInput&&now-sessionLastInput>=timeout)endTypingSession();
 if(!sessionActive){appState.sessions++;appState.lastSessionDate=localDay();sessionActive=true;}
 sessionLastInput=now;saveApp();
}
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
function applySettings(){$('ambientEffect').value=appState.settings.ambientEffect||'off';document.body.classList.toggle('high-contrast',appState.settings.highContrast);document.body.classList.toggle('large-text',appState.settings.largeText);for(const [id,key] of Object.entries({soundEnabled:'sound',reducedMotion:'reducedMotion',highContrast:'highContrast',largeText:'largeText',quietMode:'quietMode'}))$(id).checked=!!appState.settings[key];$('sessionTimeout').value=String(appState.settings.sessionTimeoutSec||60);$('overheadDisplay').value=appState.settings.overheadDisplay||'wpm';$('overheadLabel').value=appState.settings.overheadLabel||'';renderOverhead();renderHomeWidgets();}
for(const [id,key] of Object.entries({soundEnabled:'sound',reducedMotion:'reducedMotion',highContrast:'highContrast',largeText:'largeText',quietMode:'quietMode'}))$(id).addEventListener('change',e=>{appState.settings[key]=e.target.checked;saveApp();applySettings();if(key==='reducedMotion'||key==='quietMode'){stopWalking();scheduleWalk();}});
$('sessionTimeout').addEventListener('change',e=>{appState.settings.sessionTimeoutSec=Number(e.target.value);saveApp();});
$('ambientEffect').addEventListener('change',e=>{appState.settings.ambientEffect=e.target.value;ambientParticles.length=0;saveApp();});
$('overheadDisplay').addEventListener('change',e=>{appState.settings.overheadDisplay=e.target.value;saveApp();renderOverhead();});
$('overheadLabel').addEventListener('input',e=>{appState.settings.overheadLabel=e.target.value;saveApp();renderOverhead();});
$('exportData').addEventListener('click',()=>{const blob=new Blob([JSON.stringify({version:2,economy,appState},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='typing-buddy-backup-'+localDay()+'.json';a.click();URL.revokeObjectURL(url);$('dataMessage').textContent='Backup exported.';});
$('importData').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;try{const data=JSON.parse(await file.text());if(!data.economy||!data.appState)throw new Error('This is not a Typing Buddy backup.');economy={...economy,...data.economy};appState={...appState,...data.appState};saveEconomy();saveApp();applySettings();refreshEconomy();renderDaily();renderProgress();renderInsights();$('dataMessage').textContent='Backup imported.';}catch(err){$('dataMessage').textContent=err.message||'Could not import that backup.';}e.target.value='';});
$('resetData').addEventListener('click',()=>{if(confirm('Reset all Typing Buddy preview data, including coins and achievements? Export a backup first if you want to keep it.')){localStorage.removeItem(KEY);localStorage.removeItem(APP_KEY);location.reload();}});
async function ensureReadingFrames(){
 if(readingFrames.length)return;
 if(!('ImageDecoder' in window))throw new Error('This browser cannot decode animated WebP frames for reverse playback.');
 const response=await fetch('./assets/reading.webp');if(!response.ok)throw new Error('Could not load reading.webp.');
 const decoder=new ImageDecoder({data:await response.arrayBuffer(),type:'image/webp'});
 await decoder.tracks.ready;
 const count=decoder.tracks.selectedTrack.frameCount;
 for(let i=0;i<count;i++){
  const decoded=await decoder.decode({frameIndex:i});
  const vf=decoded.image,canvas=document.createElement('canvas');
  canvas.width=vf.displayWidth;canvas.height=vf.displayHeight;
  canvas.getContext('2d').drawImage(vf,0,0);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if(!blob)throw new Error('Could not prepare a reading frame.');
  readingFrames.push(URL.createObjectURL(blob));
  readingDurations.push(Math.max(24,Math.round(((vf.duration||100000)/1000)*0.55)));
  vf.close();
 }
 decoder.close();
 if(!readingFrames.length)throw new Error('The reading animation contains no frames.');
}
function updateReadButton(){const b=document.querySelector('[data-action="read"]');if(!b)return;const active=readingState!=='stowed';b.textContent=active?'Put book away':'Read';b.setAttribute('aria-pressed',String(active));b.classList.toggle('active',active);}
function playReadingDirection(direction){
 clearTimeout(readingTimer);const token=++readingToken;
 readingState=direction>0?'opening':'closing';frame.classList.add('is-reading');updateReadButton();
 const tick=()=>{
  if(token!==readingToken)return;
  showFrame(readingFrames[readingIndex]);
  const atEnd=direction>0?readingIndex>=readingFrames.length-1:readingIndex<=0;
  if(atEnd){
   if(direction>0){readingState='reading';updateReadButton();}
   else{readingState='stowed';frame.classList.remove('is-reading');showFrame(gazeAsset());updateReadButton();}
   return;
  }
  const delay=readingDurations[readingIndex]||100;
  readingTimer=setTimeout(()=>{readingIndex+=direction;tick();},delay);
 };
 tick();
}
async function toggleReading(){
 if(diving)return;
 wakeBuddy();stopWalking();clearTimeout(waveTimer);frame.classList.remove('is-waving');
 try{
  await ensureReadingFrames();
  if(readingState==='opening'||readingState==='reading')playReadingDirection(-1);
  else playReadingDirection(1);
 }catch(error){console.error('Reading animation:',error);setMood('content');}
}
function playDive(forFood=false){
 if(diving||readingState!=='stowed')return;
 wakeBuddy();stopWalking();clearTimeout(waveTimer);frame.classList.remove('is-waving','is-facing');
 diving=true;frame.classList.add('is-diving');setMood('content');
 let n=0;diveImage.src=diveFrames[0];clearInterval(diveFrameTimer);
 diveFrameTimer=setInterval(()=>{n++;if(n<diveFrames.length)diveImage.src=diveFrames[n];},115);
 clearTimeout(diveTimer);
 diveTimer=setTimeout(()=>{
  clearInterval(diveFrameTimer);frame.classList.remove('is-diving');frame.classList.add('is-reentering');
  diveTimer=setTimeout(()=>{
   frame.classList.remove('is-reentering');diving=false;showFrame(gazeAsset());setMood('content');
   if(forFood)changeNeeds({hunger:76,happiness:5});
  },1800);
 },920);
}
function updateWalkControl(){const button=document.querySelector('[data-action="walk"]');if(button){button.textContent=walking&&!running?'Stop walking':'Walk';button.setAttribute('aria-pressed',String(walking&&!running));button.classList.toggle('active',walking&&!running);}const runButton=document.querySelector('[data-action="run"]');if(runButton){runButton.textContent=walking&&running?'Stop running':'Run';runButton.setAttribute('aria-pressed',String(walking&&running));runButton.classList.toggle('active',walking&&running);}}
function stopWalking(){if(!walking)return;walking=false;running=false;clearInterval(walkFrameTimer);cancelAnimationFrame(walkRaf);walkRaf=0;walkLastTime=0;frame.style.setProperty('--facing-scale',String(-(Number(frame.style.getPropertyValue('--walk-direction'))||1)));frame.classList.remove('is-walking','is-running');frame.classList.add('is-facing');updateWalkControl();}
function startWalking(manual=false,speed=65,mode='walk'){
 if(diving||readingState!=='stowed'||sleeping||dancing||document.hidden||frame.classList.contains('is-waving'))return;
 if((appState.settings.reducedMotion||appState.settings.quietMode)&&!manual)return;
 if(walking){if(running===(mode==='run'))return;stopWalking();}
 const box=stage.getBoundingClientRect(),r=buddy.getBoundingClientRect();
 if(box.width<250)return;
 const min=95,max=box.width-95;
 walkPosition=Math.max(min,Math.min(max,r.left-box.left+r.width/2));
 walkDirection=walkPosition>=(min+max)/2?-1:1;
 frame.style.setProperty('--walk-direction',String(walkDirection));frame.style.setProperty('--facing-scale',String(-walkDirection));
 walking=true;running=mode==='run';frame.classList.toggle('is-running',running);frame.classList.add('is-walking');
 const frames=running?runFrames:walkFrames;let n=0;walkImage.src=frames[0];clearInterval(walkFrameTimer);
 walkFrameTimer=setInterval(()=>{n=(n+1)%frames.length;walkImage.src=frames[n];},running?82:115);
 updateWalkControl();
 function move(now){
  if(!walking)return;
  if(!walkLastTime)walkLastTime=now;
  const dt=Math.min((now-walkLastTime)/1000,.05);walkLastTime=now;
  const bounds=stage.clientWidth-95;
  walkPosition+=walkDirection*speed*dt;
  if(walkPosition>=bounds){walkPosition=bounds;walkDirection=-1;}
  if(walkPosition<=95){walkPosition=95;walkDirection=1;}
  buddy.style.left=walkPosition+'px';buddy.style.top='47%';buddy.style.transform='translate(-50%,-50%)';
  frame.style.setProperty('--walk-direction',String(walkDirection));
  frame.style.setProperty('--facing-scale',String(-walkDirection));
  walkRaf=requestAnimationFrame(move);
 }
 walkRaf=requestAnimationFrame(move);
}
function finishCombatAnimation(cls){
 clearInterval(combatFrameTimer);combatFrameTimer=0;clearTimeout(combatActionTimer);combatActionTimer=0;
 frame.classList.remove(cls);buddy.classList.remove('is-jumping');jumping=false;spinning=false;showFrame(gazeAsset());
 if(snowballFightActive&&!document.hidden&&!walking)startWalking(true,bossMoveMode==='run'?145:68,bossMoveMode);
}
function playCombatAnimation(kind){
 // The spin attack is a boss-fight move, never a normal wandering behaviour.
 if(kind==='spin'&&!snowballFightActive)return false;
 if(diving||readingState!=='stowed'||sleeping||dancing||Date.now()<combatCooldownUntil)return false;
 const isJump=kind==='jump';
 if(jumping||spinning)return false;
 wakeBuddy();
 if(snowballFightActive){frame.classList.remove('is-waving');stopWalking();}
 const frames=isJump?jumpFrames:spinFrames,cls=isJump?'is-jumping':'is-spinning',img=isJump?jumpImage:spinImage;
 jumping=isJump;spinning=!isJump;frame.classList.add(cls);if(isJump)buddy.classList.add('is-jumping');
 clearInterval(combatFrameTimer);clearTimeout(combatActionTimer);
 let n=0;img.src=frames[0];
 combatFrameTimer=setInterval(()=>{n++;if(n>=frames.length){finishCombatAnimation(cls);return;}img.src=frames[n];},95);
 combatActionTimer=setTimeout(()=>finishCombatAnimation(cls),frames.length*95+45);
 combatCooldownUntil=Date.now()+(isJump?850:1150);
 return true;
}
function attemptDefence(projectile){
 if(projectile.defenceAttempted||Date.now()<combatCooldownUntil)return;
 projectile.defenceAttempted=true;
 if(Math.random()>=.5)return;
 if(Math.random()<.55)playCombatAnimation('jump');else playCombatAnimation('spin');
}
function scheduleWalk(){clearTimeout(walkTimer);if(!appState.settings.reducedMotion&&!appState.settings.quietMode)walkTimer=setTimeout(()=>{if(!walking)startWalking();scheduleWalk();},14000+Math.random()*12000);}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopWalking();else scheduleWalk();});
area.addEventListener('input',()=>{const now=Date.now(),len=area.value.length,delta=Math.max(0,len-appLastLength),elapsed=appLastInput&&now-appLastInput<=2500?now-appLastInput:0;beginOrContinueSession(now);appLastLength=len;appLastInput=now;if(delta){recordHistory(delta,elapsed);if(appState.daily.id==='minutes'&&!appState.daily.claimed)appState.daily.activeMs=(appState.daily.activeMs||0)+elapsed;updateDaily();}renderHomeWidgets();renderOverhead();renderInsights();checkAchievements();});
document.querySelectorAll('[data-page]').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.page==='insights')renderInsights();if(b.dataset.page==='progress')renderProgress();if(b.dataset.page==='home')renderDaily();}));
const priorOpenStats=openStats;openStats=function(){priorOpenStats();renderDaily();renderProgress();renderInsights();};
applySettings();renderDaily();renderProgress();renderInsights();renderHomeWidgets();renderOverhead();checkAchievements();scheduleWalk();


// Penguin needs and autonomous behaviour director.
const NEED_DEFINITIONS=[
 {id:'rest',decay:3.2},{id:'hunger',decay:1.4},{id:'happiness',decay:0.45},
 {id:'curiosity',decay:0.65},{id:'social',decay:0.5},{id:'play',decay:0.85},{id:'comfort',decay:0.12}
];
const NEED_DEFAULTS={rest:88,hunger:82,happiness:78,curiosity:68,social:72,play:75,comfort:82};
appState.needs={...NEED_DEFAULTS,...(appState.needs||{})};
delete appState.needs.cleanliness;
appState.needsUpdatedAt=Number(appState.needsUpdatedAt)||Date.now();
appState.settings.autoBehaviour=appState.settings.autoBehaviour!==false;
appState.settings.needsEnabled=appState.settings.needsEnabled!==false;
appState.settings.autoDance=appState.settings.autoDance!==false;
appState.settings.behaviourFrequency=Number.isFinite(Number(appState.settings.behaviourFrequency))?Number(appState.settings.behaviourFrequency):50;
appState.settings.snowballFireRate=Math.max(.25,Math.min(5,Number(appState.settings.snowballFireRate)||1.5));appState.settings.snowballAimVariance=Math.max(0,Math.min(35,Number(appState.settings.snowballAimVariance)||0));
let lastAutonomousAction=0,danceTimer=0,danceFrameTimer=0,dancing=false;
const danceFrames=Array.from({length:8},(_,i)=>'./assets/dancing/frame-'+(i+1)+'.png');
danceFrames.forEach(preload);
function clampNeed(n){return Math.max(0,Math.min(100,Math.round(n)));}
function applyNeedElapsed(now=Date.now()){
 const elapsed=Math.max(0,Math.min(7*86400000,now-appState.needsUpdatedAt));
 if(appState.settings.needsEnabled&&elapsed>0){
  const hours=elapsed/3600000;
  for(const def of NEED_DEFINITIONS){
   let change=-def.decay*hours;
   if(def.id==='rest'&&sleeping)change=35*hours;
   if(def.id==='comfort'&&sleeping)change=1.5*hours;
   appState.needs[def.id]=clampNeed(appState.needs[def.id]+change);
  }
 }
 appState.needsUpdatedAt=now;
}
function changeNeeds(changes){
 applyNeedElapsed();
 for(const [key,delta] of Object.entries(changes)){
  if(Object.hasOwn(appState.needs,key))appState.needs[key]=clampNeed(appState.needs[key]+delta);
 }
 appState.needsUpdatedAt=Date.now();saveApp();
}
function playDance(manual=false){
 if(dancing||diving||readingState!=='stowed'||sleeping||walking||frame.classList.contains('is-waving'))return;
 if(!manual&&(!appState.settings.autoBehaviour||!appState.settings.autoDance||appState.settings.quietMode||appState.settings.reducedMotion))return;
 wakeBuddy();clearTimeout(waveTimer);frame.classList.remove('is-waving');dancing=true;frame.classList.add('is-dancing');
 let frameIndex=0,cycles=manual?3:2;const img=$('danceAnimation');img.src=danceFrames[0];
 clearInterval(danceFrameTimer);
 danceFrameTimer=setInterval(()=>{frameIndex=(frameIndex+1)%danceFrames.length;img.src=danceFrames[frameIndex];},115);
 clearTimeout(danceTimer);
 danceTimer=setTimeout(()=>{
  clearInterval(danceFrameTimer);frame.classList.remove('is-dancing');dancing=false;showFrame(gazeAsset());
  if(!sleeping){setMood('content');changeNeeds({play:24,happiness:9,social:2});}
 },danceFrames.length*115*cycles);
}
function behaviourDirector(){
 const now=Date.now();applyNeedElapsed();
 const n=appState.needs;
 if(appState.settings.needsEnabled&&!manuallySleeping&&!diving&&readingState==='stowed'&&!dancing){
  if(n.rest<12&&!sleeping){sleeping=true;buddy.classList.add('sleeping');stopWalking();setMood('sleeping');}
  else if(sleeping&&n.rest>78){wakeBuddy();setMood('content');}
 }
 const canAct=appState.settings.autoBehaviour&&!appState.settings.quietMode&&!appState.settings.reducedMotion&&!document.hidden&&!sleeping&&!walking&&!dancing&&!diving&&readingState==='stowed'&&!frame.classList.contains('is-waving');
 if(canAct&&appState.settings.needsEnabled&&n.hunger<32){
  lastAutonomousAction=now;playDive(true);
 }else if(canAct){
  const frequency=appState.settings.behaviourFrequency/100;
  const cooldown=100000+(1-frequency)*220000;
  if(now-lastAutonomousAction>cooldown&&Math.random()<(0.14+frequency*.28)){
   lastAutonomousAction=now;
   if(n.play<30&&n.rest>30&&appState.settings.autoDance){playDance(false);}
   else if(n.social<30){wave();setTimeout(()=>changeNeeds({social:18,happiness:3}),2700);}
   else if(n.curiosity<35){gaze={x:Math.random()<.5?-1:1,y:Math.random()<.5?-1:1};showFrame(gazeAsset());changeNeeds({curiosity:18,happiness:2});}
   else if(n.happiness>78&&n.play>55&&appState.settings.autoDance&&Math.random()<.45){playDance(false);}
   else if(n.comfort<45&&Math.random()<.5){changeNeeds({comfort:12,happiness:2});setMood('content');}
   else if(Math.random()<.35){startWalking();changeNeeds({curiosity:5,play:4});}
   else{gaze={x:Math.random()<.5?-1:1,y:Math.random()<.5?-1:1};showFrame(gazeAsset());changeNeeds({curiosity:8});}
  }
 }
 renderHomeWidgets();renderOverhead();saveApp();
}
function applyBehaviourSettings(){
 $('autoBehaviour').checked=!!appState.settings.autoBehaviour;
 $('needsEnabled').checked=!!appState.settings.needsEnabled;
 $('autoDance').checked=!!appState.settings.autoDance;
 $('behaviourFrequency').value=String(appState.settings.behaviourFrequency);
 $('behaviourFrequencyValue').textContent=appState.settings.behaviourFrequency+'%';
 $('snowballFireRate').value=String(appState.settings.snowballFireRate);$('snowballFireRateValue').textContent=appState.settings.snowballFireRate+' throws / second';$('snowballAimVariance').value=String(appState.settings.snowballAimVariance);$('snowballAimVarianceValue').textContent=appState.settings.snowballAimVariance+'% aim variance';
}
for(const [id,key] of Object.entries({autoBehaviour:'autoBehaviour',needsEnabled:'needsEnabled',autoDance:'autoDance'})){
 $(id).addEventListener('change',e=>{appState.settings[key]=e.target.checked;appState.needsUpdatedAt=Date.now();saveApp();applyBehaviourSettings();});
}
$('behaviourFrequency').addEventListener('input',e=>{appState.settings.behaviourFrequency=Number(e.target.value);$('behaviourFrequencyValue').textContent=e.target.value+'%';saveApp();});
$('snowballFireRate').addEventListener('input',e=>{appState.settings.snowballFireRate=Number(e.target.value);$('snowballFireRateValue').textContent=appState.settings.snowballFireRate+' throws / second';saveApp();});
applyNeedElapsed();applyBehaviourSettings();
setInterval(behaviourDirector,15000);


// Snowball mischief. Bad typing and hovering build a temporary annoyance timer.
let cursorPoint=null,hoverAnnoyance=0,lastSnowballAt=0,snowballAngerUntil=0,recentSnowballErrors=0,recentSnowballKeys=0,snowballWasAngry=false;
setInterval(()=>{recentSnowballErrors=Math.floor(recentSnowballErrors*.35);recentSnowballKeys=Math.floor(recentSnowballKeys*.35);},30000);
let snowballGesture=null,heldSnowball=null;
const snowballProjectiles=[];
let dodgeStreak=0,dodgeCoinsThisRun=0,lastDodgeAt=0;
function dodgeMultiplier(){return dodgeStreak>=15?5:dodgeStreak>=8?3:dodgeStreak>=3?2:1;}
function updateDodgeHudVisibility(){
 const visible=snowballFightActive||Date.now()<snowballAngerUntil;
 $('dodgeHud').classList.toggle('show',visible);
}
function renderDodgeHud(){
 $('dodgeStreak').textContent=dodgeStreak;$('dodgeMultiplier').textContent='×'+dodgeMultiplier();
 $('dodgeCoins').textContent=dodgeCoinsThisRun;$('dodgeHud').classList.toggle('is-hot',dodgeStreak>=8);
 updateDodgeHudVisibility();
}
function showDodgeText(reward){
 if(!cursorPoint)return;
 const pop=document.createElement('div');pop.className='dodge-pop';pop.textContent='DODGE! +'+reward;
 pop.style.left=cursorPoint.x+'px';pop.style.top=(cursorPoint.y-24)+'px';stage.appendChild(pop);
 setTimeout(()=>pop.remove(),850);
}
function awardDodge(){
 const now=Date.now();if(now-lastDodgeAt>3200)dodgeStreak=0;
 dodgeStreak++;lastDodgeAt=now;const reward=dodgeMultiplier();
 economy.coins+=reward;dodgeCoinsThisRun+=reward;saveEconomy();refreshEconomy();renderDodgeHud();$('dodgeHud').classList.add('show');showDodgeText(reward);
}
const snowballFireInterval=()=>1000/Math.max(.25,Math.min(5,Number(appState.settings.snowballFireRate)||1.5));let snowballFightActive=false;
function addSnowballAnger(ms){snowballAngerUntil=Math.min(Date.now()+120000,Math.max(Date.now(),snowballAngerUntil)+ms);updateDodgeHudVisibility();}
function launchSnowball(origin,velocity,manual=false,volleyId=null){
 if(!origin||!velocity)return;
 // During the boss fight, projectile attacks must not be cancelled by a cosmetic or idle animation.
 if(!snowballFightActive&&(diving||readingState!=='stowed'||frame.classList.contains('is-waving')))return;
 if(!manual&&!snowballFightActive&&(sleeping||dancing))return;
 if(manual){wakeBuddy();}
 const ball=document.createElement('div');ball.className='snowball-projectile';const sprite=document.createElement('img');sprite.src='./assets/snowball.png';sprite.alt='';sprite.draggable=false;ball.appendChild(sprite);stage.appendChild(ball);
 snowballProjectiles.push({el:ball,x:origin.x,y:origin.y,vx:velocity.x,vy:velocity.y,rotation:0,age:0,owner:manual?'player':'penguin',volleyId,ignoreBuddyUntil:manual?.08:.32,dead:false,closestCursorDistance:Infinity,dodgeAwarded:false});

 if(!manual){lastSnowballAt=Date.now();setTimeout(()=>{if(!sleeping&&Date.now()>=snowballAngerUntil)setMood('content');},1400);}
 return true;
}
function penguinLaunchOrigin(){
 const sr=stage.getBoundingClientRect(),br=frame.getBoundingClientRect();
 const spriteSize=153;
 return {x:br.left-sr.left+br.width*.5,y:br.top-sr.top+br.height*.5-spriteSize*.02};
}
function throwSnowballAt(point,manual=false){
 if(!point)return;
 const origin=penguinLaunchOrigin(),dx=point.x-origin.x,dy=point.y-origin.y;
 const speed=1150,gravity=440;
 const time=Math.max(.12,Math.hypot(dx,dy)/speed);
 // Solve the launch velocity so the snowball reaches the requested point despite gravity.
 launchSnowball(origin,{x:dx/time,y:(dy-.5*gravity*time*time)/time},manual);
}
function throwAimbotAt(projectile){
 const origin=penguinLaunchOrigin(),speed=1500,gravity=440;
 let t=Math.max(.08,Math.hypot(projectile.x-origin.x,projectile.y-origin.y)/speed);
 let target={x:projectile.x,y:projectile.y};
 for(let i=0;i<12;i++){
  target={x:projectile.x+projectile.vx*t,y:projectile.y+projectile.vy*t+.5*gravity*t*t};
  const dx=target.x-origin.x,dy=target.y-origin.y-.5*gravity*t*t;
  const next=Math.max(.06,Math.hypot(dx,dy)/speed);
  if(Math.abs(next-t)<.0005){t=next;break;}t=next;
 }
 target={x:projectile.x+projectile.vx*t,y:projectile.y+projectile.vy*t+.5*gravity*t*t};
 const variance=Math.max(0,Math.min(35,Number(appState.settings.snowballAimVariance)||0))/100;
 const missX=(Math.random()-.5)*frame.getBoundingClientRect().width*variance;
 const missY=(Math.random()-.5)*frame.getBoundingClientRect().height*variance;
 const dx=target.x+missX-origin.x,dy=target.y+missY-origin.y;
 launchSnowball(origin,{x:dx/t,y:(dy-.5*gravity*t*t)/t},false);
}
let nextSpinVolleyId=1;
function launchSpinBurst(){
 if(!snowballFightActive)return false;
 const origin=penguinLaunchOrigin(),count=24,volleyId=nextSpinVolleyId++;
 // Launch every spoke from one point so the full 360-degree ring expands visibly.
 // Same-volley projectiles are exempt from snowball-to-snowball collision.
 let launched=0;
 for(let i=0;i<count;i++){
  const angle=Math.PI*2*i/count,dx=Math.cos(angle),dy=Math.sin(angle);
  if(launchSnowball(origin,{x:dx*660,y:dy*660-55},false,volleyId)!==false)launched++;
 }
 // The visual spin is secondary; cooldowns or another animation cannot cancel the projectile ring.
 playCombatAnimation('spin');
 return launched===count;
}

/* NATIVE MACOS TODO: enumerate visible on-screen windows (for example via CGWindowListCopyWindowInfo),
   track their bounds, and let the companion jump onto/land on their top edges. The browser preview
   cannot inspect other applications' windows, so this behaviour belongs in the AppKit companion. */
let nextBossShotAt=0,nextBossSpinAt=0,nextBossJumpAt=0,nextBossMoveAt=0,bossMoveMode='run',lastCursorForAim={x:0,y:0};
function startBossFight(){
 const now=Date.now();frame.classList.remove('is-waving');buddy.classList.add('in-snowball-fight');dodgeStreak=0;dodgeCoinsThisRun=0;lastDodgeAt=now;renderDodgeHud();
 nextBossShotAt=now+450;nextBossSpinAt=now+9000;nextBossJumpAt=now+2800;nextBossMoveAt=now+6000;
 bossMoveMode='run';startWalking(true,145,'run');
}
function stopBossFight(){buddy.classList.remove('in-snowball-fight');clearInterval(combatFrameTimer);clearTimeout(combatActionTimer);combatFrameTimer=0;combatActionTimer=0;jumping=false;spinning=false;frame.classList.remove('is-jumping','is-spinning');buddy.classList.remove('is-jumping');stopWalking();dodgeStreak=0;dodgeCoinsThisRun=0;renderDodgeHud();}
function updateBossDirector(now){
 if(!snowballFightActive)return;
 if(!walking&&!jumping&&!spinning)startWalking(true,bossMoveMode==='run'?145:68,bossMoveMode);
 if(now>=nextBossMoveAt){
  bossMoveMode=bossMoveMode==='run'?'walk':'run';if(!jumping&&!spinning)startWalking(true,bossMoveMode==='run'?145:68,bossMoveMode);
  nextBossMoveAt=now+5200+Math.random()*4200;
 }
 if(now>=nextBossJumpAt){playCombatAnimation('jump');nextBossJumpAt=now+4800+Math.random()*4200;}
 if(now>=nextBossSpinAt){if(launchSpinBurst())nextBossSpinAt=now+10500+Math.random()*6500;else nextBossSpinAt=now+450;}
 if(now>=nextBossShotAt&&cursorPoint){
  const lead={x:cursorPoint.x+(cursorPoint.x-lastCursorForAim.x)*.18,y:cursorPoint.y+(cursorPoint.y-lastCursorForAim.y)*.18};
  throwSnowballAt(lead,false);nextBossShotAt=now+Math.max(180,snowballFireInterval()*(.72+Math.random()*.42));
 }
}
stage.addEventListener('pointermove',e=>{
 const r=stage.getBoundingClientRect();if(cursorPoint)lastCursorForAim={...cursorPoint};
 cursorPoint={x:e.clientX-r.left,y:e.clientY-r.top};
});
function snowballImpact(x,y){
 const burst=document.createElement('div');burst.className='snowball-impact';burst.style.left=x+'px';burst.style.top=y+'px';
 const started=performance.now(),boost=1,gravity=680;
 const explosionFrames=Array.from({length:7},(_,i)=>'./assets/snowball%20explode/frame-'+(i+2)+'.png');
 const explosion=document.createElement('img');explosion.className='snowball-explosion-animation';explosion.src=explosionFrames[0];explosion.alt='';explosion.draggable=false;burst.appendChild(explosion);
 const particles=[];
 const count=Math.round(26*boost);
 for(let i=0;i<count;i++){
  const el=document.createElement('i');el.className=i%4===0?'large-flake':'';
  const angle=(Math.PI*2*i/count)+(Math.random()-.5)*.18;
  const speed=(150+Math.random()*250)*Math.sqrt(boost);
  const size=3+Math.random()*6;
  el.style.width=size+'px';el.style.height=size+'px';
  burst.appendChild(el);
  particles.push({el,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-65,spin:(Math.random()-.5)*900,rotation:Math.random()*360});
 }
 for(let i=0;i<7;i++){
  const puff=document.createElement('b');puff.className='snow-puff';burst.appendChild(puff);
  const angle=i*Math.PI*2/7,dist=18+Math.random()*14;
  puff.style.setProperty('--puff-x',Math.cos(angle)*dist+'px');puff.style.setProperty('--puff-y',Math.sin(angle)*dist+'px');
 }
 const ring=document.createElement('span');ring.className='snow-ring';burst.appendChild(ring);stage.appendChild(burst);
 function scatter(now){
  const t=(now-started)/1000;if(t>.78){burst.remove();return;}
  const frameIndex=Math.min(explosionFrames.length-1,Math.floor(t/.075));
  if(explosion.dataset.frame!==String(frameIndex)){explosion.dataset.frame=String(frameIndex);explosion.src=explosionFrames[frameIndex];}
  for(const p of particles){
   const px=p.vx*t,py=p.vy*t+.5*gravity*t*t;
   p.rotation+=p.spin/60;
   p.el.style.transform='translate('+px+'px,'+py+'px) rotate('+p.rotation+'deg) scale('+(1-t*.62)+')';
   p.el.style.opacity=String(Math.max(0,1-t/.78));
  }
  burst.style.setProperty('--burst-progress',String(Math.min(1,t/.24)));
  requestAnimationFrame(scatter);
 }
 requestAnimationFrame(scatter);
}
let snowballPhysicsTime=performance.now();
function segmentHitsRect(x1,y1,x2,y2,rect){
 const dx=x2-x1,dy=y2-y1;let t0=0,t1=1;
 const clip=(p,q)=>{if(p===0)return q>=0;const t=q/p;if(p<0){if(t>t1)return false;if(t>t0)t0=t;}else{if(t<t0)return false;if(t<t1)t1=t;}return true;};
 return clip(-dx,x1-rect.left)&&clip(dx,rect.right-x1)&&clip(-dy,y1-rect.top)&&clip(dy,rect.bottom-y1)&&t0<=t1;
}
function updateSnowballPhysics(now){
 requestAnimationFrame(updateSnowballPhysics);
 const dt=Math.min(.04,Math.max(0,(now-snowballPhysicsTime)/1000));snowballPhysicsTime=now;
 if(dodgeStreak&&Date.now()-lastDodgeAt>3200){dodgeStreak=0;renderDodgeHud();}
 if(!snowballProjectiles.length)return;
 const gravity=440,w=stage.clientWidth,h=stage.clientHeight,radius=7;
 const sr=stage.getBoundingClientRect(),pr=frame.getBoundingClientRect();
 // Use the penguin sprite itself, not the much larger wrapper containing its WPM label and mood.
 const spriteSize=153;
 const cx=pr.left-sr.left+pr.width*.5,cy=pr.top-sr.top+pr.height*.5;
 const obstacle={left:cx-spriteSize*.5+spriteSize*.16-radius,right:cx-spriteSize*.5+spriteSize*.84+radius,top:cy-spriteSize*.5+spriteSize*.12-radius,bottom:cy-spriteSize*.5+spriteSize*.91+radius};
 for(const p of snowballProjectiles){
  if(p.dead)continue;
  const oldX=p.x,oldY=p.y;
  p.age+=dt;p.vy+=gravity*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
  if(p.owner==='player'&&!p.defenceAttempted&&projectileThreatTime(p)!==null)attemptDefence(p);
  if(p.owner==='player'&&spinning&&Math.hypot(p.x-(obstacle.left+obstacle.right)/2,p.y-(obstacle.top+obstacle.bottom)/2)<76){p.dead=true;p.el.remove();snowballImpact(p.x,p.y);continue;}
  if(p.owner==='penguin'&&cursorPoint&&!p.dodgeAwarded){
   const distance=Math.hypot(p.x-cursorPoint.x,p.y-cursorPoint.y),previousClosest=p.closestCursorDistance;
   p.closestCursorDistance=Math.min(previousClosest,distance);
   if(p.age>.12&&distance>previousClosest+1.2&&previousClosest>=19&&previousClosest<=43){p.dodgeAwarded=true;awardDodge();}
  }
  p.rotation+=Math.hypot(p.vx,p.vy)*dt/7;
  p.el.style.left=p.x+'px';p.el.style.top=p.y+'px';
  p.el.style.transform='translate(-50%,-50%) rotate('+p.rotation+'deg)';
  // Swept collision avoids fast snowballs tunnelling through the penguin between animation frames.
  const hitsBuddy=p.owner==='player'&&p.age>p.ignoreBuddyUntil&&segmentHitsRect(oldX,oldY,p.x,p.y,obstacle);
  const cursorRect=cursorPoint?{left:cursorPoint.x-15,right:cursorPoint.x+15,top:cursorPoint.y-15,bottom:cursorPoint.y+15}:null;
  const hitsCursor=p.owner==='penguin'&&cursorRect&&segmentHitsRect(oldX,oldY,p.x,p.y,cursorRect);
  const hitsEdge=p.x<=radius||p.y<=radius||p.x>=w-radius||p.y>=h-radius;
  if(hitsCursor&&dodgeStreak>0){
   // A direct hit breaks the current dodge combo, but earned coins remain banked.
   dodgeStreak=0;lastDodgeAt=0;renderDodgeHud();
  }
  if(hitsBuddy||hitsCursor||hitsEdge){p.dead=true;p.el.remove();snowballImpact(Math.max(4,Math.min(w-4,p.x)),Math.max(4,Math.min(h-4,p.y)));}
 }
 // TODO(native macOS): test projectile paths against other visible NSWindow frames; the browser preview cannot inspect desktop windows.
 // Snowballs collide with one another, so both sides of the fight can land a hit.
 for(let i=0;i<snowballProjectiles.length;i++){
  const a=snowballProjectiles[i];if(a.dead)continue;
  for(let j=i+1;j<snowballProjectiles.length;j++){
   const b=snowballProjectiles[j];if(b.dead)continue;
   if(a.volleyId!==null&&a.volleyId===b.volleyId)continue;
   if(Math.hypot(a.x-b.x,a.y-b.y)<=radius*2){
    a.dead=b.dead=true;a.el.remove();b.el.remove();
    snowballImpact((a.x+b.x)/2,(a.y+b.y)/2);break;
   }
  }
 }
 for(let i=snowballProjectiles.length-1;i>=0;i--)if(snowballProjectiles[i].dead)snowballProjectiles.splice(i,1);
}
requestAnimationFrame(updateSnowballPhysics);
// During a fight, the arena captures throws. The penguin itself remains clickable for its stats menu.
// Drag to aim; a quick click throws directly toward the penguin.
stage.addEventListener('pointerdown',e=>{
 if(e.button!==0||e.target.closest('#buddy,.stats-window,button,input,select,textarea'))return;
 const r=stage.getBoundingClientRect(),origin={x:e.clientX-r.left,y:e.clientY-r.top};
 snowballGesture={pointerId:e.pointerId,origin};
 heldSnowball=document.createElement('div');heldSnowball.className='snowball-projectile snowball-held';stage.appendChild(heldSnowball);
 heldSnowball.style.left=origin.x+'px';heldSnowball.style.top=origin.y+'px';
 stage.setPointerCapture(e.pointerId);stage.classList.add('snowball-aiming');e.preventDefault();
});
stage.addEventListener('pointermove',e=>{
 if(!snowballGesture||snowballGesture.pointerId!==e.pointerId)return;
 const r=stage.getBoundingClientRect();heldSnowball.style.left=(e.clientX-r.left)+'px';heldSnowball.style.top=(e.clientY-r.top)+'px';
});
function finishSnowballGesture(e){
 if(!snowballGesture||snowballGesture.pointerId!==e.pointerId)return;
 const r=stage.getBoundingClientRect(),end={x:e.clientX-r.left,y:e.clientY-r.top};
 const origin=snowballGesture.origin,dx=end.x-origin.x,dy=end.y-origin.y,length=Math.hypot(dx,dy);
 snowballGesture=null;if(heldSnowball){heldSnowball.remove();heldSnowball=null;}
 stage.classList.remove('snowball-aiming');
 if(length<14){
  if(snowballFightActive){const target=penguinLaunchOrigin(),tx=target.x-origin.x,ty=target.y-origin.y,mag=Math.max(1,Math.hypot(tx,ty)),speed=1050;launchSnowball(origin,{x:tx/mag*speed,y:ty/mag*speed},true);}
  return;
 }
 const speed=Math.min(2100,1250+length*1.6);
 launchSnowball(origin,{x:dx/length*speed,y:dy/length*speed},true);
}
stage.addEventListener('pointerup',finishSnowballGesture);
stage.addEventListener('pointercancel',e=>{if(snowballGesture){snowballGesture=null;if(heldSnowball)heldSnowball.remove();heldSnowball=null;stage.classList.remove('snowball-aiming');}});
function projectileThreatTime(p){
 const sr=stage.getBoundingClientRect(),pr=frame.getBoundingClientRect();
 const rect={left:pr.left-sr.left+pr.width*.16-9,right:pr.left-sr.left+pr.width*.84+9,top:pr.top-sr.top+pr.height*.12-9,bottom:pr.top-sr.top+pr.height*.91+9};
 const gravity=440;
 for(let t=.035;t<=1.65;t+=.035){
  const x=p.x+p.vx*t,y=p.y+p.vy*t+.5*gravity*t*t;
  if(x<0||y<0||x>stage.clientWidth||y>stage.clientHeight)break;
  if(x>=rect.left&&x<=rect.right&&y>=rect.top&&y<=rect.bottom)return t;
 }
 return null;
}
function getAimbotTarget(){
 const threats=snowballProjectiles.filter(p=>!p.dead&&p.owner==='player').map(p=>({p,time:projectileThreatTime(p)})).filter(x=>x.time!==null);
 if(!threats.length)return null;
 threats.sort((a,b)=>a.time-b.time);
 return threats[0].p;
}
/* Snowball arena controls. */
function setSnowballFightActive(active){
 snowballFightActive=active;document.documentElement.classList.toggle('snowball-fight-active',active);
 $('fightToggle').textContent=active?'End snowball fight':'Start snowball fight';
 $('fightStatusTitle').textContent=active?'Snowball fight underway':'Peace and quiet';
 $('fightStatusCopy').textContent=active?'Drag to aim and throw; quick-click the arena to throw at the penguin. Click the penguin for its stats. Press Escape to end the fight.':'No fight is active. Annoyance can still provoke a throw.';
 $('fightStatusDot').classList.toggle('active',active);
 if(active){wakeBuddy();lastSnowballAt=0;setMood('annoyed');closeStats();startBossFight();}else stopBossFight();

}
$('fightToggle').addEventListener('click',()=>setSnowballFightActive(!snowballFightActive));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&snowballFightActive){e.preventDefault();setSnowballFightActive(false);}});



let snowballLoopAt=performance.now();
function snowballBehaviour(now){
 requestAnimationFrame(snowballBehaviour);


 const dt=Math.min(1.5,(now-snowballLoopAt)/1000);snowballLoopAt=now;
 const enabled=snowballFightActive?!document.hidden:(appState.settings.autoBehaviour&&!appState.settings.quietMode&&!appState.settings.reducedMotion&&!document.hidden&&$('statsOverlay').hidden&&!sleeping&&!diving&&!dancing&&readingState==='stowed');
 updateDodgeHudVisibility();
 if(!enabled){hoverAnnoyance=Math.max(0,hoverAnnoyance-dt*.45);return;}
 if(cursorPoint){const b=buddy.getBoundingClientRect(),r=stage.getBoundingClientRect(),px=b.left-r.left+b.width/2,py=b.top-r.top+b.height/2,distance=Math.hypot(cursorPoint.x-px,cursorPoint.y-py);
  if(distance<105){hoverAnnoyance=Math.min(4,hoverAnnoyance+dt);if(hoverAnnoyance>=3){addSnowballAnger(24000);hoverAnnoyance=0;}}else hoverAnnoyance=Math.max(0,hoverAnnoyance-dt*.7);}
 const angry=Date.now()<snowballAngerUntil;if(angry&&!snowballWasAngry)setMood('annoyed');snowballWasAngry=angry;
 if(snowballFightActive){updateBossDirector(Date.now());}
 else if(angry&&Date.now()-lastSnowballAt>=snowballFireInterval()){
  lastSnowballAt=Date.now();throwSnowballAt(cursorPoint||{x:stage.clientWidth*.82,y:stage.clientHeight*.48},false);
 }else if(!angry&&!sleeping&&$('mood').textContent==='annoyed')setMood('content');
}
requestAnimationFrame(snowballBehaviour);

/* Spotify: browser-only OAuth Authorization Code + PKCE. No client secret is stored. */
const SPOTIFY_TOKEN_KEY='typingBuddySpotifyTokensV1';
const SPOTIFY_CLIENT_KEY='typingBuddySpotifyClientIdV1';
const SPOTIFY_SCOPES=['user-read-currently-playing','user-read-playback-state','user-modify-playback-state'];
let spotifyTokens=null,spotifyPollTimer=0,spotifyLastTrackKey='',spotifyRefreshPromise=null;
try{spotifyTokens=JSON.parse(localStorage.getItem(SPOTIFY_TOKEN_KEY)||'null');}catch{spotifyTokens=null;}
const spotifyClientId=()=>localStorage.getItem(SPOTIFY_CLIENT_KEY)||'';
const spotifyRedirectUri=()=>window.location.origin+window.location.pathname;
const spotifySetStatus=(message,isError=false)=>{const el=$('spotifySetupStatus');if(el){el.textContent=message;el.classList.toggle('error',isError);}};
function spotifyPersistTokens(tokens){spotifyTokens=tokens;localStorage.setItem(SPOTIFY_TOKEN_KEY,JSON.stringify(tokens));}
function spotifyClearTokens(){spotifyTokens=null;localStorage.removeItem(SPOTIFY_TOKEN_KEY);clearInterval(spotifyPollTimer);spotifyPollTimer=0;spotifyLastTrackKey='';renderSpotifyDisconnected();spotifySetStatus('Disconnected from Spotify.');}
function spotifyRandomString(length=64){const bytes=crypto.getRandomValues(new Uint8Array(length));return Array.from(bytes,b=>('0'+(b%36).toString(36)).slice(-1)).join('')+Array.from(crypto.getRandomValues(new Uint8Array(24)),b=>('0'+(b%36).toString(36)).slice(-1)).join('');}
async function spotifyChallenge(verifier){const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));return btoa(String.fromCharCode(...new Uint8Array(digest))).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');}
async function spotifyConnect(){
 const clientId=spotifyClientId().trim();if(!clientId){spotifySetStatus('Paste your Spotify Client ID first.',true);return;}
 if(!window.isSecureContext){spotifySetStatus('Spotify sign-in requires a secure HTTPS page.',true);return;}
 const verifier=spotifyRandomString(64),challenge=await spotifyChallenge(verifier),state=spotifyRandomString(32);
 sessionStorage.setItem('typingBuddySpotifyVerifier',verifier);sessionStorage.setItem('typingBuddySpotifyState',state);
 const params=new URLSearchParams({client_id:clientId,response_type:'code',redirect_uri:spotifyRedirectUri(),scope:SPOTIFY_SCOPES.join(' '),code_challenge_method:'S256',code_challenge:challenge,state});
 window.location.assign('https://accounts.spotify.com/authorize?'+params.toString());
}
async function spotifyExchangeCode(code){
 const verifier=sessionStorage.getItem('typingBuddySpotifyVerifier'),state=sessionStorage.getItem('typingBuddySpotifyState'),params=new URLSearchParams(window.location.search);
 if(!verifier||!state||params.get('state')!==state)throw new Error('Spotify sign-in could not be verified. Please connect again.');
 const body=new URLSearchParams({client_id:spotifyClientId(),grant_type:'authorization_code',code,redirect_uri:spotifyRedirectUri(),code_verifier:verifier});
 const response=await fetch('https://accounts.spotify.com/api/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body});
 const data=await response.json();if(!response.ok)throw new Error(data.error_description||data.error||'Spotify token exchange failed.');
 spotifyPersistTokens({accessToken:data.access_token,refreshToken:data.refresh_token,expiresAt:Date.now()+data.expires_in*1000});
 sessionStorage.removeItem('typingBuddySpotifyVerifier');sessionStorage.removeItem('typingBuddySpotifyState');
 history.replaceState({},document.title,spotifyRedirectUri());
}
async function spotifyRefreshAccessToken(){
 if(spotifyRefreshPromise)return spotifyRefreshPromise;
 if(!spotifyTokens?.refreshToken)throw new Error('Spotify session expired. Please connect again.');
 spotifyRefreshPromise=(async()=>{
  const body=new URLSearchParams({client_id:spotifyClientId(),grant_type:'refresh_token',refresh_token:spotifyTokens.refreshToken});
  const response=await fetch('https://accounts.spotify.com/api/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body});
  const data=await response.json();if(!response.ok)throw new Error(data.error_description||'Spotify session expired. Please connect again.');
  spotifyPersistTokens({accessToken:data.access_token,refreshToken:data.refresh_token||spotifyTokens.refreshToken,expiresAt:Date.now()+data.expires_in*1000});
  return spotifyTokens.accessToken;
 })().finally(()=>{spotifyRefreshPromise=null;});
 return spotifyRefreshPromise;
}
async function spotifyAccessToken(){if(!spotifyTokens?.accessToken)throw new Error('Connect Spotify in Settings first.');if(Date.now()>spotifyTokens.expiresAt-60000)return spotifyRefreshAccessToken();return spotifyTokens.accessToken;}
async function spotifyApi(path,options={}){
 let token=await spotifyAccessToken(),response=await fetch('https://api.spotify.com/v1'+path,{...options,headers:{Authorization:'Bearer '+token,...(options.headers||{})}});
 if(response.status===401){token=await spotifyRefreshAccessToken();response=await fetch('https://api.spotify.com/v1'+path,{...options,headers:{Authorization:'Bearer '+token,...(options.headers||{})}});}
 if(response.status===204)return null;
 if(!response.ok){let detail='Spotify request failed ('+response.status+').';try{const data=await response.json();detail=data.error?.message||detail;}catch{}if(response.status===403)detail='Spotify declined this control. Playback controls may require Premium or an active Spotify device.';if(response.status===429)detail='Spotify is rate-limiting requests. Retrying shortly.';throw new Error(detail);}
 return response.json();
}
function renderSpotifyDisconnected(){
 $('spotifyDot').classList.remove('active');$('spotifyTrackName').textContent="Spotify isn't connected";$('spotifyArtistName').textContent='Connect an account in Settings to see what’s playing.';$('spotifyPlaybackStatus').textContent='Optional · stays out of the way';$('spotifyArtwork').hidden=true;$('spotifyArtwork').removeAttribute('src');$('spotifyArtPlaceholder').hidden=false;$('spotifyPlayPause').disabled=$('spotifyPrevious').disabled=$('spotifyNext').disabled=true;$('spotifyPlayPause').textContent='▶';$('spotifyOpen').href='https://open.spotify.com/';$('spotifyFootnote').textContent='Track details appear here when Spotify is playing.';$('spotifyDisconnect').hidden=true;
}
function renderSpotifyTrack(data){
 const item=data?.item;if(!data||!item){$('spotifyDot').classList.remove('active');$('spotifyTrackName').textContent='Nothing playing right now';$('spotifyArtistName').textContent='Start something in Spotify and it will appear here.';$('spotifyPlaybackStatus').textContent='Spotify connected';$('spotifyArtwork').hidden=true;$('spotifyArtPlaceholder').hidden=false;$('spotifyPlayPause').disabled=$('spotifyPrevious').disabled=$('spotifyNext').disabled=true;$('spotifyDisconnect').hidden=false;return;}
 const artists=(item.artists||[]).map(a=>a.name).join(', ')||item.show?.name||'Unknown artist',key=item.uri||item.id||item.name;
 $('spotifyTrackName').textContent=item.name||'Unknown track';$('spotifyArtistName').textContent=artists;$('spotifyPlaybackStatus').textContent=data.is_playing?'Playing on Spotify':'Paused on Spotify';
 const art=item.album?.images?.[0]?.url||item.images?.[0]?.url;
 if(art){$('spotifyArtwork').src=art;$('spotifyArtwork').hidden=false;$('spotifyArtPlaceholder').hidden=true;}else{$('spotifyArtwork').hidden=true;$('spotifyArtPlaceholder').hidden=false;}
 $('spotifyDot').classList.toggle('active',!!data.is_playing);$('spotifyPlayPause').disabled=$('spotifyPrevious').disabled=$('spotifyNext').disabled=false;$('spotifyPlayPause').textContent=data.is_playing?'Ⅱ':'▶';$('spotifyPlayPause').setAttribute('aria-label',data.is_playing?'Pause playback':'Resume playback');$('spotifyOpen').href=item.external_urls?.spotify||'https://open.spotify.com/';$('spotifyDisconnect').hidden=false;$('spotifyFootnote').textContent='Playback controls act on your active Spotify device.';
 if(key!==spotifyLastTrackKey){spotifyLastTrackKey=key;}
}
async function spotifyRefreshNowPlaying(){
 if(!spotifyTokens)return;
 try{const data=await spotifyApi('/me/player/currently-playing');renderSpotifyTrack(data);spotifySetStatus('Spotify connected. Your account stays linked until you disconnect.');}
 catch(error){spotifySetStatus(error.message,true);if(/expired|connect again/i.test(error.message))spotifyClearTokens();}
}
async function spotifyPlaybackAction(action){
 const routes={play:'/me/player/play',pause:'/me/player/pause',next:'/me/player/next',previous:'/me/player/previous'};
 try{await spotifyApi(routes[action],{method:'PUT'});setTimeout(spotifyRefreshNowPlaying,650);}
 catch(error){spotifySetStatus(error.message,true);}
}
function spotifyStartPolling(){clearInterval(spotifyPollTimer);if(!spotifyTokens)return;spotifyRefreshNowPlaying();spotifyPollTimer=setInterval(spotifyRefreshNowPlaying,12000);}
async function spotifyHandleCallback(){
 const params=new URLSearchParams(window.location.search),code=params.get('code'),error=params.get('error');
 if(error){history.replaceState({},document.title,spotifyRedirectUri());spotifySetStatus('Spotify connection was cancelled.',true);return;}
 if(code){try{await spotifyExchangeCode(code);spotifySetStatus('Spotify connected.');}catch(e){spotifySetStatus(e.message,true);history.replaceState({},document.title,spotifyRedirectUri());}}
}
$('spotifyRedirectUri').textContent=spotifyRedirectUri();
$('spotifyClientId').value=spotifyClientId();
$('spotifyConnect').addEventListener('click',()=>{localStorage.setItem(SPOTIFY_CLIENT_KEY,$('spotifyClientId').value.trim());spotifyConnect().catch(e=>spotifySetStatus(e.message,true));});
$('spotifyClientId').addEventListener('change',()=>localStorage.setItem(SPOTIFY_CLIENT_KEY,$('spotifyClientId').value.trim()));
$('spotifyDisconnect').addEventListener('click',spotifyClearTokens);
$('spotifyPrevious').addEventListener('click',()=>spotifyPlaybackAction('previous'));
$('spotifyPlayPause').addEventListener('click',()=>spotifyPlaybackAction($('spotifyPlayPause').textContent.trim()==='Ⅱ'?'pause':'play'));
$('spotifyNext').addEventListener('click',()=>spotifyPlaybackAction('next'));
renderSpotifyDisconnected();
(async()=>{await spotifyHandleCallback();if(spotifyTokens){$('spotifyDisconnect').hidden=false;spotifyStartPolling();}})();
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&spotifyTokens)spotifyRefreshNowPlaying();});


