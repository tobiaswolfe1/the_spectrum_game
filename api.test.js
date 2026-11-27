const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const { createApp, validatePuzzle, validDate } = require('./server');
const examples = require('./puzzles');

async function fixture(t, date = '2026-11-27T12:00:00Z') {
  fs.mkdirSync(os.tmpdir(), { recursive: true });
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'spectrum-test-'));
  const salt = crypto.randomBytes(16).toString('hex');
  fs.writeFileSync(path.join(dataDir, 'admin.json'), JSON.stringify({email:'admin@example.test',salt,hash:crypto.scryptSync('test-fixture-password',salt,64).toString('hex')}));
  let clock = new Date(date), app, server, base;
  async function start() { app = createApp({dataDir, now:()=>clock}); server=http.createServer(app.handler);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));base='http://127.0.0.1:'+server.address().port; }
  await start();
  const close=()=>new Promise(resolve=>{server.close(resolve);server.closeAllConnections()});
  t.after(async()=>{await close();fs.rmSync(dataDir,{recursive:true,force:true})});
  function client(){let cookie='';return async(endpoint,data,headers={})=>{const response=await fetch(base+'/api/'+endpoint,{method:data===undefined?'GET':'POST',headers:{Cookie:cookie,...(data===undefined?{}:{'Content-Type':'application/json'}),...headers},...(data===undefined?{}:{body:JSON.stringify(data)})});const set=response.headers.get('set-cookie');if(set){const value=set.split(';')[0];const name=value.split('=')[0];cookie=cookie.split('; ').filter(item=>!item.startsWith(name+'=')).concat(value).filter(Boolean).join('; ')}return {status:response.status,body:await response.json()}}}
  return {client, get db(){return app.db}, restart:async()=>{await close();await start()}, advance:value=>{clock=new Date(value)}};
}
const submission = (game, order) => ({date:game.date, order, expectedAttempt:game.attempts.length});

test('admin routes require authentication; login and logout protect scheduled answers',async t=>{
 const f=await fixture(t), admin=f.client(), stranger=f.client();
 assert.equal((await admin('admin/dashboard')).status,401);
 assert.equal((await admin('admin/login',{email:'admin@example.test',password:'incorrect'})).status,401);
 assert.equal((await admin('admin/login',{email:'admin@example.test',password:'test-fixture-password'})).status,200);
 const dashboard=await admin('admin/dashboard');assert.equal(dashboard.status,200);assert.equal(dashboard.body.metrics.started,0);assert.equal(dashboard.body.metrics.solveRate,null);
 assert.equal((await stranger('admin/challenges',{date:'2026-11-28',...examples[0]})).status,401);
 assert.equal((await admin('admin/challenges',{date:'2026-11-28',...examples[0]})).status,200);
 await admin('admin/logout',{});assert.equal((await admin('admin/dashboard')).status,401);
});

test('malformed or repeated guesses do not consume attempts and answers stay hidden',async t=>{
 const f=await fixture(t), player=f.client();const initial=(await player('game')).body;
 assert.equal(initial.items.length,8);assert.equal(initial.number,1);assert.equal(initial.reveal,undefined);assert.equal(initial.hintDetails.axis,undefined);assert.ok(initial.items.every(item=>Object.keys(item).sort().join(',')==='id,label'));
 assert.equal((await player('submit',submission(initial,[initial.items[0].id]))).status,400);
 assert.equal((await player('game',{})).status,405);
 assert.equal((await player('game')).body.attempts.length,0);
 const order=initial.items.map(item=>item.id);const guess=(await player('submit',submission(initial,order))).body;assert.equal(guess.attempts.length,1);assert.equal(guess.reveal,undefined);
 assert.equal((await player('submit',submission(initial,order))).status,409);assert.equal((await player('game')).body.attempts.length,1);
});

test('hints are sequential, endpoints lock, and progress survives server restart',async t=>{
 const f=await fixture(t), player=f.client();let game=(await player('game')).body;
 for(let count=0;count<3;count++){game=(await player('hint',{date:game.date,expectedHints:count})).body;assert.equal(game.hints,count+1);assert.equal(game.reveal,undefined);if(count===0)assert.equal(game.hintDetails.axis,undefined);}
 const [low,high]=game.hintDetails.extremes;assert.ok(low&&high);
 assert.equal((await player('hint',{date:game.date,expectedHints:3})).status,400);
 const invalid=[high,...game.items.map(item=>item.id).filter(id=>id!==low&&id!==high),low];assert.equal((await player('submit',submission(game,invalid))).status,400);
 await f.restart();game=(await player('game')).body;assert.equal(game.hints,3);assert.equal(game.attempts.length,0);
});

