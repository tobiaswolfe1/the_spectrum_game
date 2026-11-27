const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const examples = require('./puzzles');
const FIRST_PUZZLE_DATE = '2026-11-27';
const puzzleNumber = date => Math.max(1, Math.floor((Date.parse(date) - Date.parse(FIRST_PUZZLE_DATE)) / 86400000) + 1);

function feedback(order, answer) {
  return order.map((id, i) => { const distance = Math.abs(answer.indexOf(id) - i); return distance === 0 ? 'exact' : distance === 1 ? 'near' : 'far'; });
}
function score(order, answer, attempts, hints) {
  const error = order.reduce((n, id, i) => n + Math.abs(answer.indexOf(id) - i), 0);
  return Math.max(0, 1000 - error * 20 - (attempts - 1) * 100 - hints * 75);
}
function validDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}
function validatePuzzle(data) {
  const clean = (value, max) => typeof value === 'string' ? value.trim().slice(0, max) : '';
  const category = clean(data.category, 80), axis = clean(data.axis, 100), unit = clean(data.unit, 50);
  if (!category || !axis || !unit) throw new Error('Add a category, scale name and unit.');
  if (!Array.isArray(data.items) || data.items.length !== 8) throw new Error('A challenge needs exactly eight cards.');
  const items = data.items.map((item, index) => {
    if (!item || typeof item !== 'object') throw new Error('Each card needs a label and a number.');
    const label = clean(item.label, 60), display = clean(item.display, 80), fact = clean(item.fact, 350);
    if (!label || typeof item.value !== 'number' || !Number.isFinite(item.value)) throw new Error(`Card ${index + 1} needs a label and a valid numeric value.`);
    return { id: 'card-' + (index + 1), label, value: item.value, display: display || String(item.value), fact };
  }).sort((a, b) => a.value - b.value);
  if (new Set(items.map(item => item.value)).size !== 8) throw new Error('Every card must have a different numeric value.');
  if (new Set(items.map(item => item.label.toLowerCase())).size !== 8) throw new Error('Every card must have a different label.');
  return { category, axis, unit, items };
}

