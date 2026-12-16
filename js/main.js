// Boot, game loop, scaling, pointer + keyboard input, screen flow
(function (SA) {
  'use strict';

  const params = new URLSearchParams(location.search);
  SA.dev = params.has('dev');
  SA.fast = params.has('fast');

  const cv = document.getElementById('game');
  const stage = document.getElementById('stage');
  const ctx = cv.getContext('2d');
  SA.showKeys = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;

  const ui = { drag: null, down: null };
  let shift = null;
  let state = 'hub';
  let paused = false;
  let punchShown = false;
  let last = performance.now();
  let T = 0;

  // ---------------------------------------------------------------------------
  // Fit a 360-wide portrait screen to the device. The logical height stretches with the phone's
  // aspect ratio (the extra goes to the parlor wall); desktops get a phone-shaped column.
  let K = 1; // device pixels per logical unit
  function resize() {
    const app = document.getElementById('app');
    const cs = getComputedStyle(app);
    const vw = (app.clientWidth || window.innerWidth) - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const vh = (app.clientHeight || window.innerHeight) - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const aspect = vh / vw;
    SA.setHeight(aspect > 1.25 ? SA.clamp(Math.round(SA.W * aspect), SA.MIN_H, SA.MAX_H) : 700);
    const scale = Math.min(vw / SA.W, vh / SA.H);
    const cssW = Math.floor(SA.W * scale), cssH = Math.floor(SA.H * scale);
    stage.style.width = cssW + 'px'; stage.style.height = cssH + 'px';
    stage.classList.toggle('framed', aspect <= 1.25);
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.round(cssW * dpr); cv.height = Math.round(cssH * dpr);
    cv.style.width = cssW + 'px'; cv.style.height = cssH + 'px';
    K = cv.width / SA.W;
    SA.Art.setScale(K);
  }
  const sideways = window.matchMedia ? matchMedia('(orientation: landscape) and (max-height: 500px)') : null;
  window.addEventListener('resize', () => { resize(); if (sideways && sideways.matches && typeof setPaused === 'function') setPaused(true); });
  window.addEventListener('orientationchange', () => setTimeout(resize, 150));
  resize();

  // light haptics on Android (iOS Safari ignores vibrate)
  SA.buzz = function (ms) {
    const st = SA.Career.s.settings, ua = navigator.userActivation;
    if (st.haptics === false || !navigator.vibrate || (ua && !ua.hasBeenActive)) return;
    try { navigator.vibrate(ms); } catch (e) { /* ignore */ }
  };
  const BUZZ = { bad: 40, trash: 25, walkout: 60, full: 15, good: 10, cash: 12, vessel: 6, scoop: 6, sauce: 6, topping: 6 };
  const play0 = SA.Audio.play;
  SA.Audio.play = function (name, arg) { if (BUZZ[name]) SA.buzz(BUZZ[name]); return play0(name, arg); };

  function applySettings() {
    const st = SA.Career.s.settings;
    SA.Audio.setMusic(st.music);
    SA.Audio.setSfx(st.sfx);
  }

  // ---------------------------------------------------------------------------
  // Attract backdrop behind the hub screens
  const DEMO = [
    { kind: 'icecream', vessel: 'cone', scoops: ['strawberry', 'chocolate'], sauce: null, toppings: ['whip', 'cherry'] },
    { kind: 'icecream', vessel: 'cup', scoops: ['butterscotch'], sauce: null, toppings: ['cherry'] },
    { kind: 'icecream', vessel: 'cone', scoops: ['chocolate', 'butterscotch', 'strawberry'], sauce: null, toppings: [] },
  ];
  function drawAttract() {
    const A = SA.Art, F = SA.floorTop(), KT = SA.kitchenTop(), KK = SA.KITCHEN;
    const look = SA.Career.look();
    ctx.fillStyle = A.P.navy; ctx.fillRect(0, 0, SA.W, SA.HUD_H);
    A.blit(ctx, A.floorBG(look, F - SA.HUD_H), 0, F);
    A.blit(ctx, A.kitchenBG(look), 0, KT);
    const off = (T * 18) % KK.spacing;
    for (let i = 0; i < 6; i++) {
      const x = KK.beltX0 + off + i * KK.spacing;
      if (x > KK.passX - 10) continue;
      A.blit(ctx, A.coasterSprite(), x, KT + KK.beltY);
      if (i % 2 === 0) A.drawBuild(ctx, DEMO[(i / 2) % 3], x, KT + KK.beltY + 2, 1);
    }
    A.drawServer(ctx, 200 + Math.sin(T * 0.7) * 90, F + 250, T, true, [null, null], SA.Career.s.uniform);
  }

  // ---------------------------------------------------------------------------
  function loop(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.05) dt = 0.05;
    if (dt < 0) dt = 0;
    T += dt;
    ctx.setTransform(K, 0, 0, K, 0, 0);
    if (shift && (state === 'shift' || state === 'paystub')) {
      if (state === 'shift' && !paused) shift.update(dt);
      SA.Render.draw(ctx, shift, T, paused ? 0 : dt, ui);
      checkDone();
    } else if (state === 'reveal') drawReveal(dt);
    else drawAttract(dt);
    requestAnimationFrame(loop);
  }

  function checkDone() {
    if (state === 'shift' && shift && shift.done && !punchShown && shift.doneT > 0.9) { punchShown = true; SA.UI.punchOut(); }
  }

  // ---------------------------------------------------------------------------
  function goHub() {
    shift = null; state = 'hub'; paused = false;
    if (SA.ShareCard) SA.ShareCard.close();
    SA.Audio.startMusic('menu');
    SA.UI.hub();
    checkUpdate();
  }

  function startShift() {
    shift = new SA.Shift({ fast: SA.fast, hints: params.has('hints') });
    state = 'shift'; paused = false; punchShown = false;
    ui.drag = null; ui.down = null;
    SA.UI.hide();
    SA.Audio.startMusic(shift.rift ? 'rift' : 'day');
  }

  function punchIn() {
    const s = SA.Career.s;
    if (!s.seenHowTo) { s.seenHowTo = true; SA.Career.save(); SA.Audio.play('click'); SA.UI.quickStart(); return; } // first time: the quick start
    const card = document.getElementById('timecard');
    const stamp = document.getElementById('stamp');
    SA.Audio.play('punch');
    if (card) card.classList.add('punching');
    if (stamp) stamp.classList.add('show');
    setTimeout(startShift, 850);
  }

  function punchOut() {
    if (!shift) return;
    SA.Audio.play('punch');
    const stub = shift.paystub();
    const c0 = SA.Career.s;
    const prev = { bestNet: c0.bestNet, bestCombo: c0.bestCombo, worked: c0.shiftsWorked }; // for the share card's highlights
    const res = SA.Career.commitShift(stub);
    res.prev = prev;
    _lastRes = res;
    state = 'paystub';
    SA.UI.paystub(stub, res);
    if (res.promoted.length || res.stars) setTimeout(() => SA.Audio.play('promote'), 900);
    SA.Audio.startMusic('menu');
  }

  function setPaused(v) {
    if (state !== 'shift' || !shift || shift.done) return;
    paused = v;
    if (v) { ui.drag = null; SA.UI.pause(); } else SA.UI.hide();
  }

  SA.UI.bind({
    punch: punchIn,
    'punch-go': () => { SA.UI.hub(); setTimeout(punchIn, 30); },
    'handbook-first': () => { SA.Audio.play('click'); SA.UI.howto(true); },
    pins: () => { SA.Audio.play('click'); SA.UI.shop(false, 'pins'); },
    shop: () => { SA.Audio.play('click'); SA.UI.shop(); },
    career: () => { SA.Audio.play('click'); SA.UI.career(); },
    howto: () => { SA.Audio.play('click'); SA.UI.howto(false); },
    settings: () => { SA.Audio.play('click'); SA.UI.settings(); },
    hub: () => { SA.Audio.play('click'); goHub(); },
    resume: () => setPaused(false),
    abandon: () => { if (confirm('Walk off this shift? You will get no pay and no seniority credit.')) goHub(); },
    punchout: punchOut,
    copy: () => SA.UI.copyText(SA.UI.scorecard(lastStub())).then(ok => SA.UI.toast(ok ? 'Scorecard copied!' : 'Copy failed: select the text instead')),
    share: () => { SA.Audio.play('click'); if (lastStub()) SA.ShareCard.open(lastStub(), _lastRes || { promoted: [], stars: 0 }); },
    rift: (el) => { SA.Career.s.riftMode = el.checked; SA.Career.save(); SA.UI.hub(); },
    zone: (el) => { if (SA.Career.setZone(el.dataset.id)) { SA.Audio.play('click'); SA.UI.hub(true); } else SA.Audio.play('full'); },
    locker: () => { SA.Audio.play('click'); SA.UI.shop(false, 'locker'); },
    upgrades: () => { SA.Audio.play('click'); SA.UI.shop(false, 'gear'); },
    reveal: (id) => startReveal(id),
    'reno-done': () => { SA.Audio.play('click'); state = 'hub'; reveal = null; SA.UI.shop(false, 'reno'); },
    'notice-ok': () => { SA.Career.s.notices = []; SA.Career.save(); SA.UI.hub(true); },
    'opt-music': (el) => { SA.Career.s.settings.music = el.checked; SA.Career.save(); applySettings(); },
    'opt-sfx': (el) => { SA.Career.s.settings.sfx = el.checked; SA.Career.save(); applySettings(); },
    'opt-haptics': (el) => { SA.Career.s.settings.haptics = el.checked; SA.Career.save(); if (el.checked) SA.buzz(20); },
    reset: () => { if (confirm('Reset your whole Scoops Ahoy career? This cannot be undone.')) { SA.Career.reset(); applySettings(); goHub(); } },
    'export-code': () => { SA.Audio.play('click'); exportCode(); },
    'export-file': () => { SA.Audio.play('click'); exportFile(); },
    'import-file': (el) => {
      const f = el.files && el.files[0];
      el.value = '';
      if (!f) return;
      if (f.size > 2e6) { alert("That file is too big to be a Scoops Ahoy save."); return; }
      const rd = new FileReader();
      rd.onload = () => restoreFrom(rd.result);
      rd.onerror = () => alert('Could not read that file.');
      rd.readAsText(f);
    },
    'import-code': () => restoreFrom((document.getElementById('bk-code') || {}).value),
    'check-update': () => {
      SA.Audio.play('click');
      const el = document.getElementById('ver-status');
      if (el) el.textContent = 'Checking…';
      checkUpdate(true).then((r) => {
        if (SA.updateReady) { if (document.querySelector('#overlay .settings')) SA.UI.settings(); return; }
        const e2 = document.getElementById('ver-status');
        if (e2) e2.textContent = r === null ? "Couldn't reach the server. Try again when you're online." : "You're on the latest version.";
      });
    },
    update: applyUpdate,
    'dev-sen': () => { SA.Career.s.seniority += 10; SA.Career.s.shiftsWorked += 10; SA.Career.save(); SA.UI.hub(); },
    'dev-tips': () => { SA.Career.s.careerTips += 10000; SA.Career.s.wallet += 10000; SA.Career.save(); SA.UI.hub(); },
    'dev-promote': () => { const s = SA.Career.s, r = SA.Career.nextRank(); if (r) { s.seniority = Math.max(s.seniority, r.sen); s.shiftsWorked = Math.max(s.shiftsWorked, r.sen); s.careerTips = Math.max(s.careerTips, r.tips); } SA.Career.save(); SA.UI.hub(); },
    'dev-rank': () => { const s = SA.Career.s; if (s.rank < 8) { const r = SA.RANKS[s.rank]; SA.Career.setRank(r.id); s.seniority = Math.max(s.seniority, r.sen); s.shiftsWorked = Math.max(s.shiftsWorked, r.sen); s.careerTips = Math.max(s.careerTips, r.tips); } SA.Career.save(); SA.UI.hub(); },
    'dev-day': () => { devShiftDays(1); SA.UI.hub(); },
    'dev-away': () => { devShiftDays(3); SA.UI.hub(); },
  });

  // ---------------------------------------------------------------------------
  // Save backups (Settings): a copy-and-paste code, or a .json file through the share sheet
  // (Save to Files on iPhone/iPad) with a plain download as the fallback.
  function exportCode() {
    const code = SA.Career.backupCode();
    SA.UI.copyText(code).then((ok) => {
      if (ok) { SA.UI.toast('Save code copied! Paste it in Notes to keep it safe.'); return; }
      const box = document.getElementById('bk-code'), det = document.getElementById('bk-paste');
      if (box) { if (det) det.open = true; box.value = code; box.focus(); box.select(); }
      SA.UI.toast('Copy failed: select the code and copy it');
    });
  }
  function exportFile() {
    const json = SA.Career.backupFile(), name = 'scoops-ahoy-save-' + SA.Career.todayStr() + '.json';
    let file = null;
    try { file = new File([json], name, { type: 'application/json' }); } catch (e) { /* very old browser */ }
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: 'Scoops Ahoy save' })
        .catch((e) => { if (!e || e.name !== 'AbortError') downloadFile(json, name); });
      return;
    }
    downloadFile(json, name);
  }
  function downloadFile(text, name) {
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 2000);
    SA.UI.toast('Backup file saved');
  }
  function restoreFrom(text) {
    let b;
    try { b = SA.Career.readBackup(text); } catch (e) { SA.Audio.play('full'); alert(e.message); return; }
    const C = SA.Career;
    const line = (c) => SA.RANKS[c.rank - 1].title + ' · ' + SA.fmtMoney(c.wallet) + ' in the tip jar · ' + c.shiftsWorked + ' shifts';
    const when = b.saved && !isNaN(new Date(b.saved)) ? ' from ' + new Date(b.saved).toLocaleDateString() : '';
    if (!confirm('Restore the backup' + when + '?\n\nBackup: ' + line(b.career) + '\nThis device now: ' + line(C.s) +
      '\n\nThe career on this device will be replaced.')) return;
    C.restore(b);
    applySettings();
    SA.Audio.play('buy');
    goHub();
    SA.UI.toast('Career restored!');
  }

  // ---------------------------------------------------------------------------
  // Updates. A home-screen app can sit paused in the background for days, so whenever the game
  // comes back on screen it reads version.js from the server. A higher number than ours puts an
  // "Update now" button on the time card and in Settings.
  let lastCheck = 0;
  function newer(a, b) {
    const pa = String(a).split('.').map(n => parseInt(n, 10) || 0), pb = String(b).split('.').map(n => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) { const d = (pa[i] || 0) - (pb[i] || 0); if (d) return d > 0; }
    return false;
  }
  // resolves true/false (update waiting or not), or null when the server can't be reached
  function checkUpdate(force) {
    if (location.protocol === 'file:' || !window.fetch) return Promise.resolve(false);
    const now = Date.now();
    if (!force && now - lastCheck < 60000) return Promise.resolve(!!SA.updateReady);
    lastCheck = now;
    return fetch('version.js', { cache: 'no-store' }).then(r => (r.ok ? r.text() : '')).then((txt) => {
      const m = /SCOOPS_VERSION\s*=\s*['"]([^'"]+)['"]/.exec(txt);
      if (!m) return force ? null : !!SA.updateReady;
      SA.updateChecked = true;
      if (newer(m[1], SA.VERSION) && SA.updateReady !== m[1]) {
        SA.updateReady = m[1];
        if (state === 'hub' && document.querySelector('#overlay .hub')) SA.UI.hub(true);
      }
      return !!SA.updateReady;
    }).catch(() => (force ? null : !!SA.updateReady));
  }
  // Fetch the new service worker (if any), let it take over, then reload into the new version.
  function applyUpdate() {
    SA.Audio.play('click');
    SA.UI.toast('Updating…');
    SA.Career.save();
    let done = false;
    const go = () => { if (!done) { done = true; location.reload(); } };
    setTimeout(go, 4000);
    if (!('serviceWorker' in navigator)) { go(); return; }
    navigator.serviceWorker.addEventListener('controllerchange', go);
    navigator.serviceWorker.getRegistration().then((reg) => {
      if (!reg) return go();
      return reg.update().then(() => { if (!reg.installing && !reg.waiting) go(); });
    }).catch(go);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });
  window.addEventListener('pageshow', (e) => { if (e.persisted) checkUpdate(); });

  // ---------------------------------------------------------------------------
  // Renovation reveal: the parlor before, a sparkle sweep, then the parlor after (with a slow push-in),
  // and the chapter's postcard for the breakroom corkboard.
  let reveal = null;
  function startReveal(id) {
    const C = SA.Career, after = C.look('parlor');
    const beforeReno = Object.assign({}, after.reno); delete beforeReno[id];
    const before = Object.assign({}, after, { reno: beforeReno, vip: beforeReno.lights ? after.vip : [] });
    reveal = { id, before, after, t: 0, dur: 2.6, shown: false };
    state = 'reveal';
    SA.UI.hide();
    SA.Audio.play('reveal');
  }
  function drawReveal(dt) {
    const A = SA.Art, F = SA.floorTop(), r = reveal;
    r.t += dt;
    const k = SA.clamp((r.t - 0.5) / 1.4, 0, 1); // wipe progress
    const zoom = 1.12 - 0.12 * SA.clamp(r.t / r.dur, 0, 1);
    ctx.fillStyle = A.P.navy; ctx.fillRect(0, 0, SA.W, SA.H);
    A.blit(ctx, A.kitchenBG(SA.Career.look()), 0, SA.kitchenTop());
    ctx.save();
    ctx.beginPath(); ctx.rect(0, SA.HUD_H, SA.W, SA.kitchenTop() - SA.HUD_H); ctx.clip();
    ctx.translate(SA.W / 2, F + 150); ctx.scale(zoom, zoom); ctx.translate(-SA.W / 2 - (1 - k) * 14, -150);
    const parlor = look => { // the background, the empty booths in their upholstery, and the live decor
      A.blit(ctx, A.floorBG(look, F - SA.HUD_H), 0, 0);
      SA.Render.drawDecorLive(ctx, T, look);
      const uph = look.reno.velvet ? 2 : look.reno.vinyl ? 1 : 0;
      for (const b of SA.BOOTHS) {
        if (SA.Career.s.rank < b.rank) continue;
        const bb = Object.assign({}, b, { uph: b.kind === 'stool' ? 0 : uph });
        A.blit(ctx, A.boothBack(bb), b.x, b.y); A.blit(ctx, A.boothFront(bb), b.x, b.y);
      }
    };
    parlor(r.before);
    const wx = k * SA.W;
    ctx.save(); ctx.beginPath(); ctx.rect(0, -(F - SA.HUD_H), wx, SA.H); ctx.clip();
    parlor(r.after);
    ctx.restore();
    if (k > 0 && k < 1) { // the sparkle sweep
      ctx.save(); ctx.fillStyle = '#fff6c2';
      for (let i = 0; i < 26; i++) {
        const y = -40 + (i * 53) % 340, x = wx + Math.sin(i * 7.1 + r.t * 9) * 8;
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(r.t * 14 + i);
        ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(x + 1.2, y - 1.2); ctx.lineTo(x + 4, y); ctx.lineTo(x + 1.2, y + 1.2); ctx.lineTo(x, y + 4); ctx.lineTo(x - 1.2, y + 1.2); ctx.lineTo(x - 4, y); ctx.lineTo(x - 1.2, y - 1.2); ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 0.35; ctx.fillStyle = '#ffffff'; ctx.fillRect(wx - 3, -60, 6, 400);
      ctx.restore();
    }
    ctx.restore();
    ctx.fillStyle = A.P.navy; ctx.fillRect(0, 0, SA.W, SA.HUD_H);
    const reno = SA.RENOS.find(x => x.id === r.id);
    A.text(ctx, 'CHAPTER ' + reno.ch + (reno.step ? ' · PART ' + reno.step : ''), SA.W / 2, 14, { size: 9, col: A.P.sky });
    A.text(ctx, k < 1 ? 'RENOVATING…' : 'TA-DA!', SA.W / 2, 29, { size: 12, col: A.P.gold });
    if (r.t >= r.dur && !r.shown) { r.shown = true; SA.UI.postcard(reno); SA.Audio.play('promote'); }
  }

  let _lastStub = null, _lastRes = null;
  // dev: pretend n days have passed (moves every saved date back)
  function devShiftDays(n) {
    const s = SA.Career.s;
    const back = d => { if (!d) return d; const p = d.split('-').map(Number); const t = new Date(p[0], p[1] - 1, p[2] - n); return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); };
    s.sched.date = back(s.sched.date); s.regs.last = back(s.regs.last); s.lastPlayed = back(s.lastPlayed); s.day.date = back(s.day.date);
    if (s.daily) s.daily.date = back(s.daily.date);
    SA.Career.refresh(); SA.Career.save();
  }
  const origPaystub = SA.UI.paystub;
  SA.UI.paystub = function (stub, res) { _lastStub = stub; origPaystub(stub, res); };
  function lastStub() { return _lastStub; }

  // ---------------------------------------------------------------------------
  // Input
  function toLogical(e) {
    const r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * SA.W / r.width, y: (e.clientY - r.top) * SA.H / r.height };
  }

  function pressBtn(btn) {
    if (btn.id === 'trash') { shift.belt.trash(); return; }
    if (btn.id === 'dump') { shift.tapFountain(); return; }
    const id = btn.id, cat = SA.ING[id].cat, belt = shift.belt;
    if (shift.fz.mode) { // at the soda fountain
      if (cat === 'scoop') shift.fountainScoop(id);
      else if (cat === 'soda') shift.fountainSoda(id);
      return;
    }
    if (btn.disabled) {
      if (cat === 'vessel') belt.tapVessel(id);
      else { shift.float('SAUCES ARE FOR SCOOPS - USE PIZZA SAUCE', 180, SA.KITCHEN.beltY - 60, '#fff', false, 'k'); SA.Audio.play('full'); }
      return;
    }
    if (cat === 'vessel') belt.tapVessel(id);
    else if (cat === 'scoop') belt.tapScoop(id);
    else if (cat === 'sauce') belt.tapSauce(id);
    else if (cat === 'topping') belt.tapTopping(id);
    else if (cat === 'pizzasauce') belt.tapPizzaSauce(id);
  }

  function immediate(z) {
    switch (z.type) {
      case 'btn': pressBtn(z.btn); return true;
      case 'switch': shift.toggleSwitch(); return true;
      case 'fountain': shift.tapFountain(); return true;
      case 'samples': shift.useSamples(); return true;
      case 'trash': shift.belt.trash(); return true;
      case 'ticket': shift.focus = z.ticket.id; SA.Audio.play('click'); return true;
      case 'strip': shift.cycleFocus(); return true;
      case 'pause': setPaused(true); return true;
      case 'sound': {
        const st = SA.Career.s.settings; const on = !(st.music || st.sfx);
        st.music = on; st.sfx = on; SA.Career.save(); applySettings(); return true;
      }
    }
    return false;
  }

  function tap(z) {
    switch (z.type) {
      case 'booth': {
        const b = z.booth;
        if (shift.selected && (shift.canSeat(shift.selected, b) || (!b.party && !b.dirty))) shift.seat(shift.selected, b);
        else shift.queueTask({ kind: 'booth', booth: b });
        break;
      }
      case 'pass':
        if (z.ready.partial) { shift.float('MAKE THE REST FIRST', SA.LAYOUT.pass.x + z.ready.slot * SA.LAYOUT.pass.slotW + 17, SA.LAYOUT.pass.y - 40, '#bde0fe'); SA.Audio.play('full'); break; }
        shift.queueTask({ kind: 'pass', ready: z.ready, slot: z.ready.slot }); break;
      case 'drink': shift.queueTask({ kind: 'drink', item: z.item }); break;
      case 'passEmpty': case 'dish': shift.queueTask({ kind: 'dish' }); break;
      case 'locked': shift.float('UNLOCKS AT ' + SA.RANKS[z.booth.rank - 1].title.toUpperCase(), z.booth.x + z.booth.w / 2, z.booth.y + 40, SA.Art.P.gold); break;
      case 'floor': shift.selected = null; break;
    }
  }

  cv.addEventListener('pointerdown', (e) => {
    SA.Audio.init();
    if (!shift || state !== 'shift' || paused) return;
    e.preventDefault();
    const p = toLogical(e);
    const z = SA.Render.hitTest(shift, p.x, p.y);
    if (!z) return;
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    if (immediate(z)) { ui.down = null; return; }
    ui.down = { z, x: p.x, y: p.y };
    if (z.type === 'party') { ui.drag = { party: z.party, x: p.x, y: p.y, x0: p.x, y0: p.y, moved: false }; shift.dragging = z.party; }
  });

  cv.addEventListener('pointermove', (e) => {
    if (!ui.drag) return;
    const p = toLogical(e);
    ui.drag.x = p.x; ui.drag.y = p.y;
    if (Math.hypot(p.x - ui.drag.x0, p.y - ui.drag.y0) > 5) ui.drag.moved = true;
  });

  function endPointer(e, cancel) {
    if (shift) shift.dragging = null;
    if (!shift || state !== 'shift') { ui.drag = null; ui.down = null; return; }
    const p = toLogical(e);
    if (ui.drag) {
      const d = ui.drag; ui.drag = null; ui.down = null; shift.dragging = null;
      if (cancel) return;
      if (d.moved) {
        const b = SA.Render.boothAt(shift, p.x, p.y - SA.floorTop());
        if (b) shift.seat(d.party, b);
      } else {
        shift.selected = shift.selected === d.party ? null : d.party;
        SA.Audio.play('click');
      }
      return;
    }
    const down = ui.down; ui.down = null;
    if (!down || cancel) return;
    if (down.z.type === 'coaster' || down.z.type === 'counter') {
      if (p.y - down.y > 14) shift.belt.trash();
      return;
    }
    tap(down.z);
  }
  cv.addEventListener('pointerup', (e) => endPointer(e, false));
  cv.addEventListener('pointercancel', (e) => endPointer(e, true));
  cv.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('keydown', (e) => {
    if (state !== 'shift' || !shift) return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    SA.Audio.init();
    if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { setPaused(!paused); e.preventDefault(); return; }
    if (paused || shift.done) return;
    if (e.key === ' ' || e.key === 'Backspace') { if (shift.fz.mode) shift.tapFountain(); else shift.belt.trash(); e.preventDefault(); return; }
    if (e.key === 'Tab') { shift.cycleFocus(); e.preventDefault(); return; }
    if (e.key === 'b' || e.key === 'B') { shift.toggleSwitch(); return; }
    if (e.key === 'f' || e.key === 'F') { shift.tapFountain(); return; }
    if (e.key === 'g' || e.key === 'G') { shift.useSamples(); return; }
    if (e.repeat) return;
    const k = e.key.toUpperCase();
    const btn = SA.Render.barLayout(shift).buttons.find(b => b.key === k);
    if (btn) { pressBtn(btn); e.preventDefault(); }
  });

  window.addEventListener('blur', () => { if (state === 'shift' && shift && !paused && !shift.done) setPaused(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && state === 'shift' && shift && !paused && !shift.done) setPaused(true); });

  // ---------------------------------------------------------------------------
  // Debug / dev helpers
  SA.debug = {
    get shift() { return shift; },
    get state() { return state; },
    startReveal,
    startShift, punchOut, goHub,
    // advance the simulation deterministically (used for testing when rAF is throttled)
    step(seconds) {
      const n = Math.round((seconds || 1) * 60);
      for (let i = 0; i < n; i++) {
        T += 1 / 60;
        if (shift && state === 'shift' && !paused) shift.update(1 / 60);
      }
      if (shift) { ctx.setTransform(K, 0, 0, K, 0, 0); SA.Render.draw(ctx, shift, T, 1 / 60, ui); checkDone(); }
      return shift ? { t: +shift.t.toFixed(2), done: shift.done } : null;
    },
    tap(x, y) { // simulate a tap at logical coords
      const z = SA.Render.hitTest(shift, x, y);
      if (!z) return null;
      if (!immediate(z)) tap(z);
      return z.type;
    },
    drag(x0, y0, x1, y1) {
      const z = SA.Render.hitTest(shift, x0, y0);
      if (!z || z.type !== 'party') return 'no party';
      const b = SA.Render.boothAt(shift, x1, y1 - SA.floorTop());
      return b ? shift.seat(z.party, b) : 'no booth';
    },
    resize,
    // screen-space helpers for tests: floor/kitchen-local -> screen
    fy(y) { return y + SA.floorTop(); }, ky(y) { return y + SA.kitchenTop(); },
    shot(name) {
      const url = cv.toDataURL('image/png');
      return fetch('/__shot?name=' + encodeURIComponent(name || 'shot'), { method: 'POST', body: url }).then(r => r.text());
    },
  };

  SA.Art.loadSlots();
  applySettings();
  goHub();
  requestAnimationFrame(loop);
})(window.SA);