test('completion creates one public leaderboard entry; metrics and nickname persist',async t=>{
 const f=await fixture(t), player=f.client(), another=f.client(), admin=f.client();
 await admin('admin/login',{email:'admin@example.test',password:'test-fixture-password'});
 let game=(await player('game')).body;const puzzle=(await admin('admin/dashboard')).body.puzzle;
 assert.equal((await admin('admin/challenges',{date:game.date,...examples[1]})).status,409);
 await player('profile',{name:'Curious Fox'});
 game=(await player('submit',submission(game,puzzle.items.map(item=>item.id)))).body;
 assert.equal(game.won,true);assert.equal(game.reveal.score,1000);
 assert.equal((await player('submit',submission(game,puzzle.items.map(item=>item.id)))).status,409);
 const board=(await player('leaderboard')).body;assert.equal(board.total,1);assert.equal(board.entries[0].name,'Curious Fox');assert.equal(board.entries[0].you,true);
 assert.equal((await another('leaderboard')).body.entries[0].you,false);
 assert.equal(JSON.stringify(board).includes(puzzle.axis),false);assert.ok(!Object.keys(board.entries[0]).includes('order'));
 const stats=(await admin('admin/dashboard')).body.metrics;assert.equal(stats.completed,1);assert.equal(stats.solved,1);assert.equal(stats.solveRate,100);assert.equal(stats.distribution[0],1);
 await f.restart();assert.equal((await player('game')).body.finished,true);assert.equal((await player('leaderboard')).body.total,1);assert.equal((await admin('admin/dashboard')).status,200);
});

test('five wrong guesses finish once, reveal the answer and enforce the limit',async t=>{
 const f=await fixture(t), player=f.client();let game=(await player('game')).body;const order=game.items.map(item=>item.id);
 for(let n=0;n<5;n++){game=(await player('submit',submission(game,order))).body;assert.equal(game.attempts.length,n+1);assert.equal(game.finished,n===4);if(n<4)assert.equal(game.reveal,undefined)}
 assert.equal(game.won,false);assert.equal(game.reveal.items.length,8);assert.equal((await player('leaderboard')).body.total,1);
 assert.equal((await player('hint',{date:game.date,expectedHints:0})).status,409);
 assert.equal((await player('submit',submission(game,order))).status,409);
});

test('scheduled challenge becomes daily at midnight UTC, without resetting the old day',async t=>{
 const f=await fixture(t,'2026-11-27T23:59:59Z'),admin=f.client(),player=f.client();
 await admin('admin/login',{email:'admin@example.test',password:'test-fixture-password'});
 const original=(await player('game')).body;const custom={...examples[2],axis:'Custom scheduled scale'};
 assert.equal((await admin('admin/challenges',{date:'2026-11-28',...custom})).status,200);
 f.advance('2026-11-28T00:00:00Z');
 const next=(await player('game')).body;assert.equal(next.date,'2026-11-28');assert.equal(next.number,2);assert.equal(next.attempts.length,0);
 assert.equal((await player('submit',submission(original,original.items.map(item=>item.id)))).status,409);
 const hint=(await player('hint',{date:next.date,expectedHints:0})).body;const hint2=(await player('hint',{date:next.date,expectedHints:hint.hints})).body;assert.equal(hint2.hintDetails.axis,'Custom scheduled scale');
 assert.equal((await admin('admin/challenges',{date:'2026-11-27',...custom})).status,400);
});

test('puzzle validation rejects ties, incomplete cards and invalid dates',()=>{
 assert.throws(()=>validatePuzzle({...examples[0],items:examples[0].items.slice(1)}));
 assert.throws(()=>validatePuzzle({...examples[0],items:examples[0].items.map(item=>({...item,value:1}))}));
 assert.throws(()=>validatePuzzle({...examples[0],items:examples[0].items.map(item=>({...item,value:'1'}))}));
 assert.equal(validDate('2026-02-30'),false);assert.equal(validDate('2026-11-28'),true);
});

test('cross-origin writes and unsafe public nicknames are rejected',async t=>{
 const f=await fixture(t),player=f.client();
 assert.equal((await player('profile',{name:'Curious Fox'},{Origin:'https://another.example'})).status,403);
 assert.equal((await player('profile',{name:'<script>alert(1)</script>'})).status,400);
 assert.equal((await player('profile',{name:'Curious Fox'})).status,200);
});

