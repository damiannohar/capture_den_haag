import { COLORS, NAMES, SYMS, RING, AREAS, L2, L3, BONUS, PU, GAME_MINUTES, OUTER_CLOSE, MIDDLE_CLOSE, FIRST_BONUS, BONUS_EVERY } from './data.js';
import * as B from './backend.js';

const END = GAME_MINUTES;
const IDX = (() => { const c = [0, 0, 0]; return AREAS.map(a => c[a[2]]++); })();

/* ---------- hulpjes ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = m => { m = Math.max(0, Math.floor(m)); return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); };
const rnd = a => a[Math.floor(Math.random() * a.length)];
const uidGen = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
let tt; function toast(m) { const e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 3500); }
const LS = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };

/* ---------- toestand ---------- */
let me = null, account = null, isInst = false, ready = false;
let view = 'home', role = null, code = null, G = null, subs = [], acts = [], players = [], myGames = [], unsubs = [];
let tab = 'opdracht', sel = null, draft, err = '', loginErr = '';
const freshDraft = (type = 'claim') => ({ area: sel, entered: false, text: '', extra: '', photo: null, type, busy: false, gpsMsg: '' });
draft = freshDraft();

function gt(g = G) { if (!g || g.status === 'lobby') return 0; if (g.status === 'end') return g.endT ?? END; const now = g.pausedAt || Date.now(); return Math.min(END, (now - g.startedAt - (g.pausedMs || 0)) / 60000 * g.speed); }
const T = i => G.teams[i];
const val = i => RING[AREAS[i][2]][1];
function score(t) { let open = 0; G.areas.forEach((a, i) => { if (a.owner === t.id && !a.closed) open += val(i); }); const area = t.banked + open; return { fixed: t.fixed, area, bonus: t.bonus, total: t.fixed + area + t.bonus }; }
function taskFor(i) { const a = G.areas[i]; if (a.level === 0) return [AREAS[i][3], 'Het antwoord is in dit gebied te vinden: kijk goed om je heen.', 1]; const p = a.level === 1 ? L2 : L3; const x = p[(i + a.level) % p.length]; return [x[0], x[1], Math.min(3, a.level + 1)]; }
function phaseOf(t) { return t < OUTER_CLOSE.start ? ['Fase 1', 'alle 22 gebieden open'] : t < MIDDLE_CLOSE.start ? ['Fase 2', 'buitenring sluit'] : t < MIDDLE_CLOSE.start + 8 * MIDDLE_CLOSE.step ? ['Fase 3', 'middenring sluit'] : ['Fase 4', 'strijd om het centrum']; }
function blockReason(t, i) {
  const a = G.areas[i], now = gt();
  if (G.status !== 'play') return G.status === 'lobby' ? 'Het spel is nog niet gestart.' : 'Het spel is afgelopen.';
  if (G.pausedAt) return 'Het spel staat op pauze.';
  if (a.closed) return 'Dit gebied is gesloten.'; if (a.owner === t.id) return 'Dit gebied is al van jullie.';
  if (t.freeze > now) return 'Jullie zijn bevroren tot ' + fmt(t.freeze) + '.'; if (a.lock > now) return 'Dit gebied is gelockt tot ' + fmt(a.lock) + '.';
  return '';
}
const tchip = t => `<span class="chip" style="background:${t.color};color:#fff">${t.sym} ${esc(t.name)}</span>`;
const myTeam = () => { const p = players.find(p => p._id === me); return p && p.team != null && G && G.teams[p.team] ? G.teams[p.team] : null; };
const gpath = (...p) => ['games', code, ...p].join('/');

/* ---------- verbinding ---------- */
function stopSubs() { unsubs.forEach(u => { try { u(); } catch (e) {} }); unsubs = []; }
const onErr = e => { console.warn(e); toast(e && e.code === 'permission-denied' ? 'Geen toegang tot deze gegevens' : 'Verbinding met de server is verbroken'); };
async function ensureSignedIn() { if (me) return true; try { await B.signInAnon(); for (let i = 0; i < 50 && !me; i++) await new Promise(r => setTimeout(r, 100)); return !!me; } catch (e) { toast('Inloggen mislukt. Staat "Anoniem inloggen" aan in Firebase?'); return false; } }

/* ---------- instructeur: spel aanmaken ---------- */
function newCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; return Array.from({ length: 5 }, () => rnd([...A])).join(''); }
async function createGame(f) {
  let c, tries = 0; do { c = newCode(); tries++; } while (tries < 5 && (await B.dget('games/' + c)).exists);
  const sh = () => [...Array(8).keys()].sort(() => Math.random() - .5), o1 = sh(), o2 = sh();
  const g = {
    code: c, title: f.title || 'Capture Den Haag', status: 'lobby', createdBy: me, created: Date.now(), speed: +f.speed, autoBonus: f.autoBonus, gps: f.gps, auto: false,
    startedAt: 0, pausedAt: 0, pausedMs: 0, nextBonus: FIRST_BONUS, bonus: null, log: [],
    teams: Array.from({ length: +f.n }, (_, i) => ({ id: i, name: NAMES[i], color: COLORS[i], sym: SYMS[i], fixed: 0, bonus: 0, banked: 0, pu: [], freeze: 0, ghost: 0, shield: false, double: false, sabotage: false, hint: false })),
    areas: AREAS.map((a, i) => ({ owner: null, level: 0, closed: false, lock: 0, warned: false, closeAt: a[2] === 2 ? OUTER_CLOSE.start + o2[IDX[i]] * OUTER_CLOSE.step : a[2] === 1 ? MIDDLE_CLOSE.start + o1[IDX[i]] * MIDDLE_CLOSE.step : END }))
  };
  await B.dset('games/' + c, g); return c;
}

