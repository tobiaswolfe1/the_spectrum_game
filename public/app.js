const $ = id => document.getElementById(id);
const escapeText = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
let game, order = [], selected = null, dragIndex = null, busy = false;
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
  if (a === b || busy || game.finished || (game.hints === 3 && ([a,b].includes(0) || [a,b].includes(7)))) return false;
  [order[a], order[b]] = [order[b], order[a]]; save();
  $('announcement').textContent = `${label(order[b])} moved to position ${b + 1}. ${label(order[a])} moved to position ${a + 1}.`;
  render(); return true;
}
function focusCard(index) { $('board').children[index]?.focus({preventScroll:true}); }
function render() {
  $('date').textContent = new Date(game.date + 'T12:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}).toUpperCase();
  $('number').textContent = 'DAILY / ' + game.number;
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
    card.type = 'button'; card.className = 'card' + (selected === i ? ' selected' : '') + (locked ? ' locked' : '') + (lastFeedback ? ' ' + lastFeedback : '') + (game.finished ? ' finished' : '');
    card.draggable = !locked && !game.finished && !busy;
    card.setAttribute('aria-label', `Position ${i + 1}, ${label(id)}${locked?', locked':''}${lastFeedback?', '+descriptions[lastFeedback]:''}`);
    card.setAttribute('aria-pressed', String(selected === i));
    card.innerHTML = `<span class="rank">${String(i + 1).padStart(2,'0')}</span><span class="name">${escapeText(label(id))}</span><span class="grip" aria-hidden="true">${locked?'⌑':'⠿'}</span>`;
    card.onclick = () => {
      if (game.finished || locked || busy) return;
      if (selected === null) { selected = i; render(); focusCard(i); }
      else { const from = selected; selected = null; swap(from, i); render(); focusCard(i); }
    };
    card.onkeydown = event => {
      if (game.finished || locked || busy) return;
      if (['ArrowUp','ArrowLeft','ArrowDown','ArrowRight'].includes(event.key)) {
        event.preventDefault(); const target = i + (['ArrowUp','ArrowLeft'].includes(event.key) ? -1 : 1);
        if (target >= 0 && target < 8) { selected = null; if(swap(i, target)) focusCard(target); }
      } else if (event.key === 'Escape') { selected = null; render(); focusCard(i); }
    };
    card.ondragstart = event => { dragIndex = i; event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', id); };
    card.ondragend = () => { dragIndex = null; };
    card.ondragover = event => { if (!locked && !busy) event.preventDefault(); };
    card.ondrop = event => { event.preventDefault(); if (dragIndex !== null && !locked) swap(dragIndex, i); dragIndex = null; };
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
  if (busy || !game || game.finished) return;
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

// Each wheel gesture advances one section. Tall sections and tables keep native scrolling.
const pages=$('pages'), sections=[...pages.querySelectorAll('.page')];
let activeIndex=0, wheelUntil=0, lastWheel=0;
function goTo(index) { if(index<0||index>=sections.length)return;pages.scrollTo({top:sections[index].offsetTop-pages.offsetTop,behavior:reducedMotion.matches?'instant':'smooth'}); }
function currentIndex() { let index=0; for(let i=0;i<sections.length;i++) if(sections[i].offsetTop-pages.offsetTop<=pages.scrollTop+4) index=i; return index; }
function scrollableChild(target, delta) { for(let el=target;el&&el!==pages;el=el.parentElement) if(el.scrollHeight>el.clientHeight+2&&['auto','scroll'].includes(getComputedStyle(el).overflowY)&&((delta>0&&el.scrollTop+el.clientHeight<el.scrollHeight-2)||(delta<0&&el.scrollTop>2)))return true;return false; }
pages.addEventListener('wheel',event=>{
  if(event.ctrlKey||event.shiftKey||Math.abs(event.deltaY)<4||document.querySelector('dialog[open]')||scrollableChild(event.target,event.deltaY))return;
  const time=performance.now(), gap=time-lastWheel;lastWheel=time;
  if(time<wheelUntil||(wheelUntil&&gap<180)){event.preventDefault();return;}
  wheelUntil=0;
  const index=currentIndex(), section=sections[index], top=section.offsetTop-pages.offsetTop, bottom=Math.max(top,top+section.offsetHeight-pages.clientHeight);
  const down=event.deltaY>0;
  if((down&&(pages.scrollTop>=bottom-4||bottom-top<100)&&index<sections.length-1)||(!down&&pages.scrollTop<=top+4&&index>0)){
    event.preventDefault();wheelUntil=time+850;goTo(index+(down?1:-1));
  } else if ((down&&pages.scrollTop<bottom&&pages.scrollTop+event.deltaY>bottom)||(!down&&pages.scrollTop>top&&pages.scrollTop+event.deltaY<top)) {
    event.preventDefault();wheelUntil=time+650;pages.scrollTo({top:down?bottom:top,behavior:reducedMotion.matches?'instant':'smooth'});
  }
},{passive:false});
function setActive(index){if(index===activeIndex&&sections[index].classList.contains('entered'))return;activeIndex=index;sections.forEach((section,i)=>section.classList.toggle('entered',i===index));for(const selector of ['.nav-link','.page-indicators a'])document.querySelectorAll(selector).forEach((link,i)=>{link.classList.toggle('active',i===index);if(i===index)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current')});if(index===2)loadLeaderboard();}
let scrollFrame=0;pages.addEventListener('scroll',()=>{cancelAnimationFrame(scrollFrame);scrollFrame=requestAnimationFrame(()=>setActive(currentIndex()))},{passive:true});
document.addEventListener('click',event=>{const link=event.target.closest('a[href^="#"]');if(!link)return;const index=sections.findIndex(section=>'#'+section.id===link.getAttribute('href'));if(index>=0){event.preventDefault();goTo(index);history.replaceState(null,'','#'+sections[index].id);}});
window.addEventListener('resize',()=>{wheelUntil=0});
setActive(0);
(async()=>{
  try {
    game=await api('game');let saved;try{saved=JSON.parse(storage.get('spectrum-order-'+game.date))}catch{}
    const ids=game.items.map(item=>item.id);
    order=Array.isArray(saved)&&saved.length===8&&new Set(saved).size===8&&saved.every(id=>ids.includes(id))?saved:game.attempts.length?game.attempts.at(-1).order.slice():ids;
    if(game.hints===3){const [low,high]=game.hintDetails.extremes;order=[low,...order.filter(id=>id!==low&&id!==high),high]}
    render();await loadLeaderboard();
  }catch(error){$('board').setAttribute('aria-busy','false');status('message','Unable to load today’s puzzle. '+error.message,true);$('board').innerHTML='<div class="loading-state">Please refresh to try again.</div>'}
  const index=sections.findIndex(section=>'#'+section.id===location.hash);if(index>=0)goTo(index);
})();
setInterval(()=>{if(activeIndex===2&&!document.hidden)loadLeaderboard()},30000);
