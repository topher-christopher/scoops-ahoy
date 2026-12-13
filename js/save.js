// Career persistence, workweek pacing (scheduled vs cover shifts), dual-gate promotions, prestige
(function (SA) {
  'use strict';

  const KEY = 'scoopsAhoy.career.v1';
  const STARTER = ['cone', 'cup', 'butterscotch', 'chocolate', 'strawberry', 'whip', 'cherry'];

  function fresh() {
    return {
      version: 1,
      shiftsWorked: 0,
      seniority: 0,
      careerTips: 0,
      wallet: 0,
      rank: 1,
      prestige: 0,
      licenses: {},
      gear: {},
      decor: {},
      day: { date: '', count: 0 },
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

  let s = load();

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const data = JSON.parse(raw);
        const base = fresh();
        const merged = Object.assign(base, data);
        merged.settings = Object.assign(fresh().settings, data.settings || {});
        merged.day = Object.assign({ date: '', count: 0 }, data.day || {});
        return merged;
      }
    } catch (e) { /* corrupted save: start fresh */ }
    return fresh();
  }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* storage full or blocked */ }
  }

  function reset() { s = fresh(); save(); }

  function rankInfo(r) { return SA.RANKS[(r || s.rank) - 1]; }
  function nextRank() { return s.rank < SA.RANKS.length ? SA.RANKS[s.rank] : null; }

  function owns(id) {
    const def = SA.ING[id];
    if (!def) return false;
    if (def.cat === 'pizzasauce') return s.rank >= 4;
    if (STARTER.indexOf(id) >= 0) return true;
    return !!(def.license && s.licenses[def.license]);
  }

  function ownedList(cat) { return SA.ORDER[cat].filter(owns); }

  function shiftsToday() {
    return s.day.date === todayStr() ? s.day.count : 0;
  }

  function isScheduled() { return shiftsToday() < 2; }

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
    let msg;
    if (senOk && tipOk) msg = 'Both gates met! Promotion lands at your next clock-out.';
    else if (tipOk) msg = 'Tip Quota Met! Complete ' + shiftsLeft + ' more shift' + (shiftsLeft === 1 ? '' : 's') + ' for Seniority.';
    else if (senOk) msg = 'Seniority Met! Bank ' + SA.fmtMoney(tipsLeft) + ' more in Tips to promote.';
    else msg = shiftsLeft + ' more shifts and ' + SA.fmtMoney(tipsLeft) + ' in tips to ' + nr.title + '.';
    const senBase = cur.sen, tipBase = cur.tips;
    return {
      max: false, next: nr, senOk, tipOk, shiftsLeft, tipsLeft, msg,
      senPct: SA.clamp((s.seniority - senBase) / Math.max(1, nr.sen - senBase), 0, 1),
      tipPct: SA.clamp((s.careerTips - tipBase) / Math.max(1, nr.tips - tipBase), 0, 1),
      senNeed: nr.sen, tipNeed: nr.tips,
    };
  }

  function checkPromotions() {
    const promoted = [];
    let nr = nextRank();
    while (nr && s.seniority >= nr.sen && s.careerTips >= nr.tips) {
      s.rank = nr.id;
      promoted.push(nr);
      nr = nextRank();
    }
    let stars = 0;
    if (s.rank >= 8) {
      const earned = Math.max(0, Math.floor((s.seniority - 250) / 25));
      if (earned > s.prestige) { stars = earned - s.prestige; s.prestige = earned; }
    }
    return { promoted, stars };
  }

  // Apply a finished shift's paystub to the career and persist it.
  function commitShift(stub) {
    const today = todayStr();
    if (s.day.date !== today) s.day = { date: today, count: 0 };
    s.day.count += 1;
    s.shiftsWorked += 1;
    s.seniority = Math.round((s.seniority + stub.credit) * 100) / 100;
    s.careerTips += stub.net;
    s.wallet += stub.net;
    s.bestCombo = Math.max(s.bestCombo, stub.bestCombo);
    s.totalServed += stub.served;
    s.totalSecret += stub.secret;
    s.bestNet = Math.max(s.bestNet, stub.net);
    s.history.unshift({
      n: stub.number, type: stub.typeShort, net: stub.net, stars: stub.stars,
      date: today, sched: stub.scheduled,
    });
    if (s.history.length > 8) s.history.length = 8;
    const res = checkPromotions();
    save();
    return res;
  }

  function buy(kind, id) {
    let item, cost;
    if (kind === 'license') {
      item = SA.LICENSES.find(l => l.id === id);
      if (!item || s.licenses[id] || s.rank < item.rank) return false;
      cost = item.cost;
    } else if (kind === 'gear') {
      item = SA.GEAR.find(g => g.id === id);
      if (!item || s.gear[id] || s.rank < SA.GEAR_TIER_RANK[item.tier]) return false;
      cost = item.cost;
    } else if (kind === 'decor') {
      item = SA.DECOR.find(d => d.id === id);
      if (!item || s.decor[id]) return false;
      cost = item.cost;
    } else return false;
    if (s.wallet < cost) return false;
    s.wallet -= cost;
    if (kind === 'license') s.licenses[id] = true;
    else if (kind === 'gear') s.gear[id] = true;
    else s.decor[id] = true;
    save();
    return true;
  }

  SA.Career = {
    get s() { return s; },
    save, reset, load: () => { s = load(); },
    rankInfo, nextRank, owns, ownedList,
    isScheduled, shiftsToday, nextShiftNumber, nextShiftType,
    prestigeMult, promotionStatus, checkPromotions, commitShift, buy, fmtSen, todayStr,
  };
})(window.SA);
