// HTML overlay screens: timecard hub, Tip Jar Shop, career ladder, how-to, settings, pause, paystub
(function (SA) {
  'use strict';

  const root = () => document.getElementById('overlay');
  let handlers = {};
  let shopTab = 'gear';
  let logoURL = null;

  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  const $ = SA.fmtMoney;

  function show(html, cls) {
    const r = root();
    r.className = 'overlay ' + (cls || '');
    r.innerHTML = html;
    r.style.display = 'flex';
    r.scrollTop = 0;
  }
  function hide() { const r = root(); r.style.display = 'none'; r.innerHTML = ''; }

  function logo() {
    if (!logoURL) {
      try {
        const s = SA.Art.buildSprite({ kind: 'icecream', vessel: 'cone', scoops: ['strawberry', 'mint', 'chocolate'], sauce: null, toppings: ['whip', 'cherry'] }, 1.4);
        logoURL = s.cv.toDataURL('image/png');
      } catch (e) { logoURL = ''; }
    }
    return '<div class="logo">' + (logoURL ? '<img class="logo-cone" src="' + logoURL + '" alt="">' : '') +
      '<div class="logo-text"><span>SCOOPS</span><span>AHOY!</span></div></div>';
  }

  function starStr(n) { return n > 0 ? '★'.repeat(n) : '-'; }

  // ---------------------------------------------------------------------------
  function hub() {
    const C = SA.Career, s = C.s;
    const r = C.rankInfo();
    const typeId = C.nextShiftType();
    const T = SA.SHIFT_TYPES[typeId];
    const n = C.nextShiftNumber();
    const sched = C.isScheduled();
    const today = C.shiftsToday();
    const ps = C.promotionStatus();
    const rows = [];
    for (let i = 0; i < 8; i++) {
      const h = s.history[i];
      rows.push(h
        ? '<tr><td>' + esc(h.date.slice(5)) + '</td><td>#' + h.n + '</td><td>' + esc(h.type) + (h.sched ? '' : ' <i>cov</i>') + '</td><td>' + $(h.net) + '</td><td class="st">' + starStr(h.stars) + '</td></tr>'
        : '<tr class="blank"><td>&nbsp;</td><td></td><td></td><td></td><td></td></tr>');
    }
    const nr = ps.next;
    const prestige = s.prestige ? ' <span class="prestige">' + '★'.repeat(Math.min(s.prestige, 10)) + ' +' + (s.prestige * 5) + '%</span>' : '';
    const riftToggle = s.rank >= 6
      ? '<label class="rift-toggle"><input type="checkbox" data-act="rift" ' + (s.riftMode ? 'checked' : '') + '> After-Hours Rift Mode <small>(Upside-down shift · Mystery Shadow Orders · 2.0x tips)</small></label>'
      : '';
    const dev = SA.dev ? '<div class="dev">DEV: <button data-act="dev-sen">+10 seniority</button><button data-act="dev-tips">+$10,000</button><button data-act="dev-promote">Check promotion</button><button data-act="dev-rank">Rank +1 (force)</button></div>' : '';
    show(
      '<div class="screen hub">' +
      '<div class="brand">' + logo() + '<div class="tagline">STARCOURT SHIFT · STARCOURT MALL · EST. 1985</div></div>' +
      '<div class="hub-grid">' +
      '<div class="timecard" id="timecard">' +
      '<div class="tc-head"><span>EMPLOYEE TIME CARD</span><span>WEEK OF ' + esc(C.todayStr()) + '</span></div>' +
      '<div class="tc-line"><b>RANK</b><span>' + esc(r.title) + prestige + '</span></div>' +
      '<div class="tc-line"><b>NEXT</b><span>Shift #' + n + ' · ' + esc(T.name) + '</span></div>' +
      '<div class="tc-line sm"><b>HOURS</b><span>' + SA.fmtClock(T.clock[0]) + ' – ' + SA.fmtClock(T.clock[1]) + ' mall time · ' + SA.fmtDur(T.len) + ' real time + Last Call</span></div>' +
      '<div class="tc-line sm"><b>NOTES</b><span>' + esc(T.blurb) + '</span></div>' +
      '<div class="sched ' + (sched ? 'ok' : 'cover') + '">' + (sched
        ? '● SCHEDULED SHIFT ' + (today + 1) + ' OF 2 TODAY — 100% seniority credit + $50 clock-in stipend'
        : '● COVER / OVERTIME SHIFT — 100% tips, +0.25 seniority credit (scheduled shifts reset tomorrow)') + '</div>' +
      '<table class="punches"><tr><th>DATE</th><th>SHIFT</th><th>TYPE</th><th>NET</th><th>RATING</th></tr>' + rows.join('') + '</table>' +
      '<div class="stamp" id="stamp">PUNCHED IN<br><span>' + SA.fmtClock(T.clock[0]) + '</span></div>' +
      '</div>' +
      '<div class="side">' +
      '<div class="panel promo"><h3>' + (ps.max ? 'PRESTIGE TRACK' : 'NEXT PROMOTION: ' + esc(nr.title)) + '</h3>' +
      (ps.max ? '' :
        '<div class="bar"><div class="fill sen" style="width:' + (ps.senPct * 100).toFixed(1) + '%"></div><span>Seniority ' + C.fmtSen(s.seniority) + ' / ' + nr.sen + ' shifts</span></div>' +
        '<div class="bar"><div class="fill tip" style="width:' + (ps.tipPct * 100).toFixed(1) + '%"></div><span>Net Career Tips ' + $(s.careerTips) + ' / ' + $(nr.tips) + '</span></div>') +
      '<p class="gate">' + esc(ps.msg) + '</p>' +
      (ps.max ? '' : '<p class="unl">Unlocks: ' + nr.unlocks.map(esc).join(' · ') + '</p>') +
      '</div>' +
      '<div class="panel wallet"><div><small>TIP JAR (spendable)</small><b>' + $(s.wallet) + '</b></div><div><small>SENIORITY</small><b>' + C.fmtSen(s.seniority) + '</b></div><div><small>SHIFTS WORKED</small><b>' + s.shiftsWorked + '</b></div></div>' +
      riftToggle +
      '<button class="punch" data-act="punch">PUNCH IN ▸</button>' +
      '<div class="nav"><button data-act="shop">🫙 Tip Jar Shop</button><button data-act="career">🎖️ Career Ladder</button><button data-act="howto">📋 How to Play</button><button data-act="settings">⚙️ Settings</button></div>' +
      dev +
      '</div></div></div>', 'hub-bg');
  }

  // ---------------------------------------------------------------------------
  function shop() {
    const s = SA.Career.s;
    const card = (kind, it, owned, lockRank, extra) => {
      let btn;
      if (owned) btn = '<span class="owned">✓ OWNED</span>';
      else if (lockRank && s.rank < lockRank) btn = '<span class="locked">🔒 ' + esc(SA.RANKS[lockRank - 1].title) + '</span>';
      else btn = '<button class="buy" data-act="buy" data-kind="' + kind + '" data-id="' + it.id + '" ' + (s.wallet < it.cost ? 'disabled' : '') + '>BUY ' + $(it.cost) + '</button>';
      return '<div class="card ' + (owned ? 'is-owned' : '') + '"><div class="card-top"><b>' + esc(it.name) + '</b>' + (extra || '') + '</div><p>' + esc(it.desc || '') + '</p>' + btn + '</div>';
    };
    let body = '';
    if (shopTab === 'gear') {
      body += '<h3>STARCOURT SUPPLY CATALOG <small>menu licenses add new ingredients to the conveyor and raise order values</small></h3><div class="cards">';
      for (const l of SA.LICENSES) body += card('license', Object.assign({ desc: l.cat + ' · ' + l.boost }, l), !!s.licenses[l.id], l.rank, '<span class="tag">' + esc(l.cat) + '</span>');
      body += '</div>';
      for (const tier of [1, 2, 3]) {
        const rk = SA.GEAR_TIER_RANK[tier];
        body += '<h3>PARLOR GEAR · TIER ' + tier + (tier === 3 ? ' (MASTER)' : '') + ' <small>requires ' + esc(SA.RANKS[rk - 1].title) + '</small></h3><div class="cards">';
        for (const g of SA.GEAR.filter(x => x.tier === tier)) body += card('gear', g, !!s.gear[g.id], rk);
        body += '</div>';
      }
    } else {
      body += '<h3>MALL DECOR <small>cosmetic upgrades that appear in your parlor</small></h3><div class="cards">';
      for (const d of SA.DECOR) body += card('decor', d, !!s.decor[d.id], 0);
      body += '</div>';
    }
    show(
      '<div class="screen shop">' +
      '<div class="bar-head"><h2>🫙 TIP JAR SHOP</h2><div class="wallet-pill">Tip Jar: <b>' + $(s.wallet) + '</b></div><button data-act="hub">◂ Back to Timecard</button></div>' +
      '<div class="tabs"><button data-act="tab" data-tab="gear" class="' + (shopTab === 'gear' ? 'active' : '') + '">Parlor Gear & Supply Catalog</button><button data-act="tab" data-tab="decor" class="' + (shopTab === 'decor' ? 'active' : '') + '">Mall Decor</button></div>' +
      '<div class="shop-body">' + body + '</div></div>', 'paper-bg');
  }

  // ---------------------------------------------------------------------------
  function career() {
    const s = SA.Career.s;
    const rankRows = SA.RANKS.map(r => '<tr class="' + (r.id === s.rank ? 'cur' : r.id < s.rank ? 'done' : '') + '"><td>' + r.id + '. <b>' + esc(r.title) + '</b></td><td>' + (r.sen ? 'Shift #' + r.sen + (r.id === 8 ? '+' : '') : 'Shift #1') + '</td><td>' + $(r.tips) + (r.id === 8 ? '+' : '') + '</td><td>' + esc(r.est) + '</td><td>' + r.unlocks.map(esc).join(', ') + '</td></tr>').join('');
    const n = SA.Career.nextShiftNumber();
    const custRows = Object.keys(SA.CUSTOMERS).map(id => {
      const T = SA.CUSTOMERS[id];
      const ok = n >= T.shift && s.rank >= T.rank;
      return '<tr class="' + (ok ? 'done' : '') + '"><td><b>' + esc(T.name) + '</b></td><td>Shift #' + T.shift + (T.rank > 1 ? ' + ' + esc(SA.RANKS[T.rank - 1].title) : '') + '</td><td>' + T.sizes.filter((v, i, a) => a.indexOf(v) === i).join('–') + '</td><td>' + T.hearts + ' ♥</td><td>' + esc(T.desc) + '</td><td>' + (ok ? '✓' : '🔒') + '</td></tr>';
    }).join('');
    const shiftRows = Object.keys(SA.SHIFT_TYPES).map(id => {
      const T = SA.SHIFT_TYPES[id];
      return '<tr><td><b>' + esc(T.name) + '</b></td><td>' + SA.fmtDur(T.len) + '</td><td>' + SA.fmtClock(T.clock[0]) + ' – ' + SA.fmtClock(T.clock[1]) + '</td><td>' + esc(T.blurb) + '</td></tr>';
    }).join('');
    show(
      '<div class="screen career">' +
      '<div class="bar-head"><h2>🎖️ CAREER LADDER</h2><button data-act="hub">◂ Back to Timecard</button></div>' +
      '<p class="lede">Every promotion needs <b>both</b> gates: Seniority (shifts credited) and Net Career Tips banked. Your first 2 shifts each day are Scheduled (+1.0 seniority, +$50 stipend); extra Cover shifts pay full tips but only +0.25 seniority.</p>' +
      '<div class="stats"><div><small>Career tips</small><b>' + $(s.careerTips) + '</b></div><div><small>Best shift</small><b>' + $(s.bestNet) + '</b></div><div><small>Best combo</small><b>' + s.bestCombo + 'x</b></div><div><small>Orders served</small><b>' + s.totalServed + '</b></div><div><small>Dessert pizzas</small><b>' + s.totalSecret + '</b></div><div><small>Prestige stars</small><b>' + s.prestige + '</b></div></div>' +
      '<h3>Ranks</h3><div class="tbl"><table><tr><th>Rank</th><th>Seniority gate</th><th>Tips gate</th><th>Est. playtime</th><th>Major unlocks</th></tr>' + rankRows + '</table></div>' +
      '<h3>Starcourt regulars</h3><div class="tbl"><table><tr><th>Customer</th><th>Arrives from</th><th>Party</th><th>Patience</th><th>Behavior</th><th></th></tr>' + custRows + '</table></div>' +
      '<h3>Shift rotation</h3><div class="tbl"><table><tr><th>Shift</th><th>Real time</th><th>Mall time</th><th>Notes</th></tr>' + shiftRows + '</table></div>' +
      '</div>', 'paper-bg');
  }

  // ---------------------------------------------------------------------------
  function howto(fromPunch) {
    show(
      '<div class="screen howto">' +
      '<div class="bar-head"><h2>📋 TRAINING MANUAL</h2><button data-act="' + (fromPunch ? 'punch-go' : 'hub') + '">' + (fromPunch ? 'Got it — clock in ▸' : '◂ Back to Timecard') + '</button></div>' +
      '<div class="manual">' +
      '<section><h3>⚓ Front of House — the floor</h3><ol>' +
      '<li><b>Seat guests:</b> drag a waiting party from the line by the door onto a booth (or tap the party, then tap a booth). Matching party size to booth size pays a <b>+$8 Table Match Bonus</b>. The café stool fits 1, booths fit 2, the corner booth fits 4.</li>' +
      '<li><b>Take orders:</b> when a hand goes up, tap the booth. Your sailor walks over and clips a ticket on the rail (max 3 tickets).</li>' +
      '<li><b>Pick up &amp; serve:</b> finished orders appear on the <b>PICK UP</b> counter. Tap one to grab it, then tap the booth to serve. Your sailor carries two things at once.</li>' +
      '<li><b>Bus tables:</b> tap dirty tables to clear them. Bowls go back to the dish tub whenever you visit the counter.</li>' +
      '<li><b>Hustle Chain:</b> repeat the same kind of action (seat→seat, serve→serve, bus→bus) to climb 1.0x → 1.2x → 1.5x → 2.0x.</li>' +
      '<li><b>Patience:</b> guests lose hearts while waiting. Serving with 4+ hearts adds a <b>+$4 Gold Service Tip</b>. At zero hearts they walk out.</li>' +
      '</ol></section>' +
      '<section><h3>🍨 Back of House — the conveyor</h3><ol>' +
      '<li>Each ticket lists its dessert in button order, using the same words as the buttons: vessel, scoops (bottom to top), sauce, toppings. A big order shows one dessert at a time, with 2/3 in the corner. Tap a ticket to focus it; the strip under the rail ticks off each step as you build.</li>' +
      '<li><b>Vessel first</b>: it drops onto the coaster marked <b>NEXT</b> in the load zone.</li>' +
      '<li><b>Scoops in order, bottom to top</b>, then <b>sauce</b> and <b>toppings</b>, all from the buttons along the bottom.</li>' +
      '<li>Finish before the coaster reaches the <b>PASS</b>. Exact matches build your <b>Combo</b> (+0.1x each, up to 2.5x).</li>' +
      '<li>Messed up? <b>Swipe down on the belt</b> or tap <b>TRASH</b> to dump it ($2 waste, combo resets).</li>' +
      '</ol></section>' +
      '<section><h3>🍕 Secret Menu</h3><p>At <b>Senior Cone Artist</b> the brass switch at the right end of the recipe strip unlocks. Flip it and cookie-dough crusts ride the belt: one sauce (chocolate or strawberry purée) plus toppings from the same bins. Dessert pizzas pay $24–36 plus a $5 Secret Stash tip.</p></section>' +
      '<section><h3>⏱️ The workday</h3><p>Shifts run in waves: Opening Prep, a Lunch/Matinee Rush, an Afternoon Lull with pickier orders, and the Cinema Let-Out Rush. At closing time the gate drops for <b>Last Call</b>. Serve everyone and bus every bowl, then punch out for your paystub.</p>' +
      (SA.showKeys ? '<p class="keys">Keyboard: <kbd>1-3</kbd> vessel · <kbd>Q-T</kbd> scoops · <kbd>A S</kbd> sauce · <kbd>Z-V</kbd> toppings · <kbd>Space</kbd> trash · <kbd>Tab</kbd> next ticket · <kbd>B</kbd> brass switch · <kbd>Esc</kbd> pause</p>' : '') + '</section>' +
      '</div></div>', 'paper-bg');
  }

  // ---------------------------------------------------------------------------
  function settings() {
    const st = SA.Career.s.settings;
    show(
      '<div class="screen settings">' +
      '<div class="bar-head"><h2>⚙️ SETTINGS</h2><button data-act="hub">◂ Back to Timecard</button></div>' +
      '<label class="opt"><input type="checkbox" data-act="opt-music" ' + (st.music ? 'checked' : '') + '> Synth soundtrack</label>' +
      '<label class="opt"><input type="checkbox" data-act="opt-sfx" ' + (st.sfx ? 'checked' : '') + '> Sound effects</label>' +
      '<label class="opt"><input type="checkbox" data-act="opt-haptics" ' + (st.haptics !== false ? 'checked' : '') + '> Vibration (Android)</label>' +
      '<p class="fine">On iPhone: tap Share → <b>Add to Home Screen</b> to play full-screen like an app, even offline.</p>' +
      '<div class="danger"><h3>Reset career</h3><p>Wipes rank, seniority, tips, purchases and history from this browser.</p><button data-act="reset">Reset career…</button></div>' +
      '<p class="fine">Progress is saved in this browser (localStorage).</p>' +
      '</div>', 'paper-bg');
  }

  // ---------------------------------------------------------------------------
  function pause() {
    show(
      '<div class="screen pause"><h2>⏸ ON BREAK</h2><p>The belt is stopped and nobody loses patience.</p>' +
      '<button class="punch" data-act="resume">Back to work ▸</button>' +
      '<div class="row"><label class="opt"><input type="checkbox" data-act="opt-music" ' + (SA.Career.s.settings.music ? 'checked' : '') + '> Music</label>' +
      '<label class="opt"><input type="checkbox" data-act="opt-sfx" ' + (SA.Career.s.settings.sfx ? 'checked' : '') + '> SFX</label></div>' +
      '<button class="ghost" data-act="abandon">Walk off the shift (no pay, no credit)</button></div>', 'dim');
  }

  function punchOut() {
    show('<div class="screen punchout"><h2>SHIFT COMPLETE</h2><p>Every guest served, every bowl bussed.</p><button class="punch" data-act="punchout">PUNCH OUT ▸</button></div>', 'dim light');
  }

  // ---------------------------------------------------------------------------
  function scorecard(stub) {
    const C = SA.Career, s = C.s;
    const r = C.rankInfo();
    const nr = C.nextRank();
    let tail;
    if (nr) {
      const left = Math.max(0, Math.ceil(nr.sen - s.seniority));
      tail = left > 0 ? left + ' shifts to ' + nr.short : 'tips to ' + nr.short;
    } else tail = 'Prestige ★' + s.prestige;
    const lines = [
      '⚓ SCOOPS AHOY — STARCOURT MALL ⚓',
      '📅 Shift #' + stub.number + ' (' + stub.typeName.replace(' Shift', '') + ') | ' + '★'.repeat(stub.stars),
      '💵 Net Tips Banked: +' + $(stub.net, true),
      '🔥 Best Combo: ' + stub.bestCombo + 'x Streak',
      '🍨 Orders Served: ' + stub.served + (s.rank >= 4 ? ' (' + stub.secret + ' Secret Menu 🍕)' : ''),
      '🎖️ Rank: ' + r.title + ' (' + tail + ')',
    ];
    return lines.join('\n');
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(() => true, () => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
  }
  function fallbackCopy(text) {
    try {
      const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok;
    } catch (e) { return false; }
  }

  function toast(msg) {
    let t = document.getElementById('toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
    t.textContent = msg; t.className = 'show';
    clearTimeout(toast._h); toast._h = setTimeout(() => { t.className = ''; }, 2200);
  }

  function paystub(stub, res) {
    const C = SA.Career, s = C.s;
    const line = (l, r, cls) => '<div class="ln ' + (cls || '') + '"><span>' + esc(l) + '</span><span>' + esc(r) + '</span></div>';
    const hr = '<div class="hr">- - - - - - - - - - - - - - - - - -</div>';
    const d = new Date();
    const date = (d.getMonth() + 1) + '/' + d.getDate() + '/' + d.getFullYear();
    const out = [];
    out.push('<div class="center big">⚓ SCOOPS AHOY ⚓</div>', '<div class="center">STARCOURT MALL · FOOD COURT LVL 2</div>', hr);
    out.push(line('SHIFT #' + stub.number, stub.typeShort), line(date, stub.clock), line(stub.scheduled ? 'SCHEDULED SHIFT' : 'COVER SHIFT', 'SENIORITY +' + stub.credit.toFixed(2)), hr);
    out.push(line('ORDERS SERVED', stub.served));
    if (s.rank >= 4) out.push(line('  SECRET MENU 🍕', stub.secret));
    out.push(line('WALKOUTS', stub.walkouts), line('BEST COMBO', stub.bestCombo + 'x'), line('BEST HUSTLE CHAIN', stub.bestChain + ' IN A ROW'), line('GOLD SERVICE TIPS', stub.speedServes), line('CLEANLINESS', stub.clean), hr);
    out.push(line('ORDER TIPS', $(stub.orderTips, true)), line('TABLE MATCH BONUS', $(stub.matchBonus, true)), line('HUSTLE / TIDY BONUS', $(stub.hustle, true)));
    if (stub.catering) out.push(line('VIP CATERING', $(stub.catering, true)));
    if (stub.shiftBonus) out.push(line(stub.typeShort + ' x' + stub.shiftMult, '+' + $(stub.shiftBonus, true)));
    if (stub.prestigeBonus) out.push(line('PRESTIGE +' + (stub.prestige * 5) + '%', '+' + $(stub.prestigeBonus, true)));
    if (stub.stipend) out.push(line('CLOCK-IN STIPEND', '+' + $(stub.stipend, true)));
    out.push(line('SUPPLY RESTOCK FEE', '-' + $(stub.restock, true)));
    if (stub.trashFee) out.push(line('TRASHED COASTERS x' + stub.trashed, '-' + $(stub.trashFee, true)));
    if (stub.cleanFee) out.push(line('DIRTY TABLE PENALTY', '-' + $(stub.cleanFee, true)));
    out.push('<div class="hr">==================================</div>');
    out.push(line('NET TIPS BANKED', $(stub.net, true), 'total'));
    out.push(line('SHIFT RATING', '★'.repeat(stub.stars) + (stub.criticRave ? ' (CRITIC x2)' : ''), 'stars'));
    out.push(hr, '<div class="center">THANK YOU · SEE YOU NEXT SHIFT</div>', '<div class="barcode"></div>');

    let promo = '';
    if (res.promoted.length) {
      promo = res.promoted.map(r => '<div class="promo-card"><div class="pc-title">🎉 PROMOTED! ' + esc(r.title.toUpperCase()) + '</div><div>Unlocked: ' + r.unlocks.map(esc).join(' · ') + '</div>' +
        (SA.LICENSES.some(l => l.rank === r.id) ? '<div class="pc-note">New menu licenses are in the Supply Catalog.</div>' : '') + '</div>').join('');
    }
    if (res.stars) promo += '<div class="promo-card"><div class="pc-title">⭐ PRESTIGE STAR EARNED</div><div>Permanent tip multiplier now +' + (s.prestige * 5) + '%</div></div>';
    const ps = C.promotionStatus();
    show(
      '<div class="screen stub">' +
      '<div class="printer"><div class="slot"></div><div class="receipt" id="receipt">' + out.map((h, i) => '<div class="rl" style="animation-delay:' + (i * 0.07).toFixed(2) + 's">' + h + '</div>').join('') + '</div></div>' +
      '<div class="stub-side">' + promo +
      '<div class="panel promo"><h3>' + (ps.max ? 'PRESTIGE TRACK' : 'NEXT: ' + esc(ps.next.title)) + '</h3><p class="gate">' + esc(ps.msg) + '</p>' +
      (ps.max ? '' : '<div class="bar"><div class="fill sen" style="width:' + (ps.senPct * 100).toFixed(1) + '%"></div><span>Seniority ' + C.fmtSen(s.seniority) + ' / ' + ps.next.sen + '</span></div><div class="bar"><div class="fill tip" style="width:' + (ps.tipPct * 100).toFixed(1) + '%"></div><span>Tips ' + $(s.careerTips) + ' / ' + $(ps.next.tips) + '</span></div>') +
      '</div>' +
      '<pre class="scorecard" id="scorecard">' + esc(scorecard(stub)) + '</pre>' +
      '<div class="row"><button data-act="copy">📋 Copy scorecard</button><button class="punch" data-act="hub">Back to Timecard ▸</button></div>' +
      '</div></div>', 'dim');
    const n = out.length;
    for (let i = 0; i < n; i += 3) setTimeout(() => SA.Audio.play('paper'), i * 70);
  }

  // ---------------------------------------------------------------------------
  function bind(h) {
    handlers = h;
    const r = root();
    r.addEventListener('click', (e) => {
      const el = e.target.closest('[data-act]');
      if (!el || el.tagName === 'INPUT') return;
      SA.Audio.init();
      const act = el.dataset.act;
      if (act === 'tab') { shopTab = el.dataset.tab; SA.Audio.play('click'); shop(); return; }
      if (act === 'buy') {
        if (SA.Career.buy(el.dataset.kind, el.dataset.id)) { SA.Audio.play('buy'); toast('Purchased!'); }
        else SA.Audio.play('full');
        shop(); return;
      }
      if (handlers[act]) handlers[act](el);
    });
    r.addEventListener('change', (e) => {
      const el = e.target;
      const act = el.dataset.act;
      if (act && handlers[act]) handlers[act](el);
    });
  }

  SA.UI = { show, hide, hub, shop, career, howto, settings, pause, punchOut, paystub, scorecard, copyText, toast, bind };
})(window.SA);