test('login throttling expires and does not reveal account details',async t=>{
 const f=await fixture(t),admin=f.client();
 for(let i=0;i<8;i++){const response=await admin('admin/login',{email:'unknown@example.test',password:'incorrect'});assert.equal(response.status,401);assert.equal(response.body.error,'The email or password is incorrect.')}
 assert.equal((await admin('admin/login',{email:'admin@example.test',password:'test-fixture-password'})).status,429);
 f.advance('2026-11-27T12:16:00Z');
 assert.equal((await admin('admin/login',{email:'admin@example.test',password:'test-fixture-password'})).status,200);
});

test('a final-attempt solve is accepted and leaderboard scores cannot be supplied by clients',async t=>{
 const f=await fixture(t),player=f.client(),admin=f.client();
 await admin('admin/login',{email:'admin@example.test',password:'test-fixture-password'});
 let game=(await player('game')).body;
 const wrong=game.items.map(item=>item.id),answer=(await admin('admin/dashboard')).body.puzzle.items.map(item=>item.id);
 for(let i=0;i<4;i++)game=(await player('submit',submission(game,wrong))).body;
 game=(await player('submit',{...submission(game,answer),score:999999})).body;
 assert.equal(game.won,true);assert.equal(game.attempts.length,5);assert.equal(game.reveal.score,600);
 const entries=(await player('leaderboard')).body.entries;assert.equal(entries.length,1);assert.equal(entries[0].score,600);
});


test('feedback goes to a private durable inbox with authenticated status updates',async t=>{
 const f=await fixture(t),player=f.client(),admin=f.client(),stranger=f.client();
 const body={name:'Curious Fox',topic:'idea',message:'I would love a challenge about musical instruments.'};
 assert.equal((await player('feedback',body)).status,201);
 assert.equal((await stranger('admin/feedback')).status,401);
 assert.equal((await stranger('admin/feedback/status',{id:f.db.feedback[0].id,status:'resolved'})).status,401);
 await admin('admin/login',{email:'admin@example.test',password:'test-fixture-password'});
 let inbox=(await admin('admin/feedback')).body;assert.equal(inbox.unread,1);assert.equal(inbox.entries[0].message,body.message);assert.equal(inbox.entries[0].status,'new');
 const id=inbox.entries[0].id;
 assert.equal((await admin('admin/feedback/status',{id,status:'read'})).status,200);
 assert.equal((await admin('admin/feedback')).body.unread,0);
 assert.equal((await admin('admin/feedback/status',{id,status:'resolved'})).status,200);
 assert.equal((await admin('admin/feedback/status',{id,status:'deleted'})).status,400);
 assert.equal((await admin('admin/feedback/status',{id:'missing',status:'read'})).status,404);
 await f.restart();inbox=(await admin('admin/feedback')).body;assert.equal(inbox.entries.length,1);assert.equal(inbox.entries[0].status,'resolved');
 const publicData=JSON.stringify((await player('leaderboard')).body)+JSON.stringify((await player('game')).body);
 assert.equal(publicData.includes(body.message),false);
});

test('feedback validates content, accepts anonymous notes and throttles abuse',async t=>{
 const f=await fixture(t),player=f.client();
 for(const data of [{topic:'idea',message:'short'},{topic:'bad',message:'A long enough thought'},{name:'x'.repeat(41),topic:'idea',message:'A long enough thought'},{topic:'idea',message:'x'.repeat(2001)}])assert.equal((await player('feedback',data)).status,400);
 assert.equal((await player('feedback',{topic:'bug',message:'The scale was difficult to see.'},{Origin:'https://another.example'})).status,403);
 for(let i=0;i<5;i++)assert.equal((await player('feedback',{topic:'bug',message:'The scale was difficult to see.'})).status,201);
 assert.equal(f.db.feedback[0].name,'Anonymous');assert.equal(f.db.feedback.length,5);
 assert.equal((await player('feedback',{topic:'bug',message:'The scale was difficult to see.'})).status,429);
 f.advance('2026-11-27T13:01:00Z');assert.equal((await player('feedback',{topic:'other',message:'Thank you for making this game.'})).status,201);
});

test('existing databases without feedback migrate without changing player progress',async t=>{
 const f=await fixture(t),player=f.client();const before=(await player('game')).body;
 delete f.db.feedback;await player('profile',{name:'Migration Fox'});await f.restart();
 assert.deepEqual(f.db.feedback,[]);assert.equal((await player('game')).body.date,before.date);
 assert.equal((await player('leaderboard')).body.playerName,'Migration Fox');
 assert.equal((await player('feedback',{topic:'idea',message:'A new idea after a database upgrade.'})).status,201);
});