/* ---------- instructeur: spelmotor (draait in het scherm van de instructeur) ---------- */
let writing = false, dirty = false;
function persist() { dirty = true; if (!writing) flush(); }
async function flush() { writing = true; while (dirty) { dirty = false; try { await B.dset(gpath(), JSON.parse(JSON.stringify(G))); } catch (e) { toast('Opslaan mislukt, nieuwe poging…'); dirty = true; await new Promise(r => setTimeout(r, 2000)); } } writing = false; }
function log(msg) { G.log.unshift({ t: gt(), msg }); G.log.length = Math.min(G.log.length, 40); }
function capture(t, i) {
  const a = G.areas[i], prev = a.owner; if (prev === null) t.fixed++; a.owner = t.id; a.level++; if (t.double) { t.bonus += val(i); t.double = false; }
  log(prev === null ? `${t.name} verovert ${AREAS[i][0]} (+1 vast, +${val(i)} gebied)` : `${t.name} pakt ${AREAS[i][0]} af van ${T(prev).name}`);
}
const setSub = (id, status) => B.dupdate(gpath('subs', id), { status }).catch(() => toast('Status opslaan mislukt'));
function approve(id, ok) {
  const q = subs.find(s => s._id === id); if (!q || q.status !== 'pending') return; const t = T(q.team);
  if (!ok) { setSub(id, 'afgekeurd'); log(`Inzending van ${t.name} afgekeurd`); persist(); return render(); }
  if (q.type === 'bonus') {
    if (!G.bonus || G.bonus.id !== q.bonus || G.bonus.winner != null) { setSub(id, 'te laat'); return; }
    G.bonus.winner = t.id; t.bonus++; const k = rnd(Object.keys(PU)); t.pu.push(k); setSub(id, 'goedgekeurd');
    subs.filter(s => s.type === 'bonus' && s.bonus === q.bonus && s.status === 'pending' && s._id !== id).forEach(s => setSub(s._id, 'te laat'));
    log(`${t.name} wint de bonusopdracht: +1 bonuspunt en power-up ${PU[k][0]}`); persist(); return render();
  }
  const a = G.areas[q.area];
  if (a.level !== q.level || blockReason(t, q.area)) { setSub(id, 'verlopen'); log(`Inzending van ${t.name} voor ${AREAS[q.area][0]} verlopen: het gebied is intussen veranderd`); persist(); return render(); }
  setSub(id, 'goedgekeurd'); capture(t, q.area); persist(); render();
}
const seen = new Set();
function engineSubs() {
  for (const s of subs) {
    if (s.status !== 'pending' || seen.has(s._id)) continue; seen.add(s._id);
    const t = T(s.team); if (t && s.type === 'claim') { if (t.sabotage && s.extra) { t.sabotage = false; persist(); } if (t.hint) { t.hint = false; persist(); } }
    if (G.auto) setTimeout(() => approve(s._id, true), 600);
  }
}
function engineActs() {
  for (const a of acts) {
    if (a.status !== 'pending' || seen.has(a._id)) continue; seen.add(a._id);
    const t = T(a.team), k = a.k, i = t ? t.pu.indexOf(k) : -1;
    if (i < 0) { B.dupdate(gpath('acts', a._id), { status: 'ongeldig' }).catch(() => {}); continue; }
    const now = gt(), tg = a.target != null ? T(a.target) : null;
    const hostile = (fn, lbl) => { if (!tg) return; if (tg.shield) { tg.shield = false; log(`Shield van ${tg.name} blokkeert ${lbl} van ${t.name}`); } else { fn(); log(`${t.name} zet ${lbl} in op ${tg.name}`); } };
    if (k === 'freeze') hostile(() => tg.freeze = now + 5, 'Freeze');
    else if (k === 'sabotage') hostile(() => tg.sabotage = true, 'Sabotage');
    else if (k === 'lock') { const ar = G.areas[a.target]; if (ar && ar.owner === t.id) { ar.lock = now + 10; log(`${t.name} lockt ${AREAS[a.target][0]} voor 10 minuten`); } }
    else if (k === 'plus') { t.fixed++; log(`${t.name} krijgt een extra vast punt`); }
    else if (k === 'ghost') { t.ghost = now + 10; log(`${t.name} is 10 minuten onzichtbaar`); }
    else if (k === 'shield') { t.shield = true; log(`${t.name} activeert een Shield`); }
    else if (k === 'hint') { t.hint = true; log(`${t.name} krijgt een hint bij de volgende opdracht`); }
    else if (k === 'double') { t.double = true; log(`${t.name} zet Double Points klaar`); }
    t.pu.splice(i, 1); B.dupdate(gpath('acts', a._id), { status: 'uitgevoerd' }).catch(() => {}); persist(); render(true);
  }
}
function sendBonus() { G.bonus = { id: uidGen(), text: rnd(BONUS), at: gt(), winner: null }; log('Nieuwe bonusopdracht: ' + G.bonus.text); persist(); }
function endGame() { const t = gt(); G.status = 'end'; G.endT = t; G.areas.forEach((a, i) => { if (!a.closed && a.owner !== null) { T(a.owner).banked += val(i); a.closed = true; } }); log('Eindsignaal! De punten zijn opgeteld.'); persist(); }
function engineTick() {
  if (role !== 'inst' || !G || G.status !== 'play' || G.pausedAt) return; let ch = false; const t = gt();
  G.areas.forEach((a, i) => {
    if (a.closed || a.closeAt >= END) return;
    if (!a.warned && t >= a.closeAt - 5) { a.warned = true; log(`${AREAS[i][0]} sluit over 5 minuten`); ch = true; }
    if (t >= a.closeAt) {
      a.closed = true; ch = true;
      if (a.owner !== null) { T(a.owner).banked += val(i); log(`${AREAS[i][0]} gesloten: ${val(i)} gebiedspunten definitief voor ${T(a.owner).name}`); } else log(`${AREAS[i][0]} gesloten`);
      subs.filter(s => s.area === i && s.status === 'pending').forEach(s => setSub(s._id, 'verlopen'));
    }
  });
  if (G.autoBonus && t >= G.nextBonus && t < END - 10) { G.nextBonus += BONUS_EVERY; sendBonus(); ch = true; }
  if (t >= END) { endGame(); return render(); }
  if (ch) { persist(); render(true); }
}

