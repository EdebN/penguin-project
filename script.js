const $=id=>document.getElementById(id);
const buddy=$('buddy'), penguin=$('penguin'), frame=$('penguinFrame'), stage=$('stage');
const ctx=penguin.getContext('2d',{alpha:true});
ctx.imageSmoothingEnabled=false;
const source=new Image();
source.src='./assets/penguin.png';
const W=51,H=51;
let artReady=false, sleeping=false;
const eye={x:25,y:4};
let eyePatch='#d8c9b1';
let cursorEnabled=true, gaze={x:0,y:0};
let blinkUntil=0,nextBlink=performance.now()+2200;
let waveStart=0,waveUntil=0,moodTimer=0,lastInput=0;
const waveFrames=[-.10,-.25,-.42,-.25,-.08,.12,-.08,-.25];
source.onload=()=>{artReady=true;const probe=document.createElement('canvas');probe.width=W;probe.height=H;const pctx=probe.getContext('2d');pctx.drawImage(source,0,0);const p=pctx.getImageData(0,0,W,H).data;const i=((eye.y+2)*W+(eye.x-1))*4;eyePatch=`rgb(${p[i]},${p[i+1]},${p[i+2]})`;frame.classList.add('has-art');};
source.onerror=()=>{$('mood').textContent='penguin image could not load';};
function pixelRect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),w,h);}
function drawEye(now){
  const blink=now<blinkUntil||sleeping;
  // Clear only the eye socket using a sampled face pixel, leaving the beak untouched.
  ctx.fillStyle=eyePatch;
  ctx.fillRect(eye.x-1,eye.y-1,4,3);
  if(blink){
    // A short, warm dark eyelid, one pixel high. No oversized black bar.
    ctx.fillStyle='#51483e';
    ctx.fillRect(eye.x,eye.y,2,1);
    return;
  }
  // Two-pixel pupil moves inside the eye socket in crisp one-pixel steps.
  ctx.fillStyle='#292725';
  ctx.fillRect(eye.x+gaze.x,eye.y+gaze.y,2,1);
}
function drawWave(now){
  if(now>=waveUntil)return;
  const frameIndex=Math.min(waveFrames.length-1,Math.floor((now-waveStart)/105));
  const angle=waveFrames[frameIndex];
  // The raised wing is a clipped frame cut from the original sprite, not a replacement drawing.
  ctx.save();
  ctx.translate(38,29);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(-4,-5);ctx.lineTo(3,-5);ctx.lineTo(6,1);ctx.lineTo(3,8);ctx.lineTo(-3,6);ctx.closePath();ctx.clip();
  ctx.drawImage(source,34,21,12,17,-6,-8,12,17);
  ctx.restore();
}
function render(now){
  requestAnimationFrame(render);
  if(!artReady)return;
  if(now>nextBlink&&now>blinkUntil){blinkUntil=now+115;nextBlink=now+2600+Math.random()*2600;}
  ctx.clearRect(0,0,W,H);
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(source,0,0,W,H);
  drawEye(now);
  drawWave(now);
}
requestAnimationFrame(render);
$('scale').addEventListener('input',e=>{$('scaleValue').value=e.target.value+'%';buddy.style.setProperty('--buddy-scale',e.target.value/100);});
$('wpm').addEventListener('input',e=>{const n=e.target.value;$('wpmValue').value=n;$('wpmNumber').textContent=n;});
$('showWpm').addEventListener('change',e=>$('wpmCard').hidden=!e.target.checked);
function react(label){$('mood').textContent=label;clearTimeout(moodTimer);moodTimer=setTimeout(()=>{if(!sleeping)$('mood').textContent='quietly keeping you company';},1800);}
function wave(){sleeping=false;waveStart=performance.now();waveUntil=waveStart+waveFrames.length*105;react('hello there');}
document.querySelectorAll('[data-action]').forEach(btn=>btn.addEventListener('click',()=>{
 const a=btn.dataset.action;
 if(a==='wave')wave();
 if(a==='happy'){wave();react('having a good day');}
 if(a==='sleep'){sleeping=true;$('mood').textContent='zzz…';}
 if(a==='reset'){sleeping=false;waveUntil=0;react('quietly keeping you company');}
}));
buddy.addEventListener('click',()=>{if(!buddy.classList.contains('dragging'))wave();});
let dragging=false,offsetX=0,offsetY=0;
buddy.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;dragging=true;buddy.classList.add('dragging');const r=buddy.getBoundingClientRect();offsetX=e.clientX-r.left-r.width/2;offsetY=e.clientY-r.top-r.height/2;buddy.setPointerCapture(e.pointerId);});
buddy.addEventListener('pointermove',e=>{if(!dragging)return;const r=stage.getBoundingClientRect();buddy.style.left=(e.clientX-r.left-offsetX)+'px';buddy.style.top=(e.clientY-r.top-offsetY)+'px';buddy.style.transform='translate(-50%,-50%)';});
buddy.addEventListener('pointerup',()=>{dragging=false;buddy.classList.remove('dragging');});
stage.addEventListener('pointermove',e=>{
  if(!cursorEnabled)return;
  const r=frame.getBoundingClientRect();
  const cx=r.left+r.width/2, cy=r.top+r.height/2;
  const dx=(e.clientX-cx)/Math.max(1,r.width/2);
  const dy=(e.clientY-cy)/Math.max(1,r.height/2);
  gaze={x:Math.abs(dx)<.10?0:dx<0?-1:1,y:Math.abs(dy)<.10?0:dy<0?-1:1};
});
stage.addEventListener('pointerleave',()=>{gaze={x:0,y:0};});
const area=$('typingArea');let start=0,chars=0;
area.addEventListener('input',()=>{
 const now=Date.now();if(!start)start=now;chars=area.value.length;lastInput=now;$('typedChars').textContent=chars;
 const elapsed=Math.max((now-start)/60000,1/60),wpm=Math.round((chars/5)/elapsed);
 $('liveWpm').textContent=wpm;$('wpmNumber').textContent=wpm;$('wpm').value=Math.min(160,wpm);$('wpmValue').value=Math.min(160,wpm);react('typing away…');
});
setInterval(()=>{if(!lastInput)return;if(Date.now()-lastInput>2500){$('liveWpm').textContent='0';$('wpmNumber').textContent='0';if(!sleeping)react('quietly waiting');}},500);
$('clearText').addEventListener('click',()=>{area.value='';start=0;chars=0;lastInput=0;$('typedChars').textContent='0';$('liveWpm').textContent='0';$('wpmNumber').textContent='0';});
