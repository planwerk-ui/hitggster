/* Hitster-Scanner (Vorlage)
   Name, Farben, Texte und Bilder des Spiels stehen in theme.js, die Lösungen in cards.js.
   Karten scannen, Song über Spotify Connect abspielen, ohne Titel oder Interpret zu zeigen.
   Spotify-Login per Authorization Code mit PKCE (kein Client Secret nötig). */
'use strict';

const SCOPES = 'user-read-playback-state user-modify-playback-state user-read-private user-read-email streaming';
const REDIRECT = location.origin + location.pathname;
const LS = {
  get: (k, d = null) => { try { const v = localStorage.getItem(THEME.id + '.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: (k, v) => { try { localStorage.setItem(THEME.id + '.' + k, JSON.stringify(v)); } catch (e) {} },
  del: (k) => { try { localStorage.removeItem(THEME.id + '.' + k); } catch (e) {} },
};
const $ = (id) => document.getElementById(id);
const DECADE = THEME.decades;   // [bis Jahr (ausschließlich), Hintergrund, Schrift]

let demo = LS.get('demo', false) || new URLSearchParams(location.search).has('demo');
let current = null;      // Spotify-Track-ID der gescannten Karte
let playing = false, posMs = 0, tickT = null, syncT = null, wakeLock = null;
let playRun = 0;         // zählt jeden Start, damit späte Antworten zum alten Song nichts mehr ändern
let actualId = null;     // ID, die Spotify wirklich spielt (kann eine Ersatzversion sein)

/* ---------- Oberfläche ---------- */
function show(name) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('on', s.id === 's-' + name));
  window.scrollTo(0, 0);
}
function err(id, msg) { const e = $(id); e.textContent = msg || ''; e.style.display = msg ? 'block' : 'none'; }
function applyTheme() {
  const root = document.documentElement.style;
  Object.entries(THEME.vars || {}).forEach(([k, v]) => root.setProperty('--' + k, v));
  document.title = THEME.name; $('mtitle').content = THEME.name; $('mtheme').content = (THEME.vars || {}).bg || '#111111';
  document.querySelectorAll('[data-wm]').forEach((e) => { e.innerHTML = THEME.wordmarkHtml; });
  document.querySelectorAll('[data-txt]').forEach((e) => { e.innerHTML = THEME.texts[e.dataset.txt] || ''; });
  document.querySelectorAll('[data-mascot]').forEach((e) => { e.src = THEME.mascot.src; e.alt = e.hasAttribute('data-peek') ? '' : THEME.mascot.alt; });
  document.querySelectorAll('[data-peek]').forEach((e) => { if (!THEME.mascot.peek) e.remove(); });
  $('r-ic').innerHTML = THEME.card.icon || ''; $('r-frm').style.display = THEME.card.frame ? 'block' : 'none';
  if (THEME.card.watermark) { $('r-wmk').style.setProperty('--wmk', `url(${THEME.card.watermark})`); $('r-wmk').hidden = false; }
}
function decorate() {
  const d = THEME.deco || {};
  if (d.type === 'banderole') return banderole(d);
  if (d.type === 'konfetti') return confetti(d);
}
function banderole(d) {   // Band oben wie das Kapselband auf den Karten, frei von Text
  const svg = $('deco'), w = innerWidth, h = innerHeight, top = d.top || 10, hb = d.height || 14;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.innerHTML = `<rect y="${top - 1.5}" width="${w}" height="1" fill="${d.line}"/><rect y="${top}" width="${w}" height="${hb}" fill="${d.band}"/><rect y="${top + hb + .5}" width="${w}" height="1" fill="${d.line}"/>`
    + `<rect y="${h - 4}" width="${w}" height="4" fill="${d.band}"/>`;
}
function confetti(d) {
  const svg = $('deco'), w = innerWidth, h = innerHeight, cols = d.colors;
  let seed = 7; const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const curl = 'M-6 70 C20 62 36 46 28 30 C20 14 4 26 16 38 C28 50 52 42 60 22 C66 8 60 -2 52 -6';
  let out = d.streamers ? `<path d="${curl}" fill="none" stroke="${d.streamers[0]}" stroke-width="4" stroke-linecap="round"/>`
    + `<g transform="translate(${w} 0) scale(-1 1)"><path d="${curl}" fill="none" stroke="${d.streamers[1]}" stroke-width="4" stroke-linecap="round"/></g>` : '';
  for (let n = 0, t = 0; n < 44 && t < 4000; t++) {
    const x = rnd() * w, y = rnd() * h;
    if (!(x < 22 || x > w - 22 || y < 46)) continue;
    const c = cols[Math.floor(rnd() * cols.length)], s = 3 + rnd() * 3;
    out += rnd() < .45 ? `<circle cx="${x}" cy="${y}" r="${s / 2}" fill="${c}"/>`
      : `<rect x="${x}" y="${y}" width="${s}" height="${s * 1.7}" fill="${c}" transform="rotate(${Math.floor(rnd() * 180)} ${x} ${y})"/>`;
    n++;
  }
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.innerHTML = out;
}
function eqBars() {
  const c = THEME.eq;
  $('eq').innerHTML = [70, 120, 90, 150, 60, 110, 80].map((h, i) => `<span style="height:${h}px;background:${c[i]};animation-delay:${[0, .2, .4, .1, .3, .5, .15][i]}s"></span>`).join('');
}
const fmt = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

/* ---------- Spotify-Login (PKCE) ---------- */
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function randStr(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return b64url(a).slice(0, n); }

async function login() {
  const cid = LS.get('cid'); if (!cid) return show('setup');
  const verifier = randStr(64), state = randStr(16);
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  LS.set('verifier', verifier); LS.set('state', state);
  const q = new URLSearchParams({ response_type: 'code', client_id: cid, scope: SCOPES, redirect_uri: REDIRECT,
    code_challenge_method: 'S256', code_challenge: challenge, state });
  location.href = 'https://accounts.spotify.com/authorize?' + q;
}
// Netzfehler heißen in jedem Browser anders, hier werden sie einheitlich
async function netFetch(url, opts) {
  try { return await fetch(url, opts); }
  catch (e) { const n = new Error('Keine Internetverbindung.'); n.status = 0; throw n; }
}
function errText(status) {
  return status === 401 ? 'Spotify-Anmeldung abgelaufen. Bitte neu verbinden.'
    : status === 403 ? 'Spotify lässt das gerade nicht zu.'
    : status === 404 ? 'Gerät nicht erreichbar. Öffne Spotify auf dem Gerät und wähle es neu aus.'
    : status === 429 ? 'Zu viele Anfragen an Spotify. Bitte kurz warten.'
    : status >= 500 ? 'Spotify ist gerade nicht erreichbar. Bitte gleich noch einmal versuchen.'
    : 'Spotify meldet einen Fehler (' + status + ').';
}
async function tokenRequest(params) {
  const r = await netFetch('https://accounts.spotify.com/api/token', { method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(params) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = new Error(r.status === 429 || r.status >= 500 ? errText(r.status) : 'Spotify hat die Anmeldung abgelehnt (' + (j.error || r.status) + ').');
    e.status = r.status; e.code = j.error; throw e;
  }
  const old = LS.get('tok', {}) || {};
  LS.set('tok', { access: j.access_token, refresh: j.refresh_token || old.refresh, scope: j.scope || old.scope, exp: Date.now() + (j.expires_in - 60) * 1000 });
}
async function handleRedirect() {
  const q = new URLSearchParams(location.search);
  if (!q.has('code') && !q.has('error')) return;
  history.replaceState(null, '', REDIRECT);
  const verifier = LS.get('verifier'), state = LS.get('state'); LS.del('verifier'); LS.del('state');
  if (q.get('error')) { err('err-start', 'Spotify-Anmeldung abgebrochen.'); return; }
  if (!state || q.get('state') !== state) { err('err-start', 'Anmeldung ungültig, bitte erneut verbinden.'); return; }
  try {
    await tokenRequest({ grant_type: 'authorization_code', code: q.get('code'), redirect_uri: REDIRECT,
      client_id: LS.get('cid'), code_verifier: verifier });
  } catch (e) { err('err-start', 'Anmeldung fehlgeschlagen: ' + e.message); }
}
let refreshing = null;   // laufende Erneuerung, wird von allen Aufrufen geteilt
async function token() {
  const t = LS.get('tok'); if (!t) return null;
  if (Date.now() < t.exp) return t.access;
  if (!refreshing) refreshing = tokenRequest({ grant_type: 'refresh_token', refresh_token: t.refresh, client_id: LS.get('cid') }).finally(() => { refreshing = null; });
  try { await refreshing; return (LS.get('tok') || {}).access || null; }
  catch (e) { if (e.code !== 'invalid_grant') throw e; LS.del('tok'); return null; }   // nur abmelden, wenn Spotify den Login ablehnt
}
async function api(path, opts = {}) {
  const t = await token(); if (!t) { const e = new Error('Nicht mit Spotify verbunden.'); e.status = 401; throw e; }
  const r = await netFetch('https://api.spotify.com/v1' + path, { ...opts,
    headers: { Authorization: 'Bearer ' + t, ...(opts.body ? { 'Content-Type': 'application/json' } : {}) } });
  if (r.status === 204) return null;
  const raw = await r.text().catch(() => ''); let j = null; try { j = JSON.parse(raw); } catch (e) {}
  if (!r.ok) {
    const detail = (j && j.error && j.error.message) || raw, unlisted = r.status === 403 && /not registered/i.test(detail);
    const e = new Error(unlisted ? 'Dieses Spotify-Konto ist nicht freigeschaltet. Bitte im Spotify-Dashboard unter "User Management" eintragen.' : errText(r.status));
    e.status = r.status; e.reason = unlisted ? 'UNLISTED' : j && j.error && j.error.reason; e.detail = detail; throw e;
  }
  return j;
}

/* ---------- Musik direkt auf diesem Gerät (Spotify Web Playback SDK) ---------- */
const LOCAL = 'local', LOCAL_NAME = /iPhone|iPad|Android/i.test(navigator.userAgent) ? 'Dieses Handy' : 'Dieses Gerät';
let player = null, playerId = null, playerReady = null, playerErr = '', starting = false;   // starting: Ton ist angefordert, läuft aber noch nicht. playerReady: laufender Aufbau, wird von allen Aufrufen geteilt
const isLocal = () => (LS.get('dev') || {}).id === LOCAL;
const canStream = () => /\bstreaming\b/.test((LS.get('tok') || {}).scope || '');
const RELOGIN = 'Für Musik auf diesem Gerät bitte einmal neu mit Spotify verbinden.';

function loadPlayer() {
  if (playerReady) return playerReady;
  playerErr = '';
  const p = new Promise((resolve, reject) => {
    const fail = (msg) => { playerErr = msg; reject(new Error(msg)); };
    const wait = setTimeout(() => fail('Der Spotify-Player startet nicht. Bitte noch einmal versuchen oder eine Box wählen.'), 15000);
    const build = () => {
      player = new Spotify.Player({ name: document.title, volume: 1, enableMediaSession: false,   // sonst stünde der Titel im Sperrbildschirm
        getOAuthToken: (cb) => { token().then((t) => { if (t) cb(t); }).catch(() => {}); } });
      player.addListener('ready', ({ device_id }) => { clearTimeout(wait); playerId = device_id; resolve(device_id); });
      player.addListener('not_ready', () => { playerId = null; });
      player.addListener('initialization_error', () => { clearTimeout(wait); fail('Dieser Browser kann die Musik nicht selbst abspielen. Bitte eine Box wählen.'); });
      player.addListener('authentication_error', () => { clearTimeout(wait); fail(RELOGIN); });
      player.addListener('account_error', () => { clearTimeout(wait); fail('Dafür ist Spotify Premium nötig.'); });
      player.addListener('playback_error', () => { if (isLocal() && current) needTap(); });
      player.addListener('autoplay_failed', () => { if (isLocal() && current) needTap(); });
      player.addListener('player_state_changed', () => { if (isLocal() && $('s-play').classList.contains('on')) sync(); });
      player.connect();
    };
    if (window.Spotify) return build();
    window.onSpotifyWebPlaybackSDKReady = build;
    const s = document.createElement('script'); s.src = 'https://sdk.scdn.co/spotify-player.js';
    s.onerror = () => { s.remove(); clearTimeout(wait); fail('Keine Internetverbindung.'); };
    document.head.append(s);
  });
  playerReady = p;
  p.catch(() => { if (playerReady === p) playerReady = null; if (player) { player.disconnect(); player = null; } playerId = null; });
  return p;
}
// Handys erlauben Ton nur nach einem Tipp, deshalb direkt im Tipp aufrufen
function unlockAudio() { if (isLocal() && player) { try { const a = player.activateElement(); if (a && a.catch) a.catch(() => {}); } catch (e) {} } }
async function deviceId() { return isLocal() ? playerId || await loadPlayer() : (LS.get('dev') || {}).id; }
async function localState() {
  const s = player && await player.getCurrentState(); if (!s) return null;
  return { is_playing: !s.paused, progress_ms: s.position, item: s.track_window && s.track_window.current_track };
}
function needTap() { starting = false; setPlaying(false); $('ptitle').textContent = 'Tippe auf Play'; }
async function checkStarted(run) {   // startet das Handy den Ton nicht von allein, um einen Tipp bitten
  starting = true;
  for (let i = 0; i < 8; i++) {
    await new Promise((r) => setTimeout(r, 500));
    if (run !== playRun || !playing) return;
    const s = await localState(); if (s && s.is_playing) { starting = false; return; }
  }
  if (run === playRun && playing) needTap();
}

/* ---------- Konto und Geräte ---------- */
async function refreshStart() {
  err('err-start', $('err-start').textContent);
  const dev = LS.get('dev');
  $('devname').textContent = dev ? dev.name : 'Gerät wählen';
  $('devname2').textContent = dev ? 'Läuft auf: ' + dev.name : 'Kein Gerät gewählt';
  if (demo) { $('dot').classList.add('ok'); $('acc1').textContent = 'Demo-Modus'; $('acc2').textContent = 'Ohne Spotify, nur zum Ausprobieren'; return; }
  if (!LS.get('tok')) { $('dot').classList.remove('ok'); $('acc1').textContent = 'Mit Spotify verbinden'; $('acc2').textContent = 'Spotify Premium nötig'; return; }
  try {
    const me = await api('/me');
    $('dot').classList.add('ok'); $('acc1').textContent = 'Spotify verbunden';
    $('acc2').textContent = (me.product === undefined ? 'Konto: ' : me.product === 'premium' ? 'Premium-Konto: ' : 'Kein Premium: ') + (me.display_name || me.id);   // Spotify liefert product seit 2026 nicht mehr immer
  } catch (e) { $('dot').classList.remove('ok'); $('acc1').textContent = LS.get('tok') && e.status !== 401 ? 'Spotify gerade nicht verfügbar' : 'Mit Spotify verbinden'; $('acc2').textContent = e.message; }
}
async function loadDevices() {
  const list = $('devlist'); list.innerHTML = '<p class="t left">Suche Geräte …</p>';
  const local = demo ? [] : [{ id: LOCAL, name: LOCAL_NAME, type: LOCAL }]; let devs = [], fail = '';
  try { devs = demo ? [{ id: 'demo', name: 'Demo-Box', type: 'Speaker' }] : (await api('/me/player/devices')).devices; }
  catch (e) { fail = e.message; }
  devs = devs.filter((d) => d.id && !d.is_restricted && d.id !== playerId);   // nur, was dieses Spotify-Konto steuern darf
  const sel = (LS.get('dev') || {}).id; list.innerHTML = '';
  const label = { Smartphone: 'Handy', Computer: 'Computer', Speaker: 'Lautsprecher', TV: 'Fernseher', CastVideo: 'Chromecast', CastAudio: 'Cast-Lautsprecher', AVR: 'Receiver', [LOCAL]: 'Direkt in dieser App, auch über verbundene Bluetooth-Boxen' };
  const head = (t) => { const p = document.createElement('p'); p.className = 'grp'; p.textContent = t; list.append(p); };
  local.concat(devs).forEach((d, i) => {
    if (d.id === LOCAL) head(LOCAL_NAME === 'Dieses Handy' ? 'Auf diesem Handy' : 'Auf diesem Gerät');
    else if (i === local.length) head('Über dein Spotify-Konto');
    const b = document.createElement('button'); b.className = 'row' + (d.id === sel ? ' sel' : '');
    const warn = d.type === 'Smartphone' ? 'Spotify-App, Titel kann im Sperrbildschirm erscheinen' : (label[d.type] || d.type);
    b.innerHTML = `<span class="col"><b></b><small></small></span><span class="radio"></span>`;
    b.querySelector('b').textContent = d.name; b.querySelector('small').textContent = warn;
    b.onclick = () => {
      LS.set('dev', { id: d.id, name: d.name }); err('err-start', d.id === LOCAL && LS.get('tok') && !canStream() ? RELOGIN : '');
      if (d.id === LOCAL && canStream()) loadPlayer().catch((e) => { if (isLocal()) err('err-start', e.message); });
      refreshStart(); show('start');
    };
    list.append(b);
  });
  if (fail) { const p = document.createElement('div'); p.className = 'err'; p.style.display = 'block'; p.textContent = fail; list.append(p); }
  else if (!devs.length) { head('Über dein Spotify-Konto'); list.insertAdjacentHTML('beforeend', '<p class="t left">Gerade kein Gerät erreichbar. Öffne Spotify auf der Box oder dem Fernseher und tippe auf Aktualisieren.</p>'); }
}

/* ---------- Scanner ---------- */
let stream = null, scanRun = 0, detector = null;   // scanRun zählt jeden Scan, veraltete Ergebnisse werden verworfen
const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });

function trackId(text) {
  const m = String(text).match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?track\/([A-Za-z0-9]{22})/) || String(text).match(/spotify:track:([A-Za-z0-9]{22})/);
  return m ? m[1] : null;
}
async function startScan() {
  if (!demo && !LS.get('tok')) { err('err-start', 'Bitte zuerst mit Spotify verbinden.'); return; }
  if (!LS.get('dev')) { show('dev'); loadDevices(); return; }
  if (!demo && isLocal()) {
    if (!canStream()) { err('err-start', RELOGIN); show('start'); return; }
    unlockAudio(); loadPlayer().catch(() => {});   // Fehler zeigt playTrack
  }
  playRun++; show('scan'); pauseQuiet(); openCamera();
}
async function openCamera() {
  stopScan(); const run = scanRun; err('err-scan', '');
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    if (run !== scanRun) { s.getTracks().forEach((t) => t.stop()); return; }   // inzwischen abgebrochen
    stream = s; const v = $('video'); v.srcObject = s; await v.play();
    if (run !== scanRun) return;
    if ('BarcodeDetector' in window) { try { detector = new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { detector = null; } }
    requestAnimationFrame(() => scanLoop(run));
  } catch (e) { if (run !== scanRun) return; stopScan(); err('err-scan', 'Kamera nicht verfügbar. Bitte den Kamerazugriff für diese Seite erlauben.' + (demo ? ' Im Demo-Modus kannst du auf den Rahmen tippen.' : '')); }
}
function stopScan() { scanRun++; if (stream) stream.getTracks().forEach((t) => t.stop()); stream = null; $('video').srcObject = null; }
async function scanLoop(run) {
  if (run !== scanRun) return;
  const v = $('video');
  if (v.readyState >= 2) {
    let text = null;
    try {
      if (detector) { const r = await detector.detect(v); if (r.length) text = r[0].rawValue; }
      else {
        const s = Math.min(1, 640 / v.videoWidth); canvas.width = v.videoWidth * s; canvas.height = v.videoHeight * s;
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
        const r = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, { inversionAttempts: 'dontInvert' });
        if (r) text = r.data;
      }
    } catch (e) {}
    if (run !== scanRun) return;
    if (text) {
      const id = trackId(text);
      if (id) { stopScan(); if (navigator.vibrate) navigator.vibrate(60); return playTrack(id); }
      err('err-scan', 'Das ist kein ' + THEME.name + '-Code.');
    }
  }
  setTimeout(() => requestAnimationFrame(() => scanLoop(run)), 120);
}

