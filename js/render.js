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
    const v = C.ownedList('vessel').map((id, i) => ({ id, key: '123'[i], group: 'vessel', disabled: secret }));
    const mid = secret
      ? ['chocsauce', 'strawpuree'].map((id, i) => ({ id, key: 'QW'[i], group: 'pizzasauce' }))
      : C.ownedList('scoop').map((id, i) => ({ id, key: 'QWERT'[i], group: 'scoop' }));
    const sauces = C.ownedList('sauce').map((id, i) => ({ id, key: 'AS'[i], group: 'sauce', disabled: secret }));
    const tops = C.ownedList('topping').map((id, i) => ({ id, key: 'ZXCV'[i], group: 'topping' }));
    const rows = [v.concat(mid), sauces.concat(tops, [{ id: 'trash', key: '␣', group: 'trash' }])];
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
    if (r.kind === 'pizza') return 16;
    const t = r.toppings || [];
    return ({ cone: 28, cup: 24, boat: 12 }[r.vessel] || 10) + (r.vessel === 'boat' ? 16 : 9.5 * r.scoops.length + 9) + (t.includes('whip') ? 11 : 0) + (t.includes('cherry') ? 7 : 0);
  }

  function boothAt(sh, x, fy) {
    for (const b of sh.booths) if (x >= b.x - 2 && x <= b.x + b.w + 2 && fy >= b.y - 4 && fy <= b.y + b.h + 2) return b;
    return null;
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
    // queued guests (later = lower on screen, so check from the back of the line)
    for (let i = sh.queue.length - 1; i >= 0; i--) {
      const p = sh.queue[i];
      if (Math.abs(x - p.x) <= 20 && fy >= p.y - 50 && fy <= p.y + 4) return { type: 'party', party: p };
    }
    const ps = L.pass;
    if (x >= ps.x && x < ps.x + ps.w && fy >= ps.y - 34) {
      const slot = Math.floor((x - ps.x) / ps.slotW);
      const r = sh.pass.find(k => k.slot === slot);
      if (r) return { type: 'pass', ready: r };
    }
    const b = boothAt(sh, x, fy);
    if (b) return { type: 'booth', booth: b };
    for (const lb of sh.locked) if (x >= lb.x && x <= lb.x + lb.w && fy >= lb.y && fy <= lb.y + lb.h) return { type: 'locked', booth: lb };
    if (x >= ps.x && x < ps.x + ps.w && fy >= ps.y - 10) return { type: 'passEmpty' };
    const d = L.dish;
    if (x >= d.x && x < d.x + d.w && fy >= d.y - 20) return { type: 'dish' };
    return { type: 'floor' };
  }

  // ---------------------------------------------------------------------------
  function draw(ctx, sh, t, dt, ui) {
    const Ar = A(), P = Ar.P;
    const decor = SA.Career.s.decor;
    const F = ft(), KT = kt();

    // ===== FLOOR (floor-local) =====
    ctx.save(); ctx.translate(0, F);
    Ar.blit(ctx, Ar.floorBG(decor, F - SA.HUD_H), 0, 0);
    drawDecorLive(ctx, t, decor);
    for (const lb of sh.locked) drawLockedBooth(ctx, lb);
    const items = [];
    for (const b of sh.booths) items.push({ y: b.y + b.h, f: () => drawBooth(ctx, sh, b, t) });
    for (const p of sh.parties) {
      if (!(p.state === 'arrive' || p.state === 'queue' || p.state === 'toSeat' || p.state === 'leave')) continue;
      if (ui.drag && ui.drag.party === p && ui.drag.moved) continue;
      items.push({ y: p.y, f: () => drawGroup(ctx, p, p.x, p.y, t, p.walking ? 'walk' : 'stand', sh.selected === p) });
    }
    const sv = sh.server;
    items.push({ y: sv.y + 0.5, f: () => Ar.drawServer(ctx, sv.x, sv.y, t, sv.walking, sv.hands, SA.Career.s.uniform) });
    items.push({ y: L.pass.y + 1, f: () => drawPass(ctx, sh) });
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
    drawTaskMarkers(ctx, sh);
    if (sh.lastCall) drawGate(ctx, sh);
    drawDragUI(ctx, sh, t, ui);
    ctx.restore();

    // ===== KITCHEN (kitchen-local) =====
    ctx.save(); ctx.translate(0, KT);
    Ar.blit(ctx, Ar.kitchenBG(), 0, 0);
    drawRail(ctx, sh, t);
    drawStrip(ctx, sh, t);
    sh.belt.draw(ctx, t);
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

  function drawDecorLive(ctx, t, decor) {
    const Ar = A(), P = Ar.P;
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
    if (decor.arcade && Ar.slot(ctx, 'decor.arcade', 2, 244)) { /* custom art */ } else if (decor.arcade) {
      Ar.shape(ctx, '#5a189a', p => p.roundRect(2, 244, 22, 54, 3), {});
      ctx.fillStyle = '#111'; ctx.fillRect(5, 249, 16, 13);
      const cols = ['#ff006e', '#3a86ff', '#ffbe0b', '#06d6a0'];
      for (let i = 0; i < 5; i++) { ctx.fillStyle = cols[(i + Math.floor(t * 3)) % 4]; ctx.fillRect(6 + (i * 5 + Math.floor(t * 4)) % 13, 251 + (i * 3) % 9, 2, 2); }
      ctx.fillStyle = '#ffbe0b'; ctx.beginPath(); ctx.arc(9, 268, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff006e'; ctx.beginPath(); ctx.arc(16, 268, 1.8, 0, Math.PI * 2); ctx.fill();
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
      if (p.T.critic) pill(ctx, b.x + b.w / 2, b.y - 2, 'FOOD CRITIC', P.ink, P.gold, 7);
      else if (p.regular) pill(ctx, b.x + b.w / 2, b.y - 2, '★ REGULAR: ' + p.regular.name.toUpperCase(), P.ink, P.gold, 7);
      else if (p.T.secret && p.state !== 'eat') pill(ctx, b.x + b.w / 2, b.y - 2, 'INSIDER', '#fff', P.pink, 7);
    } else if (b.dirty && Math.floor(t * 2.5) % 2) {
      pill(ctx, b.x + b.w / 2, stool ? b.y + 4 : b.y + 22, 'TAP TO BUS', '#fff', P.ink, 8);
    }
  }

  function drawPass(ctx, sh) {
    const Ar = A();
    const ps = L.pass;
    for (const r of sh.pass) {
      const sx = ps.x + r.slot * ps.slotW + ps.slotW / 2;
      Ar.drawBuild(ctx, r.ticket.items[0].recipe, sx, ps.y + 7, 0.55);
      Ar.shape(ctx, r.ticket.color, p => p.roundRect(sx - 9, ps.y + 15, 18, 13, 4), { cel: false, lw: 1.1 });
      Ar.text(ctx, r.ticket.label, sx, ps.y + 21.5, { size: 8.5 });
      if (r.ticket.items.length > 1) pill(ctx, sx + 11, ps.y - 18, '×' + r.ticket.items.length, '#fff', Ar.P.ink, 7);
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
    for (let i = sh.tickets.length; i < sh.railMax; i++) {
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
    const head = tk.catering ? (w >= 100 ? '★ VIP CATERING' : '★ VIP') : tk.regular ? tk.label + ' ★ ' + tk.regular.toUpperCase() : 'BOOTH ' + tk.label;
    Ar.text(ctx, head, x + 5, y + 7, { size: 7.5, col: headCol, align: 'left' });

    // the ticket shows its next unfinished dessert; "2/3" in the header counts through the order
    const n = tk.items.length;
    let idx = tk.items.findIndex(i => !i.done);
    if (idx < 0) idx = n - 1;
    const it = tk.items[idx], r = it.recipe;
    if (n > 1) Ar.text(ctx, (idx + 1) + '/' + n, x + w - 5, y + 7, { size: 7.5, col: headCol, align: 'right' });
    const hid = (!it.revealed && it.hidden >= 0) ? it.hidden : -1;

    // picture on the left
    const bodyTop = y + HEAD + 2, bodyBot = y + h - 7, bodyH = bodyBot - bodyTop;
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
    if (tk.party) {
      const k = SA.clamp(tk.party.hearts / tk.party.max, 0, 1);
      Ar.rr(ctx, x + 5, y + h - 4.5, w - 10, 2.5, 1.2, '#e9e1d4');
      Ar.rr(ctx, x + 5, y + h - 4.5, (w - 10) * k, 2.5, 1.2, k > 0.5 ? '#2ec27e' : k > 0.25 ? '#f4a261' : '#e63946');
    }
    if (focused) { ctx.save(); ctx.strokeStyle = P.gold; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 7); ctx.stroke(); ctx.restore(); }
    if (tk.secret && Math.floor(t * 3) % 2 && !focused) { ctx.save(); ctx.strokeStyle = P.pink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.roundRect(x - 1.5, y - 1.5, w + 3, h + 3, 6); ctx.stroke(); ctx.restore(); }
    Ar.shape(ctx, '#d4a72c', p => p.roundRect(x + w / 2 - 7, y - 4, 14, 6, 2), { cel: false, lw: 1 });
  }

  // The recipe strip: the focused ticket's current item as a checklist against the active build.
  function drawStrip(ctx, sh, t) {
    const Ar = A(), P = Ar.P;
    const y0 = K.stripY, cy = y0 + K.stripH / 2 - 1;
    drawSwitch(ctx, sh, t, y0);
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

  const GROUP_BG = { vessel: '#fff4e2', scoop: '#fff0f5', pizzasauce: '#ffe3f1', sauce: '#fbeee0', topping: '#eef8f3', trash: '#e6e9f0' };
  function drawBar(ctx, sh, t) {
    const Ar = A(), P = Ar.P;
    const lay = barLayout(sh);
    for (const b of lay.buttons) {
      const pressed = sh.belt.press[b.id] > 0;
      const oy = pressed ? 2 : 0;
      ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.roundRect(b.x, b.y + 3, b.w, b.h - 1, 9); ctx.fill();
      const bg = GROUP_BG[b.group] || '#fff4e2';
      Ar.shape(ctx, pressed ? Ar.dk(bg, 0.12) : bg, p => p.roundRect(b.x, b.y + oy, b.w, b.h - 2, 9), { cel: false, lw: 1.3 });
      if (!pressed) { ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.roundRect(b.x + 4, b.y + 2, b.w - 8, 4, 2); ctx.fill(); }
      const icon = Ar.iconSprite(b.id, 0.8);
      ctx.drawImage(icon.cv, b.x + b.w / 2 - 14.4, b.y + oy + 17 - 14.4, 28.8, 28.8);
      const label = b.id === 'trash' ? 'TRASH' : SA.ING[b.id].short;
      Ar.text(ctx, label, b.x + b.w / 2, b.y + b.h - 9 + oy, { size: b.w < 40 ? 6.5 : 7.5, col: P.ink });
      if (SA.showKeys && b.key) Ar.text(ctx, b.key, b.x + 6, b.y + 7 + oy, { size: 6.5, col: '#a39377' });
      if (b.disabled) { ctx.save(); ctx.globalAlpha = 0.62; ctx.fillStyle = P.navy3; ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h - 2, 9); ctx.fill(); ctx.restore(); }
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
    const phase = sh.lastCall ? (sh.done ? 'CLOSED' : 'LAST CALL') : sh.phase.name;
    Ar.text(ctx, phase.length > 18 ? phase.slice(0, 17) + '…' : phase, 10, 29, { size: 7.5, align: 'left', col: sh.lastCall ? P.mad : (sh.rift ? P.pink : P.sky) });
    const st = sh.stats;
    const earned = st.orderTips + st.matchBonus + st.hustle + st.catering;
    Ar.text(ctx, SA.fmtMoney(earned), 158, 14, { size: 14, col: P.gold });
    if (sh.review && !sh.done) { // performance review: live star meter in place of the TIPS label
      const got = Math.min(3, sh.starRating().stars);
      Ar.text(ctx, 'REVIEW ' + '★'.repeat(got) + '☆'.repeat(Math.max(0, sh.review.need - got)), 158, 29, { size: 7, col: got >= sh.review.need ? '#7bed9f' : P.gold });
    } else Ar.text(ctx, 'TIPS', 158, 29, { size: 7, col: P.sky });
    const ch = sh.chain, m = SA.chainMult(ch.count);
    const chCol = ch.flash > 0 && Math.floor(t * 10) % 2 ? '#fff' : (m >= 2 ? '#ff7b39' : m > 1 ? P.gold : '#fff');
    Ar.text(ctx, m.toFixed(1) + '×', 218, 14, { size: 12, col: chCol });
    Ar.text(ctx, ch.type && ch.count > 1 ? ch.type.toUpperCase() + ' ×' + ch.count : 'HUSTLE', 218, 29, { size: 7, col: P.sky });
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
    const below = y + h < SA.H - 4 && !(at0.zone === 'k' && at0.y >= K.barY);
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

  SA.Render = { draw, hitTest, barLayout, boothAt, toScreen, moodOf, drawGroup };
})(window.SA);
