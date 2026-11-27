const $ = id => document.getElementById(id);
const escapeText = value => String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
let dashboard, activeTab='overview', loading=false;
async function api(endpoint,data){const response=await fetch('/api/admin/'+endpoint,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{});const result=await response.json();if(!response.ok){const error=new Error(result.error||'Something went wrong.');error.status=response.status;throw error}return result;}
function message(id,text,error=false){$(id).textContent=text;$(id).classList.toggle('error',error)}
function showLogin(){ $('login-section').hidden=false;$('studio').hidden=true;$('logout').hidden=true; }
function showStudio(){ $('login-section').hidden=true;$('studio').hidden=false;$('logout').hidden=false; }
const tabNames=['overview','challenges','editor','feedback'];
function selectTab(name,focus=false){activeTab=name;for(const tab of tabNames){const selected=tab===name;$(tab+'-tab').setAttribute('aria-selected',String(selected));$(tab+'-tab').tabIndex=selected?0:-1;$(tab+'-panel').hidden=!selected}if(focus)$(name+'-tab').focus();if(name==='feedback')loadFeedback();}
for(const name of tabNames){$(name+'-tab').onclick=()=>selectTab(name);$(name+'-tab').onkeydown=event=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){event.preventDefault();let index=tabNames.indexOf(name);index=event.key==='Home'?0:event.key==='End'?tabNames.length-1:(index+(event.key==='ArrowRight'?1:tabNames.length-1))%tabNames.length;selectTab(tabNames[index],true)}}}
function render(){
 const metrics=dashboard.metrics;
 $('studio-description').textContent=`${dashboard.puzzle.axis} · ${dashboard.date} · Updates every 30 seconds.`;
 $('stats-date').value=dashboard.date;$('stats-date').max=dashboard.today;$('challenge-date').min=dashboard.today;
 const cards=[['PLAYERS STARTED',metrics.started,`${metrics.active} still in progress`],['COMPLETIONS',metrics.completed,`${metrics.solved} solved · ${metrics.failed} finished without a solve`],['SOLVE RATE',metrics.solveRate===null?'—':metrics.solveRate+'%','Of completed games'],['AVERAGE SCORE',metrics.averageScore===null?'—':metrics.averageScore,metrics.averageAttempts===null?'Waiting for the first completion':`${metrics.averageAttempts} guesses · ${metrics.averageHints} hints on average`]];
 $('metrics').innerHTML=cards.map(([title,value,note])=>`<div class="metric"><span class="eyebrow">${title}</span><strong>${value}</strong><small>${note}</small></div>`).join('');
 $('current-axis').textContent=dashboard.puzzle.axis;$('current-category').textContent=dashboard.puzzle.category;
 $('answer-preview').innerHTML=dashboard.puzzle.items.map((item,i)=>`<div><span>${escapeText(item.label)}<strong>${escapeText(item.display)}</strong></span><b>${String(i+1).padStart(2,'0')}</b></div>`).join('');
 const max=Math.max(1,...metrics.distribution);
 $('distribution').innerHTML=metrics.distribution.map((count,i)=>`<div class="distribution-row"><span>${i+1} / 5</span><div class="distribution-track"><div class="distribution-bar" style="width:${count/max*100}%"></div></div><span class="distribution-count">${count}</span></div>`).join('');
 $('distribution-note').textContent=metrics.completed?`${metrics.solved} solved games · ${metrics.failed} unsolved completions`:'No completions yet. A blank chart means there is no data.';
 $('hint-stats').innerHTML=metrics.hints.map((count,i)=>`<div><strong>${count}</strong><span>${i} ${i===1?'hint':'hints'}</span></div>`).join('');
 $('recent-empty').hidden=!!dashboard.recent.length;
 $('recent-rows').innerHTML=dashboard.recent.map(row=>`<tr><td>${escapeText(row.name)}</td><td><span class="result-chip ${row.won?'':'failed'}">${row.won?'Solved':'Completed'}</span></td><td>${row.attempts} / 5</td><td>${row.hints}</td><td>${row.score}</td></tr>`).join('');
 $('challenge-rows').innerHTML=dashboard.challenges.map(challenge=>`<tr><td>${escapeText(challenge.date)}${challenge.date===dashboard.today?' <span class="source-tag">TODAY</span>':''}</td><td>${escapeText(challenge.axis)}<small>${escapeText(challenge.category)}</small></td><td><span class="source-tag">${challenge.custom?'Curated':'Example'}</span></td><td><span class="locked-label">${challenge.locked?'Locked · started':challenge.date<dashboard.today?'Past':challenge.custom?'Scheduled':'Fallback'}</span></td><td><button class="button small-button" data-date="${challenge.date}" data-action="${challenge.locked||challenge.date<dashboard.today?'stats':'edit'}">${challenge.locked||challenge.date<dashboard.today?'View results':challenge.custom?'Edit':'Create from this'}</button></td></tr>`).join('');
 for(const button of document.querySelectorAll('[data-action]'))button.onclick=()=>{const challenge=dashboard.challenges.find(row=>row.date===button.dataset.date);if(button.dataset.action==='stats'){$('stats-date').value=challenge.date;selectTab('overview');loadDashboard()}else fillEditor(challenge)};
}
async function loadDashboard(initial=false){
 if(loading)return;loading=true;$('refresh-stats').disabled=true;
 try{const date=initial?'':$('stats-date').value;dashboard=await api('dashboard'+(date?'?date='+encodeURIComponent(date):''));showStudio();render();message('studio-message','');if(initial){resetEditor();await loadFeedback(true)}return true}
 catch(error){if(error.status===401){showLogin();if(!initial)message('login-message','Your session expired. Please sign in again.')}else message(initial?'login-message':'studio-message',error.message,true);return false}
 finally{loading=false;$('refresh-stats').disabled=false}
}
$('toggle-password').onclick=()=>{const show=$('password').type==='password';$('password').type=show?'text':'password';$('toggle-password').textContent=show?'Hide':'Show';$('toggle-password').setAttribute('aria-label',show?'Hide password':'Show password')};
$('login-form').onsubmit=async event=>{event.preventDefault();$('login-button').disabled=true;message('login-message','');try{await api('login',{email:$('email').value,password:$('password').value});$('password').value='';await loadDashboard(true)}catch(error){message('login-message',error.message,true)}finally{$('login-button').disabled=false}};
$('logout').onclick=async()=>{try{await api('logout',{});showLogin();$('password').value='';message('login-message','You’re signed out.')}catch(error){message('studio-message',error.message,true)}};
$('refresh-stats').onclick=()=>loadDashboard();$('stats-date').onchange=()=>loadDashboard();

