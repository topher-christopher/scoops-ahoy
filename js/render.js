// Portrait scene renderer + hit testing.
// Screen (logical units, 360 wide): HUD on top, parlor floor (floor-local coords), kitchen at the
// bottom (kitchen-local coords): ticket rail, recipe strip, conveyor belt, thumb bar.
(function (SA) {
  'use strict';

  const K = SA.KITCHEN;
  const L = SA.LAYOUT;
  let spores = [];
  const A = () => SA.Art;
  const ft = () => SA.floorTop();
  const kt = () => SA.kitchenTop();
  function toScreen(x, y, zone) { return { x, y: y + (zone === 'k' ? kt() : ft()) }; }

  // ---------------------------------------------------------------------------
  // Thumb bar (kitchen-local). Row 1: vessels + scoops (or pizza sauces). Row 2: sauces, toppings, trash.
  // ---------------------------------------------------------------------------
  function barLayout(sh) {
    const C = SA.Career, secret = sh.belt.secret;
    let rows;
    if (sh.fz && sh.fz.mode) { // soda fountain: scoops on top, the chrome taps below
      const g = sh.fz.glass || {};
      rows = [
        C.ownedList('scoop').map((id, i) => ({ id, key: 'QWERTY'[i], group: 'scoop', fountain: true, done: !!g.scoop })),
        C.ownedList('soda').map((id, i) => ({ id, key: 'ASD'[i], group: 'soda', done: !!g.soda })).concat([{ id: 'dump', key: '␣', group: 'trash' }]),
      ];
    } else {
      const v = C.ownedList('vessel').map((id, i) => ({ id, key: '123'[i], group: 'vessel', disabled: secret }));
      const mid = secret
        ? ['chocsauce', 'strawpuree'].map((id, i) => ({ id, key: 'QW'[i], group: 'pizzasauce' }))
        : C.ownedList('scoop').map((id, i) => ({ id, key: 'QWERTY'[i], group: 'scoop' }));
      const sauces = C.ownedList('sauce').map((id, i) => ({ id, key: 'AS'[i], group: 'sauce', disabled: secret }));
      const tops = C.ownedList('topping').map((id, i) => ({ id, key: 'ZXCV'[i], group: 'topping' }));
      rows = [v.concat(mid), sauces.concat(tops, [{ id: 'trash', key: '␣', group: 'trash' }])];
    }
    const buttons = [];
    rows.forEach((row, r) => {
      const groups = row.reduce((n, b, i) => n + (i && row[i - 1].group !== b.group ? 1 : 0), 0);
      const gap = 4, ggap = 8;
      const w = Math.min(56, (352 - gap * (row.length - 1) - (ggap - gap) * groups) / row.length);
      const total = w * row.length + gap * (row.length - 1) + (ggap - gap) * groups;
      let x = (SA.W - total) / 2;
      const y = K.barY + K.rowGap + r * (K.rowH + K.rowGap);
      row.forEach((b, i) => {
        if (i && row[i - 1].group !== b.group) x += ggap - gap;
        buttons.push(Object.assign(b, { x, y, w, h: K.rowH }));
        x += w + gap;
      });
    });
    return { buttons };
  }

  function ticketX(i, sh) { return 6 + i * SA.railGeom(sh.railMax).pitch; }
  function buildHeight(r) { // rough height of a dessert sprite, for fitting it in a ticket
    if (r.kind === 'drink') return 40;
    if (r.kind === 'pizza') return 16;
    const t = r.toppings || [];
    return ({ cone: 28, cup: 24, boat: 12 }[r.vessel] || 10) + (r.vessel === 'boat' ? 16 : 9.5 * r.scoops.length + 9) + (t.includes('whip') ? 11 : 0) + (t.includes('cherry') ? 7 : 0);
  }

  function boothAt(sh, x, fy) {
    for (const b of sh.booths) if (x >= b.x - 2 && x <= b.x + b.w + 2 && fy >= b.y - 4 && fy <= b.y + b.h + 2) return b;
    return null;
  }

  // float tray spots: 1 in the middle, or 2 side by side with the Twin Chrome Spouts
  function traySpotX(sh, slot) { const fl = L.floats, cx = fl.x + fl.w / 2; return sh.trayCap > 1 ? cx + (slot ? 8 : -8) : cx; }
  function trayItemAt(sh, x) {
    let best = null, bd = 99;
    for (const it of sh.fz.tray) { const d = Math.abs(traySpotX(sh, it.slot) - x); if (d < bd) { bd = d; best = it; } }
    return best;
  }

  // x, y in screen logical units
  function hitTest(sh, x, y) {
    if (y < SA.HUD_H) return x >= 314 ? { type: 'pause' } : null;
    const ky = y - kt();
    if (ky >= 0) {
      if (ky >= K.barY) {
        for (const b of barLayout(sh).buttons) if (x >= b.x - 2 && x < b.x + b.w + 2 && ky >= b.y - 2 && ky < b.y + b.h + 2) return { type: 'btn', btn: b };
        return null;
      }
      if (ky >= K.beltTop) {
        const FB = SA.FOUNTAIN_BOX;
        if (sh.fountainOn && x >= FB.x - 2 && ky >= FB.y - 4 && ky <= FB.y + FB.h) return { type: 'fountain' };
        const act = sh.belt.active();
        if (act && Math.abs(x - act.x) < 24) return { type: 'coaster', coaster: act };
        return { type: 'counter' };
      }
      if (ky >= K.stripY) return x >= 300 ? { type: 'switch' } : { type: 'strip' };
      const rw = SA.railGeom(sh.railMax).w;
      for (let i = 0; i < sh.tickets.length; i++) {
        const tx = ticketX(i, sh);
        if (x >= tx && x < tx + rw) return { type: 'ticket', ticket: sh.tickets[i] };
      }
      return null;
    }
    const fy = y - ft();
    if (sh.samplesVisible && sh.samplesVisible()) { // the SAMPLES button over the head of the line
      const sp = L.samples;
      if (Math.abs(x - sp.x) <= sp.w / 2 + 4 && Math.abs(fy - sp.y) <= sp.h / 2 + 5) return { type: 'samples' };
    }
    // queued guests: where two overlap, the lower one is drawn in front, so it wins the tap
    let qp = null;
    for (const p of sh.queue) if (Math.abs(x - p.x) <= 20 && fy >= p.y - 50 && fy <= p.y + 4 && (!qp || p.y > qp.y)) qp = p;
    if (qp) return { type: 'party', party: qp };
    const ps = L.pass, pw = sh.passSlots * ps.slotW;
    if (x >= ps.x && x < ps.x + pw && fy >= ps.y - 34) {
      const slot = Math.floor((x - ps.x) / ps.slotW);
      const r = sh.pass.find(k => k.slot === slot);
      if (r) return { type: 'pass', ready: r };
    }
    const fl = L.floats;
    if (sh.fountainOn && x >= fl.x - 2 && x < fl.x + fl.w + 1 && fy >= fl.y - 34) {
      const it = trayItemAt(sh, x);
      if (it) return { type: 'drink', item: it };
      if (fy >= fl.y - 10) return { type: 'passEmpty' };
    }
    const b = boothAt(sh, x, fy);
    if (b) return { type: 'booth', booth: b };
    for (const lb of sh.locked) if (x >= lb.x && x <= lb.x + lb.w && fy >= lb.y && fy <= lb.y + lb.h) return { type: 'locked', booth: lb };
    if (x >= ps.x && x < ps.x + pw && fy >= ps.y - 10) return { type: 'passEmpty' };
    const d = L.dish;
    if (x >= d.x && x < d.x + d.w && fy >= d.y - 20) return { type: 'dish' };
    return { type: 'floor' };
  }

  // ---------------------------------------------------------------------------
  function draw(ctx, sh, t, dt, ui) {
    const Ar = A(), P = Ar.P;
    const look = sh.look;
    const F = ft(), KT = kt();

    // ===== FLOOR (floor-local) =====
    ctx.save(); ctx.translate(0, F);
    Ar.blit(ctx, Ar.floorBG(look, F - SA.HUD_H), 0, 0);
    drawDecorLive(ctx, t, look);
    for (const lb of sh.locked) drawLockedBooth(ctx, lb);
    const items = [];
    for (const b of sh.booths) items.push({ y: b.y + b.h, f: () => drawBooth(ctx, sh, b, t) });
    for (const p of sh.parties) {
      if (!(p.state === 'arrive' || p.state === 'queue' || p.state === 'toSeat' || p.state === 'leave')) continue;
      if (ui.drag && ui.drag.party === p && ui.drag.moved) continue;
      items.push({ y: p.y, f: () => drawGroup(ctx, p, p.x, p.y, t, p.walking ? 'walk' : 'stand', sh.selected === p) });
    }
    const sv = sh.server;
    items.push({ y: sv.y + 0.5, f: () => Ar.drawServer(ctx, sv.x, sv.y, t, sv.walking, sv.hands, sh.uniform, { tele: sh.tele, skates: sh.skateLv }) });
    const hs = sh.host;
    if (hs && hs.mode) items.push({ y: hs.y, f: () => Ar.drawHost(ctx, hs.x, hs.y, t, sh.uniform, hs.walking) });
    const bb = sh.busboy;
    if (bb && bb.mode) items.push({ y: bb.y, f: () => Ar.drawBusboy(ctx, bb.x, bb.y, t, bb.walking, bb.carrying, bb.mode === 'bus') });
    items.push({ y: L.pass.y + 1, f: () => { drawPass(ctx, sh); drawTray(ctx, sh, t); } });
    items.sort((a, b) => a.y - b.y);
    for (const it of items) it.f();
    // status overlays
    for (const b of sh.booths) drawBoothStatus(ctx, sh, b, t);
    sh.queue.forEach(p => {
      if (ui.drag && ui.drag.party === p && ui.drag.moved) return;
      Ar.drawHearts(ctx, p.x - 16, p.y - 60, p.hearts, p.max, p.hearts < 1.5 && Math.floor(t * 6) % 2, true);
      if (p.size > 1) pill(ctx, p.x + 15, p.y - 36, String(p.size), '#fff', P.navy, 8);
      if (p.T.critic) pill(ctx, p.x + 2, p.y - 18, 'CRITIC', P.ink, P.gold, 6.5);
      if (p.regular) pill(ctx, p.x + 15, p.y - 36, '★', P.ink, P.gold, 8); // the name shows once seated
    });
    if (hs && hs.mode === 'escort') pill(ctx, hs.x, hs.y - 70, 'THIS WAY!', P.ink, '#ffe8a3', 6.5);
    drawTeleFx(ctx, sh, t);
    drawTaskMarkers(ctx, sh);
    if (sh.lastCall) drawGate(ctx, sh);
    if (sh.samplesVisible()) drawSamples(ctx, sh, t);
    drawDragUI(ctx, sh, t, ui);
    ctx.restore();

    // ===== KITCHEN (kitchen-local) =====
    ctx.save(); ctx.translate(0, KT);
    Ar.blit(ctx, Ar.kitchenBG(look), 0, 0);
    drawRail(ctx, sh, t);
    drawStrip(ctx, sh, t);
    sh.belt.draw(ctx, t);
    if (sh.fountainOn) drawFountain(ctx, sh, t);
    ctx.restore();
    sh.belt.drawFlyers(ctx, toScreen);

    if (sh.rift) drawRift(ctx, t, dt);

    ctx.save(); ctx.translate(0, KT);
    drawBar(ctx, sh, t);
    ctx.restore();

    drawHUD(ctx, sh, t);

    for (const f of sh.floaters) {
      const k = f.t / 1.4;
      const p = toScreen(f.x, f.y, f.zone);
      ctx.globalAlpha = k > 0.75 ? (1 - k) * 4 : 1;
      const size = f.big ? 13 : 10;
      const w = Ar.measure(ctx, f.text, size);
      const x = SA.clamp(p.x, w / 2 + 4, SA.W - w / 2 - 4);
      Ar.text(ctx, f.text, x, p.y - k * 18, { size, col: f.color, ol: P.ink, olw: 3.2 });
      ctx.globalAlpha = 1;
    }
    if (sh.banner) drawBanner(ctx, sh.banner);
    if (sh.hint && !sh.done) drawHint(ctx, sh.hint, t);
  }

  function pill(ctx, x, y, s, col, bg, size) {
    const Ar = A();
    const w = Ar.measure(ctx, s, size) + 8;
    Ar.shape(ctx, bg, p => p.roundRect(x - w / 2, y - size / 2 - 2.5, w, size + 5, (size + 5) / 2), { cel: false, lw: 1 });
    Ar.text(ctx, s, x, y + 0.5, { size, col });
  }

  function drawGroup(ctx, p, x, y, t, pose, selected) {
    const Ar = A();
    if (selected) {
      ctx.save(); ctx.strokeStyle = Ar.P.gold; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(x, y, 10 + p.size * 6, 5, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
    }
    const n = p.size;
    const gap = n > 2 ? 9 : 12;
    for (let i = n - 1; i >= 0; i--) {
      const px = x + (i - (n - 1) / 2) * gap;
      const py = y - (n > 1 ? (i % 2) * 3 : 0);
      Ar.drawPerson(ctx, px, py, p.looks[i], pose, t + i * 0.37, { mood: moodOf(p), type: p.type });
    }
  }
  function moodOf(p) {
    const k = p.hearts / p.max;
    if (p.state === 'eat' || p.state === 'leave') return 'happy';
    return k >= 0.6 ? 'happy' : k >= 0.3 ? 'ok' : 'mad';
  }

  // Animated bits of the parlor: decor and renovations (main parlor only).
  function drawDecorLive(ctx, t, look) {
    const Ar = A(), P = Ar.P;
    if (look.zone !== 'parlor') { drawZoneLive(ctx, t, look.zone); return; }
    const decor = look.decor || {}, reno = look.reno || {};
    if (decor.neon && Ar.slot(ctx, 'decor.neon', 29, 10)) { /* custom art */ } else if (decor.neon) {
      const on = Math.floor(t * 7) % 23 !== 0;
      Ar.rr(ctx, 11, 3, 36, 13, 4, '#1a1033');
      ctx.save();
      if (on) { ctx.shadowColor = P.pink; ctx.shadowBlur = 8; }
      Ar.text(ctx, 'OPEN', 29, 10, { size: 9, col: on ? '#ff7ac1' : '#5a2a45' });
      ctx.restore();
    }
    if (decor.aquarium && !Ar.hasSlot('decor.aquarium')) {
      for (let i = 0; i < 3; i++) {
        const fx = 302 + ((t * (8 + i * 5) + i * 20) % 48), fy = 10 + i * 4 + Math.sin(t * 2 + i) * 1.5;
        const col = ['#ff9f1c', '#ffbf69', '#ff006e'][i];
        ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(fx, fy, 3, 1.8, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(fx - 2.5, fy); ctx.lineTo(fx - 5, fy - 2); ctx.lineTo(fx - 5, fy + 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 3; i++) { const by = 22 - ((t * 9 + i * 6) % 16); ctx.beginPath(); ctx.arc(342 - i * 3, by, 0.9, 0, Math.PI * 2); ctx.fill(); }
    }
    if (decor.disco) {
      ctx.strokeStyle = '#7d8794'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(209, -6); ctx.lineTo(209, 27); ctx.stroke();
      if (!Ar.slot(ctx, 'decor.disco', 209, 32)) {
        Ar.shape(ctx, '#ced4da', p => p.arc(209, 32, 5, 0, Math.PI * 2), { cel: false, lw: 1.1 });
        ctx.fillStyle = '#fff'; ctx.fillRect(206.5, 29.5, 2, 2); ctx.fillStyle = '#8d99ae'; ctx.fillRect(210, 33, 2, 2);
      }
      const cols = ['#ff4fa3', '#3cf0ff', '#ffd23f', '#ffffff'];
      for (let i = 0; i < 14; i++) {
        const a = t * 0.6 + i * 0.9;
        const sx = 200 + Math.cos(a) * (40 + (i * 37) % 130), sy = 150 + Math.sin(a * 1.3) * 80;
        if (sy > 44 && sy < 250) { ctx.globalAlpha = 0.7; ctx.fillStyle = cols[i % 4]; ctx.beginPath(); ctx.arc(sx, sy, 1.4, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
      }
    }
    // Ch. 3 neon with the Ocean of Flavors board up: a neon tube frames the board instead
    if (reno.marquee && decor.flavors) {
      const B = Ar.BOARD, on = Math.floor(t * 5) % 37 !== 0;
      ctx.save(); ctx.strokeStyle = on ? '#ff8fd0' : '#5a2a45'; ctx.lineWidth = 1.3;
      if (on) { ctx.shadowColor = '#ff4fa3'; ctx.shadowBlur = 7; }
      ctx.beginPath(); ctx.roundRect(B.x - 2, B.y - 1.5, B.w + 4, B.h + 3, 4); ctx.stroke();
      ctx.restore();
    } else if (reno.marquee && !Ar.hasSlot('reno.marquee')) { // Ch. 3 neon anchor + menu marquee
      const on = Math.floor(t * 5) % 37 !== 0, marq = SA.floorTop() - SA.HUD_H >= 46;
      ctx.save();
      if (on) { ctx.shadowColor = '#ff4fa3'; ctx.shadowBlur = 7; }
      Ar.text(ctx, marq ? 'FLOATS ★ SUNDAES ★ MALTS' : 'SCOOPS AHOY', 214, 14, { size: marq ? 6.2 : 9.5, col: on ? '#ff8fd0' : '#5a2a45' });
      if (on) ctx.shadowColor = '#3cf0ff';
      Ar.drawAnchor(ctx, 165, 13.5, on ? '#8ff6ff' : '#2c3a5a', 1.6);
      ctx.restore();
    }
    // Ch. 4 jukebox: colour bands chase around the arch, bubbles rise
    if (reno.juke && !Ar.hasSlot('reno.jukebox')) {
      const cols = ['#ff4fa3', '#ffd23f', '#3cf0ff', '#b5ff3c'];
      ctx.save(); ctx.beginPath(); ctx.moveTo(28, 260); ctx.lineTo(28, 253); ctx.arc(35, 253, 7, Math.PI, 0); ctx.lineTo(42, 260); ctx.closePath(); ctx.clip();
      for (let i = 0; i < 4; i++) { ctx.fillStyle = cols[(i + Math.floor(t * 3)) % 4]; ctx.globalAlpha = 0.85; ctx.fillRect(28 + i * 3.5, 244, 3.5, 17); }
      ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 3; i++) { const by = 262 - ((t * 10 + i * 5) % 14); ctx.beginPath(); ctx.arc(26.5 + (i % 2) * 17, by + 14, 0.9, 0, Math.PI * 2); ctx.fill(); }
      Ar.text(ctx, '♪', 47 + Math.sin(t * 2) * 2, 240 - ((t * 8) % 14), { size: 8, col: '#ff8fd0', ol: P.ink, olw: 2 });
    }
    // Ch. 5 Palace Arcade cabinet: attract-mode screen
    if (reno.cabinet && !Ar.hasSlot('reno.cabinet')) {
      ctx.save(); ctx.beginPath(); ctx.rect(5, 243, 16, 15); ctx.clip();
      const cols = ['#ff006e', '#3a86ff', '#ffbe0b', '#06d6a0'];
      for (let i = 0; i < 6; i++) { ctx.fillStyle = cols[(i + Math.floor(t * 3)) % 4]; ctx.fillRect(6 + (i * 5 + Math.floor(t * 4)) % 14, 244 + (i * 3) % 11, 2, 2); }
      ctx.fillStyle = '#ffd23f'; ctx.fillRect(9 + Math.sin(t * 2) * 4, 255, 4, 2);
      ctx.restore();
    }
    // ship's wheel chandelier: warm glow around each globe
    if (decor.chandelier && !Ar.hasSlot('decor.chandelier')) {
      ctx.save();
      Ar.chandelierGlobes().forEach(([gx, gy], i) => {
        ctx.globalAlpha = 0.28 + 0.1 * Math.sin(t * 1.7 + i); ctx.fillStyle = '#ffe9a8';
        ctx.beginPath(); ctx.arc(gx, gy, 5, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    }
    // Ch. 6 string lights: twinkling glow on each bulb
    if (reno.lights) {
      ctx.save();
      Ar.LIGHT_X.forEach((x, i) => {
        const k = 0.5 + 0.5 * Math.sin(t * 2.2 + i * 1.3);
        ctx.globalAlpha = 0.25 + 0.35 * k; ctx.fillStyle = ['#ffe08a', '#ffb3c1', '#a8f0ff', '#d4ff9e'][i % 4];
        ctx.beginPath(); ctx.arc(x, Ar.lightY(x) + 3, 3.2, 0, Math.PI * 2); ctx.fill();
      });
      ctx.restore();
    }
  }
  function drawZoneLive(ctx, t, zone) {
    const Ar = A();
    if (zone === 'arcade') { // the neon sign buzzes
      const on = Math.floor(t * 6) % 29 !== 0;
      ctx.save(); if (on) { ctx.shadowColor = '#3cf0ff'; ctx.shadowBlur = 6; }
      Ar.text(ctx, 'PALACE ARCADE', 206, 11, { size: 9.5, col: on ? '#9ff8ff' : '#2a5a66' });
      ctx.restore();
    } else if (zone === 'atrium') { // dust motes drift through the skylight shafts
      ctx.save(); ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 12; i++) { const x = (i * 71 + t * 6) % 360, y = 50 + (i * 37 + t * 4) % 190; ctx.globalAlpha = 0.35 + 0.25 * Math.sin(t + i); ctx.beginPath(); ctx.arc(x, y, 0.9, 0, Math.PI * 2); ctx.fill(); }
      ctx.restore();
    }
  }

  function drawLockedBooth(ctx, b) {
    const Ar = A(), P = Ar.P;
    ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = 'rgba(46,36,66,0.3)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.roundRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4, 12); ctx.stroke(); ctx.restore();
    const r = SA.RANKS[b.rank - 1];
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
    Ar.shape(ctx, '#c9b79c', p => { p.roundRect(cx - 6, cy - 16, 12, 10, 2.5); }, { cel: false, lw: 1.2, ol: 'rgba(46,36,66,0.5)' });
    ctx.strokeStyle = 'rgba(46,36,66,0.5)'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(cx, cy - 16, 3.5, Math.PI, 0); ctx.stroke();
    Ar.text(ctx, b.kind === 'corner' ? '4-TOP BOOTH' : b.kind === 'stool' ? 'STOOL' : 'BOOTH ' + b.id, cx, cy + 3, { size: 8, col: 'rgba(46,36,66,0.55)' });
    Ar.text(ctx, 'Unlocks at ' + r.title, cx, cy + 14, { size: 7, w: 700, col: 'rgba(46,36,66,0.5)' });
  }

  function drawBooth(ctx, sh, b, t) {
    const Ar = A();
    Ar.blit(ctx, Ar.boothBack(b), b.x, b.y);
    const p = b.party;
    const seated = p && p.state !== 'toSeat';
    if (seated) {
      const mood = moodOf(p);
      const wy = Ar.tableTop(b);
      for (let i = 0; i < p.size; i++) {
        const pose = p.state === 'ready' && i === 0 ? 'hand' : p.state === 'eat' ? 'eat' : 'sit';
        Ar.drawPerson(ctx, Ar.seatX(b, i, p.size), wy, p.looks[i], pose, t + i * 0.41, { mood, type: p.type });
      }
    }
    Ar.blit(ctx, Ar.boothFront(b), b.x, b.y);
    if (seated) for (let i = 0; i < p.size; i++) if (!(p.state === 'ready' && i === 0)) Ar.drawHandsOnTable(ctx, b, Ar.seatX(b, i, p.size), p.looks[i]);
    if (b.served) {
      const n = b.served.length;
      b.served.forEach((r, i) => { const [sx, sy] = Ar.tableSpot(b, i, n); Ar.drawBuild(ctx, r, sx, sy, 0.62); });
    }
    if (b.dirty) Ar.drawDirty(ctx, b);
  }

  function drawBoothStatus(ctx, sh, b, t) {
    const Ar = A(), P = Ar.P;
    const p = b.party;
    const stool = b.kind === 'stool';
    if (p && p.state !== 'toSeat') {
      const blink = (p.hearts < 1.5 && Math.floor(t * 6) % 2) || p.flash > 0;
      if (stool) Ar.drawHearts(ctx, b.x + 14, b.y - 6, p.hearts, p.max, blink, true);
      else {
        Ar.shape(ctx, 'rgba(255,250,240,0.92)', q => q.roundRect(b.x + 4, b.y + 3, p.max * 10.5 + 5, 13, 6.5), { cel: false, lw: 1 });
        Ar.drawHearts(ctx, b.x + 11, b.y + 9.5, p.hearts, p.max, blink);
      }
      const bx = stool ? b.x + b.w - 4 : b.x + b.w - 20, by = stool ? b.y + 20 : b.y + 31;
      if (p.state === 'read') Ar.drawBubble(ctx, bx, by, 'read', t);
      else if (p.state === 'ready') Ar.drawBubble(ctx, bx, by, p.T.secret ? 'secret' : 'hand', t);
      else if (p.state === 'waitFood') Ar.drawBubble(ctx, bx, by, 'ticket', t, p.ticket ? p.ticket.color : P.red);
      // a float order shows on the ticket rail; only if the rail has no room for it does the booth show it
      if (p.drink && !p.drink.served && !sh.floatOnRail(p)) drawDrinkBadge(ctx, b, p, t);
      if (p.T.critic) pill(ctx, b.x + b.w / 2, b.y - 2, 'FOOD CRITIC', P.ink, P.gold, 7);
      else if (p.regular) pill(ctx, b.x + b.w / 2, b.y - 2, '★ REGULAR: ' + p.regular.name.toUpperCase(), P.ink, P.gold, 7);
      else if (p.T.secret && p.state !== 'eat') pill(ctx, b.x + b.w / 2, b.y - 2, 'INSIDER', '#fff', P.pink, 7);
    } else if (b.dirty && Math.floor(t * 2.5) % 2) {
      pill(ctx, b.x + b.w / 2, stool ? b.y + 4 : b.y + 22, 'TAP TO BUS', '#fff', P.ink, 8);
    }
  }

  // The pick-up counter. A bigger order collects here dessert by dessert: finished ones solid,
  // the ones still on the belt as faded previews, and an amber "1/2" until it's all made.
  function drawPass(ctx, sh) {
    const Ar = A(), P = Ar.P;
    const ps = L.pass;
    for (const r of sh.pass) {
      const sx = ps.x + r.slot * ps.slotW + ps.slotW / 2;
      const items = r.ticket.items, n = items.length, made = items.filter(i => i.done).length;
      if (r.flash > 0) { // the whole order just came together
        ctx.save(); ctx.globalAlpha = Math.min(1, r.flash * 1.5) * 0.8; ctx.fillStyle = '#fff6c2';
        ctx.beginPath(); ctx.ellipse(sx, ps.y + 2, 17, 20, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      if (n === 1) Ar.drawBuild(ctx, items[0].recipe, sx, ps.y + 7, 0.55);
      else {
        const gap = Math.min(11, 26 / (n - 1)), sc = n > 2 ? 0.4 : 0.46;
        items.forEach((it, i) => {
          const ix = sx + (i - (n - 1) / 2) * gap;
          if (!it.done) { ctx.save(); ctx.globalAlpha = 0.28; }
          Ar.drawBuild(ctx, it.recipe, ix, ps.y + 7, sc);
          if (!it.done) ctx.restore();
        });
      }
      Ar.shape(ctx, r.ticket.color, p => p.roundRect(sx - 9, ps.y + 15, 18, 13, 4), { cel: false, lw: 1.1 });
      Ar.text(ctx, r.ticket.label, sx, ps.y + 21.5, { size: 8.5 });
      if (r.partial) pill(ctx, sx, ps.y - 22, made + '/' + n, P.ink, '#ffc94d', 7.5);
      else if (n > 1) pill(ctx, sx + 11, ps.y - 18, '×' + n, '#fff', P.ink, 7);
    }
  }

  // the float a seated party asked for: a glass badge beside their status bubble
  function drawDrinkBadge(ctx, b, p, t) {
    const Ar = A(), d = p.drink, stool = b.kind === 'stool';
    const x = stool ? b.x + 9 : b.x + b.w - 13, y = stool ? b.y + 24 : b.y + 44; // clear of the guests' faces
    const pulse = !d.made && Math.floor(t * 3) % 2 ? 1.08 : 1;
    ctx.save(); ctx.translate(x, y); ctx.scale(pulse, pulse);
    Ar.shape(ctx, d.made ? '#d8f3dc' : '#eaf7ff', q => q.arc(0, 0, 10, 0, Math.PI * 2), { cel: false, lw: 1.3, ol: d.made ? '#2ec27e' : '#2a7ab8' });
    Ar.drawBuild(ctx, { kind: 'drink', soda: d.soda, scoop: d.scoop }, 0, 8.5, 0.36);
    if (d.sig) Ar.text(ctx, '♥', 8, -7, { size: 7, col: '#ff4fa3', ol: '#fff', olw: 2 });
    ctx.restore();
  }

  // finished floats waiting on the counter tray
  function drawTray(ctx, sh, t) {
    if (!sh.fountainOn) return;
    const Ar = A(), fl = L.floats;
    for (const it of sh.fz.tray) {
      const x = traySpotX(sh, it.slot);
      Ar.drawBuild(ctx, it.drink, x, fl.y + 8, 0.5);
      const b = it.party.booth;
      if (b) { Ar.shape(ctx, b.color, p => p.roundRect(x - 7, fl.y + 15, 14, 11, 3.5), { cel: false, lw: 1 }); Ar.text(ctx, b.id, x, fl.y + 20.5, { size: 7.5 }); }
    }
    if (sh.fz.flash > 0) { ctx.save(); ctx.globalAlpha = sh.fz.flash * 1.6; ctx.strokeStyle = '#8fe3f4'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(fl.x - 1, fl.y - 30, fl.w + 2, 42, 8); ctx.stroke(); ctx.restore(); }
  }

  function drawSamples(ctx, sh, t) {
    const Ar = A(), P = Ar.P, sp = L.samples;
    const k = 1 + 0.06 * Math.sin(t * 7);
    ctx.save(); ctx.translate(sp.x, sp.y); ctx.scale(k, k);
    Ar.shape(ctx, '#ffe8a3', p => p.roundRect(-sp.w / 2, -sp.h / 2, sp.w, sp.h, sp.h / 2), { cel: false, lw: 1.5, ol: P.ink });
    ctx.drawImage(Ar.iconSprite('cone', 0.5).cv, -sp.w / 2 + 1, -9, 18, 18);
    Ar.text(ctx, 'SAMPLES', 5, 0.5, { size: 8, col: P.ink });
    ctx.restore();
  }

  // After-Hours Rift: bowls float from the table to the dish tub
  function drawTeleFx(ctx, sh, t) {
    const Ar = A();
    for (const f of sh.fx) {
      const k = f.t / f.dur, x = f.x0 + (f.x1 - f.x0) * k, y = f.y0 + (f.y1 - f.y0) * k - Math.sin(k * Math.PI) * 30;
      if (!f.plain) { ctx.save(); ctx.globalAlpha = 0.5 * (1 - k); ctx.fillStyle = '#c9a7ff'; ctx.beginPath(); ctx.arc(x, y - 3, 9, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
      Ar.shape(ctx, '#f1f3f5', p => { p.moveTo(x - 6, y - 5); p.lineTo(x + 6, y - 5); p.quadraticCurveTo(x + 5, y, x, y); p.quadraticCurveTo(x - 5, y, x - 6, y - 5); p.closePath(); }, { cel: false, lw: 1 });
    }
  }

  // Kitchen right column: the glass on the drip tray, the pour, and the float orders waiting
  function drawFountain(ctx, sh, t) {
    const Ar = A(), P = Ar.P, FB = SA.FOUNTAIN_BOX, fz = sh.fz;
    const cx = FB.x + FB.w / 2 - 2, gy = FB.y + FB.h - 12;
    const tapX = id => FB.x + 12 + SA.ORDER.soda.indexOf(id) * 16;
    const waiting = sh.drinkQueue().length;
    if (fz.mode && fz.glass) {
      ctx.save(); ctx.globalAlpha = 0.35 + 0.25 * Math.sin(t * 8); ctx.strokeStyle = P.gold; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(FB.x + 1, FB.y + 1, FB.w - 2, FB.h - 4, 9); ctx.stroke(); ctx.restore();
      ctx.save(); ctx.translate(cx, gy); Ar.drawGlass(ctx, { soda: fz.glass.soda, scoop: fz.glass.scoop }); ctx.restore();
    } else if (fz.pour) {
      const k = Math.min(1, fz.pour.t / fz.pour.dur), d = fz.pour.drink, sd = SA.ING[d.soda];
      ctx.save(); ctx.strokeStyle = sd.col; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(tapX(d.soda), FB.y + 38); ctx.lineTo(cx, gy - 8 - 20 * k); ctx.stroke(); ctx.restore();
      ctx.save(); ctx.translate(cx, gy); Ar.drawGlass(ctx, { soda: d.soda, scoop: d.scoop }, k); ctx.restore();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 5; i++) { const by = gy - 10 - ((t * 40 + i * 9) % 30); ctx.beginPath(); ctx.arc(cx - 5 + (i * 7) % 11, by, 1, 0, Math.PI * 2); ctx.fill(); }
      Ar.text(ctx, 'FIZZ!', cx, FB.y + 48 + Math.sin(t * 20), { size: 8, col: '#fff', ol: '#2a7ab8', olw: 2.5 });
    } else if (fz.auto) {
      ctx.save(); ctx.translate(cx, gy); Ar.drawGlass(ctx, { soda: fz.auto }); ctx.restore();
    } else {
      ctx.save(); ctx.globalAlpha = 0.55; ctx.translate(cx, gy); Ar.drawGlass(ctx, {}); ctx.restore();
    }
    // Auto-Carbonator: how soon the next soda is ready
    if (sh.carbOn && !fz.auto && !fz.mode && waiting) {
      const k = 1 - Math.max(0, fz.autoT) / sh.carbT;
      ctx.save(); ctx.strokeStyle = '#2a9d8f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(FB.x + FB.w - 8, FB.y + 76, 4.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k); ctx.stroke(); ctx.restore();
    }
    if (waiting) { // orders waiting: a count badge, and a nudge to tap
      Ar.shape(ctx, '#e0524f', p => p.arc(FB.x + FB.w - 5, FB.y + 4, 7, 0, Math.PI * 2), { cel: false, lw: 1.2 });
      Ar.text(ctx, String(waiting), FB.x + FB.w - 5, FB.y + 4.5, { size: 8 });
      if (!fz.mode && !fz.pour) {
        if (sh.trayFull()) pill(ctx, cx + 2, FB.y + 46, 'TRAY FULL', '#fff', P.red2, 6.5);
        else if (fz.auto) pill(ctx, cx + 2, FB.y + 46 + Math.sin(t * 6) * 1.5, 'POURED · TAP', '#fff', '#2a9d8f', 6.5);
        else pill(ctx, cx + 2, FB.y + 46 + Math.sin(t * 6) * 1.5, 'TAP ME', P.ink, P.gold, 7);
      }
    }
  }

  function drawTaskMarkers(ctx, sh) {
    const Ar = A(), P = Ar.P, sv = sh.server;
    const tasks = (sv.current ? [sv.current] : []).concat(sv.tasks);
    tasks.forEach((tk, i) => {
      const pt = sh.taskPoint(tk);
      Ar.shape(ctx, i === 0 ? P.gold : '#ffffff', p => p.arc(pt.x + 14, pt.y - 6, 6, 0, Math.PI * 2), { cel: false, lw: 1.2 });
      Ar.text(ctx, String(i + 1), pt.x + 14, pt.y - 5.5, { size: 7.5, col: P.ink });
    });
  }

  function drawGate(ctx, sh) {
    const Ar = A();
    const k = Math.min(1, sh.lastCallT * 1.5);
    const gh = 42 * k;
    ctx.fillStyle = '#6c757d'; ctx.fillRect(4, -4, 50, gh);
    ctx.fillStyle = '#495057'; for (let y = -4; y < -4 + gh; y += 4) ctx.fillRect(4, y, 50, 1.2);
    if (k >= 1) { Ar.shape(ctx, '#b5202e', p => p.roundRect(8, 10, 42, 12, 6), { cel: false, lw: 1 }); Ar.text(ctx, 'CLOSED', 29, 16.5, { size: 7.5 }); }
  }

  function drawDragUI(ctx, sh, t, ui) {
    const Ar = A(), P = Ar.P;
    const outline = (b, col, label) => {
      ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.shadowColor = col; ctx.shadowBlur = 6;
      ctx.beginPath(); ctx.roundRect(b.x - 1, b.y - 1, b.w + 2, b.h + 2, 14); ctx.stroke(); ctx.restore();
      if (label) pill(ctx, b.x + b.w / 2, b.y + b.h / 2, label, P.ink, P.gold, 9);
    };
    if (ui.drag && ui.drag.moved) {
      const p = ui.drag.party;
      const over = boothAt(sh, ui.drag.x, ui.drag.y - ft());
      for (const b of sh.booths) {
        const ok = sh.canSeat(p, b);
        if (!ok && b !== over) continue;
        outline(b, ok ? (p.size === b.cap ? P.gold : '#57cc99') : '#ff6b6b', ok && p.size === b.cap && b === over ? 'TABLE MATCH +$8' : null);
      }
      ctx.globalAlpha = 0.9;
      drawGroup(ctx, p, ui.drag.x, ui.drag.y - ft() - 18, t, 'walk', false);
      ctx.globalAlpha = 1;
    } else if (sh.selected) {
      if (Math.floor(t * 3) % 2) for (const b of sh.booths) if (sh.canSeat(sh.selected, b)) outline(b, sh.selected.size === b.cap ? P.gold : '#57cc99');
    }
  }

  // ---------------------------------------------------------------------------
  // Kitchen
  // ---------------------------------------------------------------------------
  function drawRail(ctx, sh, t) {
    const Ar = A(), P = Ar.P;
    const g = SA.railGeom(sh.railMax);
    sh.tickets.forEach((tk, i) => drawTicket(ctx, sh, tk, ticketX(i, sh), g.w, t));
    // float orders whose desserts are done ride on a float slip of their own in the next free spot
    let n = sh.tickets.length;
    for (const p of sh.floatSlips()) { if (n >= sh.railMax) break; drawFloatSlip(ctx, sh, p, ticketX(n, sh), g.w, t); n++; }
    for (let i = n; i < sh.railMax; i++) {
      ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = 'rgba(255,230,190,0.35)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.roundRect(ticketX(i, sh) + 1, 9, g.w - 2, K.ticketH - 2, 5); ctx.stroke(); ctx.restore();
    }
    if (sh.tickets.length >= sh.railMax) pill(ctx, 6 + (sh.railMax - 1) * g.pitch - 2.5, 5, 'RAIL FULL', '#fff', P.red2, 7); // in the last gap, clear of the clips
  }

  // A ticket's order as lines of [icon + word], using the same icons and words as the thumb-bar
  // buttons, in the order you press them. Repeated scoops share a line ("CHOC ×2").
  function orderLines(r) {
    const lines = [];
    if (r.kind === 'pizza') lines.push([{ id: 'crust', label: 'PIZZA' }]);
    else {
      lines.push([{ id: r.vessel }]);
      for (let i = 0; i < r.scoops.length; i++) {
        let n = 1;
        while (r.scoops[i + n] === r.scoops[i]) n++;
        lines.push([{ id: r.scoops[i], n }]);
        i += n - 1;
      }
    }
    if (r.sauce) lines.push([{ id: r.sauce }]);
    r.toppings.forEach((tp, k) => lines.push([{ id: tp, top: k }]));
    return lines;
  }

  function drawTicket(ctx, sh, tk, x, w, t) {
    const Ar = A(), P = Ar.P;
    const focused = sh.focus === tk.id;
    const h = K.ticketH, y = focused ? 6 : 9, HEAD = 13;
    const paper = tk.catering ? '#fff3bf' : tk.secret ? '#ffe3f1' : P.paper;
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.roundRect(x + 1.5, y + 2.5, w, h, 5); ctx.fill();
    Ar.shape(ctx, paper, p => p.roundRect(x, y, w, h, 5), { cel: false, lw: 1.3 });
    ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 5); ctx.clip();
    ctx.fillStyle = tk.color; ctx.fillRect(x, y, w, HEAD);
    ctx.restore();
    const headCol = tk.catering ? P.ink : '#fff';
    const fav = tk.items.some(i => i.recipe.sig) ? '♥ ' : '';
    const head = tk.catering ? (w >= 100 ? '★ VIP CATERING' : '★ VIP') : fav + (tk.regular ? tk.label + ' ★ ' + tk.regular.toUpperCase() : (fav ? tk.label + ' FAVORITE' : 'BOOTH ' + tk.label));
    Ar.text(ctx, head, x + 5, y + 7, { size: 7.5, col: headCol, align: 'left' });

    // the ticket shows its next unfinished dessert; "2/3" in the header counts through the order
    const n = tk.items.length;
    let idx = tk.items.findIndex(i => !i.done);
    if (idx < 0) idx = n - 1;
    const it = tk.items[idx], r = it.recipe;
    if (n > 1) { // one dot per dessert: ✓ made (already on the counter), ring = making now, empty = still to do
      for (let i = 0; i < n; i++) {
        const dx = x + w - 6 - (n - 1 - i) * 8.5, dy = y + 6.5, it2 = tk.items[i];
        if (it2.done) { Ar.shape(ctx, '#2ec27e', p => p.arc(dx, dy, 3.4, 0, Math.PI * 2), { cel: false, lw: 0.8, ol: '#fff' }); Ar.text(ctx, '✓', dx, dy + 0.4, { size: 5 }); }
        else if (i === idx) Ar.shape(ctx, '#ffd23f', p => p.arc(dx, dy, 3.4, 0, Math.PI * 2), { cel: false, lw: 1.1, ol: '#fff' });
        else Ar.shape(ctx, 'rgba(255,255,255,0.35)', p => p.arc(dx, dy, 3, 0, Math.PI * 2), { cel: false, lw: 0.9, ol: '#fff' });
      }
    }
    const hid = (!it.revealed && it.hidden >= 0) ? it.hidden : -1;
    // their float order rides along at the bottom of the ticket
    const dk = tk.party && tk.party.drink && !tk.party.drink.served ? tk.party.drink : null;
    const FLH = dk ? 13 : 0;

    // picture on the left
    const bodyTop = y + HEAD + 2, bodyBot = y + h - 7 - FLH, bodyH = bodyBot - bodyTop;
    const pw = w >= 100 ? 30 : 22;
    const vw = r.kind === 'pizza' ? 44 : r.vessel === 'boat' ? 52 : 30;
    Ar.drawBuild(ctx, r, x + 3 + pw / 2, bodyBot - 1, Math.min(0.62, (bodyH - 2) / buildHeight(r), pw / vw), { hidden: hid });
    ctx.fillStyle = 'rgba(120,96,60,0.16)'; ctx.fillRect(x + pw + 5, bodyTop + 2, 1, bodyH - 4);

    // the written order on the right
    const tx0 = x + pw + 9, colW = x + w - 4 - tx0;
    let lines = orderLines(r);
    const tops = lines.filter(l => l[0].top !== undefined);
    if (lines.length * 9.5 > bodyH && tops.length > 1) { // tight: put the toppings on one line if they fit
      const merged = [].concat.apply([], tops);
      const wide = merged.reduce((a, pt) => a + 10 + Ar.measure(ctx, SA.ING[pt.id].short, 6.5), 0) + 4 * (merged.length - 1);
      if (wide <= colW) lines = lines.filter(l => l[0].top === undefined).concat([merged]);
    }
    const lh = Math.min(11, bodyH / lines.length);
    const is = Math.min(13.5, lh + 2.5); // icon sprites have padding, so they can be taller than a line
    const y0 = bodyTop + (bodyH - lh * lines.length) / 2;
    lines.forEach((line, li) => {
      const cy = y0 + lh * (li + 0.5);
      const labels = line.map(pt => pt.label || SA.ING[pt.id].short);
      let fs = SA.clamp(lh - 2.4, 6, 8.5);
      const lineW = (f, badge) => line.reduce((a, pt, k) => a + is + Ar.measure(ctx, labels[k], f) + (pt.n > 1 && !badge ? Ar.measure(ctx, ' ×' + pt.n, f) : 0), 0) + 4 * (line.length - 1);
      // "STRAW ×2" when it fits; on a narrow ticket the ×2 becomes a badge on the icon instead of shrinking the word
      const badge = lineW(fs, false) > colW;
      while (fs > 5.5 && lineW(fs, badge) > colW) fs -= 0.5;
      let px = tx0;
      line.forEach((pt, k) => {
        if (hid >= 0 && pt.top === hid) { // Rift: this topping is a mystery until revealed
          const bw = Math.min(colW, 36), bh = Math.max(8, lh - 1.5), by = cy - bh / 2;
          Ar.shape(ctx, '#2a1840', p => p.roundRect(px - 1, by, bw, bh, 3), { cel: false, lw: 1 });
          Ar.drawStatic(ctx, px - 1, by, bw, bh, t);
          Ar.text(ctx, '?', px - 1 + bw / 2, by + bh / 2 + 0.5, { size: 9, col: '#fff' });
          px += bw + 4;
          return;
        }
        ctx.drawImage(Ar.iconSprite(pt.id, 0.4).cv, px - 1.5, cy - is / 2, is, is);
        if (pt.n > 1 && badge) {
          const bs = '×' + pt.n, bw = Ar.measure(ctx, bs, 6) + 4;
          Ar.shape(ctx, '#d63a5a', p => p.roundRect(px + is - bw - 1, cy + 0.5, bw, 7.5, 3.75), { cel: false, lw: 0.8 });
          Ar.text(ctx, bs, px + is - bw / 2 - 1, cy + 4.5, { size: 6 });
        }
        px += is;
        Ar.text(ctx, labels[k], px, cy + 0.5, { size: fs, col: P.ink, align: 'left' });
        px += Ar.measure(ctx, labels[k], fs);
        if (pt.id === sh.special) { Ar.text(ctx, '★', px - Ar.measure(ctx, labels[k], fs) - is + 1.5, cy - is / 2 + 2.5, { size: 6.5, col: '#f2b705', ol: P.ink, olw: 1.6 }); }
        if (pt.n > 1 && !badge) { Ar.text(ctx, ' ×' + pt.n, px, cy + 0.5, { size: fs, col: '#d63a5a', align: 'left' }); px += Ar.measure(ctx, ' ×' + pt.n, fs); }
        px += 4;
      });
    });
    if (dk) drawFloatLine(ctx, dk, x + 3, y + h - 6.5 - FLH, w - 6, 12, t, sh);
    if (tk.party) heartsBar(ctx, tk.party, x, y + h, w);
    if (focused) { ctx.save(); ctx.strokeStyle = P.gold; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 7); ctx.stroke(); ctx.restore(); }
    if (tk.secret && Math.floor(t * 3) % 2 && !focused) { ctx.save(); ctx.strokeStyle = P.pink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x - 1.5, y - 1.5, w + 3, h + 3, 6); ctx.stroke(); ctx.restore(); }
    Ar.shape(ctx, '#d4a72c', p => p.roundRect(x + w / 2 - 7, y - 4, 14, 6, 2), { cel: false, lw: 1 });
  }

  function heartsBar(ctx, p, x, yb, w) { // the party's patience along the bottom of a ticket
    const Ar = A(), k = SA.clamp(p.hearts / p.max, 0, 1);
    Ar.rr(ctx, x + 5, yb - 4.5, w - 10, 2.5, 1.2, '#e9e1d4');
    Ar.rr(ctx, x + 5, yb - 4.5, (w - 10) * k, 2.5, 1.2, k > 0.5 ? '#2ec27e' : k > 0.25 ? '#f4a261' : '#e63946');
  }

  // A float order as one line: soda tap + its word, then the scoop + its word, in a blue pill
  // (green with a check once it's made). Shrinks to fit; on a narrow ticket the words get smaller.
  function drawFloatLine(ctx, d, x, y, w, h, t, sh) {
    const Ar = A(), P = Ar.P, made = d.made;
    const fresh = d.t != null && sh && sh.t - d.t < 1.2 && !made; // just asked for: a quick pulse
    if (fresh) { ctx.save(); ctx.globalAlpha = 0.5 * (1 - (sh.t - d.t) / 1.2); ctx.fillStyle = '#8fe3f4'; ctx.beginPath(); ctx.roundRect(x - 2, y - 2, w + 4, h + 4, (h + 4) / 2); ctx.fill(); ctx.restore(); }
    Ar.shape(ctx, made ? '#d8f3dc' : '#dff2fc', p => p.roundRect(x, y, w, h, h / 2), { cel: false, lw: 1, ol: made ? '#2ec27e' : '#2a7ab8' });
    const is = h + 2, cy = y + h / 2 + 0.3;
    const words = [SA.ING[d.soda].short, SA.ING[d.scoop].short];
    const tail = made ? '✓' : d.sig ? '♥' : '';
    const tag = 'FLOAT';
    const room = w - 6 - (tail ? 8 : 0);
    const width = (fs, withTag, plus) => (withTag ? Ar.measure(ctx, tag, fs) + 3 : 0) + 2 * is + Ar.measure(ctx, words[0], fs) + Ar.measure(ctx, words[1], fs) + (plus ? Ar.measure(ctx, '+', fs) + 4 : 2);
    let fs = 7, withTag = true, plus = true;
    while (fs > 5.5 && width(fs, withTag, plus) > room) { if (withTag) withTag = false; else if (plus) plus = false; else fs -= 0.5; }
    let px = x + 4;
    if (withTag) { Ar.text(ctx, tag, px, cy, { size: fs, col: made ? '#1b7a4b' : '#2a7ab8', align: 'left' }); px += Ar.measure(ctx, tag, fs) + 3; }
    [d.soda, d.scoop].forEach((id, i) => {
      if (i === 1) { if (plus) { Ar.text(ctx, '+', px + 1, cy, { size: fs, col: '#5a7a90', align: 'left' }); px += Ar.measure(ctx, '+', fs) + 4; } else px += 2; }
      ctx.drawImage(Ar.iconSprite(id, 0.4).cv, px - 1.5, cy - is / 2 - 0.3, is, is);
      px += is - 2;
      const lw = Ar.measure(ctx, words[i], fs);
      Ar.text(ctx, words[i], px, cy, { size: fs, col: P.ink, align: 'left' });
      px += lw;
      if (sh && id === sh.special) Ar.text(ctx, '★', px - lw - is + 3.5, cy - is / 2 + 2.5, { size: 6, col: '#f2b705', ol: P.ink, olw: 1.5 });
    });
    if (tail) Ar.text(ctx, tail, x + w - 6, cy, { size: 7.5, col: made ? '#2ec27e' : '#ff4fa3', ol: '#fff', olw: 2 });
  }

  // A float slip: a party's float order on its own ticket once their desserts have left the rail
  function drawFloatSlip(ctx, sh, p, x, w, t) {
    const Ar = A(), P = Ar.P, d = p.drink, b = p.booth;
    const h = K.ticketH, y = 9, HEAD = 13;
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.beginPath(); ctx.roundRect(x + 1.5, y + 2.5, w, h, 5); ctx.fill();
    Ar.shape(ctx, '#eef8fd', q => q.roundRect(x, y, w, h, 5), { cel: false, lw: 1.3 });
    ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, 5); ctx.clip();
    ctx.fillStyle = b.color; ctx.fillRect(x, y, w, HEAD);
    ctx.restore();
    Ar.text(ctx, (w >= 100 ? 'BOOTH ' : '') + b.id + ' · FLOAT', x + 5, y + 7, { size: 7.5, col: '#fff', align: 'left' });
    if (d.sig) Ar.text(ctx, '♥', x + w - 8, y + 7, { size: 7.5, col: '#fff' });
    const bodyTop = y + HEAD + 2, bodyBot = y + h - 7, bodyH = bodyBot - bodyTop;
    const pw = w >= 100 ? 30 : 22;
    Ar.drawBuild(ctx, { kind: 'drink', soda: d.soda, scoop: d.scoop }, x + 3 + pw / 2, bodyBot - 1, Math.min(0.6, (bodyH - 2) / 40, pw / 24));
    ctx.fillStyle = 'rgba(120,96,60,0.16)'; ctx.fillRect(x + pw + 5, bodyTop + 2, 1, bodyH - 4);
    const tx0 = x + pw + 9, colW = x + w - 4 - tx0, lh = 11, is = 13.5;
    const rows = [d.soda, d.scoop];
    const y0 = bodyTop + (d.made ? 2 : 6);
    rows.forEach((id, i) => {
      const cy = y0 + lh * (i + 0.5), label = SA.ING[id].short;
      let fs = 8.5; while (fs > 5.5 && is + Ar.measure(ctx, label, fs) > colW) fs -= 0.5;
      ctx.drawImage(Ar.iconSprite(id, 0.4).cv, tx0 - 1.5, cy - is / 2, is, is);
      Ar.text(ctx, label, tx0 + is, cy + 0.5, { size: fs, col: P.ink, align: 'left' });
      if (id === sh.special) Ar.text(ctx, '★', tx0 + 1.5, cy - is / 2 + 2.5, { size: 6.5, col: '#f2b705', ol: P.ink, olw: 1.6 });
    });
    if (d.made) {
      const inHand = sh.server.hands.some(k => k && k.kind === 'drink' && k.item.party === p);
      pill(ctx, tx0 + colW / 2, y0 + lh * 2 + 6, inHand ? '✓ IN HAND' : '✓ ON THE TRAY', '#fff', '#2ec27e', 6.5);
    }
    heartsBar(ctx, p, x, y + h, w);
    Ar.shape(ctx, '#d4a72c', q => q.roundRect(x + w / 2 - 7, y - 4, 14, 6, 2), { cel: false, lw: 1 });
  }

  // The recipe strip: the focused ticket's current item as a checklist against the active build.
  function drawStrip(ctx, sh, t) {
    const Ar = A(), P = Ar.P;
    const y0 = K.stripY, cy = y0 + K.stripH / 2 - 1;
    drawSwitch(ctx, sh, t, y0);
    if (sh.fz && sh.fz.mode) { drawFloatStrip(ctx, sh, t, cy); return; }
    const tk = sh.focusTicket();
    if (!tk) {
      Ar.text(ctx, 'Tap a booth with a raised hand to take an order', 150, cy, { size: 8.5, w: 700, col: '#8d7f6a' });
      return;
    }
    const idx = tk.items.findIndex(i => !i.done);
    const it = tk.items[idx < 0 ? 0 : idx];
    const r = it.recipe;
    const label = (tk.catering ? 'VIP' : tk.label) + (tk.items.length > 1 ? ' ' + (idx + 1) + '/' + tk.items.length : '');
    const lw = Ar.measure(ctx, label, 9) + 12;
    Ar.shape(ctx, tk.color, p => p.roundRect(4, cy - 9, lw, 18, 9), { cel: false, lw: 1.2 });
    Ar.text(ctx, label, 4 + lw / 2, cy + 0.5, { size: 9, col: tk.catering ? P.ink : '#fff' });
    const act = sh.belt.active();
    const b = act && act.build && act.build.kind === r.kind ? act.build : null;
    const hidden = !it.revealed && it.hidden >= 0;
    const chips = [];
    if (r.kind === 'pizza') {
      chips.push({ id: 'crust', ok: !!b });
      chips.push({ id: r.sauce, ok: b && b.sauce === r.sauce });
    } else {
      chips.push({ id: r.vessel, ok: b && b.vessel === r.vessel });
      r.scoops.forEach((s, i) => chips.push({ id: s, num: i + 1, ok: b && b.scoops[i] === s }));
      if (r.sauce) chips.push({ id: r.sauce, ok: b && b.sauce === r.sauce });
    }
    r.toppings.forEach((tp, k) => chips.push({ id: tp, ok: b && b.toppings.indexOf(tp) >= 0, hidden: hidden && k === it.hidden }));
    let x = 10 + lw;
    const cw = 25;
    chips.forEach((c, i) => {
      if (i) { ctx.fillStyle = '#c9b79c'; ctx.beginPath(); ctx.arc(x - 1.5, cy, 1.2, 0, Math.PI * 2); ctx.fill(); }
      Ar.shape(ctx, c.ok ? '#d8f3dc' : '#ffffff', p => p.roundRect(x + 1, cy - 11, cw - 4, 22, 6), { cel: false, lw: 1, ol: c.ok ? '#2ec27e' : '#d9ccb6' });
      if (c.hidden) Ar.drawStatic(ctx, x + 3, cy - 9, cw - 8, 18, t);
      else ctx.drawImage(Ar.iconSprite(c.id, 0.55).cv, x + (cw - 2) / 2 - 9.9, cy - 9.9, 19.8, 19.8);
      if (c.num) Ar.text(ctx, String(c.num), x + 5, cy - 7, { size: 6.5, col: '#8d7f6a' });
      if (c.ok) { Ar.shape(ctx, '#2ec27e', p => p.arc(x + cw - 5, cy - 9, 4.2, 0, Math.PI * 2), { cel: false, lw: 0.9 }); Ar.text(ctx, '✓', x + cw - 5, cy - 8.6, { size: 6.5 }); }
      x += cw;
    });
    if (b && b.over) pill(ctx, Math.min(x + 34, 262), cy, 'TOO MUCH! TRASH IT', '#fff', P.red, 7.5);
    else Ar.text(ctx, '$' + sh.itemValue(r) + (r.kind === 'pizza' ? '+5' : ''), Math.min(x + 16, 280), cy + 0.5, { size: 10, col: '#2d6a4f' });
  }

  // the recipe strip while you're at the fountain: glass, their scoop, their soda
  function drawFloatStrip(ctx, sh, t, cy) {
    const Ar = A(), P = Ar.P, g = sh.fz.glass || {};
    const tgt = sh.fountainFocus(), d = tgt ? tgt.drink : null;
    const label = 'FLOAT' + (tgt ? ' · ' + tgt.booth.id : '');
    const lw = Ar.measure(ctx, label, 9) + 12;
    Ar.shape(ctx, tgt ? tgt.booth.color : '#2a7ab8', p => p.roundRect(4, cy - 9, lw, 18, 9), { cel: false, lw: 1.2 });
    Ar.text(ctx, label, 4 + lw / 2, cy + 0.5, { size: 9 });
    if (!d) { Ar.text(ctx, 'No float orders: tap the fountain to dump', 180, cy, { size: 8, w: 700, col: '#8d7f6a' }); return; }
    const chips = [{ id: 'glass', ok: true }, { id: d.scoop, ok: g.scoop === d.scoop, bad: g.scoop && g.scoop !== d.scoop }, { id: d.soda, ok: g.soda === d.soda, bad: g.soda && g.soda !== d.soda }];
    let x = 10 + lw;
    const cw = 25;
    chips.forEach((c, i) => {
      if (i) { ctx.fillStyle = '#c9b79c'; ctx.beginPath(); ctx.arc(x - 1.5, cy, 1.2, 0, Math.PI * 2); ctx.fill(); }
      Ar.shape(ctx, c.ok ? '#d8f3dc' : c.bad ? '#ffe3e3' : '#ffffff', p => p.roundRect(x + 1, cy - 11, cw - 4, 22, 6), { cel: false, lw: 1, ol: c.ok ? '#2ec27e' : c.bad ? '#e0524f' : '#d9ccb6' });
      ctx.drawImage(Ar.iconSprite(c.id, 0.55).cv, x + (cw - 2) / 2 - 9.9, cy - 9.9, 19.8, 19.8);
      if (c.ok) { Ar.shape(ctx, '#2ec27e', p => p.arc(x + cw - 5, cy - 9, 4.2, 0, Math.PI * 2), { cel: false, lw: 0.9 }); Ar.text(ctx, '✓', x + cw - 5, cy - 8.6, { size: 6.5 }); }
      x += cw;
    });
    const F = SA.FOUNTAIN, tip = (SA.ING[d.soda].malt ? F.maltTip : F.tip) + (sh.perk.floatTip || 0);
    Ar.text(ctx, (d.sig ? '♥ ' : '') + '+$' + tip + ' · +' + (SA.ING[d.soda].malt ? F.maltHearts : F.hearts) + '♥', Math.min(x + 34, 262), cy + 0.5, { size: 9, col: '#2a7ab8' });
  }

  function drawSwitch(ctx, sh, t, y0) {
    const Ar = A(), P = Ar.P;
    const unlocked = SA.Career.s.rank >= 4;
    const on = sh.belt.secret;
    const x = 302, y = y0 + 3, w = 54, h = K.stripH - 6;
    Ar.shape(ctx, on ? '#ffd1e8' : '#e9c46a', p => p.roundRect(x, y, w, h, 7), { cel: false, lw: 1.2 });
    if (!unlocked) {
      Ar.text(ctx, 'SECRET', x + 35, y + h / 2 + 0.5, { size: 7.5, col: '#8a6d1d' });
      Ar.shape(ctx, '#adb5bd', p => p.roundRect(x + 5, y + 8, 10, 9, 2), { cel: false, lw: 1 });
      ctx.strokeStyle = P.ink; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(x + 10, y + 8, 3, Math.PI, 0); ctx.stroke();
      return;
    }
    // toggle
    Ar.shape(ctx, on ? P.pink : '#8a6d1d', p => p.roundRect(x + 4, y + 4, 22, h - 8, (h - 8) / 2), { cel: false, lw: 1 });
    Ar.shape(ctx, '#ffffff', p => p.arc(on ? x + 19 : x + 11, y + h / 2, (h - 10) / 2, 0, Math.PI * 2), { cel: false, lw: 1 });
    Ar.text(ctx, on ? 'PIZZA' : 'SCOOP', x + 40, y + h / 2 + 0.5, { size: 7.5, col: on ? '#b0126a' : '#5c4510' });
    if (on) { ctx.save(); ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t * 6); ctx.strokeStyle = P.pink; ctx.lineWidth = 3; ctx.beginPath(); ctx.roundRect(x - 1.5, y - 1.5, w + 3, h + 3, 8); ctx.stroke(); ctx.restore(); }
  }

  const GROUP_BG = { vessel: '#fff4e2', scoop: '#fff0f5', pizzasauce: '#ffe3f1', sauce: '#fbeee0', topping: '#eef8f3', trash: '#e6e9f0', soda: '#e3f3fb' };
  function drawBar(ctx, sh, t) {
    const Ar = A(), P = Ar.P;
    const lay = barLayout(sh);
    const fresh = sh.newItems || {};
    const need = Object.keys(fresh).length ? sh.nextNeeded() : [];
    for (const b of lay.buttons) {
      const pressed = sh.belt.press[b.id] > 0;
      const oy = pressed ? 2 : 0;
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.roundRect(b.x, b.y + 3, b.w, b.h - 1, 9); ctx.fill();
      const bg = GROUP_BG[b.group] || '#fff4e2';
      Ar.shape(ctx, pressed ? Ar.dk(bg, 0.12) : bg, p => p.roundRect(b.x, b.y + oy, b.w, b.h - 2, 9), { cel: false, lw: 1.3 });
      if (!pressed) { ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.roundRect(b.x + 4, b.y + 2, b.w - 8, 4, 2); ctx.fill(); }
      const icon = Ar.iconSprite(b.id, 0.8);
      ctx.drawImage(icon.cv, b.x + b.w / 2 - 14.4, b.y + oy + 17 - 14.4, 28.8, 28.8);
      const label = b.id === 'trash' ? 'TRASH' : b.id === 'dump' ? 'DUMP' : SA.ING[b.id].short;
      Ar.text(ctx, label, b.x + b.w / 2, b.y + b.h - 9 + oy, { size: b.w < 40 ? 6.5 : 7.5, col: P.ink });
      if (SA.showKeys && b.key) Ar.text(ctx, b.key, b.x + 6, b.y + 7 + oy, { size: 6.5, col: '#a39377' });
      if (b.disabled || b.done) { ctx.save(); ctx.globalAlpha = b.done ? 0.4 : 0.62; ctx.fillStyle = P.navy3; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h - 2, 9); ctx.fill(); ctx.restore(); }
      else if (fresh[b.id] > 0) { // a brand-new menu item: NEW sticker, and it glows when the order needs it
        if (need.indexOf(b.id) >= 0) {
          ctx.save(); ctx.strokeStyle = P.gold; ctx.lineWidth = 3; ctx.shadowColor = P.gold; ctx.shadowBlur = 8;
          ctx.globalAlpha = 0.65 + 0.35 * Math.sin(t * 9);
          ctx.beginPath(); ctx.roundRect(b.x - 1.5, b.y - 1.5 + oy, b.w + 3, b.h + 1, 10); ctx.stroke(); ctx.restore();
        }
        ctx.save(); ctx.translate(b.x + b.w - 7, b.y + 4 + oy); ctx.rotate(0.18);
        pill(ctx, 0, 0, 'NEW', '#fff', '#e63946', 6);
        ctx.restore();
      }
    }
    if (sh.fz && sh.fz.mode) { // a tab over the bar so the switch to fountain controls is obvious
      pill(ctx, 46, K.barY - 2, '🥤 FOUNTAIN', '#fff', '#2a7ab8', 7);
    }
    if (sh.belt.secret) {
      const vs = lay.buttons.filter(b => b.group === 'vessel');
      if (vs.length) { const x0 = vs[0].x, x1 = vs[vs.length - 1].x + vs[vs.length - 1].w; pill(ctx, (x0 + x1) / 2, vs[0].y + 20, 'AUTO CRUST', '#fff', P.pink, 7); }
    }
  }

  function drawRift(ctx, t, dt) {
    const top = SA.HUD_H, bot = kt() + K.barY, h = bot - top;
    const flick = (Math.floor(t * 9) % 31 === 0) ? 0.12 : 0;
    ctx.save();
    ctx.globalAlpha = 0.68 + flick; ctx.fillStyle = '#07021a'; ctx.fillRect(0, top, SA.W, h);
    ctx.globalAlpha = 0.14; ctx.fillStyle = '#3a5cff'; ctx.fillRect(0, top, SA.W, h);
    const g = ctx.createRadialGradient(SA.W / 2, top + h / 2, h * 0.25, SA.W / 2, top + h / 2, h * 0.7);
    g.addColorStop(0, 'rgba(255,30,30,0)'); g.addColorStop(1, 'rgba(255,30,30,0.42)');
    ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(0, top, SA.W, h);
    if (Math.floor(t * 0.5) % 9 === 0 && (t % 2) < 0.12) { ctx.globalAlpha = 0.3; ctx.fillStyle = '#ff2a2a'; ctx.fillRect(0, top, SA.W, h); }
    if (!spores.length) for (let i = 0; i < 80; i++) spores.push({ x: Math.random() * SA.W, y: Math.random(), v: 4 + Math.random() * 8, ph: Math.random() * 6 });
    ctx.fillStyle = '#efe6ff';
    for (const s of spores) {
      s.y -= s.v * dt / h; s.x += Math.sin(t + s.ph) * 4 * dt;
      if (s.y < 0) { s.y = 1; s.x = Math.random() * SA.W; }
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(t * 2 + s.ph);
      ctx.beginPath(); ctx.arc(s.x, top + s.y * h, s.ph > 3.5 ? 1.4 : 0.8, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawHUD(ctx, sh, t) {
    const Ar = A(), P = Ar.P;
    const H = SA.HUD_H;
    ctx.fillStyle = P.navy; ctx.fillRect(0, 0, SA.W, H);
    Ar.text(ctx, SA.fmtClock(sh.clockMins), 10, 14, { size: 13, align: 'left' });
    const st = sh.stats;
    const earned = st.orderTips + st.matchBonus + st.hustle + st.catering + st.soda + st.fav;
    Ar.text(ctx, SA.fmtMoney(earned), 158, 14, { size: 14, col: P.gold });
    let label = 'TIPS', labelCol = P.sky;
    if (sh.review && !sh.done) { // performance review: live star meter in place of the TIPS label
      const got = Math.min(3, sh.starRating().stars);
      label = 'REVIEW ' + '★'.repeat(got) + '☆'.repeat(Math.max(0, sh.review.need - got)); labelCol = got >= sh.review.need ? '#7bed9f' : P.gold;
    }
    Ar.text(ctx, label, 158, 29, { size: 7, col: labelCol });
    // the phase name gets all the room left of the tips label, shrinking a little before it ever cuts off
    const phase = sh.lastCall ? (sh.done ? 'CLOSED' : 'LAST CALL') : sh.phase.name;
    const room = 158 - Ar.measure(ctx, label, 7) / 2 - 6 - 10;
    let ps = 7.5, pt = phase;
    while (ps > 6 && Ar.measure(ctx, pt, ps) > room) ps -= 0.25;
    while (pt.length > 4 && Ar.measure(ctx, pt, ps) > room) pt = pt.replace(/…$/, '').slice(0, -1).trimEnd() + '…';
    Ar.text(ctx, pt, 10, 29, { size: ps, align: 'left', col: sh.lastCall ? P.mad : (sh.rift ? P.pink : P.sky) });
    const ch = sh.chain, m = SA.chainMult(ch.count);
    const chCol = ch.flash > 0 && Math.floor(t * 10) % 2 ? '#fff' : (m >= 2 ? '#ff7b39' : m > 1 ? P.gold : '#fff');
    Ar.text(ctx, m.toFixed(1) + '×', 218, 14, { size: 12, col: chCol });
    if (ch.saved > 0) Ar.text(ctx, 'CHAIN SAVED!', 218, 29, { size: 7, col: '#8ff0e4' });
    else Ar.text(ctx, ch.type && ch.count > 1 ? ch.type.toUpperCase() + ' ×' + ch.count : 'HUSTLE', 218, 29, { size: 7, col: P.sky });
    if (sh.grace > 0 && ch.hold > 0 && ch.count >= 2) { // grace window: one other task won't break the chain
      Ar.rr(ctx, 198, 34.5, 40, 2.2, 1.1, '#2f4170');
      Ar.rr(ctx, 198, 34.5, 40 * ch.hold / sh.grace, 2.2, 1.1, '#8ff0e4');
    }
    const cm = sh.comboMult();
    Ar.text(ctx, String(sh.combo), 274, 14, { size: 12, col: sh.combo >= 5 ? '#7bed9f' : '#fff' });
    Ar.text(ctx, 'COMBO ' + cm.toFixed(1) + '×', 274, 29, { size: 7, col: P.sky });
    Ar.shape(ctx, '#2f4170', p => p.roundRect(322, 7, 32, 25, 8), { cel: false, lw: 1, ol: '#0d1530' });
    Ar.rr(ctx, 332, 13, 4, 13, 1.5, '#fff'); Ar.rr(ctx, 340, 13, 4, 13, 1.5, '#fff');
    let prev = 0;
    sh.type.phases.forEach((ph, i) => {
      ctx.fillStyle = i % 2 ? '#3a2a4a' : '#2a3a5a';
      ctx.fillRect(prev * SA.W, H - 3, (ph.until - prev) * SA.W, 3);
      prev = ph.until;
    });
    ctx.fillStyle = sh.lastCall ? P.mad : P.gold; ctx.fillRect(0, H - 3, Math.min(1, sh.t / sh.len) * SA.W, 3);
  }

  function drawBanner(ctx, bn) {
    const Ar = A(), P = Ar.P;
    const inT = Math.min(1, bn.t / 0.25);
    const outT = bn.dur > 100 ? 1 : Math.min(1, (bn.dur - bn.t) / 0.25);
    const k = Math.min(inT, outT);
    const y = ft() + 120;
    ctx.save();
    ctx.globalAlpha = 0.92 * k;
    Ar.shape(ctx, P.navy, p => p.roundRect(14, y, SA.W - 28, 46, 14), { cel: false, lw: 2, ol: P.gold });
    ctx.globalAlpha = k;
    const dx = (1 - inT) * -60;
    Ar.text(ctx, bn.text, SA.W / 2 + dx, y + 18, { size: 17, col: P.gold, ol: P.red2, olw: 4 });
    Ar.text(ctx, bn.sub, SA.W / 2 + dx, y + 35, { size: 7.5, w: 700, col: '#fff' });
    ctx.restore();
  }

  function wrapText(ctx, text, maxW, size) {
    const Ar = A();
    const words = text.split(' ');
    const lines = []; let cur = '';
    for (const w of words) {
      const test = cur ? cur + ' ' + w : w;
      if (Ar.measure(ctx, test, size, 700) > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function drawHint(ctx, hint, t) {
    const Ar = A(), P = Ar.P;
    const at0 = hint.at();
    const at = toScreen(at0.x, at0.y, at0.zone);
    const size = 9;
    const lines = wrapText(ctx, hint.text, 200, size);
    const w = 214, h = lines.length * 12 + 12;
    const x = SA.clamp(at.x - w / 2, 6, SA.W - w - 6);
    let y = at.y + 12;
    const below = !hint.above && y + h < SA.H - 4 && !(at0.zone === 'k' && at0.y >= K.barY);
    if (!below) y = at.y - h - 12;
    y += Math.sin(t * 4) * 1.5;
    Ar.shape(ctx, '#fff7d6', p => {
      p.roundRect(x, y, w, h, 9);
      const px = SA.clamp(at.x, x + 14, x + w - 14);
      if (below) { p.moveTo(px - 6, y + 0.5); p.lineTo(px, y - 8); p.lineTo(px + 6, y + 0.5); }
      else { p.moveTo(px - 6, y + h - 0.5); p.lineTo(px, y + h + 8); p.lineTo(px + 6, y + h - 0.5); }
    }, { cel: false, lw: 1.6 });
    lines.forEach((ln, i) => Ar.text(ctx, ln, x + 10, y + 12 + i * 12, { size, w: 700, col: P.ink, align: 'left' }));
  }

  SA.Render = { draw, hitTest, barLayout, boothAt, toScreen, moodOf, drawGroup, traySpotX, drawDecorLive };
})(window.SA);