/* ---------- een spel openen ---------- */
async function openGame(c, r) {
  stopSubs(); code = c; role = r; G = null; subs = []; acts = []; players = []; sel = null; draft = freshDraft(); tab = r === 'inst' ? 'subs' : 'opdracht'; seen.clear(); view = 'game'; render();
  let snap; try { snap = await B.dget('games/' + c); } catch (e) { snap = { exists: false }; }
  if (!snap.exists) { view = 'home'; err = 'Deze code bestaat niet. Controleer de code bij je instructeur.'; LS.set('cdh', null); return render(); }
  G = snap.data();
  if (r === 'inst' && G.createdBy !== me) { view = 'inst'; toast('Dit spel is door een andere instructeur aangemaakt.'); return render(); }
  LS.set('cdh', { code: c, role: r });
  unsubs.push(B.watchColl(gpath('players'), null, d => { players = d; render(true); }, onErr));
  unsubs.push(B.watchColl(gpath('subs'), null, d => { subs = d.sort((a, b) => b.created - a.created); if (role === 'inst') engineSubs(); render(true); }, onErr));
  unsubs.push(B.watchColl(gpath('acts'), null, d => { acts = d; if (role === 'inst') engineActs(); else render(true); }, onErr));
  if (r === 'play') unsubs.push(B.watchDoc(gpath(), s => { if (s.exists) { G = s.data(); render(true); } }, onErr));
  render();
}
async function chooseTeam(i) {
  const name = (LS.get('cdh-name') || '').slice(0, 30);
  try { await B.dset(gpath('players', me), { team: i, name, joined: Date.now() }); toast('Je zit in team ' + G.teams[i].name); } catch (e) { toast('Aanmelden mislukt'); }
}

/* ---------- deelnemer: GPS, insturen, power-ups ---------- */
function distance(la1, lo1, la2, lo2) { const R = 6371000, r = x => x * Math.PI / 180, a = Math.sin(r(la2 - la1) / 2) ** 2 + Math.cos(r(la1)) * Math.cos(r(la2)) * Math.sin(r(lo2 - lo1) / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(a)); }
function checkGPS(i) {
  return new Promise(res => {
    if (!navigator.geolocation) return res({ ok: false, msg: 'Deze telefoon of browser ondersteunt geen locatie.' });
    navigator.geolocation.getCurrentPosition(p => {
      const [, , , , la, lo, rad] = AREAS[i], d = distance(p.coords.latitude, p.coords.longitude, la, lo), marge = Math.min(150, p.coords.accuracy || 0);
      res(d <= rad + marge ? { ok: true } : { ok: false, msg: `Jullie zijn nog ongeveer ${Math.round(d - rad)} meter van ${AREAS[i][0]} verwijderd.` });
    }, () => res({ ok: false, msg: 'Geef de site toestemming om je locatie te gebruiken en probeer het opnieuw.' }), { enableHighAccuracy: true, timeout: 15000, maximumAge: 10000 });
  });
}
function shrink(file) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, 800 / Math.max(im.width, im.height)); const c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .6)); }; im.onerror = rej; im.src = r.result; }; r.onerror = rej; r.readAsDataURL(file); }); }
async function submit() {
  const t = myTeam(); if (!t || draft.busy) return; draft.busy = true; render(true);
  const id = uidGen(), base = { team: t.id, uid: me, text: draft.text.trim(), extra: draft.extra.trim(), photo: draft.photo, status: 'pending', created: Date.now(), t: gt() };
  const d = draft.type === 'bonus' ? { ...base, type: 'bonus', bonus: G.bonus.id, task: G.bonus.text } : { ...base, type: 'claim', area: draft.area, level: G.areas[draft.area].level, task: taskFor(draft.area)[0] };
  try { await B.dset(gpath('subs', id), d); draft = freshDraft(); toast('Ingezonden – de instructeur beoordeelt jullie bewijs'); } catch (e) { draft.busy = false; toast('Insturen mislukt. Probeer het opnieuw.'); }
  render();
}
async function usePU(k, target) { const t = myTeam(); try { await B.dset(gpath('acts', uidGen()), { team: t.id, uid: me, k, target, status: 'pending', created: Date.now() }); toast(PU[k][0] + ' wordt ingezet…'); } catch (e) { toast('Inzetten mislukt'); } }

/* ---------- kaart ---------- */
const pt = (r, a) => [(r * Math.cos(a * Math.PI / 180)).toFixed(1), (r * Math.sin(a * Math.PI / 180)).toFixed(1)];
function wedge(r0, r1, a0, a1) { const [x0, y0] = pt(r1, a0), [x1, y1] = pt(r1, a1), [x2, y2] = pt(r0, a1), [x3, y3] = pt(r0, a0); return `M${x0} ${y0}A${r1} ${r1} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${r0} ${r0} 0 0 0 ${x3} ${y3}Z`; }
function mapSVG(state, teams, labels = true) {
  const t = labels ? gt() : 0;
  let h = '<defs><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="var(--neu)"/><line x1="0" y1="0" x2="0" y2="7" stroke="#8a948d" stroke-width="2.5"/></pattern></defs><circle r="266" fill="none" stroke="var(--line)" stroke-dasharray="3 6"/>';
  AREAS.forEach((A, i) => {
    const a = state[i], [, , r0, r1, n, off] = RING[A[2]], step = 360 / n, a0 = -90 - step / 2 + IDX[i] * step + off, a1 = a0 + step;
    const own = a.owner != null ? teams[a.owner] : null, fill = a.closed ? 'url(#hatch)' : own ? own.color : 'var(--neu)';
    const warn = labels && G && G.status === 'play' && !a.closed && a.closeAt < END && t >= a.closeAt - 5;
    h += `<path class="sec${labels && sel === i ? ' sel' : ''}${warn ? ' warn' : ''}" data-id="${i}" d="${wedge(r0, r1, a0 + .6, a1 - .6)}" fill="${fill}" fill-opacity="${own && !a.closed ? .88 : 1}"><title>${esc(A[0])}</title></path>`;
    if (!labels) return;
    const rm = A[2] === 0 ? (r0 + r1) / 2 + 6 : (r0 + r1) / 2, [cx, cy] = pt(rm, (a0 + a1) / 2), col = own && !a.closed ? '#fff' : 'var(--ink)', fs = A[2] === 0 ? 10.5 : 12, lines = A[1].split('|'); const y = +cy - (lines.length - 1) * fs / 2 - 5;
    h += `<text class="lbl" x="${cx}" y="${y}" fill="${col}" font-size="${fs}">${lines.map((l, j) => `<tspan x="${cx}" dy="${j ? fs + 1 : 0}">${esc(l)}</tspan>`).join('')}</text>`;
    h += `<text class="lbl" x="${cx}" y="${y + lines.length * (fs + 1) + 3}" fill="${col}" font-size="${fs + 1}" opacity=".9">${esc((own ? own.sym + ' ' : '') + '•'.repeat(val(i)) + (a.lock > t ? ' ⊘' : ''))}</text>`;
  });
  return h + '<circle r="18" fill="var(--deep)"/><circle r="6" fill="var(--yel)"/>';
}