$('editor-items').innerHTML=Array.from({length:8},(_,i)=>`<div class="editor-item"><div class="editor-item-heading">CARD ${String(i+1).padStart(2,'0')}</div><div class="editor-item-fields"><div class="form-field"><label for="label-${i}">Card label</label><input id="label-${i}" data-field="label" maxlength="60" required placeholder="What the player sees"></div><div class="form-field"><label for="value-${i}">Numeric value</label><input id="value-${i}" data-field="value" type="number" step="any" required placeholder="e.g. 25"></div><div class="form-field"><label for="display-${i}">Display value</label><input id="display-${i}" data-field="display" maxlength="80" placeholder="e.g. 25 years"></div><div class="form-field"><label for="fact-${i}">Fun fact <span>Optional</span></label><textarea id="fact-${i}" data-field="fact" maxlength="350" rows="2" placeholder="A little discovery for the reveal"></textarea></div></div></div>`).join('');
function resetEditor(){
 $('challenge-form').reset();if(dashboard){let date=new Date(Date.parse(dashboard.today)+86400000);while(dashboard.challenges.some(row=>row.date===date.toISOString().slice(0,10)&&(row.custom||row.locked)))date=new Date(date.getTime()+86400000);$('challenge-date').value=date.toISOString().slice(0,10)}
 $('editor-title').textContent='Make a daily challenge.';$('save-challenge').textContent='Schedule challenge';message('editor-message','');
}
function fillEditor(challenge){resetEditor();$('challenge-date').value=challenge.date;for(const key of ['category','axis','unit'])$(key).value=challenge.puzzle[key];challenge.puzzle.items.forEach((item,i)=>{for(const key of ['label','value','display','fact'])$(key+'-'+i).value=item[key]??''});$('editor-title').textContent=challenge.custom?'Refine a daily challenge.':'Make this challenge yours.';$('save-challenge').textContent=challenge.custom?'Update challenge':'Schedule challenge';selectTab('editor');}
$('new-challenge').onclick=()=>{resetEditor();selectTab('editor');$('challenge-date').focus()};$('clear-editor').onclick=resetEditor;
$('challenge-form').onsubmit=async event=>{
 event.preventDefault();$('save-challenge').disabled=true;message('editor-message','');
 const data={date:$('challenge-date').value,category:$('category').value,axis:$('axis').value,unit:$('unit').value,items:Array.from({length:8},(_,i)=>({label:$('label-'+i).value,value:Number($('value-'+i).value),display:$('display-'+i).value,fact:$('fact-'+i).value}))};
 try{await api('challenges',data);message('editor-message',`Scheduled for ${data.date}. This challenge will appear automatically at 00:00 UTC.`);$('save-challenge').textContent='Update challenge';await loadDashboard()}
 catch(error){if(error.status===401)showLogin();message('editor-message',error.message,true)}finally{$('save-challenge').disabled=false}
};
loadDashboard(true);
setInterval(()=>{if(!$('studio').hidden&&activeTab!=='editor'&&!document.hidden){loadDashboard();loadFeedback(activeTab!=='feedback')}},30000);