function createApp({ dataDir = path.join(__dirname, '.local'), now = () => new Date() } = {}) {
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, 'database.json');
  const db = fs.existsSync(dbPath) ? JSON.parse(fs.readFileSync(dbPath, 'utf8')) : { version: 1, players: {}, scheduled: {}, daily: {}, adminSessions: {} };
  db.feedback ||= [];
  const persist = () => { fs.writeFileSync(dbPath + '.tmp', JSON.stringify(db), { mode: 0o600 }); fs.renameSync(dbPath + '.tmp', dbPath); };
  const today = () => now().toISOString().slice(0, 10);
  const puzzleFor = date => db.daily[date] || db.scheduled[date] || examples[Math.abs(Math.floor(Date.parse(date) / 86400000)) % examples.length];
  const gamesFor = date => Object.values(db.players).map(player => ({ player, game: player.games[date] })).filter(row => row.game);
  const hash = value => crypto.createHash('sha256').update(value).digest('hex');
  const limits = new Map();
  function limited(key, max, period) {
    const time = now().getTime();
    if (limits.size > 10000) for (const [id, item] of limits) if (item.reset <= time) limits.delete(id);
    let entry = limits.get(key);
    if (!entry || entry.reset <= time) { entry = { count: 0, reset: time + period }; limits.set(key, entry); }
    return ++entry.count > max;
  }
  function publicState(date, game) {
    const puzzle = puzzleFor(date), answer = puzzle.items.map(item => item.id);
    return { date, number: puzzleNumber(date), items: puzzle.items.map(({ id, label }) => ({ id, label })).sort((a, b) => a.label.localeCompare(b.label)), attempts: game.attempts, hints: game.hints,
      hintDetails: game.hints ? { category: puzzle.category, ...(game.hints >= 2 ? { axis: puzzle.axis } : {}), ...(game.hints === 3 ? { extremes: [answer[0], answer[7]] } : {}) } : {},
      finished: game.finished, won: !!game.won, ...(game.finished ? { reveal: { axis: puzzle.axis, unit: puzzle.unit, items: puzzle.items, score: game.score } } : {}) };
  }
  async function handler(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const send = (status, data) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(data)); };
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; img-src 'self' data:; frame-ancestors 'none'; form-action 'self'");
    if (!url.pathname.startsWith('/api/')) {
      const file = ['/', '/creators'].includes(url.pathname) ? 'index.html' : url.pathname === '/admin' ? 'admin.html' : url.pathname.slice(1);
      if (!['index.html', 'admin.html', 'style.css', 'night.css', 'editorial.css', 'theme.css', 'theme.js', 'app.js', 'admin.js', 'admin.css', 'favicon.svg'].includes(file)) return send(404, { error: 'Not found' });
      const types = { '.css': 'text/css', '.js': 'application/javascript', '.html': 'text/html', '.svg': 'image/svg+xml' };
      res.writeHead(200, { 'Content-Type': types[path.extname(file)] + '; charset=utf-8', 'Cache-Control': 'no-cache' });
      fs.createReadStream(path.join(__dirname, 'public', file)).pipe(res); return;
    }
    try {
      const cookies = Object.fromEntries((req.headers.cookie || '').split(';').map(value => value.trim().split('=')));
      const secure = process.env.COOKIE_SECURE === 'true' ? '; Secure' : '';
      const cookie = (name, value, age) => res.setHeader('Set-Cookie', `${name}=${value}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${age}${secure}`);
      if (req.method === 'POST') {
        if (req.headers.origin && req.headers.origin !== `http://${req.headers.host}` && req.headers.origin !== `https://${req.headers.host}`) return send(403, { error: 'Request origin is not allowed.' });
        if (!req.headers['content-type']?.startsWith('application/json')) return send(415, { error: 'Send JSON data.' });
      }
      let data = {};
      if (req.method === 'POST') {
        let body = '';
        for await (const chunk of req) { body += chunk; if (body.length > 32768) return send(413, { error: 'Request is too large.' }); }
        try { data = JSON.parse(body || '{}'); } catch { return send(400, { error: 'Invalid JSON.' }); }
        if (!data || Array.isArray(data) || typeof data !== 'object') return send(400, { error: 'Invalid request.' });
      }
      if (url.pathname === '/api/admin/login' && req.method === 'POST') {
        if (limited('login:' + req.socket.remoteAddress, 8, 15 * 60 * 1000)) return send(429, { error: 'Too many login attempts. Try again in 15 minutes.' });
        const authPath = path.join(dataDir, 'admin.json');
        if (!fs.existsSync(authPath)) return send(503, { error: 'Admin credentials have not been configured on this server.' });
        const auth = JSON.parse(fs.readFileSync(authPath, 'utf8'));
        const password = typeof data.password === 'string' ? data.password : '';
        const actual = crypto.scryptSync(password.slice(0, 256), auth.salt, 64);
        const correct = crypto.timingSafeEqual(actual, Buffer.from(auth.hash, 'hex'));
        if (!correct || typeof data.email !== 'string' || data.email.trim().toLowerCase() !== auth.email) return send(401, { error: 'The email or password is incorrect.' });
        const token = crypto.randomBytes(32).toString('hex');
        for (const [id, expires] of Object.entries(db.adminSessions)) if (expires <= now().getTime()) delete db.adminSessions[id];
        db.adminSessions[hash(token)] = now().getTime() + 8 * 60 * 60 * 1000; persist(); cookie('spectrum_admin', token, 28800); return send(200, { ok: true });
      }
      if (url.pathname.startsWith('/api/admin/')) {
        const session = cookies.spectrum_admin && db.adminSessions[hash(cookies.spectrum_admin)];
        if (!session || session <= now().getTime()) return send(401, { error: 'Please log in to continue.' });
        if (url.pathname === '/api/admin/logout' && req.method === 'POST') { delete db.adminSessions[hash(cookies.spectrum_admin)]; persist(); cookie('spectrum_admin', '', 0); return send(200, { ok: true }); }
        if (url.pathname === '/api/admin/feedback' && req.method === 'GET') {
          return send(200, { entries: db.feedback.slice().reverse(), unread: db.feedback.filter(item => item.status === 'new').length });
        }
        if (url.pathname === '/api/admin/feedback/status' && req.method === 'POST') {
          if (!['new', 'read', 'resolved'].includes(data.status)) return send(400, { error: 'Choose a valid feedback status.' });
          const entry = db.feedback.find(item => item.id === data.id);
          if (!entry) return send(404, { error: 'Feedback not found.' });
          entry.status = data.status; persist(); return send(200, { ok: true });
        }
        if (url.pathname === '/api/admin/dashboard' && req.method === 'GET') {
          const date = url.searchParams.get('date') || today(); if (!validDate(date) || date > today()) return send(400, { error: 'Choose today or a past date.' });
          const rows = gamesFor(date), completed = rows.filter(row => row.game.finished), wins = completed.filter(row => row.game.won);
          const mean = (list, fn) => list.length ? Math.round(list.reduce((sum, row) => sum + fn(row), 0) / list.length * 10) / 10 : null;
          const distribution = [1, 2, 3, 4, 5].map(n => wins.filter(row => row.game.attempts.length === n).length);
          const dates = new Set([...Object.keys(db.scheduled), ...Object.keys(db.daily)]);
          for (let i = 0; i < 7; i++) dates.add(new Date(Date.parse(today()) + i * 86400000).toISOString().slice(0, 10));
          return send(200, { today: today(), date, puzzle: puzzleFor(date), metrics: { started: rows.length, completed: completed.length, active: rows.length - completed.length, solved: wins.length, failed: completed.length - wins.length, solveRate: completed.length ? Math.round(wins.length / completed.length * 100) : null, averageAttempts: mean(completed, row => row.game.attempts.length), averageScore: mean(completed, row => row.game.score), averageHints: mean(completed, row => row.game.hints), distribution, hints: [0, 1, 2, 3].map(n => rows.filter(row => row.game.hints === n).length) },
            recent: completed.sort((a, b) => b.game.completedAt.localeCompare(a.game.completedAt)).slice(0, 30).map(({ player, game }) => ({ name: player.name, score: game.score, attempts: game.attempts.length, hints: game.hints, won: game.won, completedAt: game.completedAt })),
            challenges: [...dates].sort().map(day => ({ date: day, axis: puzzleFor(day).axis, category: puzzleFor(day).category, custom: !!db.scheduled[day], locked: !!db.daily[day], puzzle: puzzleFor(day) })) });
        }
        if (url.pathname === '/api/admin/challenges' && req.method === 'POST') {
          if (!validDate(data.date) || data.date < today()) return send(400, { error: 'Choose today or a future date.' });
          if (db.daily[data.date]) return send(409, { error: 'Players have already started this challenge. Choose another date.' });
          let puzzle; try { puzzle = validatePuzzle(data); } catch (error) { return send(400, { error: error.message }); }
          db.scheduled[data.date] = puzzle; persist(); return send(200, { ok: true, date: data.date });
        }
        return send(404, { error: 'Not found' });
      }
      let sid = cookies.spectrum;
      if (!sid || !db.players[sid]) {
        sid = crypto.randomUUID(); db.players[sid] = { name: 'Player ' + crypto.randomBytes(3).toString('hex').toUpperCase(), games: {} }; cookie('spectrum', sid, 31536000); persist();
      }
      const player = db.players[sid], date = today();
      if (url.pathname === '/api/feedback' && req.method === 'POST') {
        const name = typeof data.name === 'string' ? data.name.trim() : '';
        const message = typeof data.message === 'string' ? data.message.trim() : '';
        if (name.length > 40 || message.length < 10 || message.length > 2000 || !['idea', 'bug', 'challenge', 'other'].includes(data.topic)) return send(400, { error: 'Choose a topic and write 10–2,000 characters. Names can be up to 40 characters.' });
        if (limited('feedback:' + req.socket.remoteAddress, 5, 60 * 60 * 1000)) return send(429, { error: 'Thanks for sharing your thoughts. Please wait an hour before sending more feedback.' });
        db.feedback.push({ id: crypto.randomUUID(), name: name || 'Anonymous', topic: data.topic, message, date, createdAt: now().toISOString(), status: 'new' });
        persist(); return send(201, { ok: true });
      }
      if (url.pathname === '/api/leaderboard' && req.method === 'GET') {
        const entries = gamesFor(date).filter(row => row.game.finished).sort((a, b) => b.game.score - a.game.score || Number(b.game.won) - Number(a.game.won) || a.game.completedAt.localeCompare(b.game.completedAt)).map(({ player: user, game }, index) => ({ rank: index + 1, name: user.name, score: game.score, attempts: game.attempts.length, hints: game.hints, won: game.won, you: user === player }));
        return send(200, { date, number: puzzleNumber(date), total: entries.length, entries, playerName: player.name });
      }
      if (url.pathname === '/api/profile' && req.method === 'POST') {
        if (typeof data.name !== 'string' || !/^[\p{L}\p{N} ._-]{2,24}$/u.test(data.name.trim())) return send(400, { error: 'Use 2–24 letters, numbers, spaces, dots, hyphens or underscores.' });
        player.name = data.name.trim(); persist(); return send(200, { name: player.name });
      }
      if (!['/api/game', '/api/hint', '/api/submit'].includes(url.pathname)) return send(404, { error: 'Not found' });
      if ((url.pathname === '/api/game' && req.method !== 'GET') || (url.pathname !== '/api/game' && req.method !== 'POST')) return send(405, { error: 'Method not allowed' });
      if (!db.daily[date]) db.daily[date] = structuredClone(puzzleFor(date));
      if (!player.games[date]) { player.games[date] = { attempts: [], hints: 0, finished: false, startedAt: now().toISOString() }; persist(); }
      const game = player.games[date], answer = puzzleFor(date).items.map(item => item.id);
      if (url.pathname === '/api/game' && req.method === 'GET') return send(200, publicState(date, game));
      if (req.method !== 'POST') return send(405, { error: 'Method not allowed' });
      if (limited('game:' + sid, 40, 60000)) return send(429, { error: 'Please wait a minute before trying again.' });
      if (data.date !== date) return send(409, { error: 'A new daily puzzle is ready. Refresh to play.' });
      if (game.finished) return send(409, { error: 'This challenge is already complete.' });
      if (url.pathname === '/api/hint') {
        if (game.hints >= 3) return send(400, { error: 'All three hints have been used.' });
        if (data.expectedHints !== game.hints) return send(409, { error: 'Your game changed in another tab. Refresh to continue.' });
        game.hints++; persist(); return send(200, publicState(date, game));
      }
      if (data.expectedAttempt !== game.attempts.length) return send(409, { error: 'This guess was already received or your game changed. Refresh to continue.' });
      const order = data.order;
      if (!Array.isArray(order) || order.length !== 8 || new Set(order).size !== 8 || order.some(id => !answer.includes(id))) return send(400, { error: 'Arrange all eight cards before submitting.' });
      if (game.hints === 3 && (order[0] !== answer[0] || order[7] !== answer[7])) return send(400, { error: 'Keep the locked cards at the ends.' });
      const result = feedback(order, answer); game.attempts.push({ order, feedback: result }); game.won = result.every(value => value === 'exact'); game.finished = game.won || game.attempts.length >= 5;
      if (game.finished) { game.score = score(order, answer, game.attempts.length, game.hints); game.completedAt = now().toISOString(); }
      persist(); return send(200, publicState(date, game));
    } catch (error) { console.error('Request failed:', error.message); if (!res.headersSent) send(500, { error: 'Unable to save your request. Please try again.' }); }
  }
  return { handler, db };
}
if (require.main === module) { const app = createApp(); http.createServer(app.handler).listen(process.env.PORT || 3000, () => console.log('The Spectrum is running at http://localhost:' + (process.env.PORT || 3000))); }
module.exports = { createApp, feedback, score, validatePuzzle, validDate, puzzleNumber };
