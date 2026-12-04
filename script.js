const $=id=>document.getElementById(id);
const buddy=$('buddy'), penguin=$('penguin'), frame=$('penguinFrame'), stage=$('stage');
const ctx=penguin.getContext('2d',{alpha:true});
ctx.imageSmoothingEnabled=false;
const source=new Image();
source.src='./assets/penguin.png';
const W=51,H=51;
let artReady=false, idleEnabled=true, cursorEnabled=false, sleeping=false;
let gaze={x:0,y:0}, targetGaze={x:0,y:0};
let eye=null, eyeColor='#eee8dc';
let blinkUntil=0,nextBlink=performance.now()+2200;
let waveStart=0,waveUntil=0,moodTimer=0,lastInput=0;
const idleFrames=[0,0,1,1,0,-1];
const waveFrames=[-.10,-.25,-.42,-.25,-.08,.12,-.08,-.25];
function detectEye(){
  const scan=document.createElement('canvas');scan.width=W;scan.height=H;
  const sc=scan.getContext('2d',{willReadFrequently:true});sc.drawImage(source,0,0,W,H);
  const pixels=sc.getImageData(0,0,W,H).data;
  let best=null,bestScore=-Infinity;
  for(let y=4;y<=17;y++)for(let x=12;x<=38;x++){
    const i=(y*W+x)*4,r=pixels[i],g=pixels[i+1],b=pixels[i+2],a=pixels[i+3];
    if(a<200||r>75||g>75||b>75)continue;
    let light=0;
    for(let yy=-2;yy<=2;yy++)for(let xx=-2;xx<=2;xx++){
      if(!xx&&!yy)continue;const j=((y+yy)*W+x+xx)*4;
      if(pixels[j+3]>200&&pixels[j]>145&&pixels[j+1]>135&&pixels[j+2]>115)light++;
    }
    const score=light-Math.abs(x-25)*.12-Math.abs(y-10)*.08;
    if(score>bestScore){bestScore=score;best={x,y};}
  }
  if(best&&bestScore>3){
    eye=best;
    const i=((Math.min(H-1,best.y+2))*W+Math.min(W-1,best.x-2))*4;
    eyeColor='rgb('+pixels[i]+','+pixels[i+1]+','+pixels[i+2]+')';
  }
}
source.onload=()=>{artReady=true;detectEye();frame.classList.add('has-art');};
source.onerror=()=>{$('mood').textContent='penguin image could not load';};
function pixelRect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),w,h);}
function drawEye(now){
  if(!eye)return;
  const x=eye.x,y=eye.y;
  const blink=now<blinkUntil||sleeping;
  // Repaint only the tiny eye patch, then draw its current pixel frame.
  pixelRect(x-2,y-2,5,5,eyeColor);
  if(blink){pixelRect(x-1,y,4,1,'#292622');return;}
  const gx=Math.round(gaze.x),gy=Math.round(gaze.y);
  pixelRect(x+gx,y+gy,2,2,'#17191a');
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
  gaze.x+=(targetGaze.x-gaze.x)*.24;gaze.y+=(targetGaze.y-gaze.y)*.24;
  if(now>nextBlink&&now>blinkUntil){blinkUntil=now+115;nextBlink=now+2600+Math.random()*2600;}
  const frameIndex=Math.floor(now/145)%idleFrames.length;
  const idleOffset=idleEnabled&&!sleeping?idleFrames[frameIndex]:0;
  ctx.clearRect(0,0,W,H);
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(source,0,idleOffset,W,H);
  drawEye(now);
  drawWave(now);
}
requestAnimationFrame(render);
$('scale').addEventListener('input',e=>{$('scaleValue').value=e.target.value+'%';buddy.style.setProperty('--buddy-scale',e.target.value/100);});
$('wpm').addEventListener('input',e=>{const n=e.target.value;$('wpmValue').value=n;$('wpmNumber').textContent=n;});
$('showWpm').addEventListener('change',e=>$('wpmCard').hidden=!e.target.checked);
$('idle').addEventListener('change',e=>{idleEnabled=e.target.checked;});
$('cursor').addEventListener('change',e=>{cursorEnabled=e.target.checked;if(!cursorEnabled)targetGaze={x:0,y:0};});
function react(label){$('mood').textContent=label;clearTimeout(moodTimer);moodTimer=setTimeout(()=>{if(!sleeping)$('mood').textContent='quietly keeping you company';},1800);}
function wave(){sleeping=false;waveStart=performance.now();waveUntil=waveStart+waveFrames.length*105;react('hello there');}
document.querySelectorAll('[data-action]').forEach(btn=>btn.addEventListener('click',()=>{
 const a=btn.dataset.action;
 if(a==='wave')wave();
 if(a==='happy'){wave();react('having a good day');}
 if(a==='sleep'){sleeping=true;$('mood').textContent='zzz…';}
 if(a==='reset'){sleeping=false;waveUntil=0;targetGaze={x:0,y:0};react('quietly keeping you company');}
}));
buddy.addEventListener('click',()=>{if(!buddy.classList.contains('dragging'))wave();});
let dragging=false,offsetX=0,offsetY=0;
buddy.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;dragging=true;buddy.classList.add('dragging');const r=buddy.getBoundingClientRect();offsetX=e.clientX-r.left-r.width/2;offsetY=e.clientY-r.top-r.height/2;buddy.setPointerCapture(e.pointerId);});
buddy.addEventListener('pointermove',e=>{if(!dragging)return;const r=stage.getBoundingClientRect();buddy.style.left=(e.clientX-r.left-offsetX)+'px';buddy.style.top=(e.clientY-r.top-offsetY)+'px';buddy.style.transform='translate(-50%,-50%)';});
buddy.addEventListener('pointerup',()=>{dragging=false;buddy.classList.remove('dragging');});
stage.addEventListener('pointermove',e=>{
 if(!cursorEnabled||!eye)return;
 const r=buddy.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2);
 targetGaze={x:Math.abs(dx)<10?0:dx<0?-1:1,y:Math.abs(dy)<10?0:dy<0?-1:1};
});
stage.addEventListener('pointerleave',()=>{targetGaze={x:0,y:0};});
const area=$('typingArea');let start=0,chars=0;
area.addEventListener('input',()=>{
 const now=Date.now();if(!start)start=now;chars=area.value.length;lastInput=now;$('typedChars').textContent=chars;
 const elapsed=Math.max((now-start)/60000,1/60),wpm=Math.round((chars/5)/elapsed);
 $('liveWpm').textContent=wpm;$('wpmNumber').textContent=wpm;$('wpm').value=Math.min(160,wpm);$('wpmValue').value=Math.min(160,wpm);react('typing away…');
});
setInterval(()=>{if(!lastInput)return;if(Date.now()-lastInput>2500){$('liveWpm').textContent='0';$('wpmNumber').textContent='0';if(!sleeping)react('quietly waiting');}},500);
$('clearText').addEventListener('click',()=>{area.value='';start=0;chars=0;lastInput=0;$('typedChars').textContent='0';$('liveWpm').textContent='0';$('wpmNumber').textContent='0';});