/* ---------- Wiedergabe ---------- */
async function playTrack(id) {
  const run = ++playRun;
  current = id; actualId = null; posMs = 0; err('err-play', ''); $('b-open').style.display = 'none'; show('play'); setPlaying(true); startTimers();
  if (demo) return;
  let dev = ''; const local = isLocal(), body = JSON.stringify({ uris: ['spotify:track:' + id], position_ms: 0 });
  starting = local;
  try {
    dev = await deviceId(); if (run !== playRun) return;
    await api('/me/player/play?device_id=' + encodeURIComponent(dev), { method: 'PUT', body });
    if (local) checkStarted(run);
  } catch (e) {
    if (run !== playRun) return;
    if (e.status === 404) {
      try {
        await api('/me/player', { method: 'PUT', body: JSON.stringify({ device_ids: [dev], play: false }) });
        await new Promise((r) => setTimeout(r, 900));
        if (run !== playRun) return;
        await api('/me/player/play?device_id=' + encodeURIComponent(dev), { method: 'PUT', body });
        if (local) checkStarted(run);
        return;
      } catch (e2) { e = e2; }
      if (run !== playRun) return;
    }
    setPlaying(false);
    const premium = e.reason === 'PREMIUM_REQUIRED' || /premium/i.test(e.detail || '');
    err('err-play', e.status === 403 && premium ? 'Spotify lässt die Steuerung nicht zu. Dafür ist Spotify Premium nötig.'
      : e.status === 403 && e.reason !== 'UNLISTED' ? 'Spotify verweigert diesen Song gerade (z. B. in Deutschland nicht verfügbar). Notfalls direkt in Spotify öffnen.'
      : e.message);
    const o = $('b-open'); o.href = 'https://open.spotify.com/track/' + id; o.style.display = 'flex';
  }
}
function setPlaying(p) {
  playing = p; $('s-play').classList.toggle('paused', !p);
  $('ic-pause').style.display = p ? '' : 'none'; $('ic-play').style.display = p ? 'none' : '';
  $('b-pp').setAttribute('aria-label', p ? 'Pause' : 'Weiter');
  $('ptitle').textContent = p ? 'Song läuft …' : 'Pause';
  if (p) keepAwake();
}
function keepAwake() {
  if ('wakeLock' in navigator && !wakeLock) navigator.wakeLock.request('screen').then((w) => { wakeLock = w; w.onrelease = () => { wakeLock = null; }; }).catch(() => {});
}
function startTimers() {
  clearInterval(tickT); clearInterval(syncT);
  tickT = setInterval(() => { if (playing) posMs += 1000; $('time').textContent = fmt(posMs); }, 1000);
  $('time').textContent = fmt(posMs);
  if (!demo) syncT = setInterval(sync, 5000);
}
async function sync() {
  try {
    const run = playRun, s = isLocal() ? await localState() : await api('/me/player');
    if (run !== playRun || !s || !s.item || (isLocal() && starting && !s.is_playing)) return;
    const it = s.item, linked = it.linked_from && it.linked_from.id;
    // Ersatzversion ohne Verweis: an der passenden Spielzeit erkennen
    if (it.id !== current && linked !== current && !actualId && playing && s.is_playing && Math.abs(s.progress_ms - posMs) < 5000) actualId = it.id;
    if (it.id === current || linked === current || it.id === actualId) { posMs = s.progress_ms; if (s.is_playing !== playing) setPlaying(s.is_playing); }
  } catch (e) {}
}
async function togglePlay() {
  const dev = LS.get('dev'), want = !playing, run = playRun; setPlaying(want);
  if (demo) return;
  if (isLocal()) {
    if (!player) return playTrack(current);
    if (want) { unlockAudio(); player.resume().catch(() => {}); checkStarted(run); } else { starting = false; player.pause().catch(() => {}); }
    return;
  }
  try { await api('/me/player/' + (want ? 'play' : 'pause') + '?device_id=' + encodeURIComponent(dev.id), { method: 'PUT' }); }
  catch (e) { if (run !== playRun) return; setPlaying(!want); err('err-play', e.message); }
}
async function restart() {
  const run = playRun; posMs = 0; $('time').textContent = '0:00';
  if (demo) return;
  if (isLocal()) { if (player) { player.seek(0).catch(() => {}); if (!playing) togglePlay(); } return; }
  const dev = LS.get('dev');
  try { await api('/me/player/seek?position_ms=0&device_id=' + encodeURIComponent(dev.id), { method: 'PUT' }); if (run === playRun && !playing) await togglePlay(); }
  catch (e) { if (run === playRun) err('err-play', e.message); }
}
async function pauseQuiet() {
  if (!playing) return; setPlaying(false);
  if (demo) return;
  if (isLocal()) { if (player) player.pause().catch(() => {}); return; }
  const dev = LS.get('dev'); try { await api('/me/player/pause?device_id=' + encodeURIComponent(dev.id), { method: 'PUT' }); } catch (e) {}
}

