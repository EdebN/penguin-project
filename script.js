const $=id=>document.getElementById(id);
const buddy=$('buddy'), frame=$('penguinFrame'), stage=$('stage');
const base=$('penguinBase'), waveImage=$('waveAnimation');
let sleeping=false, moodTimer=0,lastInput=0,waveTimer=0;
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
$('wpm').addEventListener('input',e=>{const n=e.target.value;$('wpmValue').value=n;$('wpmNumber').textContent=n;});
$('showWpm').addEventListener('change',e=>$('wpmCard').hidden=!e.target.checked);
function react(label){$('mood').textContent=label;clearTimeout(moodTimer);moodTimer=setTimeout(()=>{if(!sleeping)$('mood').textContent='quietly keeping you company';},1800);}
function wave(){sleeping=false;clearTimeout(waveTimer);frame.classList.add('is-waving');react('hello there');waveTimer=setTimeout(()=>frame.classList.remove('is-waving'),2600);}
document.querySelectorAll('[data-action]').forEach(btn=>btn.addEventListener('click',()=>{
 const a=btn.dataset.action;
 if(a==='wave')wave();
 if(a==='happy'){wave();react('having a good day');}
 if(a==='sleep'){sleeping=true;clearTimeout(waveTimer);frame.classList.remove('is-waving');$('mood').textContent='zzz…';}
 if(a==='reset'){sleeping=false;clearTimeout(waveTimer);frame.classList.remove('is-waving');react('quietly keeping you company');}
}));
const statsOverlay=$('statsOverlay');
function openStats(){
  const duration=start?Math.max(0,Math.floor((Date.now()-start)/1000)):0;
  $('dashCurrent').innerHTML=$('liveWpm').textContent+' <i>WPM</i>';
  $('dashAverage').innerHTML=(start?Math.round((chars/5)/(Math.max((Date.now()-start)/60000,1/60))):0)+' <i>WPM</i>';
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
area.addEventListener('input',()=>{
 const now=Date.now();if(!start)start=now;chars=area.value.length;lastInput=now;$('typedChars').textContent=chars;
 const elapsed=Math.max((now-start)/60000,1/60),wpm=Math.round((chars/5)/elapsed);
 $('liveWpm').textContent=wpm;$('wpmNumber').textContent=wpm;window.typingBuddyPeak=Math.max(window.typingBuddyPeak,wpm);if(!window.typingBuddySamples.length||now-(window.typingBuddyLastSample||0)>1000){window.typingBuddySamples.push(wpm);window.typingBuddySamples=window.typingBuddySamples.slice(-30);window.typingBuddyLastSample=now;}$('wpm').value=Math.min(160,wpm);$('wpmValue').value=Math.min(160,wpm);react('typing away…');
});
setInterval(()=>{if(!lastInput)return;if(Date.now()-lastInput>2500){$('liveWpm').textContent='0';$('wpmNumber').textContent='0';if(!sleeping)react('quietly waiting');}},500);
$('clearText').addEventListener('click',()=>{area.value='';start=0;chars=0;lastInput=0;$('typedChars').textContent='0';$('liveWpm').textContent='0';$('wpmNumber').textContent='0';});
