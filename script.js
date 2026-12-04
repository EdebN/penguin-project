const $=id=>document.getElementById(id);
const buddy=$('buddy'), penguin=$('penguin'), frame=$('penguinFrame'), stage=$('stage');
const ctx=penguin.getContext('2d',{alpha:true});
const source=new Image();
source.src='./assets/penguin.png';
const W=51,H=51;
let artReady=false,sleeping=false;
let gaze={x:0,y:0},blinkUntil=0,nextBlink=performance.now()+2400;
let waveStart=0,waveUntil=0,moodTimer=0,lastInput=0;
let pixels=null;

// Hand-authored coordinates in the original 51×51 sprite.
// The pupil positions are offsets from the eye's fixed centre.
const EYE={x:26,y:10};
const GAZE={
  c:[0,0], l:[-1,0], r:[1,0], u:[0,-1], d:[0,1],
  ul:[-1,-1], ur:[1,-1], dl:[-1,1], dr:[1,1]
};
// Each blink pose is a small pixel mask. Empty pixels are transparent.
const BLINK_FRAMES=[
  {at:0, pixels:[[0,0,'#17191a'],[1,0,'#17191a'],[0,1,'#17191a'],[1,1,'#17191a']]},
  {at:55,pixels:[[0,1,'#51483e'],[1,1,'#51483e']]},
  {at:105,pixels:[[0,1,'#51483e'],[1,1,'#51483e']]},
  {at:155,pixels:[[0,0,'#17191a'],[1,0,'#17191a'],[0,1,'#17191a'],[1,1,'#17191a']]}
];
// Four deliberately drawn wing silhouettes, in local pixel coordinates.
// These are filled from sampled colours in the original art, not rotated crops.
const WING_FRAMES=[
  [[0,0],[1,0],[2,1],[3,2],[3,4],[2,6],[1,7],[0,6],[-1,4],[-1,2]],
  [[0,-2],[1,-2],[2,-1],[3,1],[3,3],[2,5],[1,6],[0,5],[-1,3],[-1,1]],
  [[0,-4],[1,-4],[2,-3],[3,-1],[3,1],[2,3],[1,4],[0,3],[-1,1],[-1,-1]],
  [[0,-2],[1,-2],[2,-1],[3,1],[3,3],[2,5],[1,6],[0,5],[-1,3],[-1,1]]
];
let blinkStarted=0,wingPose=-1,wingBody=null,wingFill=null,wingShade=null;
function sample(x,y){const i=(y*W+x)*4;return [pixels[i],pixels[i+1],pixels[i+2],pixels[i+3]];}
function rgb(c){return 'rgb('+c[0]+','+c[1]+','+c[2]+')';}
function pixel(x,y,color){ctx.fillStyle=color;ctx.fillRect(x,y,1,1);}
function buildPalette(){
  // Fixed sample points are part of the authored sprite map.
  wingBody=rgb(sample(34,29));
  wingFill=rgb(sample(40,29));
  wingShade=rgb(sample(42,32));
}
source.onload=()=>{
  const c=document.createElement('canvas');c.width=W;c.height=H;
  const q=c.getContext('2d',{willReadFrequently:true});q.drawImage(source,0,0);
  pixels=q.getImageData(0,0,W,H).data;
  artReady=true;buildPalette();frame.classList.add('has-art');
};
source.onerror=()=>{$('mood').textContent='penguin image could not load';};

function drawEye(now){
  const blinking=now<blinkUntil||sleeping;
  // Clear only the eye's 3×3 footprint using a face-colour pixel sampled beside it.
  const face=rgb(sample(EYE.x-2,EYE.y+2));
  for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++)pixel(EYE.x+x,EYE.y+y,face);
  if(blinking){
    const t=now-blinkStarted;
    const pose=BLINK_FRAMES.reduce((a,b)=>t>=b.at?b:a,BLINK_FRAMES[0]);
    for(const [x,y,color] of pose.pixels)pixel(EYE.x+x,EYE.y+y,color);
    return;
  }
  const dx=Math.max(-1,Math.min(1,gaze.x)),dy=Math.max(-1,Math.min(1,gaze.y));
  pixel(EYE.x+dx,EYE.y+dy,'#17191a');
  pixel(EYE.x+dx+1,EYE.y+dy,'#17191a');
}
function drawWing(now){
  if(now>=waveUntil)return;
  const elapsed=now-waveStart;
  const sequence=[0,1,2,1,0,1,2,1,0];
  const index=Math.min(sequence.length-1,Math.floor(elapsed/115));
  const pose=WING_FRAMES[sequence[index]];
  // Repaint the small wing root with the sampled body tone, then draw a new
  // hand-authored silhouette. No crop, transform, rotation, or CSS animation.
  for(let y=25;y<=36;y++)for(let x=36;x<=44;x++)pixel(x,y,wingBody);
  const ox=39,oy=29;
  for(const [x,y] of pose)pixel(ox+x,oy+y,wingFill);
  // A short dark contour gives the flipper a clean pixel edge.
  const edge=pose.filter(([x,y])=>x>=2||y>=5);
  for(const [x,y] of edge)pixel(ox+x+1,oy+y,wingShade);
}
function render(now){
  requestAnimationFrame(render);
  if(!artReady)return;
  if(now>nextBlink&&now>blinkUntil){blinkStarted=now;blinkUntil=now+205;nextBlink=now+2600+Math.random()*2500;}
  ctx.clearRect(0,0,W,H);
  ctx.imageSmoothingEnabled=false;
  ctx.drawImage(source,0,0,W,H);
  drawEye(now);
  drawWing(now);
}
requestAnimationFrame(render);

$('scale').addEventListener('input',e=>{$('scaleValue').value=e.target.value+'%';buddy.style.setProperty('--buddy-scale',e.target.value/100);});
$('wpm').addEventListener('input',e=>{const n=e.target.value;$('wpmValue').value=n;$('wpmNumber').textContent=n;});
$('showWpm').addEventListener('change',e=>$('wpmCard').hidden=!e.target.checked);
function react(label){$('mood').textContent=label;clearTimeout(moodTimer);moodTimer=setTimeout(()=>{if(!sleeping)$('mood').textContent='quietly keeping you company';},1800);}
function wave(){sleeping=false;waveStart=performance.now();waveUntil=waveStart+9*115;react('hello there');}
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
  const r=frame.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
  const dx=(e.clientX-cx)/Math.max(1,r.width/2),dy=(e.clientY-cy)/Math.max(1,r.height/2);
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