/* ---------- Auflösen ---------- */
async function reveal() {
  let c = CARDS[current];
  if (!c && !demo) {
    try { const t = await api('/tracks/' + current); c = [parseInt(t.album.release_date, 10), t.artists.map((a) => a.name).join(' & '), t.name]; }
    catch (e) { c = ['?', 'Unbekannte Karte', '']; }
  }
  if (!c) c = ['?', 'Unbekannte Karte', ''];
  const [bg, fg] = (DECADE.find(([lim]) => (typeof c[0] === 'number' ? c[0] : 9998) < lim) || DECADE[6]).slice(1);
  const card = $('card'); card.style.background = bg; card.style.color = fg; card.style.setProperty('--card-bg', bg);
  $('r-ar').textContent = c[1]; $('r-yr').textContent = c[0]; $('r-ti').textContent = c[2];
  const n = c[1].length, sz = THEME.card.artistSize || [22, 19, 16]; $('r-ar').style.fontSize = (n > 34 ? sz[2] : n > 20 ? sz[1] : sz[0]) + 'px';
  show('reveal');
}

/* ---------- Start ---------- */
function dropDemoDevice() { if ((LS.get('dev') || {}).id === 'demo') LS.del('dev'); }
function endDemo() { demo = false; LS.set('demo', false); dropDemoDevice(); }
function bind() {
  $('redir').textContent = REDIRECT;
  $('b-savecid').onclick = () => {
    const v = $('cid').value.trim();
    if (!/^[0-9a-f]{32}$/i.test(v)) { alert('Die Client-ID hat 32 Zeichen (Ziffern und a bis f).'); return; }
    if (v !== LS.get('cid')) LS.del('tok');
    LS.set('cid', v); endDemo(); refreshStart(); show('start');
  };
  $('b-demo1').onclick = () => { demo = true; LS.set('demo', true); refreshStart(); show('start'); };
  $('b-settings').onclick = () => { $('cid').value = LS.get('cid') || ''; show('setup'); };
  $('b-login').onclick = () => { if (demo) { endDemo(); refreshStart(); } if (!LS.get('cid')) return show('setup'); login(); };
  $('b-dev').onclick = () => { show('dev'); loadDevices(); };
  $('b-reload').onclick = loadDevices;
  document.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => show(b.dataset.go); });
  $('b-scan1').onclick = startScan;
  $('b-cancel').onclick = () => { stopScan(); show('start'); };
  $('b-pp').onclick = togglePlay;
  $('b-restart').onclick = restart;
  // Auflösen nur nach 0,7 s Gedrückthalten, damit niemand die Lösung aus Versehen sieht
  const rv = $('b-reveal'); let holdT = null;
  const cancel = () => { clearTimeout(holdT); holdT = null; rv.classList.remove('on'); };
  rv.addEventListener('pointerdown', (ev) => { ev.preventDefault(); rv.classList.add('on'); holdT = setTimeout(() => { cancel(); reveal(); }, 700); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((t) => rv.addEventListener(t, cancel));
  rv.addEventListener('click', (ev) => { if (ev.detail === 0) reveal(); });   // Tastatur: Enter oder Leertaste
  rv.addEventListener('contextmenu', (ev) => ev.preventDefault());
  $('b-next1').onclick = startScan; $('b-next2').onclick = startScan;
  $('b-back').onclick = () => show('play');
  document.querySelector('.frame').onclick = () => {   // Demo: Tipp auf den Rahmen simuliert einen Scan
    if (!demo) return; stopScan(); const ids = Object.keys(CARDS); playTrack(ids[Math.floor(Math.random() * ids.length)]);
  };
  addEventListener('resize', decorate);
  document.addEventListener('visibilitychange', () => {
    const visible = document.visibilityState === 'visible';
    if ($('s-scan').classList.contains('on')) { if (visible) openCamera(); else stopScan(); }   // sonst bleibt das Bild auf dem iPhone stehen
    if (visible && playing) { keepAwake(); if (!demo) sync(); }
  });
}
(async function init() {
  applyTheme(); decorate(); eqBars(); bind();
  if (new URLSearchParams(location.search).has('demo')) { demo = true; LS.set('demo', true); }
  if (!demo) dropDemoDevice();
  await handleRedirect();
  if (!LS.get('cid') && !demo) { show('setup'); return; }
  show('start'); refreshStart();
  if (!demo && isLocal() && LS.get('tok')) { if (canStream()) loadPlayer().catch((e) => { if (isLocal()) err('err-start', e.message); }); else err('err-start', RELOGIN); }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
