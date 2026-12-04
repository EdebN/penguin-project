const $=id=>document.getElementById(id);
const buddy=$('buddy'), frame=$('penguinFrame'), stage=$('stage');
const base=$('penguinBase'), waveImage=$('waveAnimation');
let sleeping=false, moodTimer=0,lastInput=0,waveTimer=0;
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
[...Object.values(gazeFrames),...blinkFrames,waveImage.src].forEach(preload);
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
function react(label){const m=label==='typing away…'?'focused':label==='hello there'||label==='having a good day'?'happy':label==='quietly waiting'?'sleepy':'content';setMood(m);clearTimeout(moodTimer);moodTimer=setTimeout(()=>{if(!sleeping)setMood(lastInput&&Date.now()-lastInput<2500?'focused':'content');},2200);}
function wakeBuddy(){sleeping=false;manuallySleeping=false;idleSince=Date.now();idleStage=0;buddy.classList.remove('sleeping');}
function wave(){wakeBuddy();clearTimeout(waveTimer);frame.classList.add('is-waving');react('hello there');waveTimer=setTimeout(()=>frame.classList.remove('is-waving'),2600);}
document.querySelectorAll('[data-action]').forEach(btn=>btn.addEventListener('click',()=>{
 const a=btn.dataset.action;
 if(a==='wave')wave();
 if(a==='happy'){wave();react('having a good day');}
 if(a==='sleep'){sleeping=true;manuallySleeping=true;buddy.classList.add('sleeping');clearTimeout(waveTimer);frame.classList.remove('is-waving');setMood('sleeping');}
 if(a==='reset'){wakeBuddy();clearTimeout(waveTimer);frame.classList.remove('is-waving');setMood('content');}
}));
const statsOverlay=$('statsOverlay');
function openStats(){
  const duration=start?Math.max(0,Math.floor((Date.now()-start)/1000)):0;
  $('dashCurrent').innerHTML=$('liveWpm').textContent+' <i>WPM</i>';
  $('dashPeak').innerHTML=(window.typingBuddyPeak||0)+' <i>WPM</i>';
  $('dashWords').textContent=Math.floor(chars/5);
  $('dashChars').textContent=chars;
  $('dashDuration').textContent=String(Math.floor(duration/60)).padStart(2,'0')+':'+String(duration%60).padStart(2,'0');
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
const catalog=[{id:'leaf',name:'Tiny leaf',icon:'✿',cost:20,desc:'A little botanical situation.'},{id:'crown',name:'Paper crown',icon:'♛',cost:45,desc:'Clearly in charge.'},{id:'star',name:'Orbiting star',icon:'✦',cost:35,desc:'A small celestial entourage.'},{id:'scarf',name:'Cozy scarf',icon:'〰',cost:55,desc:'For chilly spreadsheets.'},{id:'halo',name:'Golden halo',icon:'◌',cost:80,desc:'Suspiciously well behaved.'},{id:'flower',name:'Daisy',icon:'❀',cost:30,desc:'Spring, apparently.'},{id:'sparkle',name:'Sparkles',icon:'⁕',cost:65,desc:'Unreasonably sparkly.'}];
let economy={coins:0,lifetimeChars:0,lifetimeMeasuredChars:0,lifetimeActiveMs:0,owned:[],equipped:null,stockDate:'',stock:[]};try{economy={...economy,...JSON.parse(localStorage.getItem(KEY)||'{}')};}catch{} economy.lifetimeMeasuredChars=Number(economy.lifetimeMeasuredChars)||0;economy.lifetimeActiveMs=Number(economy.lifetimeActiveMs)||0;
function saveEconomy(){localStorage.setItem(KEY,JSON.stringify(economy));}
function lifetimeWpm(){return economy.lifetimeActiveMs>0?Math.round((economy.lifetimeMeasuredChars/5)/(economy.lifetimeActiveMs/60000)):0;}\nfunction refreshEconomy(){ $('coinBalance').textContent=economy.coins;$('storeCoins').textContent=economy.coins;const words=Math.floor(economy.lifetimeChars/5),progress=words%100;$('goalProgress').textContent=progress+' / 100 words';$('goalFill').style.width=progress+'%';const item=catalog.find(x=>x.id===economy.equipped);$('cosmetic').textContent=item?item.icon:'';$('wpmNumber').textContent=lifetimeWpm();$('dashAverage').innerHTML=lifetimeWpm()+' <i>WPM</i>'; }
function renderStore(){const today=new Date().toISOString().slice(0,10);if(economy.stockDate!==today||!economy.stock.length){const pool=catalog.slice();economy.stock=[];while(economy.stock.length<4&&pool.length)economy.stock.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0].id);economy.stockDate=today;saveEconomy();}refreshEconomy();$('storeItems').innerHTML=economy.stock.map(id=>{const item=catalog.find(x=>x.id===id),owned=economy.owned.includes(id),equipped=economy.equipped===id;return '<article class="store-item"><div class="item-art">'+item.icon+'</div><div class="item-info"><b>'+item.name+'</b><small>'+item.desc+'</small><span>✦ '+item.cost+'</span></div><button data-buy="'+id+'" '+(!owned&&economy.coins<item.cost?'disabled':'')+'>'+(equipped?'Equipped':owned?'Equip':'Buy')+'</button></article>';}).join('');$('storeItems').querySelectorAll('[data-buy]').forEach(button=>button.addEventListener('click',()=>{const item=catalog.find(x=>x.id===button.dataset.buy);if(economy.owned.includes(item.id))economy.equipped=economy.equipped===item.id?null:item.id;else if(economy.coins>=item.cost){economy.coins-=item.cost;economy.owned.push(item.id);economy.equipped=item.id;}saveEconomy();renderStore();}));}
function awardTyping(delta){const before=economy.lifetimeChars,oldWords=Math.floor(before/5);economy.lifetimeChars+=delta;const newWords=Math.floor(economy.lifetimeChars/5);const coins=Math.floor(economy.lifetimeChars/10)-Math.floor(before/10);economy.coins+=coins+(Math.floor(newWords/100)-Math.floor(oldWords/100))*25;if(coins>0||Math.floor(newWords/100)>Math.floor(oldWords/100)){saveEconomy();refreshEconomy();}}

