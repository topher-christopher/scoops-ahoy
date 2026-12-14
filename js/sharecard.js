// Shareable shift card: a 1080 x 1350 PNG of a finished shift (stats, rank, highlights),
// opened from the paystub when you want to show a shift off. Share / Save / Copy text.
(function (SA) {
  'use strict';

  const W = 360, H = 450, SC = 3; // drawn in logical units, exported at 3x = 1080 x 1350
  const INK = '#2e2442';
  const $ = n => SA.fmtMoney(n);
  const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

  // The things worth bragging about, most impressive first.
  function highlights(stub, res) {
    const prev = res.prev || {};
    const out = [];
    if (res.promoted && res.promoted.length) out.push('PROMOTED TO ' + res.promoted[res.promoted.length - 1].title.toUpperCase());
    if (res.stars) out.push('PRESTIGE STAR');
    if (prev.worked > 0 && stub.net > prev.bestNet) out.push('NEW PERSONAL BEST');
    if (prev.worked > 0 && stub.bestCombo > prev.bestCombo && stub.bestCombo >= 5) out.push('NEW BEST COMBO');
    if (stub.criticRave) out.push('CRITIC RAVE');
    if (stub.typeId === 'rift') out.push('SURVIVED THE RIFT');
    if (stub.walkouts === 0 && stub.served >= 8) out.push('ZERO WALKOUTS');
    if (stub.clean === 'A' && stub.served >= 8) out.push('SPOTLESS FLOOR');
    if (stub.floats >= 8) out.push('SODA JERK: ' + stub.floats + ' FLOATS');
    const d = SA.Career.s.daily;
    if (stub.goalsHit && stub.goalsHit.length && d && d.goals.every(g => g.done)) out.push('ALL DAILY GOALS');
    if (res.newRegular) out.push('NEW REGULAR: ' + res.newRegular.name.toUpperCase());
    if (prev.worked === 0) out.push('FIRST SHIFT');
    return out.slice(0, 3);
  }

  function starPath(p, cx, cy, R) {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? R * 0.46 : R;
      if (i) p.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); else p.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    p.closePath();
  }

  function pillW(A, c, s, size) { return A.measure(c, s, size) + 14; }
  function pill(A, c, x, y, s, size, bg, col) {
    const w = pillW(A, c, s, size), h = size + 9;
    A.shape(c, bg, p => p.roundRect(x, y - h / 2, w, h, h / 2), { cel: false, lw: 1.4 });
    A.text(c, s, x + w / 2, y + 0.5, { size, col });
    return w;
  }

  function draw(c, stub, res) {
    const A = SA.Art, P = A.P, C = SA.Career, s = C.s;
    const rank = C.rankInfo();
    const ps = C.promotionStatus();
    const promoted = res.promoted && res.promoted.length ? res.promoted[res.promoted.length - 1] : null;

    // backdrop
    const bg = c.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#2a3d6e'); bg.addColorStop(1, '#141d36');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    c.save(); c.globalAlpha = 0.07; c.fillStyle = '#ffffff';
    for (let x = -H; x < W; x += 26) { c.beginPath(); c.moveTo(x, H); c.lineTo(x + H, 0); c.lineTo(x + H + 10, 0); c.lineTo(x + 10, H); c.closePath(); c.fill(); }
    c.restore();
    c.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 26; i++) { const x = (i * 97) % W, y = 70 + ((i * 53) % 360); c.beginPath(); c.arc(x, y, i % 3 ? 0.7 : 1.2, 0, Math.PI * 2); c.fill(); }

    // awning
    for (let i = 0; i < 12; i++) {
      c.fillStyle = i % 2 ? '#fffaf0' : P.red;
      c.beginPath(); c.moveTo(i * 30, 0); c.lineTo(i * 30 + 30, 0); c.lineTo(i * 30 + 30, 20);
      c.arc(i * 30 + 15, 20, 15, 0, Math.PI, false); c.closePath(); c.fill();
    }
    c.strokeStyle = INK; c.lineWidth = 1.6;
    c.beginPath(); for (let i = 0; i < 12; i++) c.arc(i * 30 + 15, 20, 15, 0, Math.PI, false); c.stroke();

    // logo
    const cone = { kind: 'icecream', vessel: 'cone', scoops: ['strawberry', 'mint', 'chocolate'], sauce: null, toppings: ['whip', 'cherry'] };
    A.drawBuild(c, cone, 52, 96, 0.62);
    A.drawBuild(c, Object.assign({}, cone, { scoops: ['butterscotch', 'strawberry'] }), 308, 96, 0.62);
    const lw = A.measure(c, 'SCOOPS ', 30, 900), aw = A.measure(c, 'AHOY!', 30, 900), lx = W / 2 - (lw + aw) / 2;
    A.text(c, 'SCOOPS ', lx, 66, { size: 30, w: 900, align: 'left', col: '#fff', ol: INK, olw: 5 });
    A.text(c, 'AHOY!', lx + lw, 66, { size: 30, w: 900, align: 'left', col: P.red, ol: INK, olw: 5 });
    A.text(c, 'S T A R C O U R T   M A L L   ·   E S T .  1 9 8 5', W / 2, 90, { size: 7, col: '#a9d8e6' });

    // the card
    const cx = 16, cy = 104, cw = 328, ch = 250;
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.roundRect(cx + 2, cy + 5, cw, ch, 16); c.fill();
    A.shape(c, '#fffaf0', p => p.roundRect(cx, cy, cw, ch, 16), { cel: false, lw: 2 });
    const d = new Date();
    A.text(c, 'SHIFT #' + stub.number + '  ·  ' + stub.typeShort, cx + 16, cy + 17, { size: 8.5, col: '#9b2226', align: 'left' });
    A.text(c, MONTHS[d.getMonth()] + ' ' + d.getDate() + ', ' + d.getFullYear(), cx + cw - 16, cy + 17, { size: 8.5, col: '#9b2226', align: 'right' });
    c.fillStyle = INK; c.fillRect(cx + 14, cy + 27, cw - 28, 1.5);

    // stars
    const nStars = Math.max(3, stub.stars);
    for (let i = 0; i < nStars; i++) {
      const on = i < stub.stars;
      A.shape(c, on ? '#ffd23f' : '#e8dcc4', p => starPath(p, cx + 30 + i * 27, cy + 50, 11.5), { cel: on, lw: 1.6, ol: on ? INK : '#cbbd9f' });
    }
    if (stub.criticRave) A.text(c, 'CRITIC ×2', cx + 30 + nStars * 27 + 2, cy + 51, { size: 8, col: '#b5179e', align: 'left' });

    // the money
    A.text(c, 'NET TIPS BANKED', cx + 18, cy + 76, { size: 8, col: '#8a7d6a', align: 'left' });
    A.text(c, '+' + $(stub.net), cx + 16, cy + 103, { size: 38, w: 900, col: '#2d6a4f', align: 'left' });

    // dessert flourish on the right
    const flav = C.ownedList ? C.ownedList('scoop') : ['butterscotch', 'chocolate', 'strawberry'];
    const pick = i => flav[(stub.number + i) % flav.length];
    const sundae = { kind: 'icecream', vessel: 'cup', scoops: [pick(0), pick(1)], sauce: null, toppings: ['whip', 'cherry'] };
    A.drawBuild(c, sundae, cx + cw - 72, cy + 120, 0.9);
    A.drawBuild(c, { kind: 'icecream', vessel: 'cone', scoops: [pick(2), pick(1), pick(0)], sauce: null, toppings: ['cherry'] }, cx + cw - 32, cy + 120, 0.9);

    // highlights
    const hl = highlights(stub, res);
    let hx = cx + 16;
    const hy = cy + 134;
    if (hl.length) hl.forEach((t, i) => {
      const label = '★ ' + t;
      if (hx + pillW(A, c, label, 7.5) > cx + cw - 16 && i) return;
      const promo = i === 0 && promoted;
      hx += pill(A, c, hx, hy, label, 7.5, promo ? '#ff4fa3' : i === 0 ? '#ffd23f' : '#fff0d6', promo ? '#fff' : i === 0 ? INK : '#6b4a00') + 5;
    });
    else A.text(c, stub.served + ' happy guests at Starcourt Mall', cx + 16, hy, { size: 8.5, col: '#8a7d6a', align: 'left' });

    // stat tiles
    const tiles = [
      [stub.served, 'SERVED'],
      [stub.bestCombo + '×', 'BEST COMBO'],
      [stub.bestChain, 'HUSTLE CHAIN'],
      stub.secret ? [stub.secret, 'SECRET PIZZAS'] : stub.floats ? [stub.floats, 'FLOATS'] : [stub.speedServes, 'GOLD SERVICE'],
      [stub.walkouts, 'WALKOUTS'],
      [stub.clean, 'CLEAN GRADE'],
    ];
    const tw = (cw - 32 - 12) / 3, th = 40, ty0 = cy + 150;
    tiles.forEach((tl, i) => {
      const x = cx + 16 + (i % 3) * (tw + 6), y = ty0 + Math.floor(i / 3) * (th + 5);
      A.shape(c, '#f6ecd8', p => p.roundRect(x, y, tw, th, 10), { cel: false, lw: 1.3, ol: '#d9c7a3' });
      A.text(c, String(tl[0]), x + tw / 2, y + 16, { size: 17, w: 900, col: INK });
      A.text(c, tl[1], x + tw / 2, y + 31.5, { size: 6.5, col: '#8a7d6a' });
    });

    // rank strip
    const ry = 388;
    A.shape(c, '#ffd23f', p => p.arc(44, ry, 21, 0, Math.PI * 2), { lw: 2 });
    c.strokeStyle = 'rgba(150,105,10,0.6)'; c.lineWidth = 1.5; c.beginPath(); c.arc(44, ry, 16, 0, Math.PI * 2); c.stroke();
    A.text(c, s.rank >= 8 ? '⚓' : String(s.rank), 44, ry + 1, { size: 18, w: 900, col: '#6b4a00' });
    A.text(c, (promoted ? 'NEW RANK · ' : '') + 'RANK ' + s.rank + ' OF 8', 74, ry - 15, { size: 7.5, col: promoted ? '#ffd23f' : '#a9d8e6', align: 'left' });
    A.text(c, rank.title.toUpperCase(), 74, ry + 1, { size: 15, w: 900, col: '#fff', align: 'left' });
    for (let i = 1; i <= 8; i++) A.rr(c, 74 + (i - 1) * 13, ry + 13, 10, 4.5, 2.25, i <= s.rank ? '#ffd23f' : 'rgba(255,255,255,0.2)');
    let next;
    if (ps.max) next = 'Prestige ' + '★'.repeat(Math.min(5, s.prestige)) + ' · +' + (s.prestige * 5) + '% tips';
    else {
      const bits = [];
      if (!ps.senOk) bits.push(ps.shiftsLeft + ' shift' + (ps.shiftsLeft === 1 ? '' : 's'));
      if (!ps.tipOk) bits.push($(ps.tipsLeft));
      next = bits.length ? bits.join(' + ') + ' to ' + ps.next.title : ps.next.title + ' at next clock-out';
    }
    A.text(c, next, 344, ry + 15.5, { size: 7.5, col: '#cfe0f5', align: 'right' });

    // footer
    c.fillStyle = 'rgba(169,216,230,0.25)'; c.fillRect(16, 420, W - 32, 1);
    A.text(c, 'CAREER  ' + s.shiftsWorked + ' SHIFTS  ·  ' + $(s.careerTips) + ' BANKED  ·  ' + s.totalServed + ' SERVED', W / 2, 434, { size: 7, col: '#9fb0cc' });
  }

  function render(stub, res) {
    const A = SA.Art;
    const prev = A.px;
    if (prev < SC) A.setScale(SC); // sprites drawn crisp at 3x
    const cv = document.createElement('canvas');
    cv.width = W * SC; cv.height = H * SC;
    const c = cv.getContext('2d');
    c.setTransform(SC, 0, 0, SC, 0, 0);
    try { draw(c, stub, res); } finally { if (prev < SC) A.setScale(prev); }
    return cv;
  }

  // ---------------------------------------------------------------------------
  // The share sheet (sits over the paystub inside the phone stage)
  function close() { const el = document.getElementById('sharesheet'); if (el) el.remove(); }

  function open(stub, res) {
    close();
    const cv = render(stub, res);
    const url = cv.toDataURL('image/png');
    const name = 'scoops-ahoy-shift-' + stub.number + '.png';
    let file = null;
    cv.toBlob(b => { if (b) file = new File([b], name, { type: 'image/png' }); }, 'image/png');
    const text = SA.UI.scorecard(stub);
    const canShareFiles = !!(navigator.canShare && window.File);
    const touch = matchMedia('(pointer: coarse)').matches;

    const el = document.createElement('div');
    el.id = 'sharesheet';
    el.className = 'sheet';
    el.innerHTML =
      '<div class="sheet-card">' +
      '<img src="' + url + '" alt="Shift #' + stub.number + ' card">' +
      (touch ? '<p class="sheet-tip">Tip: press and hold the card to save it to Photos.</p>' : '') +
      '<div class="sheet-btns">' +
      (canShareFiles ? '<button class="punch" data-share="share">Share…</button>' : '') +
      '<button data-share="save">Save image</button>' +
      '<button data-share="copy">Copy as text</button>' +
      '</div>' +
      '<button class="ghost" data-share="close">Close</button>' +
      '</div>';
    document.getElementById('stage').appendChild(el);
    el.addEventListener('click', e => {
      if (e.target === el) { close(); return; }
      const b = e.target.closest('[data-share]');
      if (!b) return;
      const act = b.dataset.share;
      SA.Audio.play('click');
      if (act === 'close') close();
      else if (act === 'copy') SA.UI.copyText(text).then(ok => SA.UI.toast(ok ? 'Shift copied as text' : 'Copy failed'));
      else if (act === 'save') {
        const a = document.createElement('a');
        a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      } else if (act === 'share') {
        const data = file ? { files: [file], title: 'Scoops Ahoy · Shift #' + stub.number, text } : { title: 'Scoops Ahoy · Shift #' + stub.number, text };
        if (file && !navigator.canShare(data)) delete data.files;
        navigator.share(data).catch(err => { if (err && err.name !== 'AbortError') SA.UI.toast('Sharing failed: try Save image'); });
      }
    });
  }

  SA.ShareCard = { render, open, close, highlights };
})(window.SA);