let inbox=[];
function renderFeedback(){
 const filter=$('feedback-filter').value,entries=inbox.filter(entry=>filter==='all'||entry.status===filter);
 $('feedback-entries').innerHTML=entries.length?entries.map(entry=>`<article class="dashboard-card inbox-entry"><div class="inbox-entry-heading"><div><span class="source-tag">${escapeText(entry.topic.toUpperCase())}</span><h3>${escapeText(entry.name)}</h3><p class="dashboard-note">${escapeText(new Date(entry.createdAt).toLocaleString('en-GB',{timeZone:'UTC'}))} UTC · Daily ${escapeText(entry.date)}</p></div><span class="result-chip ${entry.status==='new'?'':'failed'}">${escapeText(entry.status)}</span></div><p class="inbox-body">${escapeText(entry.message)}</p><div class="inbox-actions">${['read','resolved','new'].filter(state=>state!==entry.status).map(state=>`<button class="button small-button" data-feedback-id="${entry.id}" data-feedback-status="${state}">${state==='new'?'Mark as new':state==='read'?'Mark as read':'Mark as resolved'}</button>`).join('')}</div></article>`).join(''):'<div class="dashboard-card admin-empty">No feedback here yet.</div>';
 for(const button of document.querySelectorAll('[data-feedback-id]'))button.onclick=async()=>{button.disabled=true;try{await api('feedback/status',{id:button.dataset.feedbackId,status:button.dataset.feedbackStatus});await loadFeedback()}catch(error){if(error.status===401)showLogin();message('inbox-message',error.message,true)}finally{button.disabled=false}};
}
async function loadFeedback(badgeOnly=false){
 try{const result=await api('feedback');inbox=result.entries;$('feedback-unread').textContent=result.unread?'('+result.unread+' new)':'';if(!badgeOnly){renderFeedback();message('inbox-message','')}}catch(error){if(error.status===401)showLogin();else message('inbox-message',error.message,true)}
}
$('feedback-filter').onchange=renderFeedback;$('refresh-feedback').onclick=()=>loadFeedback();