area.addEventListener('input',()=>{
 const now=Date.now();if(!start)start=now;if(sleeping)wakeBuddy();idleSince=now;idleStage=0;setMood('focused');const previous=chars;chars=area.value.length;if(lastInput&&now-lastInput<=2500)economy.lifetimeActiveMs+=now-lastInput;if(chars>previous){const added=chars-previous;economy.lifetimeMeasuredChars+=added;awardTyping(added);}lastInput=now;saveEconomy();refreshEconomy();$('typedChars').textContent=chars;
 const elapsed=Math.max((now-start)/60000,1/60),wpm=Math.round((chars/5)/elapsed);
 $('liveWpm').textContent=wpm;window.typingBuddyPeak=Math.max(window.typingBuddyPeak,wpm);if(!window.typingBuddySamples.length||now-(window.typingBuddyLastSample||0)>1000){window.typingBuddySamples.push(wpm);window.typingBuddySamples=window.typingBuddySamples.slice(-30);window.typingBuddyLastSample=now;}$('wpm').value=Math.min(160,wpm);$('wpmValue').value=Math.min(160,wpm);react('typing away…');
});
setInterval(()=>{const idleFor=Date.now()-idleSince;if(idleFor>2500){$('liveWpm').textContent='0';}if(manuallySleeping)return;if(idleFor>=60000&&idleStage<2){sleeping=true;idleStage=2;buddy.classList.add('sleeping');frame.classList.remove('is-waving');setMood('sleeping');}else if(idleFor>=30000&&idleStage<1){idleStage=1;if(!sleeping)setMood('sleepy');}},1000);
$('clearText').addEventListener('click',()=>{area.value='';start=0;chars=0;lastInput=0;idleSince=Date.now();idleStage=0;$('typedChars').textContent='0';$('liveWpm').textContent='0';$('wpmNumber').textContent='0';});

const storeOverlay=$('storeOverlay');$('openStore').addEventListener('click',()=>{renderStore();storeOverlay.hidden=!storeOverlay.hidden;});refreshEconomy();