/* ---------- schermen ---------- */
function renderTop() {
  const r = $('#topr');
  if (view !== 'game' || !G) { r.innerHTML = account ? `<span class="sm" style="opacity:.8">${esc(account)}</span><button id="logout">Uitloggen</button>` : ''; return; }
  const t = gt(), [p, d] = phaseOf(t);
  r.innerHTML = `<div class="phase">${G.status === 'lobby' ? 'Wachtruimte' : G.status === 'end' ? 'Afgelopen' : `${p} · ${d}${G.pausedAt ? ' · gepauzeerd' : ''}`}</div><div><div class="sm" style="opacity:.75">Code</div><b>${esc(G.code)}</b></div><div><div class="sm" style="opacity:.75">Resterend</div><b id="rest">${G.status === 'end' ? '0:00' : fmt(END - t)}</b></div><button id="leave">Verlaten</button>`;
}
function vHome() {
  const demo = [0, 1, null, 2, null, 0, 1, null, 1, 3, null, 0, 2, null, 2, null, 3, 0, null, 1, null, 3].map((o, i) => ({ owner: o, closed: i === 17, closeAt: END, lock: 0 }));
  const teams = COLORS.slice(0, 4).map((c, i) => ({ color: c, sym: SYMS[i] }));
  const warn = !B.configured ? '<p class="err">De site is nog niet gekoppeld aan Firebase. Vul js/firebase-config.js in (zie README.md).</p>' : '';
  const ok = ready && B.configured, last = LS.get('cdh') || {};
  return `<section class="hero"><div><h2>Verover Den Haag, gebied voor gebied</h2><p>Een stadsspel voor teams van 4 tot 6 personen. Voer opdrachten uit, verover wijken op de live kaart, pak gebieden af van andere teams en wees als eerste in het centrum.</p></div><svg viewBox="-272 -272 544 544" aria-hidden="true">${mapSVG(demo, teams, false)}</svg></section>
  ${warn}
  <div class="cards">
   <form class="card" id="joinf"><h3>Meedoen met een spel</h3><p class="mut" style="margin:0">Vul de spelcode in die je van je instructeur hebt gekregen.</p>
    <input type="text" class="code" id="jc" maxlength="5" placeholder="CODE" autocomplete="off" aria-label="Spelcode" value="${esc(last.code || '')}">
    <input type="text" id="jn" maxlength="30" placeholder="Je voornaam" aria-label="Je voornaam" value="${esc(LS.get('cdh-name') || '')}">
    ${err ? `<span class="err">${esc(err)}</span>` : ''}<button class="pri" ${ok ? '' : 'disabled'}>Meedoen</button></form>
   ${isInst ? `<div class="card"><h3>Instructeur</h3><p class="mut" style="margin:0">Je bent ingelogd als ${esc(account)}.</p><button class="yel" id="toinst">Naar mijn spellen</button></div>` :
    `<form class="card" id="loginf"><h3>Inloggen als instructeur</h3><p class="mut" style="margin:0">Maak een spel aan, deel de spelcode en leid het spel.</p>
    <input type="email" id="le" autocomplete="username" placeholder="E-mailadres" aria-label="E-mailadres" required>
    <input type="password" id="lp" autocomplete="current-password" placeholder="Wachtwoord" aria-label="Wachtwoord" required>
    ${loginErr ? `<span class="err">${esc(loginErr)}</span>` : ''}<button class="yel" ${ok ? '' : 'disabled'}>Inloggen</button></form>`}
  </div>
  <div class="steps"><div><b>1. Spel aanmaken</b><p class="sm mut">De instructeur kiest het aantal teams en krijgt een code van vijf tekens.</p></div><div><b>2. Code invullen</b><p class="sm mut">Deelnemers vullen de code in en kiezen hun team. Eén telefoon per team is genoeg.</p></div><div><b>3. Spelen</b><p class="sm mut">Na het startsignaal veroveren teams gebieden; de instructeur keurt het bewijs goed.</p></div></div>`;
}
function vInst() {
  return `<div class="cards"><form class="card" id="newf"><h3>Nieuw spel aanmaken</h3>
   <label class="sm">Naam van het spel<input type="text" name="title" maxlength="60" placeholder="Bijvoorbeeld: Teamuitje bedrijf X"></label>
   <label class="sm">Aantal teams<select name="n">${Array.from({ length: 14 }, (_, i) => i + 2).map(n => `<option ${n === 4 ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
   <label class="sm">Speelklok<select name="speed"><option value="1">Echte tijd (3 uur)</option><option value="10">Korte ronde (10× sneller, 18 minuten)</option><option value="30">Testronde (30× sneller, 6 minuten)</option></select></label>
   <label class="toggle"><input type="checkbox" name="ab" checked>Automatisch bonusopdrachten sturen</label>
   <label class="toggle"><input type="checkbox" name="gps">GPS-controle: teams kunnen een opdracht alleen openen als ze echt in het gebied zijn</label>
   <button class="pri" id="createbtn">Spel aanmaken</button></form>
   <div class="card"><h3>Mijn spellen</h3>${myGames.length ? myGames.sort((a, b) => b.created - a.created).map(g => `<div class="row" style="justify-content:space-between;border-bottom:1px solid var(--line);padding-bottom:8px"><div><b>${esc(g.title)}</b><div class="sm mut">Code ${esc(g.code)} · ${g.status === 'lobby' ? 'wachtruimte' : g.status === 'play' ? 'bezig' : 'afgelopen'} · ${g.teams.length} teams</div></div><button data-open="${esc(g.code)}">Openen</button></div>`).join('') : '<p class="mut">Je hebt nog geen spellen aangemaakt.</p>'}</div></div>`;
}
const teamCard = (t, btn) => { const ps = players.filter(p => p.team === t.id), mt = myTeam(); return `<${btn ? 'button' : 'div'} class="team${mt && mt.id === t.id ? ' on' : ''}" ${btn ? `data-team="${t.id}"` : ''} style="border-color:${t.color}">${tchip(t)}<span class="sm mut">${ps.length} speler${ps.length === 1 ? '' : 's'}</span>${ps.length ? `<span class="sm">${ps.map(p => esc(p.name || 'Speler')).join(', ')}</span>` : ''}</${btn ? 'button' : 'div'}>`; };
function vLobby() {
  const mt = myTeam(), teams = G.teams.map(t => teamCard(t, role === 'play')).join('');
  if (role === 'inst') return `<div class="card" style="text-align:center;justify-items:center"><span class="mut">Deelnemers gaan naar deze site en vullen de code in</span><div class="big">${esc(G.code)}</div><b>${esc(G.title)}</b><span class="sm mut">${players.length} deelnemer${players.length === 1 ? '' : 's'} aangemeld${G.gps ? ' · GPS-controle aan' : ''}</span><button class="pri" id="start" style="min-width:220px">Startsignaal geven</button></div><h3>Teams</h3><div class="teams">${teams}</div>`;
  return `<div class="card"><h3>${esc(G.title)}</h3><p style="margin:0">${mt ? `Je zit in ${tchip(mt)}. Wacht op het startsignaal van de instructeur.` : 'Kies je team. Je kunt wisselen tot het spel begint.'}</p></div><h3>Teams</h3><div class="teams">${teams}</div>`;
}
function vEnd() {
  const rows = G.teams.map(t => [t, score(t)]).sort((a, b) => b[1].total - a[1].total), w = rows[0][0];
  return `<div class="card" style="max-width:640px;margin:0 auto"><span class="sm mut">Prijsuitreiking</span><h2 style="margin:0;font-size:34px;line-height:1.05;color:${w.color}">${w.sym} ${esc(w.name)} wint Capture Den Haag!</h2>
  <div>${rows.map(([t, s], i) => `<div class="rank"><b>${i + 1}</b><div>${tchip(t)} <span class="sm mut">${s.fixed} vast · ${s.area} gebied · ${s.bonus} bonus</span></div><div class="tot">${s.total}</div></div>`).join('')}</div>
  <button id="leave2">Terug</button></div>`;
}
function vPlay() {
  const mt = myTeam();
  if (role === 'play' && !mt) return `<div class="card"><h3>Kies eerst je team</h3><div class="teams">${G.teams.map(t => teamCard(t, true)).join('')}</div></div>`;
  const np = subs.filter(s => s.status === 'pending').length;
  const pend = mt && G.bonus && subs.some(s => s.type === 'bonus' && s.bonus === G.bonus.id && s.team === mt.id && s.status === 'pending');
  const banner = G.bonus && G.bonus.winner == null ? `<div class="bonus"><span>Bonusopdracht voor alle teams: ${esc(G.bonus.text)} Het eerste goedgekeurde team wint een power-up.</span>${role === 'play' ? (pend ? '<span class="chip" style="background:#fff">Ingezonden</span>' : '<button class="pri" id="bonusgo">Inzenden</button>') : ''}</div>` : '';
  const tabs = role === 'inst' ? [['subs', 'Inzendingen' + (np ? ` (${np})` : '')], ['stand', 'Stand'], ['beheer', 'Beheer'], ['spelers', 'Spelers']] : [['opdracht', 'Opdracht'], ['stand', 'Stand'], ['power', 'Power-ups' + (mt.pu.length ? ` (${mt.pu.length})` : '')]];
  return `${banner}<div class="play"><section>${role === 'play' ? `<div class="row" style="margin-bottom:10px"><span class="sm mut">Jouw team:</span>${tchip(mt)}</div>` : ''}<div class="mapbox"><svg id="map" viewBox="-272 -272 544 544" role="img" aria-label="Speelkaart van Den Haag met 22 gebieden">${mapSVG(G.areas, G.teams)}</svg>
  <div class="legend"><span><i style="background:var(--neu)"></i>Neutraal</span><span><i style="background:repeating-linear-gradient(45deg,#999 0 3px,transparent 3px 6px)"></i>Gesloten</span><span><i style="border:2px dashed var(--yel)"></i>Sluit binnen 5 min</span><span>Binnenring 1 pt · middenring 2 pt · buitenring 3 pt</span></div></div></section>
  <section class="panel"><nav class="tabs">${tabs.map(([k, l]) => `<button data-tab="${k}" class="${tab === k ? 'on' : ''}">${l}</button>`).join('')}</nav><div class="body" id="side">${side()}</div></section></div>`;
}
function side() {
  if (tab === 'stand') {
    const rows = G.teams.map(t => [t, score(t)]).sort((a, b) => b[1].total - a[1].total), max = Math.max(1, ...rows.map(r => r[1].total));
    return `<h2>Klassement</h2><div>${rows.map(([t, s], i) => `<div class="rank"><b>${i + 1}</b><div>${tchip(t)} <span class="sm mut">${s.fixed} vast · ${s.area} gebied · ${s.bonus} bonus</span></div><div class="tot">${s.total}</div><div class="bar"><i style="width:${s.total / max * 100}%;background:${t.color}"></i></div></div>`).join('')}</div><div class="box"><b>Logboek</b><div class="log">${G.log.map(l => `<div><span class="mut">${fmt(l.t)}</span><span>${esc(l.msg)}</span></div>`).join('') || '<span class="mut">Nog niets gebeurd.</span>'}</div></div>`;
  }
  return ({ opdracht: sOpdracht, power: sPower, subs: sSubs, beheer: sBeheer, spelers: sSpelers }[tab] || sOpdracht)();
}
function areaInfo(i) {
  const a = G.areas[i], own = a.owner != null ? T(a.owner) : null, [, , lvl] = taskFor(i);
  return `<h2>${esc(AREAS[i][0])}</h2><dl class="kv"><dt>Ring</dt><dd>${RING[AREAS[i][2]][0]} · ${val(i)} gebiedspunt${val(i) > 1 ? 'en' : ''}</dd><dt>Eigenaar</dt><dd>${own ? tchip(own) : 'Neutraal (+1 vast punt voor de eerste veroveraar)'}</dd><dt>Status</dt><dd>${a.closed ? 'Gesloten' : a.closeAt < END ? 'Sluit om ' + fmt(a.closeAt) : 'Open tot het einde'}</dd><dt>Opdracht</dt><dd>Niveau ${lvl}${a.level ? ` · ${a.level}× veroverd` : ''}</dd></dl>`;
}
function proofForm(sab) {
  const ok = (draft.text.trim() || draft.photo) && (!sab || draft.extra.trim());
  return `${sab ? `<div class="box" style="border-color:#d6322b"><b>Sabotage!</b><span class="sm">Eerst een extra opdracht: doe als team 10 squats en schrijf hieronder wie er meededen.</span><input type="text" id="extra" value="${esc(draft.extra)}" placeholder="Namen"></div>` : ''}
  <label class="sm" for="proof">Antwoord of toelichting</label><textarea id="proof" placeholder="Bijvoorbeeld het antwoord op de vraag">${esc(draft.text)}</textarea>
  <label class="sm" for="photo">Foto als bewijs</label><input type="file" id="photo" accept="image/*" capture="environment">
  ${draft.photo ? `<img src="${draft.photo}" alt="Voorbeeld van jullie bewijs" style="max-height:180px;border-radius:10px;object-fit:cover">` : ''}
  <button class="pri" id="send" ${ok && !draft.busy ? '' : 'disabled'}>${draft.busy ? 'Bezig met insturen…' : 'Bewijs insturen'}</button>`;
}
function sOpdracht() {
  const t = myTeam();
  if (draft.type === 'bonus' && G.bonus && G.bonus.winner == null) return `<h2>Bonusopdracht</h2><div class="box task"><b>${esc(G.bonus.text)}</b><span class="sm">Het eerste team dat wordt goedgekeurd wint een power-up en 1 bonuspunt.</span></div>${proofForm(false)}<button id="cancelbonus">Terug</button>`;
  if (sel === null) return `<h2>Kies een gebied</h2><p class="mut" style="margin:0">Loop met je team naar een gebied en tik het aan op de kaart. De opdracht verschijnt zodra jullie het gebied betreden${G.gps ? ' (je locatie wordt gecontroleerd)' : ''}.</p>${myStand(t)}${myRecent(t)}`;
  const i = sel, pend = subs.find(s => s.type === 'claim' && s.area === i && s.team === t.id && s.status === 'pending'), why = blockReason(t, i); const h = areaInfo(i);
  if (pend) return h + '<div class="box task"><b>Ingezonden</b><span>Jullie bewijs wacht op beoordeling door de instructeur. Wie als eerste wordt goedgekeurd, krijgt het gebied.</span></div>';
  if (why) return h + `<div class="box">${esc(why)}</div>`;
  if (!(draft.area === i && draft.entered)) return h + `<button class="pri" id="enter" ${draft.busy ? 'disabled' : ''}>${draft.busy ? 'Locatie controleren…' : 'We zijn in dit gebied'}</button>${draft.gpsMsg ? `<span class="err">${esc(draft.gpsMsg)}</span>` : ''}<p class="sm mut" style="margin:0">De opdracht blijft geheim tot jullie in het gebied zijn.</p>`;
  const [task, hint] = taskFor(i);
  return h + `<div class="box task"><span class="sm mut">Opdracht${G.areas[i].owner != null ? ' om het gebied af te pakken' : ''}</span><b>${esc(task)}</b>${t.hint ? `<span class="sm">Hint: ${esc(hint)}</span>` : ''}</div>` + proofForm(t.sabotage);
}
const myStand = t => { const s = score(t); return `<div class="box"><div class="row">${tchip(t)}<span class="sm">${s.fixed} vast · ${s.area} gebied · ${s.bonus} bonus</span><b style="margin-left:auto;font-size:20px">${s.total} pt</b></div></div>`; };
const myRecent = t => { const r = subs.filter(s => s.team === t.id).slice(0, 5); return r.length ? `<div class="box"><b>Jullie inzendingen</b>${r.map(s => `<div class="sm">${s.type === 'bonus' ? 'Bonusopdracht' : esc(AREAS[s.area][0])}: <b>${esc(s.status === 'pending' ? 'wacht op beoordeling' : s.status)}</b></div>`).join('')}</div>` : ''; };
function sPower() {
  const t = myTeam(), now = gt(), others = G.teams.filter(x => x.id !== t.id), mine = G.areas.map((a, i) => [a, i]).filter(([a]) => a.owner === t.id && !a.closed);
  const busy = new Set(acts.filter(a => a.team === t.id && a.status === 'pending').map(a => a.k));
  const st = [t.freeze > now && 'Bevroren tot ' + fmt(t.freeze), t.ghost > now && 'Ghost tot ' + fmt(t.ghost), t.shield && 'Shield actief', t.double && 'Double Points klaar', t.sabotage && 'Gesaboteerd', t.hint && 'Hint klaar'].filter(Boolean);
  let h = `<h2>Power-ups</h2>${st.length ? `<div class="row">${st.map(s => `<span class="chip" style="background:var(--neu)">${s}</span>`).join('')}</div>` : ''}`;
  h += t.pu.length ? t.pu.map((k, i) => {
    const [n, d, tg] = PU[k];
    const s = tg === 'team' ? `<select data-tg="${i}" aria-label="Kies tegenstander">${others.map(o => `<option value="${o.id}">${esc(o.name)}</option>`).join('')}</select>` : tg === 'area' ? `<select data-tg="${i}" aria-label="Kies gebied">${mine.map(([, j]) => `<option value="${j}">${esc(AREAS[j][0])}</option>`).join('')}</select>` : '';
    return `<div class="box pu"><div><b>${n}</b><div class="sm mut">${d}</div></div><div class="row">${s}<button class="pri" data-use="${i}" data-k="${k}" ${(tg === 'area' && !mine.length) || busy.has(k) || G.status !== 'play' ? 'disabled' : ''}>${busy.has(k) ? 'Bezig…' : 'Inzetten'}</button></div></div>`;
  }).join('') : '<p class="mut" style="margin:0">Nog geen power-ups. Win een bonusopdracht om er een te verdienen.</p>';
  return h + `<div class="box"><b>Alle power-ups</b>${Object.values(PU).map(p => `<div class="sm"><b>${p[0]}</b>: ${p[1]}</div>`).join('')}</div>`;
}
function sSubs() {
  const card = q => { const t = T(q.team); return `<div class="box q"><div class="row">${tchip(t)}<span class="sm mut">${fmt(q.t)} · ${q.type === 'bonus' ? 'Bonusopdracht' : esc(AREAS[q.area][0])}</span></div><span class="sm">${esc(q.task)}</span>${q.extra ? `<span class="sm">Sabotage-opdracht: ${esc(q.extra)}</span>` : ''}${q.text ? `<span>“${esc(q.text)}”</span>` : ''}${typeof q.photo === 'string' && q.photo.startsWith('data:image/') ? `<img src="${q.photo}" alt="Ingestuurd bewijs">` : ''}${q.status === 'pending' ? `<div class="row"><button class="pri" data-ok="${esc(q._id)}">Goedkeuren</button><button data-no="${esc(q._id)}">Afkeuren</button></div>` : `<span class="sm mut">Status: ${esc(q.status)}</span>`}</div>`; };
  const p = subs.filter(s => s.status === 'pending').sort((a, b) => a.created - b.created), d = subs.filter(s => s.status !== 'pending').slice(0, 6);
  return (sel !== null ? areaInfo(sel) : '') + `<h2>Te beoordelen (${p.length})</h2>${p.map(card).join('') || '<p class="mut sm" style="margin:0">Nog geen inzendingen. De oudste inzending komt bovenaan.</p>'}${d.length ? `<b>Recent beoordeeld</b>${d.map(card).join('')}` : ''}`;
}
function sBeheer() {
  return `<h2>Spel leiden</h2><div class="box"><div class="row"><button class="${G.pausedAt ? 'pri' : ''}" id="pause" ${G.status !== 'play' ? 'disabled' : ''}>${G.pausedAt ? 'Hervatten' : 'Pauzeren'}</button><button class="yel" id="sendbonus" ${G.status !== 'play' || (G.bonus && G.bonus.winner == null) ? 'disabled' : ''}>Bonusopdracht sturen</button></div>
  <label class="toggle"><input type="checkbox" id="auto" ${G.auto ? 'checked' : ''}>Inzendingen automatisch goedkeuren</label>
  <label class="toggle"><input type="checkbox" id="autob" ${G.autoBonus ? 'checked' : ''}>Automatisch bonusopdrachten sturen</label>
  <label class="toggle"><input type="checkbox" id="gpsck" ${G.gps ? 'checked' : ''}>GPS-controle bij het betreden van een gebied</label>
  <span class="sm mut">Houd dit scherm open tijdens het spel: deze pagina regelt de klok, het sluiten van gebieden en de power-ups.</span></div>
  <div class="box"><b>Spel beëindigen</b><span class="sm mut">Alle punten worden opgeteld en iedereen ziet de prijsuitreiking.</span><button id="end" ${G.status !== 'play' ? 'disabled' : ''}>Eindsignaal geven</button></div>`;
}
const sSpelers = () => `<h2>Spelers (${players.length})</h2>${G.teams.map(t => { const ps = players.filter(p => p.team === t.id); return `<div class="box">${tchip(t)}<span class="sm">${ps.map(p => esc(p.name || 'Speler')).join(', ') || '<span class="mut">Nog niemand</span>'}</span></div>`; }).join('')}`;

function render(soft) {
  renderTop();
  if (soft && view === 'game' && G && G.status === 'play') { const a = document.activeElement; if (a && a.closest && a.closest('#side') && /TEXTAREA|INPUT|SELECT/.test(a.tagName)) { const m = $('#map'); if (m) m.innerHTML = mapSVG(G.areas, G.teams); return; } }
  const app = $('#app');
  if (!ready) app.innerHTML = '<p class="mut">Verbinden…</p>';
  else if (view === 'home') app.innerHTML = vHome();
  else if (view === 'inst') app.innerHTML = vInst();
  else if (!G) app.innerHTML = '<p class="mut">Spel laden…</p>';
  else app.innerHTML = G.status === 'lobby' ? vLobby() : G.status === 'end' ? vEnd() : vPlay();
}

/* ---------- gebeurtenissen ---------- */
function goHome() { stopSubs(); view = 'home'; G = null; code = null; role = null; LS.set('cdh', null); render(); }
function goInst() { stopSubs(); G = null; code = null; view = 'inst'; LS.set('cdh', null); unsubs.push(B.watchColl('games', ['createdBy', '==', me], d => { myGames = d; if (view === 'inst') render(); }, onErr)); render(); }
$('#home').onclick = () => (isInst ? goInst() : goHome());
$('#topr').addEventListener('click', async e => {
  if (e.target.id === 'leave') return role === 'inst' ? goInst() : goHome();
  if (e.target.id === 'logout') { stopSubs(); await B.logout(); goHome(); }
});
const app = $('#app');
app.addEventListener('submit', async e => {
  e.preventDefault();
  if (e.target.id === 'joinf') {
    const c = $('#jc').value.trim().toUpperCase(), n = $('#jn').value.trim(); err = '';
    if (c.length !== 5) { err = 'Een spelcode heeft vijf tekens.'; return render(); }
    if (!n) { err = 'Vul je voornaam in, zodat je team weet wie er meedoet.'; return render(); }
    LS.set('cdh-name', n); if (await ensureSignedIn()) openGame(c, 'play');
  }
  if (e.target.id === 'loginf') {
    loginErr = ''; const b = e.target.querySelector('button'); b.disabled = true; b.textContent = 'Bezig…';
    try { await B.signInInstructor($('#le').value.trim(), $('#lp').value); } catch (x) { loginErr = 'Inloggen mislukt. Controleer je e-mailadres en wachtwoord.'; render(); }
  }
  if (e.target.id === 'newf') {
    const f = e.target, b = $('#createbtn'); b.disabled = true; b.textContent = 'Bezig…';
    try { const c = await createGame({ title: f.title.value.trim(), n: f.n.value, speed: f.speed.value, autoBonus: f.ab.checked, gps: f.gps.checked }); openGame(c, 'inst'); }
    catch (x) { console.warn(x); b.disabled = false; b.textContent = 'Spel aanmaken'; toast('Aanmaken mislukt. Ben je als instructeur toegevoegd (zie README)?'); }
  }
});
app.addEventListener('input', e => {
  if (e.target.id === 'jc') e.target.value = e.target.value.toUpperCase();
  if (e.target.id === 'proof') draft.text = e.target.value; if (e.target.id === 'extra') draft.extra = e.target.value;
  const s = $('#send'); if (s) { const t = myTeam(); s.disabled = draft.busy || !((draft.text.trim() || draft.photo) && (draft.type === 'bonus' || !t.sabotage || draft.extra.trim())); }
});
app.addEventListener('change', async e => {
  const id = e.target.id;
  if (id === 'photo') { const f = e.target.files[0]; if (!f) return; try { draft.photo = await shrink(f); } catch (x) { toast('Deze foto kan niet worden gelezen'); } render(); }
  if (id === 'auto') { G.auto = e.target.checked; persist(); if (G.auto) subs.filter(s => s.status === 'pending').forEach(s => approve(s._id, true)); }
  if (id === 'autob') { G.autoBonus = e.target.checked; if (G.autoBonus && G.nextBonus < gt()) G.nextBonus = gt() + 10; persist(); }
  if (id === 'gpsck') { G.gps = e.target.checked; persist(); }
});
app.addEventListener('click', async e => {
  const p = e.target.closest('#map [data-id]'); if (p) { sel = +p.dataset.id; if (draft.area !== sel) draft = freshDraft(); if (role === 'play') tab = 'opdracht'; return render(); }
  const b = e.target.closest('button'); if (!b) return;
  if (b.id === 'toinst') return goInst();
  if (b.dataset.open) return openGame(b.dataset.open, 'inst');
  if (b.dataset.team !== undefined) return chooseTeam(+b.dataset.team);
  if (b.dataset.tab) { tab = b.dataset.tab; return render(); }
  if (b.id === 'leave2') return role === 'inst' ? goInst() : goHome();
  if (b.id === 'bonusgo') { draft = freshDraft('bonus'); tab = 'opdracht'; return render(); }
  if (b.id === 'cancelbonus') { draft = freshDraft(); return render(); }
  if (b.id === 'enter') {
    const i = sel; draft.area = i;
    if (G.gps) { draft.busy = true; draft.gpsMsg = ''; render(); const r = await checkGPS(i); draft.busy = false; if (!r.ok) { draft.gpsMsg = r.msg; return render(); } }
    draft.entered = true; return render();
  }
  if (b.id === 'send') return submit();
  if (b.dataset.use !== undefined) { const s = app.querySelector(`[data-tg="${b.dataset.use}"]`); b.disabled = true; return usePU(b.dataset.k, s ? +s.value : null); }
  if (role !== 'inst' || !G) return;
  if (b.dataset.ok) return approve(b.dataset.ok, true);
  if (b.dataset.no) return approve(b.dataset.no, false);
  if (b.id === 'start') { G.status = 'play'; G.startedAt = Date.now(); G.pausedMs = 0; G.pausedAt = 0; log('Startsignaal! Alle gebieden zijn neutraal.'); persist(); tab = 'subs'; return render(); }
  if (b.id === 'pause') { if (G.pausedAt) { G.pausedMs += Date.now() - G.pausedAt; G.pausedAt = 0; log('Spel hervat'); } else { G.pausedAt = Date.now(); log('Spel gepauzeerd'); } persist(); return render(); }
  if (b.id === 'sendbonus') { sendBonus(); return render(); }
  if (b.id === 'end') { endGame(); return render(); }
});

/* ---------- start ---------- */
setInterval(() => { if (view === 'game' && G && G.status === 'play') { engineTick(); const r = $('#rest'); if (r) r.textContent = fmt(END - gt()); } }, 1000);
if (!B.configured) { ready = true; render(); }
let first = true;
B.onUser(async u => {
  me = u ? u.uid : null; account = u && !u.anonymous ? u.email : null;
  isInst = !!(u && !u.anonymous && await B.isInstructor(u.uid));
  if (u && !u.anonymous && !isInst) { loginErr = 'Dit account is (nog) geen instructeur. Voeg het toe in Firebase (zie README).'; }
  ready = true;
  const last = LS.get('cdh');
  if (first && last && last.code && me && (last.role === 'play' || isInst)) { first = false; return openGame(last.code, last.role); }
  first = false;
  if (isInst && view === 'home' && u && !u.anonymous) return goInst();
  render();
});
