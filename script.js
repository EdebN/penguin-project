const $=id=>document.getElementById(id);
const buddy=$('buddy'), penguin=$('penguin'), frame=$('penguinFrame');
penguin.addEventListener('load',()=>{frame.classList.add('has-art');$('missingArt').hidden=true;});
penguin.addEventListener('error',()=>{frame.classList.remove('has-art');$('missingArt').hidden=false;});
$('scale').addEventListener('input',e=>{$('scaleValue').value=e.target.value+'%';frame.style.setProperty('--unused','');buddy.style.setProperty('--buddy-scale',e.target.value/100);});
$('wpm').addEventListener('input',e=>{const n=e.target.value;$('wpmValue').value=n;$('wpmNumber').textContent=n;});
$('showWpm').addEventListener('change',e=>$('wpmCard').hidden=!e.target.checked);
$('idle').addEventListener('change',e=>buddy.classList.toggle('idle',e.target.checked));
$('cursor').addEventListener('change',e=>{buddy.dataset.cursor=e.target.checked?'on':'off';});
buddy.classList.add('idle');
function react(label,cls='reaction'){buddy.classList.remove('reaction','sleeping');void buddy.offsetWidth;buddy.classList.add(cls);$('mood').textContent=label;setTimeout(()=>buddy.classList.remove(cls),1300);}
document.querySelectorAll('[data-action]').forEach(btn=>btn.addEventListener('click',()=>{const a=btn.dataset.action;if(a==='wave')react('hello there');if(a==='happy')react('having a good day');if(a==='sleep'){buddy.classList.add('sleeping');$('mood').textContent='zzz…';}if(a==='reset'){buddy.classList.remove('sleeping','reaction');$('mood').textContent='quietly keeping you company';}}));
buddy.addEventListener('click',e=>{if(!buddy.classList.contains('dragging'))react('you found the penguin');});
const stage=$('stage');let dragging=false,offsetX=0,offsetY=0;
buddy.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;dragging=true;buddy.classList.add('dragging');const r=buddy.getBoundingClientRect();offsetX=e.clientX-r.left-r.width/2;offsetY=e.clientY-r.top-r.height/2;buddy.setPointerCapture(e.pointerId);});
buddy.addEventListener('pointermove',e=>{if(!dragging)return;const r=stage.getBoundingClientRect();const x=e.clientX-r.left-offsetX,y=e.clientY-r.top-offsetY;buddy.style.left=x+'px';buddy.style.top=y+'px';buddy.style.transform='translate(-50%,-50%)';});
buddy.addEventListener('pointerup',()=>{dragging=false;buddy.classList.remove('dragging');});
$('cursor').addEventListener('change',e=>{if(e.target.checked)stage.addEventListener('pointermove',lookAt);else stage.removeEventListener('pointermove',lookAt);});
function lookAt(e){const r=buddy.getBoundingClientRect();const dx=e.clientX-(r.left+r.width/2);$('mood').textContent=Math.abs(dx)<55?'keeping an eye on you':dx<0?'looking left':'looking right';}
const area=$('typingArea');let start=0,chars=0,lastInput=0;
area.addEventListener('input',()=>{const now=Date.now();if(!start)start=now;chars=area.value.length;lastInput=now;$('typedChars').textContent=chars;const elapsed=Math.max((now-start)/60000,1/60);const wpm=Math.round((chars/5)/elapsed);$('liveWpm').textContent=wpm;$('wpmNumber').textContent=wpm;$('wpm').value=Math.min(160,wpm);$('wpmValue').value=Math.min(160,wpm);react('typing away…');});
setInterval(()=>{if(!lastInput)return;if(Date.now()-lastInput>2500){$('liveWpm').textContent='0';$('wpmNumber').textContent='0';$('mood').textContent='quietly waiting';}},500);
$('clearText').addEventListener('click',()=>{area.value='';start=0;chars=0;lastInput=0;$('typedChars').textContent='0';$('liveWpm').textContent='0';$('wpmNumber').textContent='0';});