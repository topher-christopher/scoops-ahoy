// Career persistence and the daily rhythm: scheduled shifts that save up, regulars, daily goals,
// weekday themes, promotion gates + performance reviews, prestige, shop purchases.
(function (SA) {
  'use strict';

  const KEY = 'scoopsAhoy.career.v1';
  const ARCADE_REFUND = 4000;
  const STARTER = ['cone', 'cup', 'vanilla', 'chocolate', 'strawberry', 'whip', 'cherry'];

  function fresh() {
    return {
      version: 4,
      shiftsWorked: 0,
      seniority: 0,
      careerTips: 0,
      wallet: 0,
      rank: 1,
      prestige: 0,
      licenses: {},
      gear: {},
      decor: {},
      uniforms: { classic: true },
      uniform: 'classic',
      pins: {},
      reno: {},                             // parlor renovation chapters bought
      loyal: {},                            // loyalty punch cards: parties served per crowd type
      floats: 0,                            // fountain floats handed out (career)
      cleanShifts: 0,                       // shifts finished with zero walkouts (career)
      zone: 'parlor',                       // clock-in location
      notices: [],                          // one-time notes for the time card
      newItems: {},                         // menu items still wearing their NEW sticker: shifts left
      upSeen: 1,                            // the rank at which you last opened the Upgrades tab
      day: { date: '', count: 0 },          // shifts played on the last day you played
      sched: { date: '', left: SA.SCHED_PER_DAY }, // scheduled shifts available (they save up)
      lastPlayed: '',
      regs: { level: 0, last: '' },         // how many regulars know you
      daily: null,                          // today's goals + special flavour
      reviewFails: 0,
      riftMode: false,
      bestCombo: 0,
      totalServed: 0,
      totalSecret: 0,
      bestNet: 0,
      history: [],
      hints: {},
      settings: { music: true, sfx: true, haptics: true },
      seenHowTo: false,
    };
  }

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function todayStr() {
    const d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  // whole calendar days from a to b ('YYYY-MM-DD'), 0 if either is missing
  function daysBetween(a, b) {
    if (!a || !b) return 0;
    const u = x => { const p = x.split('-').map(Number); return Date.UTC(p[0], p[1] - 1, p[2]) / 86400000; };
    return Math.round(u(b) - u(a));
  }
  // small seeded RNG so a day's goals and special are the same all day
  function seeded(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    let a = h >>> 0;
    return function () { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  let s = load();

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) return upgrade(JSON.parse(raw));
    } catch (e) { /* corrupted save: start fresh */ }
    return fresh();
  }

  // Fill in anything an older save is missing and apply one-time migrations.
  function upgrade(data) {
    const merged = Object.assign(fresh(), data);
    merged.settings = Object.assign(fresh().settings, data.settings || {});
    merged.day = Object.assign({ date: '', count: 0 }, data.day || {});
    merged.uniforms = Object.assign({ classic: true }, data.uniforms || {});
    // saves from before scheduled shifts could save up
    if (!data.sched) {
      const t = todayStr();
      merged.sched = { date: t, left: merged.day.date === t ? Math.max(0, SA.SCHED_PER_DAY - merged.day.count) : SA.SCHED_PER_DAY };
    }
    if (!data.lastPlayed) merged.lastPlayed = merged.day.date || '';
    if (!data.uniform && merged.rank >= 7) merged.uniform = 'gold';
    merged.reno = Object.assign({}, data.reno || {});
    merged.loyal = Object.assign({}, data.loyal || {});
    merged.notices = Array.isArray(data.notices) ? data.notices.slice() : [];
    // v3: the Mini Arcade Cabinet decor became Renovation Chapter 5, so refund it
    if (merged.decor && merged.decor.arcade) {
      merged.decor = Object.assign({}, merged.decor); delete merged.decor.arcade;
      merged.wallet += ARCADE_REFUND;
      merged.notices.push('Your Mini Arcade Cabinet went back to the supplier for a full ' + SA.fmtMoney(ARCADE_REFUND) +
        ' refund. The new Palace Arcade cabinet is Renovation Chapter 5 in the Tip Jar Shop.');
    }
    merged.newItems = Object.assign({}, data.newItems || {});
    if (!data.upSeen) merged.upSeen = 1;
    // v4: Classic Vanilla replaced USS Butterscotch as a starter flavor, and Butterscotch became a
    // menu license at Cone Specialist. Careers that are already there keep it on the house.
    if (!(data.version >= 4)) {
      merged.licenses = Object.assign({}, merged.licenses);
      const keep = merged.rank >= 3;
      if (keep) merged.licenses.lic_butterscotch = true;
      if (merged.shiftsWorked > 0) {
        merged.newItems.vanilla = SA.NEW_ITEM_SHIFTS;
        merged.notices.push(keep
          ? 'Classic Vanilla joined the starter flavors. USS Butterscotch is now a menu license, and you keep yours on the house.'
          : 'Classic Vanilla replaced USS Butterscotch as a starter flavor. Butterscotch is now a menu license you can buy at Cone Specialist.');
      }
      const d = merged.daily;
      if (d && !keep) { // today's special and goals can't ask for a flavor you no longer carry
        if (d.special === 'butterscotch') d.special = 'vanilla';
        (d.goals || []).forEach(g => { if (g.p === 'butterscotch') g.p = 'vanilla'; });
      }
    }
    merged.version = 4;
    return merged;
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage full or blocked */ }
  }

  function reset() { s = fresh(); save(); }

  // ---------------------------------------------------------------------------
  // Backups: the whole career as a file or a copy-and-paste code, so it can move to a new device
  // or survive removing the home-screen app (which can erase that app's storage on iPhone/iPad).
  const CODE_TAG = 'SCOOPS-AHOY-SAVE:';
  function backup() {
    save();
    return { app: 'scoops-ahoy', game: SA.VERSION, saved: new Date().toISOString(), career: JSON.parse(JSON.stringify(s)) };
  }
  function b64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function unb64(str) {
    const bin = atob(str);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function backupCode() { return CODE_TAG + b64(JSON.stringify(backup())); }
  function backupFile() { return JSON.stringify(backup(), null, 1); }
  // Read a backup file's text or a pasted code. Returns { career, game, saved } or throws an Error
  // with a message fit to show the player.
  function readBackup(text) {
    const bad = new Error("That doesn't look like a Scoops Ahoy save.");
    let raw = String(text || '').trim();
    if (!raw) throw new Error('Nothing to restore: paste a save code or pick a backup file.');
    let data;
    try {
      if (raw[0] === '{') data = JSON.parse(raw);
      else {
        const at = raw.indexOf(CODE_TAG);
        if (at >= 0) raw = raw.slice(at + CODE_TAG.length);
        data = JSON.parse(unb64(raw.replace(/[^A-Za-z0-9+/=]/g, '')));
      }
    } catch (e) { throw bad; }
    const career = data && data.career ? data.career : data;
    if (!career || typeof career !== 'object' || Array.isArray(career)) throw bad;
    const num = (v) => typeof v === 'number' && isFinite(v);
    if (!num(career.rank) || career.rank < 1 || career.rank > SA.RANKS.length || !num(career.wallet) || !num(career.shiftsWorked)) throw bad;
    if (num(career.version) && career.version > fresh().version) {
      throw new Error('That save is from a newer version of the game. Update this copy first, then restore it.');
    }
    return { career: upgrade(career), game: data.game || '', saved: data.saved || '' };
  }
  function restore(b) { s = b.career; save(); } // b from readBackup (already upgraded)

  function rankInfo(r) { return SA.RANKS[(r || s.rank) - 1]; }
  function nextRank() { return s.rank < SA.RANKS.length ? SA.RANKS[s.rank] : null; }

  function owns(id) {
    const def = SA.ING[id];
    if (!def) return false;
    if (def.cat === 'pizzasauce') return s.rank >= 4;
    if (def.cat === 'soda') return s.rank >= def.rank;
    if (STARTER.indexOf(id) >= 0) return true;
    return !!(def.license && s.licenses[def.license]);
  }

  function ownedList(cat) { return SA.ORDER[cat].filter(owns); }

  // ---------------------------------------------------------------------------
  // Day rollover: scheduled shifts save up; new daily goals and special each day.
  function refresh() {
    const t = todayStr();
    if (s.sched.date !== t) {
      const d = s.sched.date ? Math.max(1, daysBetween(s.sched.date, t)) : 0;
      s.sched = { date: t, left: Math.min(SA.SCHED_CAP, s.sched.left + SA.SCHED_PER_DAY * d) };
    }
    if (!s.daily || s.daily.date !== t) s.daily = makeDaily(t);
  }

  // Targets are set so an average player needs about a day's two shifts. Tuned from test-bot shifts
  // (the bot plays near-perfectly, so its single-shift totals sit just above these numbers).
  function goalTarget(kind, rank, p, special) {
    switch (kind) {
      case 'served': return 18 + 3 * rank;
      case 'vessel': return p === 'boat' ? 5 + Math.floor(rank / 2) : 11 + rank;
      case 'flavor': return p === special ? 20 + 3 * rank : 8 + rank;
      case 'topping': return Math.round(28 / Math.max(1, ownedList('topping').length)) + rank;
      case 'sauce': return 9 + rank;
      case 'match': return 18 + rank;
      case 'gold': return 4 + 2 * rank;
      case 'pizza': return 6;
      case 'float': return 5 + rank;
      case 'combo': return rank <= 2 ? 8 : rank <= 5 ? 12 : 15;
      case 'chain': return rank <= 4 ? 3 : 4;
      default: return 1;
    }
  }

  function makeDaily(date) {
    const rnd = seeded('scoops|' + date);
    const pick = arr => arr[Math.floor(rnd() * arr.length)];
    const flavors = ownedList('scoop');
    const special = pick(flavors);
    const pool = [
      ['served'], ['vessel', pick(ownedList('vessel'))], ['flavor', rnd() < 0.5 ? special : pick(flavors)],
      ['topping', pick(ownedList('topping'))], ['match'], ['gold'], ['combo'], ['chain'], ['perfect'],
    ];
    if (ownedList('sauce').length) pool.push(['sauce']);
    if (s.rank >= 4) pool.push(['pizza']);
    if (s.rank >= SA.FOUNTAIN.rank) pool.push(['float']);
    const goals = [];
    const used = {};
    // the special-flavour goal shows up most days; the other two are random
    if (rnd() < 0.6) { goals.push(['flavor', special]); used.flavor = true; }
    while (goals.length < 3) {
      const g = pick(pool);
      if (used[g[0]]) continue;
      used[g[0]] = true; goals.push(g);
    }
    const reward = SA.GOAL_REWARD[s.rank - 1];
    return {
      date, special,
      goals: goals.map(g => ({ kind: g[0], p: g[1] || null, t: goalTarget(g[0], s.rank, g[1], special), prog: 0, done: false, reward })),
    };
  }
  function goalText(g) { return SA.GOAL_KINDS[g.kind].text(g.t, g.p); }

  function daily() { refresh(); return s.daily; }
  function theme(date) {
    const d = date ? new Date(date + 'T12:00:00') : new Date();
    return SA.WEEKDAYS[d.getDay()];
  }

  function schedLeft() { refresh(); return s.sched.left; }
  function isScheduled() { return schedLeft() > 0; }
  function shiftsToday() { return s.day.date === todayStr() ? s.day.count : 0; }

  // days since you last punched out (0 = today)
  function daysAway() { return s.lastPlayed ? daysBetween(s.lastPlayed, todayStr()) : 0; }
  function welcomeBack() { return s.shiftsWorked > 0 && daysAway() >= 3; } // missed 2+ whole days

  // Regulars: +1 for each day you play after playing the day before; a break only fades them slowly.
  function regularsLevel() {
    const r = s.regs, t = todayStr();
    if (r.last === t) return r.level;
    if (!r.last) return 1;
    const missed = Math.max(0, daysBetween(r.last, t) - 1);
    return Math.min(SA.REGULARS_MAX, Math.max(0, r.level - Math.ceil(missed / 2)) + 1);
  }
  function knownRegulars() { return SA.REGULARS.slice(0, regularsLevel()); }

  function nextShiftNumber() { return s.shiftsWorked + 1; }

  function nextShiftType() {
    const n = nextShiftNumber();
    if (s.riftMode && s.rank >= 6) return 'rift';
    if (s.rank >= 5 && n % 7 === 0) return 'weekend';
    if (n % 4 === 0) return 'closing';
    return 'standard';
  }

  function prestigeMult() { return 1 + 0.05 * s.prestige; }

  function fmtSen(v) { return (Math.round(v * 100) / 100).toString(); }

  // ---------------------------------------------------------------------------
  // Promotions: meet both gates (seniority + career tips), then pass a performance review shift.
  function reviewInfo() {
    const nr = nextRank();
    if (!nr || s.seniority < nr.sen || s.careerTips < nr.tips) return null;
    const base = nr.id === 2 ? 2 : 3;
    const need = Math.max(2, base - (s.reviewFails >= 3 ? 1 : 0));
    return { rank: nr.id, title: nr.title, need, fails: s.reviewFails };
  }

  function promotionStatus() {
    const nr = nextRank();
    if (!nr) {
      const nextStarAt = 250 + 25 * (s.prestige + 1);
      return {
        max: true,
        msg: 'Admiral of Ahoy. Next Prestige Star at ' + nextStarAt + ' seniority (' + Math.max(0, Math.ceil(nextStarAt - s.seniority)) + ' to go).',
        senPct: Math.min(1, (s.seniority - (nextStarAt - 25)) / 25), tipPct: 1,
        senNeed: nextStarAt, tipNeed: 0,
      };
    }
    const cur = rankInfo();
    const senOk = s.seniority >= nr.sen;
    const tipOk = s.careerTips >= nr.tips;
    const shiftsLeft = Math.max(0, Math.ceil(nr.sen - s.seniority));
    const tipsLeft = Math.max(0, nr.tips - s.careerTips);
    const review = reviewInfo();
    let msg;
    if (review) msg = 'Both gates met! Your next shift is a Performance Review: earn ' + '★'.repeat(review.need) + ' to become ' + nr.title + '.';
    else if (tipOk) msg = 'Tip quota met! ' + shiftsLeft + ' more shift' + (shiftsLeft === 1 ? '' : 's') + ' of seniority, then a performance review.';
    else if (senOk) msg = 'Seniority met! Bank ' + SA.fmtMoney(tipsLeft) + ' more in tips, then a performance review.';
    else msg = shiftsLeft + ' more shifts and ' + SA.fmtMoney(tipsLeft) + ' in tips, then a performance review.';
    const senBase = cur.sen, tipBase = cur.tips;
    return {
      max: false, next: nr, senOk, tipOk, shiftsLeft, tipsLeft, msg, review,
      senPct: SA.clamp((s.seniority - senBase) / Math.max(1, nr.sen - senBase), 0, 1),
      tipPct: SA.clamp((s.careerTips - tipBase) / Math.max(1, nr.tips - tipBase), 0, 1),
      senNeed: nr.sen, tipNeed: nr.tips,
    };
  }

  function setRank(r) {
    s.rank = r;
    if (r >= 7) { s.uniforms.gold = true; s.uniform = 'gold'; }
  }

  // Prestige stars at Admiral (promotions themselves happen through reviews in commitShift).
  function checkPromotions() {
    let stars = 0;
    if (s.rank >= 8) {
      const earned = Math.max(0, Math.floor((s.seniority - 250) / 25));
      if (earned > s.prestige) { stars = earned - s.prestige; s.prestige = earned; }
    }
    return { promoted: [], stars };
  }

  // Apply a finished shift's paystub to the career and persist it.
  function commitShift(stub) {
    refresh();
    const today = todayStr();
    const res = { promoted: [], stars: 0, review: null, newRegular: null, goals: [], uniforms: [] };
    const earnedBefore = earnedUniforms();

    // scheduled shifts, days, regulars
    if (stub.scheduled) s.sched.left = Math.max(0, s.sched.left - 1);
    if (s.day.date !== today) s.day = { date: today, count: 0 };
    s.day.count += 1;
    if (s.regs.last !== today) {
      const lvl = regularsLevel();
      if (lvl > s.regs.level) res.newRegular = SA.REGULARS[lvl - 1];
      s.regs = { level: lvl, last: today };
    }
    s.lastPlayed = today;

    // daily goals (the paystub already paid any bonus)
    if (stub.goals && s.daily && s.daily.date === stub.goalsDate) {
      stub.goals.forEach((v, i) => {
        const g = s.daily.goals[i];
        if (!g) return;
        g.prog = SA.GOAL_KINDS[g.kind].max ? Math.max(g.prog, v) : g.prog + v;
        if (!g.done && g.prog >= g.t) { g.done = true; res.goals.push(g); }
      });
    }

    s.shiftsWorked += 1;
    s.seniority = Math.round((s.seniority + stub.credit) * 100) / 100;
    s.careerTips += stub.net;
    s.wallet += stub.net;
    s.bestCombo = Math.max(s.bestCombo, stub.bestCombo);
    s.totalServed += stub.served;
    s.totalSecret += stub.secret;
    s.bestNet = Math.max(s.bestNet, stub.net);
    s.floats = (s.floats || 0) + (stub.floats || 0);
    if (stub.walkouts === 0 && stub.served > 0) s.cleanShifts = (s.cleanShifts || 0) + 1;
    // new menu items lose their NEW sticker after a few shifts
    for (const k in s.newItems) { s.newItems[k] -= 1; if (s.newItems[k] <= 0) delete s.newItems[k]; }
    // loyalty punch cards (the paystub already paid any VIP windfall)
    if (stub.loyal) for (const t in stub.loyal) s.loyal[t] = (s.loyal[t] || 0) + stub.loyal[t];

    // performance review
    if (stub.review) {
      const passed = stub.stars >= stub.review.need;
      res.review = Object.assign({ passed, stars: stub.stars }, stub.review);
      if (passed) {
        setRank(stub.review.rank);
        res.promoted.push(SA.RANKS[stub.review.rank - 1]);
        s.reviewFails = 0;
      } else s.reviewFails += 1;
    }

    s.history.unshift({
      n: stub.number, type: stub.typeShort, net: stub.net, stars: stub.stars,
      date: today, sched: stub.scheduled, review: res.review ? (res.review.passed ? 'pass' : 'fail') : undefined,
    });
    if (s.history.length > 8) s.history.length = 8;
    res.stars = checkPromotions().stars;
    res.uniforms = earnedUniforms().filter(id => earnedBefore.indexOf(id) < 0).map(id => uniformDef(id));
    save();
    return res;
  }

  // ---------------------------------------------------------------------------
  // Clock-in locations
  function zoneDef(id) {
    const z = SA.ZONES.find(v => v.id === (id || s.zone)) || SA.ZONES[0];
    return s.rank >= z.rank ? z : SA.ZONES[0];
  }
  function setZone(id) {
    const z = SA.ZONES.find(v => v.id === id);
    if (!z || s.rank < z.rank) return false;
    s.zone = id; save(); return true;
  }
  // the location the next shift runs in (After-Hours Rift shifts are always in the parlor)
  function shiftZone() { return nextShiftType() === 'rift' ? SA.ZONES[0] : zoneDef(); }
  // Everything the parlor background needs to know. Decor and renovations dress the main parlor;
  // the satellite locations have their own look (booth upholstery and the host podium travel along).
  function look(zoneId) {
    const z = zoneId || shiftZone().id, parlor = z === 'parlor';
    return {
      zone: z, decor: parlor ? s.decor : {},
      reno: parlor ? s.reno : { vinyl: !!s.reno.vinyl, velvet: !!s.reno.velvet },
      fountain: s.rank >= SA.FOUNTAIN.rank, malt: s.rank >= SA.ING.malt.rank, carb: !!s.gear.carbonator, spouts: !!s.gear.spouts,
      rope: !!s.gear.rope, samples: !!s.gear.samples, captain: !!s.decor.captain,
      vip: parlor && s.reno.lights ? vipTypes() : [],
      // the Ocean of Flavors board lists the flavors you carry and today's special
      menu: parlor && s.decor.flavors ? { flavors: ownedList('scoop'), special: daily().special } : null,
    };
  }

  // Pin board: a set counts once all its pins are in your locker
  function pinSetsDone() { return SA.PINS.filter(st => st.pins.every(p => s.pins[p.id])).length; }
  function pinBonus() { return pinSetsDone() * SA.PIN_SET_BONUS; }

  // ---------------------------------------------------------------------------
  // Loyalty punch cards (one per crowd type)
  function loyaltyLevel(type, punches) {
    const L = SA.LOYALTY, size = L.size[type] || 300;
    const n = punches == null ? (s.loyal[type] || 0) : punches;
    let lv = 1;
    for (let i = 1; i < L.curve.length; i++) if (n >= Math.ceil(L.curve[i] * size)) lv = i + 1;
    return lv;
  }
  function loyaltyInfo(type) {
    const L = SA.LOYALTY, size = L.size[type] || 300;
    const n = s.loyal[type] || 0, lv = loyaltyLevel(type);
    const at = lv >= 10 ? size : Math.ceil(L.curve[lv] * size), from = Math.ceil(L.curve[lv - 1] * size);
    return { type, lv, punches: n, next: lv >= 10 ? null : at, pct: lv >= 10 ? 1 : SA.clamp((n - from) / Math.max(1, at - from), 0, 1) };
  }
  // what each level gives, for the punch card and the paystub
  function loyaltyPerk(lv, type) {
    const L = SA.LOYALTY;
    if (lv === L.heartLv) return '+1 patience heart';
    if (lv === L.tipLv) return '+' + Math.round(L.tipBoost * 100) + '% base tips';
    if (lv === L.favLv) return 'Signature order: ' + L.fav[type].name + ' (+$' + L.favBonus + ')';
    if (lv === L.vipLv) return 'VIP Regular: ' + SA.fmtMoney(L.windfall) + ' windfall + a polaroid on the wall';
    return null;
  }
  // a crowd's signature order can only show up once every ingredient in it is on your menu
  function favReady(type) {
    const f = SA.LOYALTY.fav[type];
    if (!f) return false;
    const r = f.r;
    if (r.kind === 'drink') return owns(r.soda) && owns(r.scoop);
    if (r.kind === 'pizza') return owns(r.sauce) && r.toppings.every(owns);
    return owns(r.vessel) && r.scoops.every(owns) && (!r.sauce || owns(r.sauce)) && r.toppings.every(owns);
  }
  function vipTypes() { return Object.keys(SA.CUSTOMERS).filter(t => loyaltyLevel(t) >= SA.LOYALTY.vipLv); }

  // ---------------------------------------------------------------------------
  // Shop
  function uniformDef(id) { return SA.UNIFORMS.find(u => u.id === (id || s.uniform)) || SA.UNIFORMS[0]; }
  // Locker Room milestone progress: { have, need, done, text }
  function earnInfo(u) {
    if (!u.earn) return null;
    const k = Object.keys(u.earn)[0], need = u.earn[k], E = SA.UNIFORM_EARN[k];
    const have = E.have(s);
    return { kind: k, have, need, done: have >= need, text: E.text(need) };
  }
  function ownsUniform(id) {
    const u = uniformDef(id);
    if (u.earn) return earnInfo(u).done;
    return u.cost === 0 || !!s.uniforms[id];
  }
  function earnedUniforms() { return SA.UNIFORMS.filter(u => u.earn && earnInfo(u).done).map(u => u.id); }
  function wear(id) {
    if (!ownsUniform(id)) return false;
    s.uniform = id; save(); return true;
  }
  // the perk of the uniform you're wearing (an empty object for cosmetic uniforms)
  function uniformPerk() { const u = uniformDef(); return ownsUniform(u.id) ? (u.perk || {}) : {}; }

  function renoState(id) {
    const r = SA.RENOS.find(x => x.id === id);
    if (!r) return null;
    if (s.reno[id]) return 'owned';
    if (r.needs && !s.reno[r.needs]) return 'needs';
    if (s.rank < r.rank) return 'rank';
    return 'open';
  }
  // Upgrades: lines of levels bought in order (SA.UPGRADES)
  function hasExtraFlavor() { return ownedList('scoop').some(f => !!SA.ING[f].license); }
  // 'owned' | 'needs' (the level before it first) | 'rank' | 'flavor' (needs a licensed flavor) | 'open'
  function upgradeState(id) {
    const lv = SA.UPGRADE_LEVELS[id];
    if (!lv) return null;
    if (s.gear[id]) return 'owned';
    const u = SA.UPGRADES.find(x => x.id === lv.line);
    if (lv.lv > 1 && !s.gear[u.levels[lv.lv - 2].id]) return 'needs';
    if (s.rank < lv.rank) return 'rank';
    if (lv.needsFlavor && !hasExtraFlavor()) return 'flavor';
    return 'open';
  }
  // a line's progress: { u, level, max, next (the next level to buy, or null), state }
  function lineInfo(lineId) {
    const u = SA.UPGRADES.find(x => x.id === lineId);
    const level = SA.lineLevel(lineId, s.gear);
    const next = u.levels[level] || null;
    return { u, level, max: u.levels.length, next, state: next ? upgradeState(next.id) : 'max' };
  }
  function licenseOpen(l) { return !s.licenses[l.id] && s.rank >= l.rank; }
  // what you could buy right now in the Upgrades tab: open next levels and menu licenses you can afford
  function affordable() {
    const out = [];
    for (const u of SA.UPGRADES) {
      const li = lineInfo(u.id);
      if (li.next && li.state === 'open' && s.wallet >= li.next.cost) out.push({ kind: 'upgrade', id: li.next.id, line: u.id, name: u.name + (li.max > 1 ? ' Lv ' + (li.level + 1) : ''), cost: li.next.cost });
    }
    for (const l of SA.LICENSES) if (licenseOpen(l) && s.wallet >= l.cost) out.push({ kind: 'license', id: l.id, name: l.name, cost: l.cost });
    return out;
  }
  // the upgrade the hub suggests after a promotion: the first open one in SA.UPGRADE_PICKS
  function suggestedUpgrade() {
    for (const id of SA.UPGRADE_PICKS) {
      const li = lineInfo(id);
      if (li.next && li.state === 'open') return li;
    }
    return null;
  }
  // new upgrades or menu items opened by a promotion you haven't looked at yet
  function upgradesWaiting() {
    if (s.rank <= (s.upSeen || 1)) return false;
    return SA.UPGRADES.some(u => u.levels.some(lv => lv.rank > (s.upSeen || 1) && lv.rank <= s.rank && !s.gear[lv.id])) ||
      SA.LICENSES.some(l => l.rank > (s.upSeen || 1) && l.rank <= s.rank && !s.licenses[l.id]);
  }
  function seeUpgrades() { if ((s.upSeen || 1) < s.rank) { s.upSeen = s.rank; save(); } }
  // Menu Bonus: every licensed menu item adds a little to every order tip
  function menuBonus() { return SA.LICENSES.reduce((a, l) => a + (s.licenses[l.id] ? (l.menu || 0) : 0), 0) / 100; }
  function isNewItem(id) { return (s.newItems && s.newItems[id] > 0) || false; }

  function buy(kind, id) {
    let item, cost;
    if (kind === 'license') {
      item = SA.LICENSES.find(l => l.id === id);
      if (!item || s.licenses[id] || s.rank < item.rank) return false;
      cost = item.cost;
    } else if (kind === 'upgrade') {
      item = SA.UPGRADE_LEVELS[id];
      if (!item || upgradeState(id) !== 'open') return false;
      cost = item.cost;
    } else if (kind === 'decor') {
      item = SA.DECOR.find(d => d.id === id);
      if (!item || s.decor[id] || s.rank < (item.rank || 1)) return false;
      cost = item.cost;
    } else if (kind === 'reno') {
      item = SA.RENOS.find(r => r.id === id);
      if (!item || renoState(id) !== 'open') return false;
      cost = item.cost;
    } else if (kind === 'uniform') {
      item = SA.UNIFORMS.find(u => u.id === id);
      if (!item || item.earn || ownsUniform(id) || s.rank < item.rank) return false;
      cost = item.cost;
    } else if (kind === 'pin') {
      item = SA.PIN_LIST.find(p => p.id === id);
      if (!item || s.pins[id] || s.rank < item.rank) return false;
      cost = item.cost;
    } else return false;
    if (s.wallet < cost) return false;
    s.wallet -= cost;
    if (kind === 'license') {
      s.licenses[id] = true;
      item.items.forEach(it => { s.newItems[it] = SA.NEW_ITEM_SHIFTS; }); // NEW sticker for its first shifts
    } else if (kind === 'upgrade') s.gear[id] = true;
    else if (kind === 'reno') s.reno[id] = true;
    else if (kind === 'decor') s.decor[id] = true;
    else if (kind === 'uniform') { s.uniforms[id] = true; s.uniform = id; }
    else s.pins[id] = true;
    save();
    return true;
  }

  SA.Career = {
    get s() { return s; },
    save, reset, load: () => { s = load(); }, backupCode, backupFile, readBackup, restore,
    rankInfo, nextRank, owns, ownedList, setRank,
    refresh, daily, goalText, theme, schedLeft, isScheduled, shiftsToday, daysAway, welcomeBack,
    regularsLevel, knownRegulars, nextShiftNumber, nextShiftType,
    prestigeMult, reviewInfo, promotionStatus, checkPromotions, commitShift,
    uniformDef, ownsUniform, wear, buy, fmtSen, todayStr, daysBetween,
    zoneDef, setZone, shiftZone, look, loyaltyLevel, loyaltyInfo, loyaltyPerk, favReady, vipTypes,
    earnInfo, earnedUniforms, uniformPerk, renoState, pinSetsDone, pinBonus,
    upgradeState, lineInfo, affordable, suggestedUpgrade, upgradesWaiting, seeUpgrades, menuBonus, isNewItem, hasExtraFlavor, licenseOpen,
  };
})(window.SA);
