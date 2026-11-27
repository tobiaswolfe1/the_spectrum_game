const $ = id => document.getElementById(id);
const escapeText = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
let game, order = [], selected = null, busy = false;
let pointerDrag = null, dragFrame = 0, suppressClickUntil = 0;
const storage = {get(key){try{return localStorage.getItem(key)}catch{return null}},set(key,value){try{localStorage.setItem(key,value)}catch{}}};
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
async function api(endpoint, data) {
  const response = await fetch('/api/' + endpoint, data ? {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)} : {});
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Something went wrong. Please try again.');
  return result;
}
function status(id, text, error = false) { $(id).textContent = text; $(id).classList.toggle('error', error); }
function save() { storage.set('spectrum-order-' + game.date, JSON.stringify(order)); }
const label = id => game.items.find(item => item.id === id)?.label || id;
function swap(a, b) {
  if (a === b || busy || pointerDrag || game.finished || (game.hints === 3 && ([a,b].includes(0) || [a,b].includes(7)))) return false;
  [order[a], order[b]] = [order[b], order[a]]; save();
  $('announcement').textContent = `${label(order[b])} moved to position ${b + 1}. ${label(order[a])} moved to position ${a + 1}.`;
  render(); return true;
}
function focusCard(index) {
  const card = $('board').children[index];
  card?.focus({preventScroll:true});
  const viewport = $('scale-viewport');
  if (card && !pointerDrag) {
    const cardRect=card.getBoundingClientRect(), viewRect=viewport.getBoundingClientRect();
    if (cardRect.left<viewRect.left+8) viewport.scrollLeft-=viewRect.left-cardRect.left+16;
    else if (cardRect.right>viewRect.right-8) viewport.scrollLeft+=cardRect.right-viewRect.right+16;
  }
}
function render() {
  $('date').textContent = new Date(game.date + 'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).toUpperCase();
  $('number').textContent = 'DAILY #' + game.number;
  $('hero-edition').textContent = 'DAILY #' + game.number;
  $('remaining').textContent = 5 - game.attempts.length;
  $('attempt-label').textContent = game.finished ? 'COMPLETE' : `GUESS ${game.attempts.length + 1} OF 5`;
  $('board').setAttribute('aria-busy', String(busy));
  const last = game.attempts.at(-1);
  const descriptions = {exact:'correct in your last guess',near:'one position away in your last guess',far:'further away in your last guess'};
  // Keep each slot's button mounted so focus and pointer gestures remain stable.
  if ($('board').querySelectorAll(':scope > button').length !== 8) {
    $('board').replaceChildren(...Array.from({length:8}, () => document.createElement('button')));
  }
  order.forEach((id, i) => {
    const card = $('board').children[i];
    const locked = game.hints === 3 && (i === 0 || i === 7);
    const lastFeedback = last && last.feedback[last.order.indexOf(id)];
    card.type = 'button'; card.className = 'card' + (selected === i ? ' selected' : '') + (locked ? ' locked' : '') + (lastFeedback ? ' ' + lastFeedback : '') + (game.finished ? ' finished' : '') + (pointerDrag?.started && pointerDrag.index === i ? ' drag-source' : '');
    card.draggable = false;
    card.setAttribute('aria-label', `Position ${i + 1}, ${label(id)}${locked?', locked':''}${lastFeedback?', '+descriptions[lastFeedback]:''}`);
    card.setAttribute('aria-pressed', String(selected === i));
    card.innerHTML = `<span class="rank">${String(i + 1).padStart(2,'0')}</span><span class="name">${escapeText(label(id))}</span><span class="grip" aria-hidden="true">${locked?'⌑':'⠿'}</span>`;
    card.onclick = () => {
      if (performance.now() < suppressClickUntil || pointerDrag?.started || game.finished || locked || busy) return;
      if (selected === null) { selected = i; render(); focusCard(i); }
      else { const from = selected; selected = null; swap(from, i); render(); focusCard(i); }
    };
    card.onkeydown = event => {
      if (pointerDrag || game.finished || locked || busy) return;
      if (['ArrowUp','ArrowLeft','ArrowDown','ArrowRight'].includes(event.key)) {
        event.preventDefault(); const target = i + (['ArrowUp','ArrowLeft'].includes(event.key) ? -1 : 1);
        if (target >= 0 && target < 8) { selected = null; if(swap(i, target)) focusCard(target); }
      } else if (event.key === 'Escape') { selected = null; render(); focusCard(i); }
    };
    card.onpointerdown = event => startPointerDrag(event, i);
    card.ondragstart = event => event.preventDefault();
  });
  document.querySelectorAll('#attempt-dots i').forEach((dot,i) => dot.classList.toggle('used', i < game.attempts.length));
  $('attempt-dots').setAttribute('aria-label', `${5-game.attempts.length} guesses remaining`);
  $('hint-count').textContent = `${game.hints} OF 3 USED`;
  $('hint').disabled = busy || game.finished || game.hints === 3;
  $('hint').textContent = busy ? 'One moment…' : game.hints === 3 ? 'All hints used' : 'Reveal a hint +';
  $('submit').disabled = busy || game.finished;
  $('submit').textContent = busy ? 'Checking…' : game.finished ? 'Challenge complete' : 'Check my order +';
  const hints = game.hintDetails;
  $('hint-details').innerHTML = (game.hints ? `<p><b>01 / Category:</b> ${escapeText(hints.category)}</p>` : '') + (game.hints >= 2 ? `<p><b>02 / Scale:</b> ${escapeText(hints.axis)}</p>` : '') + (game.hints === 3 ? '<p><b>03 / Ends locked.</b> The six middle cards are yours to solve.</p>' : '');
  $('history').innerHTML = game.attempts.map((attempt,i) => `<div class="history-row"><span>GUESS ${i+1}</span>${attempt.feedback.map(value=>`<span class="history-cell ${value}" aria-label="${value}"></span>`).join('')}</div>`).join('');
  $('result').hidden = !game.finished;
  if (game.finished) {
    $('result').innerHTML = `<div class="result-banner"><div><strong>${game.won?'That’s your moment.':'The full picture.'}</strong><p>${game.reveal.score} points · ${game.attempts.length} ${game.attempts.length===1?'guess':'guesses'} · ${game.hints} hints</p></div><div class="result-actions"><button class="button small-button" id="show-reveal">See the answer</button><a class="button small-button" href="#leaderboard">My ranking</a></div></div>`;
    $('show-reveal').onclick = showReveal;
  }
}

function startPointerDrag(event, index) {
  if (event.button !== 0 || pointerDrag || busy || game.finished || (game.hints === 3 && (index === 0 || index === 7))) return;
  stopScrollAnimation();
  const card = event.currentTarget, rect = card.getBoundingClientRect();
  pointerDrag = { pointerId:event.pointerId, card, index, original:order.slice(), id:order[index], startX:event.clientX, startY:event.clientY, x:event.clientX, y:event.clientY, previousX:event.clientX, grabX:event.clientX-rect.left, grabY:event.clientY-rect.top, rect, started:false, ghost:null, frameTime:performance.now() };
  card.setPointerCapture(event.pointerId);
}
function beginDrag() {
  const drag=pointerDrag;
  drag.started=true; selected=null;
  drag.ghost=drag.card.cloneNode(true);
  drag.ghost.className='card drag-ghost';
  drag.ghost.removeAttribute('aria-pressed');
  drag.ghost.setAttribute('aria-hidden','true');
  drag.ghost.tabIndex=-1;
  Object.assign(drag.ghost.style,{width:drag.rect.width+'px',height:drag.rect.height+'px',transformOrigin:`${drag.grabX}px ${drag.grabY}px`,transform:`translate3d(${drag.x-drag.grabX}px,${drag.y-drag.grabY}px,0) scale(1.035)`});
  document.body.append(drag.ghost);
  document.body.classList.add('is-dragging');
  render();
  $('announcement').textContent=`Picked up ${label(drag.id)}. Drag left or right to choose a position. Escape cancels.`;
  dragFrame=requestAnimationFrame(moveDragFrame);
}
function dragTarget(drag) {
  const rect=$('board').getBoundingClientRect(), viewport=$('scale-viewport').getBoundingClientRect();
  if (drag.y<rect.top-65 || drag.y>rect.bottom+65 || drag.x<viewport.left-65 || drag.x>viewport.right+65) return null;
  const gap=parseFloat(getComputedStyle($('board')).columnGap)||10;
  const width=(rect.width-gap*7)/8;
  const index=Math.round((drag.x-rect.left-width/2)/(width+gap));
  return Math.max(game.hints===3?1:0,Math.min(game.hints===3?6:7,index));
}
function previewDrag(index) {
  const drag=pointerDrag;
  if (index===null || index===drag.index) return;
  const previous=new Map(order.map((id,i)=>[id,$('board').children[i].getBoundingClientRect()]));
  const [item]=order.splice(drag.index,1);order.splice(index,0,item);drag.index=index;
  render();
  if (!reducedMotion.matches) order.forEach((id,i)=>{
    if(id===drag.id)return;
    const card=$('board').children[i], from=previous.get(id), to=card.getBoundingClientRect();
    card.getAnimations().forEach(animation=>animation.cancel());
    card.animate([{transform:`translate3d(${from.left-to.left}px,${from.top-to.top}px,0)`},{transform:'translate3d(0,0,0)'}],{duration:230,easing:'cubic-bezier(.2,.8,.2,1)'});
  });
}
function moveDragFrame(time) {
  const drag=pointerDrag;
  if(!drag?.started)return;
  const dt=Math.min(32,time-drag.frameTime);drag.frameTime=time;
  const viewport=$('scale-viewport'), rect=viewport.getBoundingClientRect();
  if(drag.y>rect.top-50&&drag.y<rect.bottom+50){
    const edge=58;
    if(drag.x>rect.right-edge)viewport.scrollLeft+=Math.min(1,(drag.x-rect.right+edge)/edge)*dt*.6;
    else if(drag.x<rect.left+edge)viewport.scrollLeft-=Math.min(1,(rect.left+edge-drag.x)/edge)*dt*.6;
  }
  const tilt=reducedMotion.matches?0:Math.max(-7,Math.min(7,(drag.x-drag.previousX)*.3));drag.previousX=drag.x;
  drag.ghost.style.transform=`translate3d(${drag.x-drag.grabX}px,${drag.y-drag.grabY}px,0) rotate(${tilt}deg) scale(1.035)`;
  previewDrag(dragTarget(drag));
  dragFrame=requestAnimationFrame(moveDragFrame);
}
function finishPointerDrag(cancel=false) {
  const drag=pointerDrag;if(!drag)return;
  cancelAnimationFrame(dragFrame);
  const started=drag.started;
  if(started&&!cancel)previewDrag(dragTarget(drag));
  if(started&&(cancel||dragTarget(drag)===null))order=drag.original;
  const index=order.indexOf(drag.id);
  pointerDrag=null;
  if(drag.card.hasPointerCapture(drag.pointerId))drag.card.releasePointerCapture(drag.pointerId);
  document.body.classList.remove('is-dragging');
  if(!started)return;
  suppressClickUntil=performance.now()+250;
  save();render();
  for(const card of $('board').children)card.getAnimations().forEach(animation=>animation.cancel());
  $('announcement').textContent=cancel?'Move cancelled.':`${label(drag.id)} is now in position ${index+1}.`;
  const destination=$('board').children[index], rect=destination.getBoundingClientRect();
  if(reducedMotion.matches){drag.ghost.remove();focusCard(index);return;}
  destination.classList.add('landing');
  const animation=drag.ghost.animate([{transform:drag.ghost.style.transform},{transform:`translate3d(${rect.left}px,${rect.top}px,0) rotate(0deg) scale(1)`}],{duration:180,easing:'cubic-bezier(.2,.75,.2,1)',fill:'forwards'});
  animation.finished.catch(()=>{}).finally(()=>{drag.ghost.remove();destination.classList.remove('landing')});
  focusCard(index);
}
document.addEventListener('pointermove',event=>{
  if(!pointerDrag||event.pointerId!==pointerDrag.pointerId)return;
  pointerDrag.x=event.clientX;pointerDrag.y=event.clientY;
  if(!pointerDrag.started&&Math.hypot(event.clientX-pointerDrag.startX,event.clientY-pointerDrag.startY)>6)beginDrag();
  if(pointerDrag.started)event.preventDefault();
},{passive:false});
document.addEventListener('pointerup',event=>{if(pointerDrag?.pointerId===event.pointerId){pointerDrag.x=event.clientX;pointerDrag.y=event.clientY;finishPointerDrag()}});
document.addEventListener('pointercancel',()=>finishPointerDrag(true));
document.addEventListener('lostpointercapture',event=>{if(pointerDrag?.pointerId===event.pointerId)finishPointerDrag(true)});
document.addEventListener('keydown',event=>{if(event.key==='Escape'&&pointerDrag){event.preventDefault();finishPointerDrag(true)}});
window.addEventListener('blur',()=>finishPointerDrag(true));
function showReveal() {
  const reveal = game.reveal;
  $('reveal-title').textContent = game.won ? 'Beautifully ordered.' : 'Here’s how it fits.';
  $('reveal-subtitle').textContent = `${reveal.axis} · ${reveal.unit} · ${reveal.score} / 1,000 points`;
  $('reveal-items').innerHTML = reveal.items.map(item => `<div class="reveal-item"><span>${escapeText(item.label)}</span><strong>${escapeText(item.display)}</strong>${item.fact?`<small>${escapeText(item.fact)}</small>`:''}</div>`).join('');
  $('share-status').textContent = '';
  $('reveal-dialog').showModal();
}
$('share-result').onclick = async () => {
  const text = `The Spectrum ${game.date} ${game.won?game.attempts.length:'X'}/5\n` + game.attempts.map(attempt => attempt.feedback.map(value=>({exact:'🟩',near:'🟨',far:'⬜'}[value])).join('')).join('\n');
  try { await navigator.clipboard.writeText(text); status('share-status','Result copied. Share your perspective!'); }
  catch { status('share-status','Clipboard unavailable. Select and copy this result:'); const output=document.createElement('pre'); output.textContent=text; $('share-status').append(output); }
};
async function act(endpoint) {
  if (busy || pointerDrag || !game || game.finished) return;
  const trigger = $(endpoint === 'hint' ? 'hint' : 'submit');
  busy = true; selected = null; render(); status('message','');
  try {
    game = await api(endpoint, {date:game.date, order, expectedAttempt:game.attempts.length, expectedHints:game.hints});
    if (game.hints === 3) { const [low,high] = game.hintDetails.extremes; order=[low,...order.filter(id=>id!==low&&id!==high),high]; save(); }
    status('message', game.finished ? game.won ? 'You found your order. Your result is on the leaderboard.' : 'Five guesses, one fresh perspective. Your result is on the leaderboard.' : endpoint === 'submit' ? 'Feedback is in. Refine your order and try again.' : 'A new perspective unlocked.');
    if (game.finished) { await loadLeaderboard(); showReveal(); }
  } catch (error) { status('message',error.message,true); }
  finally { busy=false; render(); if(!game.finished) trigger.focus({preventScroll:true}); }
}
$('submit').onclick=()=>act('submit'); $('hint').onclick=()=>act('hint');
$('help').onclick=$('help-hero').onclick=()=>$('rules-dialog').showModal();
for (const button of document.querySelectorAll('[data-close]')) button.onclick=()=>button.closest('dialog').close();
for (const dialog of document.querySelectorAll('dialog')) dialog.addEventListener('click', event=>{ if(event.target===dialog){const rect=dialog.getBoundingClientRect();if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dialog.close();} });

let loadingLeaderboard = false;
async function loadLeaderboard() {
  if (loadingLeaderboard) return;
  loadingLeaderboard = true; $('refresh-leader').disabled=true;
  try {
    const data = await api('leaderboard'); status('leader-message','');
    $('leader-count').textContent=`${data.total} ${data.total===1?'FINISHER':'FINISHERS'} TODAY`;
    if(document.activeElement!==$('player-name')) $('player-name').value=data.playerName;
    $('leader-empty').hidden=!!data.entries.length;
    $('leader-rows').innerHTML=data.entries.map(entry=>`<tr class="${entry.you?'you':''}"><td>${String(entry.rank).padStart(2,'0')}</td><td>${escapeText(entry.name)}${entry.you?'<span class="you-label">YOU</span>':''}<span class="outcome-label">${entry.won?'Solved':'Completed'} · ${entry.hints} ${entry.hints===1?'hint':'hints'}</span></td><td>${entry.attempts} / 5</td><td>${entry.score.toLocaleString()}</td></tr>`).join('');
  } catch (error) { status('leader-message','Unable to load the leaderboard. '+error.message,true); }
  finally { loadingLeaderboard=false; $('refresh-leader').disabled=false; }
}
$('refresh-leader').onclick=loadLeaderboard;
$('profile-form').onsubmit=async event=>{
  event.preventDefault(); const button=event.currentTarget.querySelector('button');button.disabled=true;
  try { await api('profile',{name:$('player-name').value}); status('profile-message','Nickname saved.'); await loadLeaderboard(); }
  catch(error){status('profile-message',error.message,true)}finally{button.disabled=false}
};

// Wheel deltas accumulate continuously: no gesture lock, discarded input or hard page jumps.
const pages=$('pages'), scrollRoot=document.scrollingElement, sections=[...pages.querySelectorAll('.page')];
const motionScenes=[...pages.querySelectorAll('.page, .scroll-passage')];
const assemblyTargets=[
  ['.daily-page .section-heading',-160,115,-5],['.attempt-card',-210,160,-11],['.hint-card',200,200,9],
  ['.guess-history',0,100,0],['.leaderboard-page .section-heading',170,140,5],['.leader-panel',-230,185,-8],
  ['.profile-card',220,220,11],['.scoring-note',130,150,5],['.creator-heading',-150,160,-5],
  ['.creator-profile',-210,180,-9],['.feedback-panel',210,220,8]
].map(([selector,x,y,angle])=>{
  const element=pages.querySelector(selector);element.dataset.assemble='';
  element.style.setProperty('--scatter-x',x+'px');element.style.setProperty('--scatter-y',y+'px');element.style.setProperty('--scatter-angle',angle+'deg');
  if(element.matches('.attempt-card,.hint-card,.leader-panel,.profile-card,.feedback-panel')){
    const shell=document.createElement('div');shell.className='assembly-shell';shell.setAttribute('aria-hidden','true');
    shell.innerHTML='<i></i><i></i><i></i>';element.prepend(shell);
  }
  return {element,top:0};
});
const vaultScenes=motionScenes.map((element,index)=>({element,index,boxes:[...element.querySelectorAll('.portal-box')]})).filter(scene=>scene.boxes.length);
const rollingSurfaces=motionScenes.map(element=>{
  const surface=element.querySelector(':scope > .page-inner, :scope > .hero-stage, :scope > .passage-stage');
  surface.classList.add('scene-plane');
  return {surface,top:0,height:0,width:0,chapter:element.classList.contains('scroll-passage'),intro:element.id==='intro',amount:element.id==='daily'?2.2:element.id==='creators'?2.7:3.5};
});
const easeAssembly=value=>value*value*(3-2*value);
const mix=(from,to,amount)=>from+(to-from)*amount;
const gameFrame=pages.querySelector('.game-board');
const headerHeight=()=>document.querySelector('.site-header').offsetHeight;
const stageHeight=()=>window.innerHeight-headerHeight()-document.querySelector('.site-footer').offsetHeight;
const initialHash=location.hash || (location.pathname==='/creators'?'#creators':'');
let activeIndex=0, targetScroll=scrollRoot.scrollTop, currentScroll=scrollRoot.scrollTop, scrollAnimation=0, visualFrame=0, previousFrame=0, scrollDamping=155, layout=[], motionLayout=[];
let navigationSection=null, navigationPosition=scrollRoot.scrollTop;
const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
function releaseNavigationLayout(){
  if(!navigationSection)return;
  navigationSection.classList.remove('navigation-settled');navigationSection=null;
  document.documentElement.classList.remove('navigation-settled');
}
function updateLayout(){
  const measure=section=>({top:section.getBoundingClientRect().top+scrollRoot.scrollTop-headerHeight(),height:section.offsetHeight});
  layout=sections.map(measure);motionLayout=motionScenes.map(measure);
  const naturalTop=element=>{let top=0;for(let node=element;node;node=node.offsetParent)top+=node.offsetTop;return top-headerHeight()};
  assemblyTargets.forEach(target=>{target.top=naturalTop(target.element)});gameFrame.dataset.naturalTop=naturalTop(gameFrame);
  rollingSurfaces.forEach(plane=>{plane.top=naturalTop(plane.surface);plane.height=plane.surface.offsetHeight;plane.width=plane.surface.offsetWidth});
  if(navigationSection){
    targetScroll=layout[sections.indexOf(navigationSection)].top;
    if(!scrollAnimation){
      scrollRoot.scrollTop=targetScroll;currentScroll=navigationPosition=scrollRoot.scrollTop;
    }
  }
  targetScroll=clamp(targetScroll,0,Math.max(0,scrollRoot.scrollHeight-scrollRoot.clientHeight));
  queueVisuals();
}
function stopScrollAnimation(){cancelAnimationFrame(scrollAnimation);scrollAnimation=0;previousFrame=0;targetScroll=currentScroll=scrollRoot.scrollTop;}
function animateScroll(time){
  const dt=previousFrame?Math.min(40,time-previousFrame):16;previousFrame=time;
  const difference=targetScroll-currentScroll;
  if(Math.abs(difference)<.4){scrollRoot.scrollTop=targetScroll;navigationPosition=scrollRoot.scrollTop;scrollAnimation=0;previousFrame=0;paintScroll();return;}
  currentScroll+=difference*(1-Math.exp(-dt/scrollDamping));scrollRoot.scrollTop=currentScroll;
  navigationPosition=scrollRoot.scrollTop;
  paintScroll();scrollAnimation=requestAnimationFrame(animateScroll);
}
function scrollToTarget(value,damping=155){
  targetScroll=clamp(value,0,Math.max(0,scrollRoot.scrollHeight-scrollRoot.clientHeight));scrollDamping=damping;
  if(reducedMotion.matches){stopScrollAnimation();scrollRoot.scrollTop=targetScroll=currentScroll=clamp(value,0,Math.max(0,scrollRoot.scrollHeight-scrollRoot.clientHeight));navigationPosition=scrollRoot.scrollTop;paintScroll();return;}
  if(!scrollAnimation){currentScroll=scrollRoot.scrollTop;previousFrame=0;scrollAnimation=requestAnimationFrame(animateScroll);}
}
function goTo(index){
  if(index<0||index>=sections.length)return;
  releaseNavigationLayout();updateLayout();navigationSection=sections[index];
  navigationSection.classList.add('navigation-settled');document.documentElement.classList.add('navigation-settled');
  navigationPosition=scrollRoot.scrollTop;
  scrollToTarget(layout[index].top,145);paintScroll();
}
function scrollableChild(target,delta){for(let el=target;el&&el!==pages;el=el.parentElement)if(el.scrollHeight>el.clientHeight+2&&['auto','scroll'].includes(getComputedStyle(el).overflowY)&&((delta>0&&el.scrollTop+el.clientHeight<el.scrollHeight-2)||(delta<0&&el.scrollTop>2)))return true;return false;}
document.addEventListener('wheel',event=>{
  if(event.ctrlKey||event.metaKey||event.shiftKey||Math.abs(event.deltaX)>Math.abs(event.deltaY)||document.querySelector('dialog[open]'))return;
  if(pointerDrag?.started){event.preventDefault();return;}
  if(scrollableChild(event.target,event.deltaY))return;
  if(event.deltaY&&navigationSection){stopScrollAnimation();releaseNavigationLayout();queueVisuals();}
  if(reducedMotion.matches)return;
  event.preventDefault();
  const multiplier=event.deltaMode===1?32:event.deltaMode===2?stageHeight():1;
  scrollToTarget((scrollAnimation?targetScroll:scrollRoot.scrollTop)+event.deltaY*multiplier*1.15);
},{passive:false});
function setActive(index){
  if(index===activeIndex&&sections[index].classList.contains('entered'))return;
  activeIndex=index;sections.forEach((section,i)=>section.classList.toggle('entered',i===index));
  for(const selector of ['.nav-link','.page-indicators a'])document.querySelectorAll(selector).forEach((link,i)=>{link.classList.toggle('active',i===index);if(i===index)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current')});
  if(index===2)loadLeaderboard();
}
function paintScroll(){
  if(!layout.length)return;
  const position=scrollRoot.scrollTop,height=stageHeight(),max=Math.max(1,scrollRoot.scrollHeight-scrollRoot.clientHeight);
  let index=0;
  layout.forEach((section,i)=>{if(section.top<=position+height*.32)index=i;});setActive(index);
  const journey=reducedMotion.matches?0:clamp(position/max,0,1);
  document.documentElement.style.setProperty('--journey',journey.toFixed(4));
  document.documentElement.style.setProperty('--camera-bank',(reducedMotion.matches?0:Math.sin(journey*Math.PI*4)*2.5).toFixed(3)+'deg');
  assemblyTargets.forEach(({element,top})=>{
    // Focused forms keep their position while the rest of the page continues to assemble.
    const settled=navigationSection?.contains(element);
    if(element.contains(document.activeElement)&&!reducedMotion.matches&&!settled)return;
    const assembly=reducedMotion.matches||settled?1:clamp((height-(top-position))/(height*.42),0,1);
    element.style.setProperty('--assemble',assembly.toFixed(4));
  });
  if(!pointerDrag){
    const assembly=reducedMotion.matches||navigationSection?.contains(gameFrame)?1:clamp((height-(Number(gameFrame.dataset.naturalTop)-position))/(height*.42),0,1);
    gameFrame.style.setProperty('--board-assembly',assembly.toFixed(4));
  }
  motionScenes.forEach((section,i)=>{
    const geometry=motionLayout[i];
    const still=reducedMotion.matches||section===navigationSection;
    const arrival=still?0:clamp((geometry.top-position)/height,0,1);
    const exit=still?0:clamp((position-geometry.top)/Math.max(height,geometry.height),0,1);
    section.style.setProperty('--arrival',arrival.toFixed(4));section.style.setProperty('--departure',exit.toFixed(4));
    const scene=still?0:clamp((position-geometry.top)/Math.max(1,geometry.height-height),0,1);
    section.style.setProperty('--scene',scene.toFixed(4));
    const flow=still ? .5 : clamp((position-geometry.top+height)/(geometry.height+height),0,1);
    section.style.setProperty('--flow',flow.toFixed(4));
    const plane=rollingSurfaces[i],focused=document.activeElement;
    const holding=(pointerDrag&&plane.surface.contains(pointerDrag.card))||
      (focused?.matches('input,textarea,select,[contenteditable="true"],#board .card')&&plane.surface.contains(focused));
    if(!holding||still){
      const phase=plane.intro||plane.chapter?scene:flow;
      const wave=still?0:Math.sin(phase*Math.PI*2);
      const direction=i%2?-1:1,amount=plane.chapter?8:plane.intro?5.5:plane.amount;
      const angle=Math.abs(wave*amount)*(window.innerWidth<=600 ? .7 : 1)*Math.PI/180;
      const fit=Math.min(plane.width/Math.max(1,plane.width*Math.cos(angle)+plane.height*Math.sin(angle)),plane.height/Math.max(1,plane.height*Math.cos(angle)+plane.width*Math.sin(angle)));
      plane.surface.style.setProperty('--sheet-scale',(plane.chapter?clamp(fit-Math.abs(wave)*.025,.7,1):1).toFixed(4));
      plane.surface.style.setProperty('--sheet-roll',(wave*amount*direction).toFixed(3)+'deg');
      plane.surface.style.setProperty('--sheet-pitch',(wave*(plane.chapter?5:2.2)).toFixed(3)+'deg');
      plane.surface.style.setProperty('--sheet-yaw',(wave*(plane.chapter?-7:-2.5)*direction).toFixed(3)+'deg');
      plane.surface.style.setProperty('--sheet-shift',(wave*(plane.chapter?25:plane.intro?20:9)*direction).toFixed(2)+'px');
      plane.surface.style.setProperty('--sheet-lift',(wave*(plane.chapter?0:6)).toFixed(2)+'px');
      plane.surface.style.setProperty('--sheet-edge',Math.abs(wave).toFixed(4));
      plane.surface.style.setProperty('--sheet-pivot',plane.intro||plane.chapter?'50%':clamp(position-plane.top+height*.5,0,plane.height).toFixed(2)+'px');
    }
    section.style.setProperty('--accent-turn',(still?0:Math.sin(flow*Math.PI*2)*9).toFixed(3)+'deg');
    section.querySelectorAll('[data-scroll-word]').forEach((word,index)=>{
      const reveal=reducedMotion.matches?1:clamp((scene-index*.1)*4.5,0,1);
      word.style.setProperty('--reveal',reveal.toFixed(4));
    });
  });
  vaultScenes.forEach(({element,index,boxes})=>{
    const geometry=motionLayout[index];
    if(reducedMotion.matches||geometry.top-position>height*1.2||position-geometry.top>geometry.height+height*.2)return;
    const progress=clamp((position-geometry.top)/Math.max(1,geometry.height-height),0,1);
    const settling=easeAssembly(clamp((progress-.66)/.34,0,1));
    const directions=[[-1,-.65],[1,-.7],[-.85,.7],[.9,.75],[0,-1],[0,1],[-1.15,0],[1.15,0]];
    boxes.forEach((box,i)=>{
      const release=easeAssembly(clamp((progress-.045-i*.027)/.38,0,1));
      const [dx,dy]=directions[i],gridX=(i%4-1.5)*.27,gridY=(i<4?-.18:.18);
      const curiosity=element.classList.contains('passage-curiosity');
      const destinationX=curiosity?(i%2?1:-1)*.3:gridX;
      const destinationY=curiosity?(Math.floor(i/2)-1.5)*.22:gridY;
      const properties={
        '--box-x':mix(dx*.67*release,destinationX,settling).toFixed(4),
        '--box-y':mix(dy*.6*release,destinationY,settling).toFixed(4),
        '--box-z':mix(i*10+release*(100+i*14),0,settling).toFixed(2)+'px',
        '--box-scale':mix(mix(1-i*.105,.37,release),curiosity ? .19 : .23,settling).toFixed(4),
        '--box-rx':mix(release*(i%2?22:-24),0,settling).toFixed(2)+'deg',
        '--box-ry':mix(release*(i%2?-32:30),0,settling).toFixed(2)+'deg',
        '--box-rz':mix(release*(i%2?19:-17),0,settling).toFixed(2)+'deg',
        '--box-open':(release*(1-settling)).toFixed(4)
      };
      for(const [property,value] of Object.entries(properties))box.style.setProperty(property,value);
    });
  });
}
function queueVisuals(){if(!visualFrame)visualFrame=requestAnimationFrame(()=>{visualFrame=0;paintScroll()});}
window.addEventListener('scroll',()=>{
  if(!scrollAnimation){
    // Native touch, keyboard and scrollbar movement also return to the animated journey.
    if(navigationSection&&Math.abs(scrollRoot.scrollTop-navigationPosition)>2)releaseNavigationLayout();
    targetScroll=currentScroll=scrollRoot.scrollTop;
  }
  queueVisuals();
},{passive:true});
document.addEventListener('pointerdown',stopScrollAnimation,{passive:true});
document.addEventListener('touchstart',stopScrollAnimation,{passive:true});
document.addEventListener('keydown',event=>{if(['PageDown','PageUp','Home','End',' ','ArrowDown','ArrowUp'].includes(event.key))stopScrollAnimation()});
document.addEventListener('click',event=>{const link=event.target.closest('a[href^="#"]');if(!link)return;const index=sections.findIndex(section=>'#'+section.id===link.getAttribute('href'));if(index>=0){event.preventDefault();goTo(index);history.replaceState(null,'','#'+sections[index].id);}});
window.addEventListener('resize',()=>{stopScrollAnimation();updateLayout()});
reducedMotion.addEventListener('change',()=>{stopScrollAnimation();paintScroll()});
const sectionObserver=new ResizeObserver(updateLayout);motionScenes.forEach(section=>sectionObserver.observe(section));
updateLayout();setActive(0);
(async()=>{
  try {
    game=await api('game');let saved;try{saved=JSON.parse(storage.get('spectrum-order-'+game.date))}catch{}
    const ids=game.items.map(item=>item.id);
    order=Array.isArray(saved)&&saved.length===8&&new Set(saved).size===8&&saved.every(id=>ids.includes(id))?saved:game.attempts.length?game.attempts.at(-1).order.slice():ids;
    if(game.hints===3){const [low,high]=game.hintDetails.extremes;order=[low,...order.filter(id=>id!==low&&id!==high),high]}
    render();await loadLeaderboard();
  }catch(error){$('board').setAttribute('aria-busy','false');status('message','Unable to load today’s puzzle. '+error.message,true);$('board').innerHTML='<div class="loading-state">Please refresh to try again.</div>'}
  const index=sections.findIndex(section=>'#'+section.id===initialHash);if(index>=0)goTo(index);
})();
setInterval(()=>{if(activeIndex===2&&!document.hidden)loadLeaderboard()},30000);

$('feedback-form').onsubmit=async event=>{
  event.preventDefault();const button=$('send-feedback');button.disabled=true;button.textContent='Sending…';status('feedback-message','');
  try{await api('feedback',{name:$('feedback-name').value,topic:$('feedback-topic').value,message:$('feedback-text').value});$('feedback-form').reset();status('feedback-message','Thank you. Your feedback is in Toby’s private inbox.');}
  catch(error){status('feedback-message',error.message,true);}
  finally{button.disabled=false;button.textContent='Send feedback';}
};
