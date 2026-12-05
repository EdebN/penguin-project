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
function awardTyping(delta){const before=economy.lifetimeChars,oldWords=Math.floor(before/5);economy.lifetimeChars+=delta;const coins=Math.floor(economy.lifetimeChars/10)-Math.floor(before/10);economy.coins+=coins;saveEconomy();refreshEconomy();rechargeIgloo(delta);}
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


/* Persistent Igloo excavation, furniture placement and upgrades. */
const IGLOO_KEY='typingBuddyIglooV1';
const iglooDefault={open:[77,78,89,90],damage:{},placed:{},inventory:[],energy:40,upgrades:{shovel:0,tank:0,recharge:0,efficiency:0}};
let iglooState;
try{iglooState={...iglooDefault,...JSON.parse(localStorage.getItem(IGLOO_KEY)||'{}')};}catch{iglooState={...iglooDefault};}
iglooState.open=Array.isArray(iglooState.open)?iglooState.open:iglooDefault.open.slice();
iglooState.damage=iglooState.damage&&typeof iglooState.damage==='object'?iglooState.damage:{};
iglooState.placed=iglooState.placed&&typeof iglooState.placed==='object'?iglooState.placed:{};
iglooState.inventory=Array.isArray(iglooState.inventory)?iglooState.inventory:[];
iglooState.upgrades={...iglooDefault.upgrades,...(iglooState.upgrades||{})};
let iglooTool='shovel',selectedFurniture=null;
const IGLOO_COLS=12,IGLOO_ROWS=8,IGLOO_DIG_COST=()=>Math.max(2,4-iglooState.upgrades.efficiency);
const furnitureCatalog=[
 {id:'bed',name:'Snow-bed',icon:'🛏️',price:35,desc:'A soft place to sleep'},
 {id:'lamp',name:'Ice lantern',icon:'🏮',price:25,desc:'A little warm light'},
 {id:'chair',name:'Wooden chair',icon:'🪑',price:30,desc:'Somewhere to sit'},
 {id:'shelf',name:'Book shelf',icon:'📚',price:45,desc:'Keep your things tidy'},
 {id:'plant',name:'Tiny plant',icon:'🪴',price:40,desc:'A little bit of green'},
 {id:'crystal',name:'Blue crystal',icon:'💎',price:55,desc:'A glowing cave treasure'},
 {id:'rug',name:'Snowflake rug',icon:'❄️',price:30,desc:'Make the floor cosy'},
 {id:'fish',name:'Pocket aquarium',icon:'🐟',price:65,desc:'A tiny underwater friend'}
];
const upgradeCatalog=[
 {id:'shovel',name:'Stronger shovel',icon:'⛏️',desc:'Break tougher ice in fewer swings',base:80,step:65},
 {id:'tank',name:'Larger energy tank',icon:'🔋',desc:'Increase maximum energy by 20',base:70,step:60},
 {id:'recharge',name:'Typing converter',icon:'⌨️',desc:'Get more energy from every character',base:90,step:75},
 {id:'efficiency',name:'Efficient swings',icon:'⚙️',desc:'Reduce energy cost per dig',base:110,step:90}
];
function saveIgloo(){localStorage.setItem(IGLOO_KEY,JSON.stringify(iglooState));}
function iglooMaxEnergy(){return 40+iglooState.upgrades.tank*20;}
function iglooPower(){return 1+iglooState.upgrades.shovel;}
function rechargeIgloo(charsAdded){
 if(!iglooState)return;
 iglooState.energy=Math.min(iglooMaxEnergy(),iglooState.energy+charsAdded*(.5+iglooState.upgrades.recharge*.25));
 saveIgloo();updateIglooEnergy();
}
function updateIglooEnergy(){
 const text=$('iglooEnergyText'),fill=$('iglooEnergyFill');
 if(!text||!fill)return;
 const max=iglooMaxEnergy(),energy=Math.max(0,Math.min(max,iglooState.energy));
 text.textContent=Math.floor(energy)+' / '+max;
 fill.style.width=(energy/max*100)+'%';
}
function iglooIsOpen(index){return iglooState.open.includes(index);}
function iglooAdjacent(index){
 const x=index%IGLOO_COLS,y=Math.floor(index/IGLOO_COLS);
 return [[x-1,y],[x+1,y],[x,y-1],[x,y+1]].some(([nx,ny])=>nx>=0&&nx<IGLOO_COLS&&ny>=0&&ny<IGLOO_ROWS&&iglooIsOpen(ny*IGLOO_COLS+nx));
}
function iglooTileHp(index){const row=Math.floor(index/IGLOO_COLS);return 1+Math.floor((IGLOO_ROWS-1-row)/3);}
function renderIgloo(){
 const grid=$('cliffGrid');if(!grid)return;
 updateIglooEnergy();
 const openCount=iglooState.open.length;
 $('iglooProgress').textContent=openCount+' / '+(IGLOO_COLS*IGLOO_ROWS)+' tiles';
 $('shovelPower').textContent='POWER '+iglooPower()+' · '+IGLOO_DIG_COST()+' ENERGY';
 grid.innerHTML=Array.from({length:IGLOO_COLS*IGLOO_ROWS},(_,i)=>{
  const isOpen=iglooIsOpen(i),placed=iglooState.placed[i],adjacent=iglooAdjacent(i),damage=Number(iglooState.damage[i]||0);
  const entrance=[77,78,89,90].includes(i);
  let cls='cliff-cell',inside='';
  if(isOpen){cls+=' open';if(entrance)cls+=' entrance';if(placed){cls+=' furnished';const item=furnitureCatalog.find(x=>x.id===placed);inside='<span class="furniture-glyph">'+(item?item.icon:'?')+'</span>';}}
  else if(damage){cls+=' damaged';}
  const disabled=iglooTool==='shovel'?!(!isOpen&&adjacent):(!isOpen||(!placed&&!selectedFurniture));
  const label=isOpen?(placed?'Placed '+placed:'Excavated space'):'Ice tile'+(adjacent?', dig here':'');
  return '<button type="button" class="'+cls+'" data-igloo-cell="'+i+'" aria-label="'+label+'" '+(disabled?'disabled':'')+'>'+inside+'</button>';
 }).join('');
 $('furnitureCount').textContent=iglooState.inventory.length+' OWNED';
 $('furnitureShop').innerHTML=furnitureCatalog.map(item=>'<div class="furniture-card"><span class="furniture-art">'+item.icon+'</span><span class="furniture-copy"><b>'+item.name+'</b><small>'+item.desc+'</small></span><button type="button" data-buy-furniture="'+item.id+'" '+(economy.coins<item.price?'disabled':'')+'>✦ '+item.price+'</button></div>').join('');
 $('furnitureInventory').innerHTML=iglooState.inventory.length?iglooState.inventory.map((id,index)=>{const item=furnitureCatalog.find(x=>x.id===id);return item?'<button type="button" class="inventory-item '+(selectedFurniture===id?'selected':'')+'" data-select-furniture="'+index+'">'+item.icon+' '+item.name+'</button>':'';}).join(''):'<div class="inventory-empty">Your furniture bag is empty. Buy something above to get started.</div>';
 $('iglooUpgrades').innerHTML=upgradeCatalog.map(item=>{const level=iglooState.upgrades[item.id],cost=item.base+level*item.step;return '<div class="upgrade-card"><span class="furniture-art">'+item.icon+'</span><span class="furniture-copy"><b>'+item.name+' · Lv '+level+'</b><small>'+item.desc+'</small></span><button type="button" data-buy-upgrade="'+item.id+'" '+(economy.coins<cost?'disabled':'')+'>✦ '+cost+'</button></div>';}).join('');
 $('iglooMessage').textContent=selectedFurniture?'Selected '+(furnitureCatalog.find(x=>x.id===selectedFurniture)?.name||'furniture')+'. Choose an empty excavated tile to place it.':iglooTool==='shovel'?'Choose an ice tile touching your cleared entrance. Each swing uses '+IGLOO_DIG_COST()+' energy.':'Choose an item or upgrade above.';
}
function setIglooTool(tool){
 iglooTool=tool;selectedFurniture=null;
 document.querySelectorAll('[data-igloo-tool]').forEach(b=>b.classList.toggle('active',b.dataset.iglooTool===tool));
 $('iglooShovelPanel').hidden=tool!=='shovel';
 $('iglooFurniturePanel').hidden=tool!=='furniture';
 $('iglooUpgradesPanel').hidden=tool!=='upgrades';
 renderIgloo();
}
document.querySelectorAll('[data-igloo-tool]').forEach(button=>button.addEventListener('click',()=>setIglooTool(button.dataset.iglooTool)));
$('cliffGrid').addEventListener('click',event=>{
 const button=event.target.closest('[data-igloo-cell]');if(!button)return;
 const index=Number(button.dataset.iglooCell),isOpen=iglooIsOpen(index),placed=iglooState.placed[index];
 if(iglooTool==='shovel'){
  if(isOpen){$('iglooMessage').textContent='That space is already cleared. Pick a solid tile beside the cave.';return;}
  if(!iglooAdjacent(index)){$('iglooMessage').textContent='You need to dig outward from an existing open space.';return;}
  const cost=IGLOO_DIG_COST();
  if(iglooState.energy<cost){$('iglooMessage').textContent='Not enough energy. Type in the typing test to recharge your shovel.';return;}
  iglooState.energy-=cost;
  const damage=Number(iglooState.damage[index]||0)+iglooPower(),hp=iglooTileHp(index);
  if(damage>=hp){
   delete iglooState.damage[index];iglooState.open.push(index);
   const reward=3+Math.floor((IGLOO_ROWS-1-Math.floor(index/IGLOO_COLS))/2);
   economy.coins+=reward;saveEconomy();refreshEconomy();
   $('iglooMessage').textContent='Crack! You cleared a tile and found '+reward+' coins.';
  }else{
   iglooState.damage[index]=damage;
   $('iglooMessage').textContent='Crack! That ice is tough. '+(hp-damage)+' more hit(s) to break it.';
  }
  saveIgloo();renderIgloo();return;
 }
 if(iglooTool==='furniture'){
  if(!isOpen){$('iglooMessage').textContent='You need to excavate this space before furnishing it.';return;}
  if(placed){
   iglooState.inventory.push(placed);delete iglooState.placed[index];selectedFurniture=placed;
   saveIgloo();renderIgloo();return;
  }
  if(!selectedFurniture){$('iglooMessage').textContent='Choose a piece of furniture from your inventory first.';return;}
  iglooState.placed[index]=selectedFurniture;
  const found=iglooState.inventory.indexOf(selectedFurniture);if(found>=0)iglooState.inventory.splice(found,1);
  $('iglooMessage').textContent='Placed '+(furnitureCatalog.find(x=>x.id===selectedFurniture)?.name||'furniture')+'.';
  selectedFurniture=null;saveIgloo();renderIgloo();
 }
});
$('furnitureShop').addEventListener('click',event=>{
 const button=event.target.closest('[data-buy-furniture]');if(!button)return;
 const item=furnitureCatalog.find(x=>x.id===button.dataset.buyFurniture);if(!item||economy.coins<item.price)return;
 economy.coins-=item.price;iglooState.inventory.push(item.id);saveEconomy();saveIgloo();refreshEconomy();renderIgloo();
 $('iglooMessage').textContent=item.name+' added to your furniture bag.';
});
$('furnitureInventory').addEventListener('click',event=>{
 const button=event.target.closest('[data-select-furniture]');if(!button)return;
 const item=iglooState.inventory[Number(button.dataset.selectFurniture)];if(!item)return;
 selectedFurniture=item;renderIgloo();
});
$('iglooUpgrades').addEventListener('click',event=>{
 const button=event.target.closest('[data-buy-upgrade]');if(!button)return;
 const item=upgradeCatalog.find(x=>x.id===button.dataset.buyUpgrade);if(!item)return;
 const level=iglooState.upgrades[item.id],cost=item.base+level*item.step;if(economy.coins<cost)return;
 economy.coins-=cost;iglooState.upgrades[item.id]++;
 if(item.id==='tank')iglooState.energy=Math.min(iglooMaxEnergy(),iglooState.energy+20);
 saveEconomy();saveIgloo();refreshEconomy();renderIgloo();
 $('iglooMessage').textContent=item.name+' upgraded to level '+iglooState.upgrades[item.id]+'.';
});
renderIgloo();
