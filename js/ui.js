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

  const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  // '2026-12-12' -> { md: 'DEC 12', day: 'SAT' }
  function fmtDate(iso) {
    const p = String(iso).split('-').map(Number);
    if (p.length < 3 || !p[1]) return { md: String(iso), day: '' };
    return { md: MONTHS[p[1] - 1] + ' ' + p[2], day: DAYS[new Date(p[0], p[1] - 1, p[2]).getDay()] };
  }
  const titleCase = str => String(str).toLowerCase().replace(/(^|[\s-])\w/g, c => c.toUpperCase());

  // Gold rank medal with the rank number (an anchor for Admiral).
  function medal(rank, cls) {
    return '<div class="medal ' + (cls || '') + '"><span>' + (rank >= 8 ? '⚓' : rank) + '</span></div>';
  }
  function pips(rank) {
    let h = '<div class="pips" aria-label="Rank ' + rank + ' of 8">';
    for (let i = 1; i <= 8; i++) h += '<i class="' + (i < rank ? 'on' : i === rank ? 'cur' : '') + '"></i>';
    return h + '</div>';
  }

  function welcomeCard(C) {
    if (!C.welcomeBack()) return '';
    return '<section class="welcome"><b>Welcome back!</b><span>You were away ' + C.daysAway() + ' days. You have ' + C.schedLeft() +
      ' scheduled shifts saved up, and your first shift back pays a +' + $(SA.WELCOME_BACK) + ' bonus.</span></section>';
  }

  function goalsPanel(C) {
    const d = C.daily();
    const done = d.goals.filter(g => g.done).length;
    return '<section class="panel goals"><h3>TODAY\'S GOALS <span class="count">' + done + ' / 3</span></h3>' + d.goals.map(g => {
      const cur = Math.min(g.prog, g.t);
      return '<div class="goal' + (g.done ? ' done' : '') + '"><div class="goal-top"><span>' + (g.done ? '✓ ' : '') + esc(C.goalText(g)) + '</span><b>+' + $(g.reward) + '</b></div>' +
        '<div class="goal-bar"><i style="width:' + (cur / g.t * 100).toFixed(1) + '%"></i></div>' +
        (g.t > 1 ? '<small>' + cur + ' / ' + g.t + (SA.GOAL_KINDS[g.kind].max ? ' best' : '') + '</small>' : '') + '</div>';
    }).join('') + '<p class="fine-dark">New goals every day. Progress carries across today\'s shifts.</p></section>';
  }

  function regularsPanel(C) {
    const lvl = C.regularsLevel();
    const next = SA.REGULARS[lvl];
    const known = SA.REGULARS.slice(0, lvl);
    const chips = known.length
      ? '<div class="regs">' + known.map(r => '<span><b>★ ' + esc(r.name) + '</b><small>' + esc(r.job) + '</small></span>').join('') + '</div>'
      : '';
    return '<section class="panel regulars"><h3>MALL REGULARS <span class="count">' + lvl + ' / ' + SA.REGULARS_MAX + '</span></h3>' +
      '<p class="sub">Regulars drop by during your shifts, always order "the usual", wait longer and tip 25% more.</p>' + chips +
      '<p class="fine-dark">' + (next ? 'Play again tomorrow and <b>' + esc(next.name) + '</b> (' + esc(next.job) + ') will start coming in.' : 'Every regular in the mall knows your name.') +
      ' Missing a day or two only fades them slowly.</p></section>';
  }

  // one-time notes (e.g. a refund after an item moved to another part of the shop)
  function noticeCard(C) {
    const n = C.s.notices || [];
    if (!n.length) return '';
    return '<section class="notice">' + n.map(t => '<span>' + esc(t) + '</span>').join('') + '<button data-act="notice-ok">Got it</button></section>';
  }

  // Version line, and the card that offers a newer copy when one is online (SA.updateReady)
  function buildDate() {
    const p = String(SA.BUILD).split('-').map(Number);
    return p.length === 3 && p[1] ? titleCase(MONTHS[p[1] - 1]) + ' ' + p[2] + ', ' + p[0] : '';
  }
  function verText() { return 'v' + SA.VERSION + (buildDate() ? ' · ' + buildDate() : ''); }
  function updateCard() {
    if (!SA.updateReady) return '';
    return '<section class="update-card"><div><b>🆕 Update ready: v' + esc(SA.updateReady) + '</b>' +
      '<span>You have v' + esc(SA.VERSION) + '. Your career stays as it is.</span></div><button data-act="update">Update now</button></section>';
  }

  // Loyalty punch cards: one per crowd type, ten punches each
  const PERK_LVS = () => [SA.LOYALTY.heartLv, SA.LOYALTY.tipLv, SA.LOYALTY.favLv, SA.LOYALTY.vipLv];
  function punchPanel(C) {
    const s = C.s, n = C.nextShiftNumber();
    const cards = Object.keys(SA.CUSTOMERS).map(t => {
      const T = SA.CUSTOMERS[t];
      const met = (s.loyal[t] || 0) > 0 || (n >= T.shift && s.rank >= T.rank);
      if (!met) return '<div class="punch locked"><div class="punch-top"><b>' + esc(T.name) + '</b><span>🔒</span></div><small>Starts coming in from shift #' + T.shift + (T.rank > 1 ? ' at ' + esc(SA.RANKS[T.rank - 1].title) : '') + '</small></div>';
      const L = C.loyaltyInfo(t);
      let holes = '';
      for (let i = 1; i <= 10; i++) holes += '<i class="' + (i <= L.lv ? 'on' : '') + (PERK_LVS().indexOf(i) >= 0 ? ' perk' : '') + '"></i>';
      const nextLv = PERK_LVS().find(v => v > L.lv);
      let next = L.lv >= 10 ? '★ VIP Regular' : L.punches + ' / ' + L.next + ' served';
      if (nextLv) {
        let pk = C.loyaltyPerk(nextLv, t);
        if (nextLv === SA.LOYALTY.favLv && !C.favReady(t)) pk += ' (once its ingredients are on your menu)';
        next += ' · LV ' + nextLv + ': ' + pk;
      }
      return '<div class="punch' + (L.lv >= 10 ? ' vip' : '') + '"><div class="punch-top"><b>' + esc(T.name) + '</b><span>LV ' + L.lv + '</span></div>' +
        '<div class="holes">' + holes + '</div><div class="goal-bar"><i style="width:' + (L.pct * 100).toFixed(1) + '%"></i></div><small>' + esc(next) + '</small></div>';
    }).join('');
    return '<section class="panel punches"><h3>LOYALTY PUNCH CARDS</h3>' +
      '<p class="sub">Every crowd you serve fills its card. ★ marks a perk: LV 2 +1 heart · LV 4 +15% base tips · LV 6 their signature order (+$' + SA.LOYALTY.favBonus + ') · LV 10 a ' + $(SA.LOYALTY.windfall) + ' windfall and a polaroid.</p>' +
      '<div class="punch-grid">' + cards + '</div></section>';
  }

  const polaroidImgs = {};
  function polaroidImg(t) {
    if (!polaroidImgs[t]) { try { polaroidImgs[t] = SA.Art.polaroidSprite(t, 3).cv.toDataURL('image/png'); } catch (e) { polaroidImgs[t] = ''; } }
    return polaroidImgs[t];
  }
  function postcardHTML(r, i, big) {
    return '<div class="postcard' + (big ? ' big' : '') + '" style="--rot:' + (big ? -1.5 : ((i % 3) - 1) * 2.2) + 'deg"><small>STARCOURT COURIER · CHAPTER ' + r.ch + (r.step ? '.' + r.step : '') + '</small>' +
      '<b>' + esc(r.card.head) + '</b><span>' + esc(r.card.body) + '</span>' + (big ? '<div class="pc-perk"><b>New perk:</b> ' + esc(r.perk) + '</div>' : '') + '</div>';
  }
  // Breakroom corkboard: renovation postcards and the Wall of Regulars
  function corkboard(C) {
    const s = C.s, owned = SA.RENOS.filter(r => s.reno[r.id]), vips = C.vipTypes();
    if (!owned.length && !vips.length) {
      return '<section class="panel cork"><h3>BREAKROOM CORKBOARD</h3><p class="sub">Renovate the parlor from the Tip Jar Shop: every chapter pins a Starcourt Courier postcard up here, and crowds that reach VIP Regular pin their polaroids.</p></section>';
    }
    const pols = vips.map(t => '<figure class="pol"><img src="' + polaroidImg(t) + '" alt=""><figcaption>' + esc(SA.CUSTOMERS[t].name) + '</figcaption></figure>').join('');
    return '<section class="panel cork"><h3>BREAKROOM CORKBOARD <span class="count">' + owned.length + ' / ' + SA.RENOS.length + ' postcards</span></h3>' +
      '<div class="board">' + owned.map((r, i) => postcardHTML(r, i)).join('') + '</div>' +
      (vips.length ? '<div class="wall-regs"><small>WALL OF REGULARS</small><div>' + pols + '</div>' + (s.reno.lights ? '' : '<p class="fine-dark">Finish Renovation Chapter 6 to hang these in the parlor too.</p>') + '</div>' : '') +
      '</section>';
  }

  function plaque() {
    return '<section class="plaque"><div class="plaque-in"><small>★ EMPLOYEES OF THE MONTH ★</small><b>Steve &amp; Robin</b>' +
      '<span>The original Scoops Ahoy crew. Every shift in this parlor is served in their honor.</span><i>Ahoy!</i></div></section>';
  }

  // Promotion unlock chips: ★ free with the promotion, 🫙 opens in the Tip Jar Shop
  function unlockChips(list) {
    return list.map(u => { const i = SA.unlockInfo(u); return '<span class="' + (i.shop ? 'shop' : 'free') + '">' + (i.shop ? '🫙 ' : '★ ') + esc(i.text) + '</span>'; }).join('');
  }
  const UNLOCK_LEGEND = '<p class="legend">★ free with the promotion · 🫙 opens in the Tip Jar Shop, bought with tips</p>';

  // The pin board on the staff ID: every set as a 2x2 frame, gold once it's complete
  function pinBoard(C) {
    const s = C.s, have = SA.PIN_LIST.filter(p => s.pins[p.id]).length, done = C.pinSetsDone();
    const pct = Math.round(SA.PIN_SET_BONUS * 100);
    const sets = SA.PINS.map(st => {
      const full = st.pins.every(p => s.pins[p.id]), open = s.rank >= st.rank;
      return '<div class="pb-set' + (full ? ' full' : '') + (open ? '' : ' locked') + '">' + st.pins.map(p => s.pins[p.id]
        ? '<i class="got">' + p.icon + '</i>'
        : '<i>' + (open ? '<em>' + p.icon + '</em>' : '') + '</i>').join('') + '</div>';
    }).join('');
    return '<button class="pinboard" data-act="pins"><div class="pb-top"><small>PIN BOARD · ' + have + ' / ' + SA.PIN_LIST.length + '</small><span>' +
      (done ? done + ' full set' + (done > 1 ? 's' : '') + ' · +' + done * pct + '% tips' : 'Full set = +' + pct + '% tips') + ' ▸</span></div>' +
      '<div class="pb-sets">' + sets + '</div></button>';
  }

  // Ocean of Flavors: the whole menu, what's on it today and what's still to come
  function flavorsPanel(C) {
    const s = C.s, sp = C.daily().special;
    const lockFor = id => {
      const D = SA.ING[id];
      if (D.cat === 'soda') return '🔒 ' + SA.RANKS[D.rank - 1].short;
      if (D.cat === 'pizzasauce') return '🔒 Senior';
      const lic = SA.LICENSES.find(l => l.id === D.license);
      if (!lic) return '';
      return s.rank >= lic.rank ? '🫙 ' + $(lic.cost) : '🔒 ' + SA.RANKS[lic.rank - 1].short;
    };
    const row = (id, price) => {
      const D = SA.ING[id], own = C.owns(id);
      return '<li class="' + (own ? '' : 'off') + (id === sp ? ' sp' : '') + '"><i style="background:' + (D.col || '#e9dcc0') + '"></i><span>' + esc(D.name.replace('USS ', '').replace('Classic ', '')) +
        (id === sp ? ' ★' : '') + '</span><em>' + (own ? price : lockFor(id)) + '</em></li>';
    };
    const col = (title, items) => '<div class="oof-col"><small>' + title + '</small><ul>' + items.join('') + '</ul></div>';
    const F = SA.FOUNTAIN;
    const scoops = SA.ORDER.scoop.map(id => row(id, '$' + SA.ING[id].value + (id === sp ? '×2' : '')));
    const vessels = SA.ORDER.vessel.map(id => row(id, '$' + SA.ING[id].value));
    const tops = SA.ORDER.sauce.concat(SA.ORDER.topping).map(id => row(id, '+$' + SA.ING[id].value));
    const sodas = SA.ORDER.soda.map(id => row(id, '+$' + (SA.ING[id].malt ? F.maltTip : F.tip)));
    const pizza = '<li class="' + (s.rank >= 4 ? '' : 'off') + '"><i style="background:#c98d3a"></i><span>Dessert Pizza</span><em>' + (s.rank >= 4 ? '$24+' : '🔒 Senior') + '</em></li>';
    const pct = Math.round(C.menuBonus() * 100);
    const boardTip = (s.rank >= 2 ? '<p class="fine-dark">★ <b>Menu Bonus: +' + pct + '%</b> on every order tip. Every new menu item adds more: <b>Upgrades</b> tab, Menu.</p>' : '') +
      (!s.decor.flavors && s.rank >= 2 ? '<p class="fine-dark">🫙 Hang this board on the parlor wall: <b>Decor</b> tab in the Tip Jar Shop.</p>' : '');
    return '<section class="panel oof"><div class="oof-board">' +
      '<div class="oof-title">Ocean of Flavors</div><div class="oof-sub">SCOOPS AHOY ⚓ STARCOURT MALL</div>' +
      '<div class="oof-cols">' + col('SCOOPS', scoops) + col('SAUCES &amp; TOPPINGS', tops) + col('CONES &amp; DISHES', vessels) + col('FOUNTAIN FLOATS', sodas.concat([pizza])) + '</div>' +
      '<div class="oof-foot">★ FLAVOR OF THE DAY: <b>' + esc(SA.ING[sp].name.replace('USS ', '').replace('Classic ', '')) + '</b> · 2× per scoop ★</div>' +
      '</div>' + boardTip + '</section>';
  }

  // Locker and Upgrades, side by side on the staff ID. The bubble counts what you can buy right now.
  function badgeActions(C) {
    const can = C.affordable(), next = can.length ? null : nextGoal(C);
    const sub = can.length ? esc(can[0].name) + (can.length > 1 ? ' + ' + (can.length - 1) + ' more' : ' is ready')
      : next ? 'Next: ' + esc(next.name) + ' · ' + $(next.cost) : 'Gear, crew & menu';
    return '<div class="badge-actions">' +
      '<button class="ba-btn" data-act="locker"><i>👕</i><span><b>Locker</b><small>Uniforms &amp; perks</small></span></button>' +
      '<button class="ba-btn up' + (can.length ? ' has' : '') + '" data-act="upgrades"><i>🛠️</i><span><b>Upgrades</b><small>' + sub + '</small></span>' +
      (can.length ? '<em class="bubble">' + can.length + '</em>' : '') + '</button></div>';
  }
  // After a promotion opens new upgrades: a nudge toward the one that helps most, until you look
  function upgradeNudge(C) {
    if (!C.upgradesWaiting()) return '';
    const s = C.s, r = C.rankInfo(), pick = C.suggestedUpgrade();
    let pitch = 'New gear, crew and menu items are waiting in the Upgrades tab.';
    if (pick) {
      const u = pick.u, lv = pick.next;
      pitch = (pick.level === 0 && u.pitch ? u.pitch : 'Upgrade your ' + u.name + ' to ' + lv.name + '.') + ' ' + (s.wallet >= lv.cost ? 'You have enough in the tip jar right now!' : $(lv.cost) + ', and you have ' + $(s.wallet) + '.');
    }
    return '<section class="up-nudge"><div class="un-top"><i>🎉</i><div><small>NEW AT ' + esc(r.title.toUpperCase()) + '</small><b>Upgrades unlocked!</b><span>' + esc(pitch) + '</span></div></div>' +
      '<button data-act="upgrades">See upgrades ▸</button></section>';
  }

  // ---------------------------------------------------------------------------
  // The hub: staff ID, today's time card, goals, promotion progress, the menu board, regulars, history.
  function hub(keepScroll) {
    const C = SA.Career, s = C.s;
    const y0 = keepScroll ? root().scrollTop : 0;
    const r = C.rankInfo();
    const typeId = C.nextShiftType();
    const T = SA.SHIFT_TYPES[typeId];
    const n = C.nextShiftNumber();
    const sched = C.isScheduled();
    const ps = C.promotionStatus();
    const nr = ps.next;
    const d = fmtDate(C.todayStr());
    const left = C.schedLeft();
    const theme = C.theme();
    const special = SA.ING[C.daily().special];
    const review = C.reviewInfo();
    const u = C.uniformDef(), photo = portraitImg(u.id);

    let nextUp;
    if (ps.max) nextUp = '<small>PRESTIGE TRACK</small><b>Star ' + (s.prestige + 1) + ' at ' + ps.senNeed + ' seniority</b>';
    else {
      const togo = review ? '⭐ Performance review next shift!' : [ps.senOk ? '' : ps.shiftsLeft + ' shift' + (ps.shiftsLeft === 1 ? '' : 's'), ps.tipOk ? '' : $(ps.tipsLeft) + ' in tips'].filter(Boolean).join(' · ') + ' to go';
      nextUp = '<small>NEXT PROMOTION</small><b>' + esc(nr.title) + '</b><em>' + esc(togo) + '</em>';
    }
    const badge =
      '<section class="badge">' +
      '<div class="badge-clip"></div>' +
      '<div class="badge-head"><span>⚓ SCOOPS AHOY · STAFF ID</span><span>RANK ' + s.rank + ' OF 8</span></div>' +
      '<div class="badge-main">' +
      '<button class="photo" data-act="locker" aria-label="Locker room">' + (photo ? '<img src="' + photo + '" alt="">' : '') + medal(s.rank, 'photo-medal') + '</button>' +
      '<div class="badge-id"><b>' + esc(r.title) + '</b>' + pips(s.rank) +
      (s.prestige ? '<span class="prestige">' + '★'.repeat(Math.min(s.prestige, 10)) + ' +' + (s.prestige * 5) + '% tips</span>' : '') +
      '<div class="next-up">' + nextUp + '</div>' +
      '<div class="wearing"><small>WEARING</small><b>' + esc(u.name) + '</b><em>' + esc(u.perkText || 'Cosmetic: no perk') + '</em></div>' +
      '</div></div>' + badgeActions(C) +
      '<div class="badge-stats">' +
      '<div><b class="money">' + $(s.wallet) + '</b><small>TIP JAR</small></div>' +
      '<div><b>' + C.fmtSen(s.seniority) + '</b><small>SENIORITY</small></div>' +
      '<div><b>' + s.shiftsWorked + '</b><small>SHIFTS WORKED</small></div>' +
      '</div>' + pinBoard(C) +
      '</section>';

    const zoneNow = C.shiftZone(), riftLock = typeId === 'rift';
    const zones = '<div class="zones"><small>CLOCK-IN LOCATION</small><div class="zone-row">' + SA.ZONES.map(z => {
      const open = s.rank >= z.rank;
      return '<button class="zone' + (zoneNow.id === z.id ? ' on' : '') + '" data-act="zone" data-id="' + z.id + '"' + (!open || riftLock ? ' disabled' : '') + '>' +
        '<i>' + z.icon + '</i><b>' + esc(z.short) + '</b>' + (open ? '' : '<small>🔒 ' + esc(SA.RANKS[z.rank - 1].short) + '</small>') + '</button>';
    }).join('') + '</div><p class="zone-note">' + esc(riftLock ? 'After-Hours Rift shifts always run in the main parlor.' : zoneNow.blurb) + '</p></div>';
    const riftToggle = s.rank >= 6
      ? '<label class="rift-toggle"><input type="checkbox" data-act="rift" ' + (s.riftMode ? 'checked' : '') + '><span><b>After-Hours Rift Mode</b><small>Upside-down shift · mystery shadow orders · 2.0× tips · telekinetic assist: +2 carry slots and tables bus themselves as you pass</small></span></label>'
      : '';
    const fountainOpen = s.rank >= SA.FOUNTAIN.rank;
    const days = '<div class="tc-days">' +
      '<div class="day-tile"><small>📅 TODAY\'S THEME</small><b>' + esc(theme.name) + '</b><span>' + esc(fountainOpen && theme.floatBlurb ? theme.floatBlurb : theme.blurb) + '</span></div>' +
      '<div class="day-tile special"><small>★ TODAY\'S SPECIAL</small><b>' + (iconImg(C.daily().special) ? '<img src="' + iconImg(C.daily().special) + '" alt="">' : '') + esc(special.name.replace('USS ', '').replace('Classic ', '')) + '</b><span>Pays 2× per scoop, and guests order it more.</span></div>' +
      '</div>';
    const timecard =
      '<section class="timecard" id="timecard">' +
      '<div class="tc-slot"></div>' +
      '<div class="tc-head"><span>EMPLOYEE TIME CARD</span><span>' + d.day + ' · ' + d.md + '</span></div>' +
      '<div class="tc-shift"><div class="tc-info"><small>NEXT UP · SHIFT #' + n + '</small><h2>' + esc(T.name) + '</h2>' +
      '<div class="tc-chips"><span>🕚 ' + SA.fmtClock(T.clock[0]) + ' – ' + SA.fmtClock(T.clock[1]) + '</span><span>⏱ ' + SA.fmtDur(T.len) + ' + Last Call</span></div></div>' +
      '<button class="punch" data-act="punch">PUNCH<br>IN ▸</button>' +
      '<div class="stamp" id="stamp">PUNCHED IN<br><span>' + SA.fmtClock(T.clock[0]) + '</span></div></div>' +
      '<p class="tc-note">' + esc(T.blurb) + '</p>' +
      (review ? '<div class="review"><b>⭐ PERFORMANCE REVIEW</b><span>Earn ' + '★'.repeat(review.need) + ' this shift to become <b>' + esc(review.title) + '</b>.</span>' +
        '<small>★ for working the shift · ★ for serving 85% of guests · ★ for clean tables (B or better) plus a 5× combo.' + (review.fails ? ' Tries so far: ' + review.fails + '.' : '') + '</small></div>' : '') +
      days +
      '<div class="sched ' + (sched ? 'ok' : 'cover') + '">' + (sched
        ? '<b>✓ SCHEDULED SHIFT · ' + left + ' SAVED UP</b><span>+1 seniority and a $50 stipend. 2 arrive each day and save up to ' + SA.SCHED_CAP + '.</span>'
        : '<b>COVER / OVERTIME SHIFT</b><span>Full tips, +0.25 seniority. 2 more scheduled shifts arrive tomorrow.</span>') + '</div>' +
      zones + riftToggle +
      '</section>';

    let promo;
    if (ps.max) {
      promo = '<section class="panel promo"><div class="promo-head"><div><small>PRESTIGE TRACK</small><b>Admiral of Ahoy</b></div>' + medal(8, 'sm') + '</div>' +
        '<div class="meter"><div class="meter-top"><span>Next Prestige Star</span><span>' + C.fmtSen(s.seniority) + ' / ' + ps.senNeed + '</span></div><div class="bar"><div class="fill sen" style="width:' + (ps.senPct * 100).toFixed(1) + '%"></div></div></div>' +
        '<p class="gate">' + esc(ps.msg) + '</p></section>';
    } else {
      const meter = (label, cur, need, pct, ok, cls) => '<div class="meter' + (ok ? ' ok' : '') + '"><div class="meter-top"><span>' + (ok ? '✓ ' : '') + label + '</span><span>' + cur + ' / ' + need + '</span></div>' +
        '<div class="bar"><div class="fill ' + cls + '" style="width:' + (pct * 100).toFixed(1) + '%"></div></div></div>';
      promo = '<section class="panel promo">' +
        '<div class="promo-head"><div><small>NEXT PROMOTION</small><b>' + esc(nr.title) + '</b></div>' + medal(nr.id, 'sm dim') + '</div>' +
        meter('Seniority', C.fmtSen(s.seniority), nr.sen + ' shifts', ps.senPct, ps.senOk, 'sen') +
        meter('Career tips', $(s.careerTips), $(nr.tips), ps.tipPct, ps.tipOk, 'tip') +
        '<p class="gate">' + esc(ps.msg) + '</p>' +
        '<div class="unlocks"><small>UNLOCKS</small><div class="chips">' + unlockChips(nr.unlocks) + '</div>' + UNLOCK_LEGEND + '</div>' +
        '</section>';
    }

    const nav = '<nav class="nav">' +
      '<button data-act="shop"><i>🫙</i>Tip Jar Shop</button><button data-act="career"><i>🎖️</i>Career Ladder</button>' +
      '<button data-act="howto"><i>📋</i>Employee Handbook</button><button data-act="settings"><i>⚙️</i>Settings</button></nav>';

    const hist = s.history.length
      ? s.history.map(h => {
        const hd = fmtDate(h.date);
        return '<div class="hrow"><span class="h-date">' + hd.md + '</span><span class="h-shift">#' + h.n + ' · ' + esc(titleCase(h.type)) + (h.sched ? '' : ' <i>cover</i>') +
          (h.review === 'pass' ? ' <i class="rv ok">review ✓</i>' : h.review === 'fail' ? ' <i class="rv">review</i>' : '') + '</span>' +
          '<span class="h-net">' + $(h.net) + '</span><span class="h-stars">' + starStr(h.stars) + '</span></div>';
      }).join('')
      : '<p class="empty">No punches yet. Your first shift is waiting.</p>';
    const history = '<section class="panel history"><h3>RECENT PUNCHES</h3>' + hist + '</section>';

    const dev = SA.dev ? '<div class="dev">DEV: <button data-act="dev-sen">+10 seniority</button><button data-act="dev-tips">+$10,000</button><button data-act="dev-promote">Meet gates</button><button data-act="dev-rank">Rank +1 (force)</button><button data-act="dev-day">Next day</button><button data-act="dev-away">Skip 3 days</button></div>' : '';
    show(
      '<div class="screen hub">' +
      '<header class="brand">' + logo() + '<div class="tagline">STARCOURT MALL · EST. 1985</div></header>' +
      updateCard() + welcomeCard(C) + noticeCard(C) + badge + upgradeNudge(C) + timecard + goalsPanel(C) + promo + flavorsPanel(C) + regularsPanel(C) + punchPanel(C) + corkboard(C) + nav + history + plaque() + '<p class="ver">Scoops Ahoy ' + verText() + '</p>' + dev +
      '</div>', 'hub-bg');
    if (y0) root().scrollTop = y0;
  }

  // First punch-in: a short quick-start card (the full handbook is one tap away)
  function quickStart() {
    const step = (icon, title, body) => '<li><i>' + icon + '</i><div><b>' + title + '</b><span>' + body + '</span></div></li>';
    show('<div class="screen quick"><div class="qs-card">' +
      '<small>WELCOME ABOARD, TRAINEE</small><h2>Quick Start</h2>' +
      '<ol class="qs">' +
      step('👆', 'Seat guests', 'Drag a party from the line by the door onto an empty booth. Same size as the booth pays +$8.') +
      step('✋', 'Take the order', 'A raised hand means they\'re ready: tap the booth and their ticket clips onto the rail.') +
      step('🍦', 'Build it on the belt', 'Vessel first, then scoops bottom to top, then sauce and toppings, before the coaster reaches the pass.') +
      step('🛎️', 'Serve and bus', 'Tap the finished order on the PICK UP counter, then tap their booth. Tap dirty tables to clear them.') +
      step('❤️', 'Mind the hearts', 'Guests lose hearts while they wait. Fast service earns gold tips; at zero hearts they walk out.') +
      '</ol>' +
      '<p class="qs-note">Coaching tips pop up during your first shifts, too.</p>' +
      '<button class="punch" data-act="punch-go">Clock in ▸</button>' +
      '<button class="ghost" data-act="handbook-first">📋 Read the full Employee Handbook</button>' +
      '</div></div>', 'dim');
  }

  // ---------------------------------------------------------------------------
  const portraitImgs = {}, iconImgs = {};
  function portraitImg(id) {
    if (!portraitImgs[id]) portraitImgs[id] = SA.Art.portraitURL(id, 3);
    return portraitImgs[id];
  }
  function iconImg(id) {
    if (!iconImgs[id]) { try { iconImgs[id] = SA.Art.iconSprite(id, 1).cv.toDataURL('image/png'); } catch (e) { iconImgs[id] = ''; } }
    return iconImgs[id];
  }
  const uniformImgs = {};
  function uniformImg(id) {
    if (!uniformImgs[id]) {
      try { uniformImgs[id] = SA.Art.personPose(SA.Art.serverLook(id), 'stand', 'happy', 0).cv.toDataURL('image/png'); } catch (e) { uniformImgs[id] = ''; }
    }
    return uniformImgs[id];
  }

  // ---------------------------------------------------------------------------
  // The Upgrades tab: what you can buy right now, then each upgrade as one box with its levels
  // (what it does for you now, the next level to buy, and what comes after), then the Menu.
  function upgradesTab(C, lockTag, buyBtn) {
    const s = C.s;
    const can = C.affordable();
    let h = '';
    if (can.length) {
      h += '<section class="up-summary"><b>🛒 You can buy ' + can.length + ' right now</b><div class="up-chips">' +
        can.map(a => '<button data-act="jump" data-id="' + (a.kind === 'license' ? 'lic-' + a.id : 'up-' + a.line) + '">' + esc(a.name) + ' <em>' + $(a.cost) + '</em></button>').join('') + '</div></section>';
    } else {
      const next = nextGoal(C);
      h += '<section class="up-summary quiet"><b>🫙 Saving up</b><span>' + (next ? 'Next within reach: <b>' + esc(next.name) + '</b> for ' + $(next.cost) + ' (' + $(next.cost - s.wallet) + ' to go).' : 'Everything open to you is bought. More opens with your next promotion.') + '</span></section>';
    }
    const sec = (sc, inner) => '<h3>' + sc.icon + ' ' + esc(sc.name.toUpperCase()) + ' <small>' + esc(sc.blurb) + '</small></h3><div class="cards">' + inner + '</div>';
    SA.UPGRADE_SECTIONS.forEach((sc, i) => {
      const lines = SA.UPGRADES.filter(u => u.section === sc.id);
      const multi = lines.filter(u => u.levels.length > 1 || u.free), single = lines.filter(u => !(u.levels.length > 1 || u.free));
      h += sec(sc, multi.map(u => lineCard(C, u, lockTag, buyBtn)).join('') + single.map(u => gearCard(C, u, lockTag, buyBtn)).join(''));
      if (i === 0) h += menuSection(C, lockTag, buyBtn); // the Menu right after the crew
    });
    return h;
  }
  // the cheapest open upgrade or menu item you can't afford yet
  function nextGoal(C) {
    const s = C.s, opts = [];
    for (const u of SA.UPGRADES) { const li = C.lineInfo(u.id); if (li.next && li.state === 'open') opts.push({ name: u.name + (li.max > 1 ? ' Lv ' + (li.level + 1) : ''), cost: li.next.cost }); }
    for (const l of SA.LICENSES) if (C.licenseOpen(l)) opts.push({ name: l.name, cost: l.cost });
    return opts.filter(o => o.cost > s.wallet).sort((a, b) => a.cost - b.cost)[0] || null;
  }
  function levelBtn(C, lv, lockTag, buyBtn) {
    const st = C.upgradeState(lv.id);
    if (st === 'owned') return '<span class="owned">✓ OWNED</span>';
    if (st === 'rank') return lockTag(lv.rank);
    if (st === 'flavor') return '<span class="locked">🍨 Needs a new flavor on your menu first (Mint Chip or Butterscotch): the tray hands out samples of it.</span>' +
      '<button class="ghost-btn" data-act="jump" data-id="menu">See the Menu ▾</button>';
    if (st === 'needs') return '<span class="locked">Buy the level before it first</span>';
    return buyBtn('upgrade', lv.id, lv.cost) + (C.s.wallet < lv.cost ? '<small class="short">' + $(lv.cost - C.s.wallet) + ' to go</small>' : '');
  }
  function lineCard(C, u, lockTag, buyBtn) {
    const s = C.s, li = C.lineInfo(u.id);
    const freeOn = u.free && s.rank >= u.free.rank;
    const total = li.max + (u.free ? 1 : 0), have = li.level + (freeOn ? 1 : 0);
    let pips = '';
    for (let i = 0; i < total; i++) pips += '<i class="' + (i < have ? 'on' : '') + '"></i>';
    const canBuy = li.next && li.state === 'open' && s.wallet >= li.next.cost;
    const locked = !have && li.state === 'rank';
    let h = '<div class="card line' + (canBuy ? ' can-buy' : '') + (!li.next ? ' is-max' : '') + (locked ? ' is-locked' : '') + '" id="up-' + u.id + '">' +
      '<div class="ln-head"><i class="ln-icon">' + u.icon + '</i><div class="ln-title"><b>' + esc(u.name) + '</b><span class="ln-pips">' + pips + '</span></div>' +
      '<span class="ln-lv">LV ' + have + '/' + total + '</span>' + (canBuy ? '<span class="ln-can">CAN BUY</span>' : '') + '</div>';
    // what it does for you now
    const owned = (freeOn ? [u.free] : []).concat(u.levels.slice(0, li.level));
    const shown = u.stack ? owned : owned.slice(-1);
    if (shown.length) h += '<div class="ln-now"><small>WHAT IT DOES FOR YOU NOW</small>' + shown.map(lv => '<p><b>✓ ' + esc(lv.name) + '</b> ' + esc(lv.desc) + '</p>').join('') + '</div>';
    else if (u.blurb) h += '<p class="ln-blurb">' + esc(u.blurb) + '</p>';
    if (li.next) {
      const n = li.next, lvNo = n.lv + (u.free ? 1 : 0);
      h += '<div class="ln-next"><small>' + (have ? 'NEXT UPGRADE' : 'FIRST LEVEL') + ' · LV ' + lvNo + '</small><b>' + esc(n.name) + '</b><p>' + esc(n.desc) + '</p>' + levelBtn(C, n, lockTag, buyBtn) + '</div>';
      const later = u.levels.slice(li.level + 1);
      if (later.length) h += '<div class="ln-later"><small>COMING LATER</small>' + later.map(lv => '<span><b>Lv ' + (lv.lv + (u.free ? 1 : 0)) + '</b> ' + esc(lv.name) + (s.rank < lv.rank ? ' · 🔒 ' + esc(SA.RANKS[lv.rank - 1].short) : '') + ' · ' + $(lv.cost) + '</span>').join('') + '</div>';
    } else h += '<div class="ln-max">★ FULLY UPGRADED</div>';
    if (u.free && !freeOn) h += '<div class="ln-later"><small>ARRIVES FREE</small><span>' + esc(u.free.name) + ' · 🔒 ' + esc(SA.RANKS[u.free.rank - 1].short) + '</span></div>';
    return h + '</div>';
  }
  function gearCard(C, u, lockTag, buyBtn) {
    const lv = u.levels[0], st = C.upgradeState(lv.id), s = C.s;
    const canBuy = st === 'open' && s.wallet >= lv.cost;
    return '<div class="card gear' + (st === 'owned' ? ' is-owned' : '') + (st === 'rank' ? ' is-locked' : '') + (canBuy ? ' can-buy' : '') + '" id="up-' + u.id + '">' +
      '<div class="card-top"><b><i class="g-icon">' + u.icon + '</i>' + esc(lv.name) + '</b></div><p>' + esc(lv.desc) + '</p>' + levelBtn(C, lv, lockTag, buyBtn) + '</div>';
  }
  // Menu licenses: each adds new items to orders, pays more per scoop or topping, and adds to the
  // Menu Bonus on every order tip
  function menuSection(C, lockTag, buyBtn) {
    const s = C.s, pct = Math.round(C.menuBonus() * 100), n = SA.LICENSES.filter(l => s.licenses[l.id]).length;
    let h = '<h3 id="menu">🍦 MENU <small>new flavors, toppings and dishes for your orders</small></h3>' +
      '<section class="menu-bonus"><div><b>★ Menu Bonus: +' + pct + '%</b><span>on every order tip' + (n ? ', from ' + n + ' menu item' + (n > 1 ? 's' : '') : '') + '</span></div>' +
      '<p>A bigger menu brings in bigger spenders: every new item adds to the bonus, even on orders that don\'t use it. A new item also wears a <b class="new-tag">NEW</b> sticker for its first ' + SA.NEW_ITEM_SHIFTS + ' shifts, and its button glows whenever the order needs it.</p></section><div class="cards">';
    for (const l of SA.LICENSES) {
      const owned = !!s.licenses[l.id], lock = s.rank < l.rank, canBuy = !owned && !lock && s.wallet >= l.cost;
      const btn = owned ? '<span class="owned">✓ ON THE MENU</span>' : lock ? lockTag(l.rank) : buyBtn('license', l.id, l.cost) + (s.wallet < l.cost ? '<small class="short">' + $(l.cost - s.wallet) + ' to go</small>' : '');
      const ic = l.items.map(id => iconImg(id) ? '<img src="' + iconImg(id) + '" alt="">' : '').join('');
      h += '<div class="card lic' + (owned ? ' is-owned' : '') + (lock ? ' is-locked' : '') + (canBuy ? ' can-buy' : '') + '" id="lic-' + l.id + '">' +
        '<div class="card-top"><b><span class="lic-ic">' + ic + '</span>' + esc(l.name) + '</b><span class="tag">' + esc(l.cat) + '</span></div>' +
        '<p>' + esc(l.boost) + '</p><p class="perk">★ +' + l.menu + '% Menu Bonus on every tip</p>' + btn + '</div>';
    }
    return h + '</div>';
  }

  function shop(keepScroll, tab) {
    const C = SA.Career, s = C.s;
    if (tab) shopTab = tab;
    const y0 = keepScroll ? root().scrollTop : 0;
    const lockTag = r => '<span class="locked">🔒 ' + esc(SA.RANKS[r - 1].title) + '</span>';
    const buyBtn = (kind, id, cost) => '<button class="buy" data-act="buy" data-kind="' + kind + '" data-id="' + id + '" ' + (s.wallet < cost ? 'disabled' : '') + '>BUY ' + $(cost) + '</button>';
    const nameOf = id => (SA.RENOS.find(r => r.id === id) || {}).name || id;
    let body = '';
    if (shopTab === 'gear') {
      C.seeUpgrades();
      body += upgradesTab(C, lockTag, buyBtn);
    } else if (shopTab === 'reno') {
      const done = SA.RENOS.filter(r => s.reno[r.id]).length;
      body += '<h3>PARLOR RENOVATIONS <small>' + done + ' of ' + SA.RENOS.length + ' done · chapters go in order · perks work at every location</small></h3><div class="renos">';
      for (const r of SA.RENOS) {
        const st = C.renoState(r.id);
        const btn = st === 'owned' ? '<span class="owned">✓ DONE · POSTCARD PINNED</span>' : st === 'rank' ? lockTag(r.rank) : st === 'needs' ? '<span class="locked">Finish ' + esc(nameOf(r.needs)) + ' first</span>' : buyBtn('reno', r.id, r.cost);
        body += '<div class="card reno' + (st === 'owned' ? ' is-owned' : '') + (st === 'rank' || st === 'needs' ? ' is-locked' : '') + '"><div class="card-top"><b><i>CH. ' + r.ch + (r.step ? '.' + r.step : '') + '</i>' + esc(r.name) + '</b></div>' +
          '<p>' + esc(r.look) + '</p><p class="perk">★ ' + esc(r.perk) + '</p>' + btn + '</div>';
      }
      body += '</div>';
    } else if (shopTab === 'decor') {
      body += '<h3>MALL DECOR <small>dresses up the main parlor · ★ perks work at every location</small></h3><div class="cards">';
      for (const d of SA.DECOR) {
        const owned = !!s.decor[d.id], lock = s.rank < (d.rank || 1);
        const btn = owned ? '<span class="owned">✓ OWNED</span>' : lock ? lockTag(d.rank) : buyBtn('decor', d.id, d.cost);
        body += '<div class="card' + (owned ? ' is-owned' : '') + (lock ? ' is-locked' : '') + '"><div class="card-top"><b>' + esc(d.name) + '</b>' + (d.perk ? '<span class="tag">PERK</span>' : '') + '</div><p>' + esc(d.desc) + '</p>' +
          (d.perk ? '<p class="perk">★ ' + esc(d.perk) + '</p>' : '') + btn + '</div>';
      }
      body += '</div>';
    } else if (shopTab === 'locker') {
      const uniCard = (u, inner, btn) => {
        const wearing = s.uniform === u.id, img = uniformImg(u.id);
        return '<div class="card uni' + (wearing ? ' is-on' : '') + (inner.locked ? ' is-locked' : '') + '">' + (img ? '<img src="' + img + '" alt="">' : '') +
          '<div class="card-top"><b>' + esc(u.name) + '</b></div><p>' + esc(u.desc) + '</p>' + (inner.html || '') + btn + '</div>';
      };
      const wearBtn = u => s.uniform === u.id ? '<span class="owned">✓ WEARING</span>' : '<button class="wear" data-act="wear" data-id="' + u.id + '">WEAR</button>';
      body += '<h3>LOCKER ROOM <small>earned uniforms with perks for every shift · you can wear one at a time</small></h3><div class="cards">';
      for (const u of SA.UNIFORMS.filter(x => x.locker)) {
        const e = C.earnInfo(u), owned = C.ownsUniform(u.id);
        let inner = '<p class="perk">★ ' + esc(u.perkText) + '</p>';
        if (e && !owned) {
          const have = e.kind === 'tips' ? $(Math.min(e.have, e.need)) + ' / ' + $(e.need) : e.kind === 'rank' ? '' : Math.min(e.have, e.need) + ' / ' + e.need;
          inner += '<div class="earn"><small>🔒 ' + esc(e.text) + '</small>' + (have ? '<div class="goal-bar"><i style="width:' + (Math.min(1, e.have / e.need) * 100).toFixed(1) + '%"></i></div><small>' + have + '</small>' : '') + '</div>';
        }
        body += uniCard(u, { html: inner, locked: !owned }, owned ? wearBtn(u) : '');
      }
      body += '</div><h3>COSMETIC UNIFORMS <small>no perk, just style</small></h3><div class="cards">';
      for (const u of SA.UNIFORMS.filter(x => !x.locker)) {
        const owned = C.ownsUniform(u.id);
        const btn = owned ? wearBtn(u) : s.rank < u.rank ? lockTag(u.rank) : buyBtn('uniform', u.id, u.cost);
        body += uniCard(u, { locked: s.rank < u.rank }, btn);
      }
      body += '</div>';
    } else {
      const have = SA.PIN_LIST.filter(p => s.pins[p.id]).length;
      const sets = C.pinSetsDone();
      body += '<h3>LOCKER PINS <small>' + have + ' of ' + SA.PIN_LIST.length + ' collected · on the pin board of your staff ID · every full set adds +' + Math.round(SA.PIN_SET_BONUS * 100) + '% to all your tips' + (sets ? ' (now +' + Math.round(sets * SA.PIN_SET_BONUS * 100) + '%)' : '') + '</small></h3>';
      for (const st of SA.PINS) {
        const full = st.pins.every(p => s.pins[p.id]);
        body += '<h3 class="set">' + esc(st.set) + (full ? ' <small class="set-done">★ SET COMPLETE +' + Math.round(SA.PIN_SET_BONUS * 100) + '%</small>' : s.rank < st.rank ? ' <small>' + esc(SA.RANKS[st.rank - 1].title) + ' and up</small>' : '') + '</h3><div class="cards pins">';
        for (const p of st.pins) {
          const owned = !!s.pins[p.id];
          const btn = owned ? '<span class="owned">✓ IN LOCKER</span>' : s.rank < p.rank ? '<span class="locked">🔒</span>' : buyBtn('pin', p.id, p.cost);
          body += '<div class="card pin' + (owned ? ' is-owned-pin' : '') + (s.rank < p.rank ? ' is-locked' : '') + '"><div class="pin-face">' + p.icon + '</div><b>' + esc(p.name) + '</b>' + btn + '</div>';
        }
        body += '</div>';
      }
    }
    const tabBtn = (id, label) => '<button data-act="tab" data-tab="' + id + '" class="' + (shopTab === id ? 'active' : '') + '">' + label +
      (id === 'gear' && shopTab !== 'gear' && C.affordable().length ? '<i class="tab-dot">' + C.affordable().length + '</i>' : '') + '</button>';
    show(
      '<div class="screen shop">' +
      '<div class="bar-head"><h2>🫙 TIP JAR SHOP</h2><div class="wallet-pill">Tip Jar: <b>' + $(s.wallet) + '</b></div><button data-act="hub">◂ Back</button></div>' +
      '<div class="tabs">' + tabBtn('gear', 'Upgrades') + tabBtn('reno', 'Renovate') + tabBtn('decor', 'Decor') + tabBtn('locker', 'Locker') + tabBtn('pins', 'Pins') + '</div>' +
      '<div class="shop-body">' + body + '</div></div>', 'paper-bg');
    if (y0) root().scrollTop = y0;
  }

  // the postcard that comes with a finished renovation chapter
  function postcard(r) {
    show('<div class="screen postcard-screen">' + postcardHTML(r, 0, true) + '<button class="punch" data-act="reno-done">Pin it to the corkboard ▸</button></div>', 'dim');
  }

  // ---------------------------------------------------------------------------
  function career() {
    const s = SA.Career.s;
    const rankRows = SA.RANKS.map(r => '<tr class="' + (r.id === s.rank ? 'cur' : r.id < s.rank ? 'done' : '') + '"><td>' + r.id + '. <b>' + esc(r.title) + '</b></td><td>' + (r.sen ? 'Shift #' + r.sen + (r.id === 8 ? '+' : '') : 'Shift #1') + '</td><td>' + $(r.tips) + (r.id === 8 ? '+' : '') + '</td><td>' + esc(r.est) + '</td><td>' + r.unlocks.map(u => { const i = SA.unlockInfo(u); return (i.shop ? '🫙 ' : '') + esc(i.text); }).join(', ') + '</td></tr>').join('');
    const n = SA.Career.nextShiftNumber();
    const custRows = Object.keys(SA.CUSTOMERS).map(id => {
      const T = SA.CUSTOMERS[id];
      const ok = n >= T.shift && s.rank >= T.rank;
      return '<tr class="' + (ok ? 'done' : '') + '"><td><b>' + esc(T.name) + '</b></td><td>Shift #' + T.shift + (T.rank > 1 ? ' + ' + esc(SA.RANKS[T.rank - 1].title) : '') + '</td><td>' + T.sizes.filter((v, i, a) => a.indexOf(v) === i).join('–') + '</td><td>' + T.hearts + ' ♥</td><td>' + esc(T.desc) + ' Signature: ' + esc(SA.LOYALTY.fav[id].name) + '.</td><td>' + (ok ? 'LV ' + SA.Career.loyaltyLevel(id) : '🔒') + '</td></tr>';
    }).join('');
    const shiftRows = Object.keys(SA.SHIFT_TYPES).map(id => {
      const T = SA.SHIFT_TYPES[id];
      return '<tr><td><b>' + esc(T.name) + '</b></td><td>' + SA.fmtDur(T.len) + '</td><td>' + SA.fmtClock(T.clock[0]) + ' – ' + SA.fmtClock(T.clock[1]) + '</td><td>' + esc(T.blurb) + '</td></tr>';
    }).join('');
    show(
      '<div class="screen career">' +
      '<div class="bar-head"><h2>🎖️ CAREER LADDER</h2><button data-act="hub">◂ Back to Timecard</button></div>' +
      '<p class="lede">Every promotion needs <b>both</b> gates, Seniority (shifts credited) and Net Career Tips banked, and then a <b>Performance Review</b> shift (★★ for Junior, ★★★ after). You get 2 Scheduled shifts a day (+1.0 seniority, +$50 stipend) and unused ones save up to 6; extra Cover shifts pay full tips but only +0.25 seniority. Playtimes assume about 2 shifts a day.</p>' +
      '<div class="stats"><div><small>Career tips</small><b>' + $(s.careerTips) + '</b></div><div><small>Best shift</small><b>' + $(s.bestNet) + '</b></div><div><small>Best combo</small><b>' + s.bestCombo + 'x</b></div><div><small>Orders served</small><b>' + s.totalServed + '</b></div><div><small>Dessert pizzas</small><b>' + s.totalSecret + '</b></div><div><small>Floats served</small><b>' + (s.floats || 0) + '</b></div><div><small>Prestige stars</small><b>' + s.prestige + '</b></div></div>' +
      '<h3>Ranks</h3><p class="legend">🫙 = opens in the Tip Jar Shop and is bought with tips. Everything else arrives free with the promotion.</p><div class="tbl"><table><tr><th>Rank</th><th>Seniority gate</th><th>Tips gate</th><th>Est. playtime</th><th>Major unlocks</th></tr>' + rankRows + '</table></div>' +
      '<h3>Customer types</h3><div class="tbl"><table><tr><th>Customer</th><th>Arrives from</th><th>Party</th><th>Patience</th><th>Behavior</th><th>Card</th></tr>' + custRows + '</table></div>' +
      '<h3>Mall locations</h3><div class="tbl"><table><tr><th>Location</th><th>Opens at</th><th>What changes</th></tr>' + SA.ZONES.map(z => '<tr class="' + (s.rank >= z.rank ? 'done' : '') + '"><td><b>' + z.icon + ' ' + esc(z.name) + '</b></td><td>' + esc(SA.RANKS[z.rank - 1].title) + '</td><td>' + esc(z.blurb) + '</td></tr>').join('') + '</table></div>' +
      '<h3>Shift rotation</h3><div class="tbl"><table><tr><th>Shift</th><th>Real time</th><th>Mall time</th><th>Notes</th></tr>' + shiftRows + '</table></div>' +
      '</div>', 'paper-bg');
  }

  // ---------------------------------------------------------------------------
  function howto(fromPunch) {
    show(
      '<div class="screen howto">' +
      '<div class="bar-head"><h2>📋 EMPLOYEE HANDBOOK</h2><button data-act="' + (fromPunch ? 'punch-go' : 'hub') + '">' + (fromPunch ? 'Got it — clock in ▸' : '◂ Back to Timecard') + '</button></div>' +
      '<div class="manual">' +
      '<section><h3>⚓ Front of House — the floor</h3><ol>' +
      '<li><b>Seat guests:</b> drag a waiting party from the line by the door onto a booth (or tap the party, then tap a booth). Matching party size to booth size pays a <b>+$8 Table Match Bonus</b>. The café stool fits 1, booths fit 2, the corner booth fits 4.</li>' +
      '<li><b>Take orders:</b> when a hand goes up, tap the booth. Your sailor walks over and clips a ticket on the rail (max 3 tickets).</li>' +
      '<li><b>Pick up &amp; serve:</b> finished orders appear on the <b>PICK UP</b> counter. Tap one to grab it, then tap the booth to serve. Your sailor carries two things at once. A bigger order collects on the counter one dessert at a time (an amber <b>1/2</b>, with the rest shown faded); pick it up once it says <b>×2</b>.</li>' +
      '<li><b>The line</b> by the door runs top to bottom: newcomers join at the top, and the guest at the bottom has waited longest. Seating anyone calms them down a little, so even a guest who waited too long gives you time to take their order.</li>' +
      '<li><b>Bus tables:</b> tap dirty tables to clear them. Bowls go back to the dish tub whenever you visit the counter.</li>' +
      '<li><b>Hustle Chain:</b> repeat the same kind of action (seat→seat, serve→serve, bus→bus) to climb 1.0x → 1.2x → 1.5x → 2.0x.</li>' +
      '<li><b>Patience:</b> guests lose hearts while waiting. Serving with 4+ hearts adds a <b>+$4 Gold Service Tip</b>. At zero hearts they walk out.</li>' +
      '</ol></section>' +
      '<section><h3>🍨 Back of House — the conveyor</h3><ol>' +
      '<li>Each ticket lists its dessert in button order, using the same words as the buttons: vessel, scoops (bottom to top), sauce, toppings. A big order shows one dessert at a time, with 2/3 in the corner. Tap a ticket to focus it; the strip under the rail ticks off each step as you build.</li>' +
      '<li><b>Vessel first</b>: it drops onto the coaster marked <b>NEXT</b> in the load zone.</li>' +
      '<li><b>Scoops in order, bottom to top</b>, then <b>sauce</b> and <b>toppings</b>, all from the buttons along the bottom.</li>' +
      '<li>Finish before the coaster reaches the <b>PASS</b>. Exact matches build your <b>Combo</b> (+0.1x each, up to 2.5x).</li>' +
      '<li>Messed up? <b>Swipe down on the belt</b> or tap <b>TRASH</b> to dump it: only $2, and your combo resets. A wrong dessert that reaches the pass costs its <b>whole menu price</b> instead (a $10 cone with two $3 scoops and whip costs $18), so catch mistakes early. A float nobody ordered costs its $5 soda-jerk tip.</li>' +
      '</ol></section>' +
      '<section><h3>🍕 Secret Menu</h3><p>At <b>Senior Cone Artist</b> the brass switch at the right end of the recipe strip unlocks. Flip it and cookie-dough crusts ride the belt: one sauce (chocolate or strawberry purée) plus toppings from the same bins. Dessert pizzas pay $24–36 plus a $5 Secret Stash tip.</p></section>' +
      '<section><h3>🥤 Soda Fountain <small>Junior Scooper</small></h3><p>Guests sometimes want a float. It shows as a blue <b>FLOAT</b> line at the bottom of their ticket (soda first, then the scoop), and once their desserts are done it gets a float slip of its own on the rail. They ask more often with a big order, or when they get impatient. Tap the chrome fountain at the right of the belt: a frosted glass drops and the bottom buttons switch to fountain controls. Drop their <b>scoop</b>, then pull their <b>soda tap</b>. The float slides onto the FLOATS tray at the end of the counter. Tap it, then tap their booth. Floats add <b>+' + SA.FOUNTAIN.hearts + '♥</b> and a <b>+$' + SA.FOUNTAIN.tip + '</b> soda-jerk tip (malts: +' + SA.FOUNTAIN.maltHearts + '♥, +$' + SA.FOUNTAIN.maltTip + '), so they can rescue a table in a rush. Tap the fountain again to dump a glass. Upgrades: Twin Chrome Spouts (2 floats on the tray) and the Auto-Carbonator (sodas pre-poured, so a float takes one scoop tap).</p></section>' +
      '<section><h3>🗺️ Locations &amp; After-Hours</h3><p>Pick where you clock in on the time card. The <b>Palace Arcade Snack Kiosk</b> (Cone Specialist) brings quick orders, crowds of Arcade Kids and +15% on gold-service tips. The <b>Food Court Atrium</b> (Assistant Shift Lead) has two 4-top corner booths, and every rush opens with a cinema let-out of several parties at once. At Shift Supervisor the <b>After-Hours Rift</b> toggle runs the shift in the darkened parlor: 2.0× tips and mystery toppings, but telekinesis helps too. Your sailor carries 2 extra things, and any dirty table they walk past busses itself.</p></section>' +
      '<section><h3>🛠️ Upgrades</h3><p>Tap <b>Upgrades</b> on your staff ID (the red bubble counts what you can afford right now). Each upgrade is one box: what it already does for you, the next level to buy, and what comes later. Levels go in order, and new ones open as you get promoted.</p></section>' +
      '<section><h3>🎟️ Host Stand</h3><p><b>Lv 1 Bell &amp; Velvet Rope</b> (Junior Scooper): the line by the door loses patience 25% slower. <b>Lv 2 Waffle-Cone Sample Tray</b> (Cone Specialist, once you have a new flavor on the menu to sample): a SAMPLES button pops up over the line at the start of every rush wave; tap it to refill every waiting guest\'s hearts. <b>Lv 3 Podium Host</b> (Assistant Shift Lead): about every ' + SA.HOST.cool + ' seconds they walk a guest who has waited ' + SA.HOST.wait + '+ seconds to an empty booth that fits the party exactly. They take a $' + SA.HOST.cut + ' tip-out from your tips for each party (the match bonus is for parties you seat yourself), never touch your hustle chain, and leave alone anyone you\'re dragging or have picked. <b>Lv 4 Head Host</b> (Starcourt Manager): every ' + SA.HEAD_HOST.cool + ' seconds after only ' + SA.HEAD_HOST.wait + ' in line, and a bigger booth will do when no exact fit is free.</p></section>' +
      '<section><h3>🧽 Bus Boy</h3><p>Hire him at Junior Scooper. He comes out from the back by the dish station, clears one dirty table and carries the tub back. He does the work, so the tidy bonus is his and he takes a tip-out from your tips for each table ($1 at Lv 1 and 2, $2 after); it never touches your hustle chain. Then he takes a breather: about 20 seconds at Lv 1, 12 at Lv 2, 6 at Lv 3. He leaves alone tables you\'ve already sent your sailor to. At Lv 4 the <b>Head Busser</b> waits on the floor and clears every table as the guests stand up, so you never bus again.</p></section>' +
      '<section><h3>🍦 Menu</h3><p>New flavors, toppings and dishes join your orders and pay more per scoop or topping. Every one also adds to your <b>Menu Bonus</b>, a little extra on every order tip, even orders that don\'t use it (see it on your paystub). A new item wears a <b>NEW</b> sticker on its button for its first ' + SA.NEW_ITEM_SHIFTS + ' shifts, and the button glows whenever the order you\'re making needs it. New flavors join the end of the button row, so the buttons you know never move.</p></section>' +
      '<section><h3>🔨 Renovations</h3><p>Six chapters in the Tip Jar Shop transform the main parlor, one after another: tile, booths, a neon marquee, a jukebox, an arcade cabinet, then string lights with a Wall of Regulars. Each one comes with a before-and-after reveal, a perk that works at every location, and a postcard for the breakroom corkboard on your time card.</p></section>' +
      '<section><h3>🧥 Locker Room</h3><p>Two uniforms are standard issue: the navy <b>Sailor Suit</b> and the <b>Striped Pinafore</b>. Others are earned rather than bought, and each carries a perk into every shift, so pick the one that helps the way you play. Roller-Skate Carhop (bank $12,000 in tips): +15% walking speed, on top of whatever Roller Skates upgrade you own. Vintage Soda Jerk (serve 50 floats): +$4 per float and a faster pour. Neon Mall-Rat Windbreaker (hit a 20× combo): a hustle-chain grace window, so one other task between two of the same won\'t break your chain, plus a quick-trash save for your combo. Ship\'s Galley Whites (serve 1,000 orders): express pass, so a finished dessert that matches its ticket goes straight to the pick-up counter instead of riding out the belt. Boardwalk Lifeguard (finish 8 shifts with zero walkouts): the first 2 guests each shift who would walk out get rescued at 2 hearts. Golden Admiral Dress Whites (make Starcourt Manager): +1 carry slot and +15% base tips. You wear one uniform at a time; tap your photo or <b>Locker</b> on your staff ID.</p></section>' +
      '<section><h3>🖼️ Decor</h3><p>Decor dresses up the main parlor. Most of it is just for looks, but a few pieces help everywhere you work: the <b>Ocean of Flavors Menu Board</b> keeps guests with a raised hand patient 20% longer while they browse it, the <b>Floats &amp; Shakes Signs</b> get guests asking for floats 25% more often, the <b>Captain\'s Quarters Door</b> sends bussed bowls straight to the back so busing never fills your hands, and the <b>Ship\'s Wheel Chandelier</b> cushions your combo: a mistake knocks it back to half instead of zero.</p></section>' +
      '<section><h3>📌 Pin Board</h3><p>Locker pins come in sets of four and live on the pin board of your staff ID. Each set opens at a rank. Finish a set and its frame turns gold, and every complete set adds +' + Math.round(SA.PIN_SET_BONUS * 100) + '% to all your tips.</p></section>' +
      '<section><h3>🎫 Loyalty Punch Cards</h3><p>Every crowd type has a punch card that fills as you serve them, across all your shifts. Level 2: +1 patience heart. Level 4: +15% base tips. Level 6: they start ordering their signature favorite (♥ on the ticket, +$' + SA.LOYALTY.favBonus + '). Level 10: VIP Regular, with a ' + $(SA.LOYALTY.windfall) + ' windfall and their polaroid on the Wall of Regulars.</p></section>' +
      '<section><h3>⏱️ The shift</h3><p>Shifts run in waves: Opening Prep, a Lunch/Matinee Rush, an Afternoon Lull with pickier orders, and the Cinema Let-Out Rush. At closing time the gate drops for <b>Last Call</b>. Serve everyone and bus every bowl, then punch out for your paystub.</p>' +
      '<p>Most shifts are <b>Standard Day Shifts</b>. Every 4th shift is a <b>Closing Sprint</b>; from Assistant Shift Lead every 7th is <b>Weekend Mall Madness</b>; and from Shift Supervisor an <b>After-Hours Rift</b> switch on the time card turns every shift into a Rift shift until you switch it off.</p></section>' +
      '<section><h3>📅 Your workday</h3><ol>' +
      '<li><b>Scheduled shifts:</b> you get 2 a day. They pay full seniority plus a $50 stipend, and unused ones <b>save up (up to 6)</b>, so a weekend away costs nothing. Extra <b>cover shifts</b> pay full tips but only +0.25 seniority.</li>' +
      '<li><b>Every weekday is different:</b> Two-Scoop Tuesday, Friday Premiere Night, and so on. Check the time card.</li>' +
      '<li><b>Today\'s special</b> flavor pays double per scoop, and guests order it more. It\'s marked ★ on tickets.</li>' +
      '<li><b>Daily goals:</b> three small goals a day, each worth a tip bonus.</li>' +
      '<li><b>Regulars</b> get to know you when you play on back-to-back days. They order "the usual", wait longer and tip 25% more. A break only fades them slowly.</li>' +
      '<li>Away 2+ days? Your first shift back pays a <b>welcome back bonus</b>.</li>' +
      '</ol></section>' +
      '<section><h3>🎖️ Promotions</h3><p>Each rank needs enough <b>seniority</b> and <b>career tips</b>. Then your next shift is a <b>Performance Review</b>: earn ★★ for Junior Scooper and ★★★ for every rank after. ' +
      'One ★ for working the shift, one for serving 85% of guests, one for clean tables (B or better) plus a 5× combo. Miss it and you simply try again next shift; after 3 tries the bar drops to ★★.</p>' +
      '<p class="sig">Written for every new hire by your shift leads, <b>Steve &amp; Robin</b>. Ahoy!</p>' +
      (SA.showKeys ? '<p class="keys">Keyboard: <kbd>1-3</kbd> vessel · <kbd>Q-Y</kbd> scoops · <kbd>A S</kbd> sauce · <kbd>Z-V</kbd> toppings · <kbd>Space</kbd> trash · <kbd>Tab</kbd> next ticket · <kbd>B</kbd> brass switch · <kbd>F</kbd> soda fountain (then <kbd>Q-Y</kbd> scoop, <kbd>A S D</kbd> soda) · <kbd>G</kbd> samples · <kbd>Esc</kbd> pause</p>' : '') + '</section>' +
      '</div></div>', 'paper-bg');
  }

  // ---------------------------------------------------------------------------
  function settings() {
    const st = SA.Career.s.settings;
    const upd = SA.updateReady
      ? '<p class="ver-status new">🆕 v' + esc(SA.updateReady) + ' is ready.</p><button class="ver-btn go" data-act="update">Update now</button>'
      : '<p class="ver-status" id="ver-status">' + (SA.updateChecked ? 'Up to date.' : '') + '</p><button class="ver-btn" data-act="check-update">Check for updates</button>';
    show(
      '<div class="screen settings">' +
      '<div class="bar-head"><h2>⚙️ SETTINGS</h2><button data-act="hub">◂ Back to Timecard</button></div>' +
      '<section class="ver-card"><small>VERSION</small><b>Scoops Ahoy v' + esc(SA.VERSION) + '</b>' +
      (buildDate() ? '<span class="ver-date">Released ' + buildDate() + '</span>' : '') + upd + '</section>' +
      '<label class="opt"><input type="checkbox" data-act="opt-music" ' + (st.music ? 'checked' : '') + '> Synth soundtrack</label>' +
      '<label class="opt"><input type="checkbox" data-act="opt-sfx" ' + (st.sfx ? 'checked' : '') + '> Sound effects</label>' +
      '<label class="opt"><input type="checkbox" data-act="opt-haptics" ' + (st.haptics !== false ? 'checked' : '') + '> Vibration (Android)</label>' +
      '<section class="backup"><h3>💾 Back up your career</h3>' +
      '<p>Your career is saved on this device only. Removing the game from your Home Screen can erase it, so make a backup first. ' +
      'A backup also moves your career to another phone or iPad.</p>' +
      '<div class="bk-row"><button data-act="export-code">📋 Copy code</button><button data-act="export-file">📤 Save file</button></div>' +
      '<h4>Restore</h4>' +
      '<div class="bk-row"><label class="bk-file">📥 Load backup file<input type="file" data-act="import-file"></label></div>' +
      '<details class="bk-paste" id="bk-paste"><summary>Paste a save code instead</summary>' +
      '<textarea id="bk-code" rows="4" autocapitalize="off" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Paste your save code here"></textarea>' +
      '<button data-act="import-code">Restore from code</button></details>' +
      '</section>' +
      '<p class="fine">On iPhone or iPad: tap Share → <b>Add to Home Screen</b> to play full-screen like an app, even offline. ' +
      'New versions arrive on their own: the time card shows an <b>Update now</b> button when one is online.</p>' +
      '<div class="danger"><h3>Reset career</h3><p>Wipes rank, seniority, tips, purchases and history from this device.</p><button data-act="reset">Reset career…</button></div>' +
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
      ...(stub.floats ? ['🥤 Fountain Floats: ' + stub.floats] : []),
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
    const where = { parlor: 'STARCOURT MALL · LEVEL 1 PARLOR', arcade: 'PALACE ARCADE SNACK KIOSK', atrium: 'STARCOURT FOOD COURT ATRIUM' }[stub.zone] || 'STARCOURT MALL';
    out.push('<div class="center big">⚓ SCOOPS AHOY ⚓</div>', '<div class="center">' + where + '</div>', hr);
    out.push(line('SHIFT #' + stub.number, stub.typeShort), line(date, stub.clock), line(stub.scheduled ? 'SCHEDULED SHIFT' : 'COVER SHIFT', 'SENIORITY +' + stub.credit.toFixed(2)), hr);
    out.push(line('ORDERS SERVED', stub.served));
    if (s.rank >= 4) out.push(line('  SECRET MENU 🍕', stub.secret));
    if (stub.hosted) out.push(line('  SEATED BY YOUR HOST', stub.hosted));
    if (stub.crewBus) out.push(line('  CLEARED BY YOUR BUS BOY', stub.crewBus));
    if (stub.rescued) out.push(line('  LIFEGUARD SAVES', stub.rescued));
    out.push(line('WALKOUTS', stub.walkouts), line('BEST COMBO', stub.bestCombo + 'x'), line('BEST HUSTLE CHAIN', stub.bestChain + ' IN A ROW'), line('GOLD SERVICE TIPS', stub.speedServes), line('CLEANLINESS', stub.clean), hr);
    out.push(line('ORDER TIPS', $(stub.orderTips, true)));
    if (stub.menuBonus) out.push(line('MENU BONUS +' + Math.round(stub.menuPct * 100) + '%', '+' + $(stub.menuBonus, true)));
    out.push(line('TABLE MATCH BONUS', $(stub.matchBonus, true)), line('HUSTLE / TIDY BONUS', $(stub.hustle, true)));
    if (stub.catering) out.push(line('VIP CATERING', $(stub.catering, true)));
    if (stub.soda) out.push(line('FOUNTAIN FLOATS x' + stub.floats, $(stub.soda, true)));
    if (stub.fav) out.push(line('FAVORITE ORDERS x' + stub.favServed, $(stub.fav, true)));
    if (stub.shiftBonus) out.push(line(stub.typeShort + ' x' + stub.shiftMult, '+' + $(stub.shiftBonus, true)));
    if (stub.prestigeBonus) out.push(line('PRESTIGE +' + (stub.prestige * 5) + '%', '+' + $(stub.prestigeBonus, true)));
    if (stub.pinBonus) out.push(line('PIN SETS x' + stub.pinSets + ' +' + Math.round(stub.pinSets * SA.PIN_SET_BONUS * 100) + '%', '+' + $(stub.pinBonus, true)));
    if (stub.stipend) out.push(line('CLOCK-IN STIPEND', '+' + $(stub.stipend, true)));
    if (stub.welcome) out.push(line('WELCOME BACK BONUS', '+' + $(stub.welcome, true)));
    if (stub.goalBonus) out.push(line('DAILY GOALS x' + stub.goalsHit.length, '+' + $(stub.goalBonus, true)));
    if (stub.windfall) out.push(line('VIP LOYALTY WINDFALL', '+' + $(stub.windfall, true)));
    out.push(line('SUPPLY RESTOCK FEE', '-' + $(stub.restock, true)));
    if (stub.trashFee) out.push(line('TRASHED COASTERS x' + stub.trashed, '-' + $(stub.trashFee, true)));
    if (stub.wrongFee) out.push(line('WRONG ORDERS x' + stub.wrong, '-' + $(stub.wrongFee, true)));
    if (stub.spillFee) out.push(line('SPILLED FLOATS x' + stub.spilled, '-' + $(stub.spillFee, true)));
    if (stub.cleanFee) out.push(line('DIRTY TABLE PENALTY', '-' + $(stub.cleanFee, true)));
    if (stub.hostCut) out.push(line('TIP-OUT: HOST x' + stub.hosted, '-' + $(stub.hostCut, true)));
    if (stub.busCut) out.push(line('TIP-OUT: BUS BOY x' + stub.crewBus, '-' + $(stub.busCut, true)));
    out.push('<div class="hr">==================================</div>');
    out.push(line('NET TIPS BANKED', $(stub.net, true), 'total'));
    out.push(line('SHIFT RATING', '★'.repeat(stub.stars) + (stub.criticRave ? ' (CRITIC x2)' : ''), 'stars'));
    out.push(hr, '<div class="center">SHIFT LEADS: STEVE H. · ROBIN B.</div>', '<div class="center">THANK YOU · SEE YOU NEXT SHIFT</div>', '<div class="barcode"></div>');

    let promo = '';
    if (res.promoted.length) {
      promo = res.promoted.map(r => '<div class="promo-card"><div class="pc-title">🎉 PROMOTED! ' + esc(r.title.toUpperCase()) + '</div>' +
        (res.review ? '<div>Performance review passed with ' + '★'.repeat(res.review.stars) + '.</div>' : '') + '<div>Unlocked: ' + r.unlocks.map(u => { const i = SA.unlockInfo(u); return (i.shop ? '🫙 ' : '★ ') + esc(i.text); }).join(' · ') + '</div>' +
        (r.unlocks.some(u => SA.unlockInfo(u).shop) ? '<div class="pc-note">🫙 items are waiting in the Tip Jar Shop.</div><button class="pc-btn" data-act="upgrades">🛠️ See your new upgrades ▸</button>' : '') +
        '</div>').join('');
    }
    if (res.stars) promo += '<div class="promo-card"><div class="pc-title">⭐ PRESTIGE STAR EARNED</div><div>Permanent tip multiplier now +' + (s.prestige * 5) + '%</div></div>';
    if (res.review && !res.review.passed) {
      const w = stub.why || {}, tips = [];
      if (w.sat < 0.85) tips.push('serve at least 85% of your guests (you served ' + Math.floor(w.sat * 100) + '%)');
      if (!(w.clean === 'A' || w.clean === 'B') || w.combo < 5) tips.push('keep tables clean (grade B or better) and hit a 5× combo (you got ' + w.clean + ' and ' + w.combo + '×)');
      const nextNeed = C.reviewInfo() ? C.reviewInfo().need : res.review.need;
      promo += '<div class="review-card"><div class="pc-title">📋 REVIEW: NOT YET</div><div>You earned ' + '★'.repeat(res.review.stars) + ' and needed ' + '★'.repeat(res.review.need) + '.' +
        (tips.length ? ' Next time, ' + tips.join('; ') + '.' : '') + '</div><div class="pc-note">Your next shift is another review' +
        (nextNeed < res.review.need ? ', and your manager lowered the bar to ' + '★'.repeat(nextNeed) : '') + '. No progress is lost.</div></div>';
    }
    if (stub.loyalUps && stub.loyalUps.length) {
      promo += '<div class="loyal-card"><div class="pc-title">🎟️ PUNCH CARD' + (stub.loyalUps.length > 1 ? 'S' : '') + ' LEVELED UP</div>' + stub.loyalUps.map(u => {
        const perks = [];
        for (let lv = u.from + 1; lv <= u.to; lv++) { const pk = C.loyaltyPerk(lv, u.type); if (pk) perks.push(pk); }
        return '<div><b>' + esc(SA.CUSTOMERS[u.type].name) + '</b> reached level ' + u.to + (perks.length ? ': ' + esc(perks.join('; ')) : '') + '</div>';
      }).join('') + (stub.windfall ? '<div class="pc-note">VIP windfall of ' + $(stub.windfall) + ' added to your tips. Their polaroid is on the breakroom corkboard.</div>' : '') + '</div>';
    }
    if (res.uniforms && res.uniforms.length) promo += res.uniforms.map(u => '<div class="uni-card"><div class="pc-title">🧥 NEW IN YOUR LOCKER</div><div><b>' + esc(u.name) + '</b>: ' + esc(u.perkText) + '</div><div class="pc-note">Wear it from the Locker on your staff ID.</div></div>').join('');
    if (res.newRegular) promo += '<div class="reg-card"><div class="pc-title">★ NEW REGULAR</div><div><b>' + esc(res.newRegular.name) + '</b> (' + esc(res.newRegular.job) + ') now knows your name and will drop by on your shifts.</div></div>';
    if (stub.goalsHit && stub.goalsHit.length) promo += '<div class="goal-card"><div class="pc-title">🎯 DAILY GOAL' + (stub.goalsHit.length > 1 ? 'S' : '') + ' DONE</div>' +
      stub.goalsHit.map(g => '<div>✓ ' + esc(g.text) + ' <b>+' + $(g.reward) + '</b></div>').join('') + '</div>';
    const ps = C.promotionStatus();
    show(
      '<div class="screen stub">' +
      '<div class="printer"><div class="slot"></div><div class="receipt" id="receipt">' + out.map((h, i) => '<div class="rl" style="animation-delay:' + (i * 0.07).toFixed(2) + 's">' + h + '</div>').join('') + '</div></div>' +
      '<div class="stub-side">' + promo +
      '<div class="panel promo"><div class="promo-head"><div><small>' + (ps.max ? 'PRESTIGE TRACK' : 'NEXT PROMOTION') + '</small><b>' + esc(ps.max ? 'Admiral of Ahoy' : ps.next.title) + '</b></div>' + medal(ps.max ? 8 : ps.next.id, 'sm' + (ps.max ? '' : ' dim')) + '</div>' +
      (ps.max ? '' :
        '<div class="meter' + (ps.senOk ? ' ok' : '') + '"><div class="meter-top"><span>' + (ps.senOk ? '✓ ' : '') + 'Seniority</span><span>' + C.fmtSen(s.seniority) + ' / ' + ps.next.sen + '</span></div><div class="bar"><div class="fill sen" style="width:' + (ps.senPct * 100).toFixed(1) + '%"></div></div></div>' +
        '<div class="meter' + (ps.tipOk ? ' ok' : '') + '"><div class="meter-top"><span>' + (ps.tipOk ? '✓ ' : '') + 'Career tips</span><span>' + $(s.careerTips) + ' / ' + $(ps.next.tips) + '</span></div><div class="bar"><div class="fill tip" style="width:' + (ps.tipPct * 100).toFixed(1) + '%"></div></div></div>') +
      '<p class="gate">' + esc(ps.msg) + '</p></div>' +
      '<div class="row"><button class="share" data-act="share">📸 Share this shift</button><button class="punch" data-act="hub">Back to Timecard ▸</button></div>' +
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
      if (act === 'jump') { // scroll the Upgrades tab to a card and flash it
        const t = document.getElementById(el.dataset.id);
        if (t) { t.scrollIntoView({ behavior: 'smooth', block: 'center' }); t.classList.remove('flash'); void t.offsetWidth; t.classList.add('flash'); }
        SA.Audio.play('click'); return;
      }
      if (act === 'wear') { if (SA.Career.wear(el.dataset.id)) { SA.Audio.play('buy'); toast('Looking sharp!'); } shop(true); return; }
      if (act === 'buy') {
        const kind = el.dataset.kind;
        if (SA.Career.buy(kind, el.dataset.id)) {
          SA.Audio.play('buy');
          if (kind === 'reno' && handlers.reveal) { handlers.reveal(el.dataset.id); return; }
          toast('Purchased!');
        } else SA.Audio.play('full');
        shop(true); return;
      }
      if (handlers[act]) handlers[act](el);
    });
    r.addEventListener('change', (e) => {
      const el = e.target;
      const act = el.dataset.act;
      if (act && handlers[act]) handlers[act](el);
    });
  }

  SA.UI = { show, hide, hub, quickStart, shop, postcard, career, howto, settings, pause, punchOut, paystub, scorecard, copyText, toast, bind };
})(window.SA);
