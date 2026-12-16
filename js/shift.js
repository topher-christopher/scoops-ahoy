// A single workday shift: phases, spawning, front-of-house floor rhythm, tickets, scoring
(function (SA) {
  'use strict';

  const SKINS = [['#f5d0b0', '#e3b896'], ['#e8b48a', '#d39d72'], ['#c68a5e', '#ad744b'], ['#8d5a3b', '#774a2f'], ['#5e3a24', '#4d2f1c'], ['#ffe0c4', '#efc9a8']];
  const HAIRS = ['#2b1d12', '#5a3a1e', '#c98d3a', '#e8d27a', '#111111', '#8b2c1c', '#d9d9d9'];
  const PANTS = ['#3a4a6b', '#2b2d42', '#6c757d', '#1d3557', '#5c4033'];

  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  class Shift {
    constructor(opts) {
      opts = opts || {};
      const C = SA.Career, s = C.s;
      this._id = 1;
      this.number = C.nextShiftNumber();
      this.typeId = C.nextShiftType();
      this.type = SA.SHIFT_TYPES[this.typeId];
      this.len = opts.fast ? 60 : this.type.len;
      this.scheduled = C.isScheduled();
      this.rank = s.rank;
      this.gear = s.gear;
      this.t = 0;
      this.phaseIdx = 0;
      this.lastCall = false; this.lastCallT = 0;
      this.done = false; this.doneT = 0;
      this.rift = this.typeId === 'rift';
      this.diff = SA.clamp((this.number - 1) / 120, 0, 1);
      // where you clocked in (After-Hours Rift shifts are always in the main parlor)
      this.zone = this.rift ? SA.ZONES[0] : C.zoneDef();
      this.reno = Object.assign({}, s.reno);
      this.decor = Object.assign({}, s.decor); // decor perks (Ocean of Flavors board, Floats & Shakes signs)
      const zb = this.zone.booths || {}, zc = this.zone.colors || {};
      const uph = this.reno.velvet ? 2 : this.reno.vinyl ? 1 : 0;
      const dress = b => Object.assign({}, b, zb[b.id] || {}, zc[b.id] ? { color: zc[b.id] } : {}, { uph: b.kind === 'stool' ? 0 : uph });
      this.booths = SA.BOOTHS.filter(b => s.rank >= b.rank).map(b => Object.assign(dress(b), { party: null, dirty: false, dirtyT: 0, served: null }));
      this.locked = SA.BOOTHS.filter(b => s.rank < b.rank).map(dress);
      this.queue = [];
      this.parties = [];
      this.tickets = [];
      this.railMax = s.gear.rail ? 4 : 3;
      this.pass = [];
      // the uniform you clocked in wearing, and its Locker Room perk
      this.uniform = s.uniform;
      this.perk = C.uniformPerk();
      const hands = 2 + (s.gear.tray ? 1 : 0) + (this.perk.hands || 0) + (this.rift ? 2 : 0); // Rift: telekinetic trays
      const home = SA.LAYOUT.serverHome;
      this.server = { x: home.x, y: home.y, tasks: [], current: null, actT: 0, hands: new Array(hands).fill(null), walking: false };
      // Roller Skates line (walk, skates, ball bearings, rocket skates) x the Carhop uniform perk
      this.skateLv = SA.lineLevel('skates', s.gear);
      this.srvSpeed = 64 * (SA.SKATES[this.skateLv] || 1) * (1 + (this.perk.speed || 0));
      this.tele = this.rift;
      this.chain = { type: null, count: 0, flash: 0, hold: 0, saved: 0 };
      this.grace = (this.reno.lights ? 1.5 : 0) + (this.perk.grace || 0); // hustle chain grace window (s)
      this.quickTrash = this.perk.quickTrash || 0;
      this.combo = 0;
      this.freezerUsed = !s.gear.freezer;
      this.stats = {
        orderTips: 0, matchBonus: 0, hustle: 0, catering: 0, served: 0, secret: 0, walkouts: 0, trashed: 0,
        bestCombo: 0, dirtySec: 0, criticRave: false, criticWalk: false, speedServes: 0, turnedAway: 0, orders: 0, bestChain: 0,
        soda: 0, floats: 0, spilled: 0, spillFee: 0, fav: 0, favServed: 0, samples: 0, tele: 0, hosted: 0, loyal: {},
        wrong: 0, wrongFee: 0, rescued: 0, crewBus: 0, busCut: 0, hostCut: 0,
      };
      // soda fountain: the float tray on the counter replaces the pass's 5th slot
      this.fountainOn = s.rank >= SA.FOUNTAIN.rank;
      this.passSlots = this.fountainOn ? 4 : 5;
      this.trayCap = s.gear.spouts ? 2 : 1;
      this.carbOn = !!s.gear.carbonator;
      this.pourT = SA.FOUNTAIN.pour * (this.perk.pour || 1);
      this.carbT = SA.FOUNTAIN.carbCool * (this.perk.pour ? 0.75 : 1);
      this.fz = { mode: false, glass: null, pour: null, auto: null, autoT: this.carbT, tray: [], flash: 0 };
      // host podium: velvet rope slows the line; the Palace Arcade cabinet keeps it entertained
      this.queueMul = this.reno.cabinet ? 0 : (s.gear.rope ? 0.75 : 1);
      this.samples = { owned: !!s.gear.samples, ready: false };
      // Host Stand Lv 3: the Podium Host walks a guest who has waited a few seconds to a booth that
      // fits them exactly. Lv 4, the Head Host, is quicker and will use a bigger booth.
      const hostLv = SA.lineLevel('host', s.gear);
      this.host = hostLv >= 3 ? { cd: 3, wave: 0, note: 0, booth: null, mode: null, x: 0, y: 0, tx: 0, ty: 0, head: hostLv >= 4 } : null;
      // the Bus Boy (one line of levels): clears dirty tables on his own
      const busLv = SA.lineLevel('bus', s.gear);
      if (busLv) {
        const B = SA.BUSBOY[busLv - 1], home = B.floor ? SA.LAYOUT.busFloor : SA.LAYOUT.busHome;
        this.busboy = Object.assign({ lv: busLv, cd: 3, mode: B.floor ? 'idle' : null, x: home.x, y: home.y, target: null, actT: 0, carrying: false, walking: false, note: 0 }, B);
      } else this.busboy = null;
      // Menu Bonus: every licensed menu item adds a little to every order tip
      this.menuPct = C.menuBonus();
      // brand-new menu items glow on the thumb bar when the ticket needs them
      this.newItems = Object.assign({}, s.newItems || {});
      this.dragging = null; // the party the player is dragging right now (the host leaves them alone)
      // Ship's Galley Whites: finished desserts skip the rest of the belt
      this.express = !!this.perk.express;
      // complete pin sets on the staff ID add a little to every tip
      this.pinPct = C.pinBonus();
      // Boardwalk Lifeguard: guests who would walk out get rescued, a couple of times a shift
      this.rescues = this.perk.rescue || 0;
      // Ship's Wheel Chandelier: a mistake halves the combo instead of zeroing it
      this.cushion = !!this.decor.chandelier;
      // loyalty punch-card levels at clock-in
      this.loyalLv = {};
      for (const t in SA.CUSTOMERS) this.loyalLv[t] = C.loyaltyLevel(t);
      this.look = C.look(this.zone.id);
      this.fx = []; // telekinetic tidy: bowls floating off to the dish tub
      this.floaters = [];
      this.focus = null;
      this.selected = null;
      this.banner = null;
      this.spawnT = 2.5;
      this.flags = {};
      this.criticAt = (s.rank >= 6 && this.number >= 130 && Math.random() < 0.45) ? this.len * SA.rand(0.3, 0.8) : -1;
      this.cateringAt = s.rank >= 7 ? [this.len * 0.3, this.len * 0.7] : [];
      this.hintsOn = s.shiftsWorked < 3 || !!opts.hints;
      this.hint = null;
      this.belt = new SA.Belt(this);

      // the day around this shift
      C.refresh();
      this.theme = C.theme();
      this.daily = C.daily();
      this.special = this.daily.special;
      // how often guests ask for floats: the Floats & Shakes signs, and Family Sunday
      this.floatMul = (this.decor.signs ? 1.25 : 1) * (this.theme.floats || 1);
      this.review = C.reviewInfo();
      this.welcome = C.welcomeBack();
      // goals: progress made during this shift (added to the day's progress at punch-out)
      this.gp = this.daily.goals.map(() => 0);
      this.goalHit = this.daily.goals.map(() => false);
      // regulars who know you drop by (up to 3 a shift), each once
      const known = C.knownRegulars().slice();
      const visits = [];
      for (let i = 0; i < 3 && known.length; i++) visits.push(known.splice(Math.floor(Math.random() * known.length), 1)[0]);
      this.regularsDue = visits.map((r, i) => ({ reg: r, at: this.len * (0.12 + 0.72 * (i + Math.random() * 0.8) / Math.max(1, visits.length)) }))
        .sort((a, b) => a.at - b.at);

      this.bannerQ = [];
      this.showBanner(this.type.name.toUpperCase(), 'SHIFT #' + this.number + ' · ' + this.theme.name.toUpperCase(), 2.6);
      if (this.review) this.bannerQ.push(['PERFORMANCE REVIEW', 'EARN ' + '★'.repeat(this.review.need) + ' TO BECOME ' + this.review.title.toUpperCase(), 3.2]);
      if (this.welcome) this.bannerQ.push(['WELCOME BACK!', 'THE REGULARS MISSED YOU · +$' + SA.WELCOME_BACK + ' BONUS', 2.6]);
    }

    uid() { return this._id++; }
    get phase() { return this.type.phases[this.phaseIdx]; }
    get clockMins() {
      const [a, b] = this.type.clock;
      return a + (b - a) * Math.min(1, this.t / this.len);
    }
    comboMult() { return Math.min(2.5, 1 + 0.1 * Math.max(0, this.combo - 1)); }

    showBanner(text, sub, dur) { this.banner = { text, sub: sub || '', t: 0, dur: dur || 2.2 }; }

    float(text, x, y, color, big, zone) { // zone: 'f' = floor-local coords (default), 'k' = kitchen-local
      this.floaters.push({ text, x, y, color: color || '#fff', t: 0, big: !!big, zone: zone || 'f' });
      if (this.floaters.length > 24) this.floaters.shift();
    }

    // ---------------------------------------------------------------------------
    update(dt) {
      for (const f of this.floaters) f.t += dt;
      this.floaters = this.floaters.filter(f => f.t < 1.4);
      if (this.banner) { this.banner.t += dt; if (this.banner.t > this.banner.dur) this.banner = null; }
      if (!this.banner && this.bannerQ && this.bannerQ.length) { const b = this.bannerQ.shift(); this.showBanner(b[0], b[1], b[2]); }
      if (this.chain.flash > 0) this.chain.flash -= dt;
      if (this.chain.saved > 0) this.chain.saved -= dt;
      if (this.chain.hold > 0) this.chain.hold = Math.max(0, this.chain.hold - dt);
      if (this.fz.flash > 0) this.fz.flash -= dt;
      for (const r of this.pass) if (r.flash > 0) r.flash -= dt;
      for (const f of this.fx) f.t += dt;
      this.fx = this.fx.filter(f => f.t < f.dur);
      if (this.done) { this.doneT += dt; this.belt.update(dt); return; }
      this.t += dt;

      if (!this.lastCall) {
        const frac = this.t / this.len;
        let idx = this.type.phases.findIndex(p => frac < p.until);
        if (idx < 0) idx = this.type.phases.length - 1;
        if (idx !== this.phaseIdx) {
          this.phaseIdx = idx;
          const rush = this.isRush();
          this.showBanner(this.phase.name, rush ? 'CUSTOMERS SURGING - BELT SPEEDING UP' : 'BREATHE. BUS TABLES. PREP THE PICKY ONES.');
          SA.Audio.play('phase');
          if (rush) this.onRushWave();
        }
        if (this.t >= this.len) {
          this.lastCall = true;
          this.showBanner('LAST CALL!', 'SECURITY GATE DOWN - SERVE EVERY TABLE, BUS EVERY BOWL', 3);
          SA.Audio.play('bell');
        }
      } else this.lastCallT += dt;

      if (!this.lastCall) {
        this.spawnT -= dt;
        if (this.spawnT <= 0) {
          this.spawnParty();
          if (Math.random() < this.phase.group + (this.theme.group || 0) + (this.zone.group || 0) + (this.finalRush() ? 0.1 : 0)) this.spawnParty();
          this.spawnT = this.nextSpawnGap();
        }
        if (this.criticAt > 0 && this.t >= this.criticAt) { this.criticAt = -1; this.spawnParty('critic'); }
        if (this.regularsDue.length && this.t >= this.regularsDue[0].at) {
          if (this.queue.length < 4) this.spawnRegular(this.regularsDue.shift().reg);
          else this.regularsDue[0].at = this.t + 4;
        }
        if (this.cateringAt.length && this.t >= this.cateringAt[0]) { this.cateringAt.shift(); this.addCatering(); }
      }

      this.updateParties(dt);
      this.updateHost(dt);
      this.updateBusboy(dt);
      this.updateServer(dt);
      this.updateFountain(dt);
      this.belt.update(dt);

      for (const b of this.booths) if (b.dirty) { b.dirtyT += dt; if (b.dirtyT > 5) this.stats.dirtySec += dt; }

      if (this.lastCall && (this.floorClear() || this.lastCallT > 150)) {
        this.done = true; this.doneT = 0;
        this.tickets = [];
        this.pass = this.pass.filter(r => !r.partial);
        if (this.stats.walkouts === 0 && this.stats.served > 0) this.goalEvent('perfect', null, 1);
        this.showBanner('SHIFT COMPLETE', 'PUNCH OUT TO PRINT YOUR PAYSTUB', 999);
        SA.Audio.play('promote');
      }
      this.updateHints();
    }

    floorClear() {
      return this.parties.length === 0 && this.booths.every(b => !b.dirty) && this.pass.length === 0 &&
        !this.server.hands.some(h => h && h.kind === 'order');
    }

    nextSpawnGap() {
      const seats = this.booths.length;
      const capF = SA.clamp(1 - (seats - 3) * 0.12, 0.6, 1);
      return this.phase.spawn * capF * (1.25 - 0.3 * this.diff) * SA.rand(0.8, 1.2) * (this.theme.spawn || 1) * (this.finalRush() ? this.theme.finalRush : 1);
    }

    // Friday Premiere Night: the last phase of the day hits harder
    finalRush() { return !!this.theme.finalRush && this.phaseIdx === this.type.phases.length - 1; }
    isRush() { return this.phase.spawn <= 7.5; }

    // a rush wave starts: the sample tray refills, and the atrium's cinema lets out all at once
    onRushWave() {
      if (this.samples.owned && !this.reno.cabinet) {
        this.samples.ready = true;
        this.float('SAMPLE TRAY REFILLED AT THE PODIUM', 120, 62, '#ffe8a3');
      }
      const n = this.zone.burst || 0;
      for (let i = 0; i < n; i++) this.spawnParty(i < 2 && this.number >= SA.CUSTOMERS.couple.shift ? 'couple' : null);
      if (n) this.float('CINEMA LET-OUT! ' + n + ' PARTIES AT ONCE', 180, 46, SA.Art.P.gold, true);
    }

    // ---------------------------------------------------------------------------
    // Customers
    // ---------------------------------------------------------------------------
    pickType() {
      const entries = [];
      for (const id in SA.CUSTOMERS) {
        const T = SA.CUSTOMERS[id];
        if (T.weight <= 0 || this.number < T.shift || this.rank < T.rank) continue;
        if (id === 'teens' && !this.booths.some(b => b.cap >= 4)) continue;
        entries.push([id, T.weight * ((this.theme.custMul && this.theme.custMul[id]) || 1) * ((this.zone.custMul && this.zone.custMul[id]) || 1)]);
      }
      return SA.weighted(entries);
    }

    spawnParty(forceType) {
      if (this.queue.length >= 4) { this.stats.turnedAway++; return; }
      const typeId = forceType || this.pickType();
      const T = SA.CUSTOMERS[typeId];
      const maxCap = Math.max.apply(null, this.booths.map(b => b.cap));
      let sizes = T.sizes.filter(z => z <= maxCap);
      if (!sizes.length) sizes = [1];
      const size = SA.pick(sizes);
      const door = SA.LAYOUT.door;
      const hearts = T.hearts + this.loyalHeart(typeId);
      const p = {
        id: this.uid(), type: typeId, T, size, hearts, max: hearts, state: 'arrive',
        booth: null, ticket: null, t: 0, x: door.x, y: door.y, tx: door.x, ty: door.y,
        looks: [], order: this.genOrder(typeId, size), tip: 0, flash: 0,
      };
      for (let i = 0; i < size; i++) p.looks.push(this.genLook(typeId));
      this.queue.push(p);
      this.parties.push(p);
      this.layoutQueue();
      if (T.critic) { this.float('THE FOOD CRITIC HAS ARRIVED!', 190, 60, SA.Art.P.gold, true); SA.Audio.play('bell'); }
    }

    // A regular: always a party of one, orders "the usual", a bit more patient, tips 25% more.
    spawnRegular(reg) {
      const T = SA.CUSTOMERS.shopper;
      const door = SA.LAYOUT.door;
      const u = reg.usual;
      const hearts = T.hearts + 1 + this.loyalHeart('shopper');
      const p = {
        id: this.uid(), type: 'shopper', T, size: 1, hearts, max: hearts, state: 'arrive',
        booth: null, ticket: null, t: 0, x: door.x, y: door.y, tx: door.x, ty: door.y, regular: reg,
        looks: [reg.look], order: [{ kind: 'icecream', vessel: u.vessel, scoops: u.scoops.slice(), sauce: null, toppings: u.toppings.slice() }], tip: 0, flash: 0,
      };
      this.queue.push(p);
      this.parties.push(p);
      this.layoutQueue();
      this.float('★ ' + reg.name.toUpperCase() + ' IS HERE', 120, 70, SA.Art.P.gold);
    }

    layoutQueue() {
      this.queue.forEach((p, i) => { const s = SA.LAYOUT.queueSlots[i]; p.tx = s.x; p.ty = s.y; });
    }

    genLook(typeId) {
      const sk = SA.pick(SKINS);
      const L = { skin: sk[0], skinShade: sk[1], hair: SA.pick(HAIRS), hairStyle: SA.randi(0, 4), shirt: '#2a9df4', pants: SA.pick(PANTS) };
      switch (typeId) {
        case 'shopper':
          L.shirt = SA.pick(['#2a9df4', '#e63946', '#f4a261', '#8ac926', '#9b5de5', '#ffffff', '#ffafcc']);
          if (Math.random() < 0.5) { L.acc = 'bag'; L.bagCol = SA.pick(['#ff4fa3', '#3cf0ff', '#ffd23f', '#ffffff']); }
          break;
        case 'kid':
          L.kid = true; L.shirt = SA.pick(['#ff006e', '#3a86ff', '#ffbe0b', '#8338ec', '#06d6a0']); L.stripe = '#ffffff';
          if (Math.random() < 0.6) { L.acc = 'cap'; L.capCol = SA.pick(['#e63946', '#1d3557', '#ffbe0b']); } else L.acc = 'walkman';
          L.hairStyle = SA.pick([0, 3, 5]);
          break;
        case 'couple':
          L.shirt = SA.pick(['#ffafcc', '#bde0fe', '#a2d2ff', '#cdb4db', '#f1faee', '#e9c46a']);
          if (Math.random() < 0.4) L.acc = 'popcorn';
          break;
        case 'insider': L.shirt = '#1a1a2e'; L.stripe = '#ff4fa3'; L.acc = 'shades'; break;
        case 'security': L.shirt = '#3d5a80'; L.collar = '#ffc845'; L.pants = '#1d2b53'; L.acc = 'guardcap'; L.hairStyle = 5; break;
        case 'teens':
          L.shirt = SA.pick(['#ff4fa3', '#3cf0ff', '#b5ff3c', '#ffd23f', '#c77dff', '#ff7b39']);
          L.sleeve = SA.pick(['#ffffff', '#1a1a2e', L.shirt]); L.hairStyle = SA.pick([2, 2, 3, 1, 4]);
          if (Math.random() < 0.3) L.acc = 'walkman';
          break;
        case 'critic': L.shirt = '#6d2e46'; L.collar = '#f1faee'; L.acc = 'beret'; L.hairStyle = 5; L.pants = '#2b2d42'; break;
      }
      return L;
    }

    genOrder(typeId, size) {
      const T = SA.CUSTOMERS[typeId];
      let n;
      if (T.batch) n = SA.randi(3, 4);
      else if (size === 1) n = 1;
      else if (typeId === 'couple') n = 2;
      else n = Math.random() < 0.5 ? 1 : 2;
      const items = [];
      for (let i = 0; i < n; i++) {
        if (T.secret && (i === 0 || Math.random() < 0.5)) items.push(this.genPizza());
        else items.push(this.genIceCream({ simple: !!T.simple, picky: this.phase.picky, critic: !!T.critic }));
      }
      // Loyalty level 6+: sometimes they order their signature favorite
      const fav = this.favFor(typeId);
      if (fav && fav.r.kind !== 'drink' && Math.random() < SA.LOYALTY.favChance) {
        items[SA.randi(0, items.length - 1)] = Object.assign(JSON.parse(JSON.stringify(fav.r)), { sig: fav.name });
      }
      return items;
    }

    // loyalty punch cards
    loyalHeart(type) { return this.loyalLv[type] >= SA.LOYALTY.heartLv ? 1 : 0; }
    favFor(type) {
      const L = SA.LOYALTY;
      return this.loyalLv[type] >= L.favLv && SA.Career.favReady(type) ? L.fav[type] : null;
    }

    genIceCream(o) {
      const C = SA.Career;
      const vessels = C.ownedList('vessel'), flavors = C.ownedList('scoop'), sauces = C.ownedList('sauce'), tops = C.ownedList('topping');
      const th = this.theme;
      const vessel = SA.weighted(vessels.map(v => [v, (v === 'boat' ? 2 : 4) * ((th.vessel && th.vessel[v]) || 1)]));
      let ns;
      if (vessel === 'boat') ns = o.simple ? 2 : 3;
      else if (o.simple) ns = 1;
      else ns = SA.weighted(th.scoops || this.zone.scoops || [[1, 45 - 15 * o.picky], [2, 40], [3, 15 + 20 * o.picky + (o.critic ? 20 : 0)]]);
      // early shifts stay gentle
      if (this.number <= 3) ns = Math.min(ns, 2);
      const scoops = [];
      for (let i = 0; i < ns; i++) scoops.push(SA.weighted(flavors.map(f => [f, f === this.special ? 2 : 1])));
      const sauce = (sauces.length && !o.simple && Math.random() < 0.4) ? SA.pick(sauces) : null;
      let nt = o.simple ? (Math.random() < 0.5 ? 1 : 0) : SA.weighted(th.tops || [[0, 25], [1, 45], [2, 30]]);
      nt = Math.min(nt, tops.length);
      return { kind: 'icecream', vessel, scoops, sauce, toppings: shuffle(tops).slice(0, nt) };
    }

    genPizza() {
      const tops = SA.Career.ownedList('topping');
      const nt = Math.min(tops.length, SA.randi(1, 3));
      return { kind: 'pizza', sauce: SA.pick(['chocsauce', 'strawpuree']), toppings: shuffle(tops).slice(0, nt) };
    }

    itemValue(r) {
      if (r.kind === 'pizza') return Math.min(36, 24 + 4 * r.toppings.length);
      let v = SA.ING[r.vessel].value;
      for (const s of r.scoops) v += SA.ING[s].value * (s === this.special ? 2 : 1) + (this.gear.scooper ? 1 : 0);
      if (r.sauce) v += SA.ING[r.sauce].value;
      for (const t of r.toppings) v += SA.ING[t].value;
      return v;
    }

    updateParties(dt) {
      const decayBase = this.type.patience * this.phase.decay * (1 + 0.25 * this.diff) * (this.theme.decay || 1) *
        (this.zone.decay || 1) * (this.reno.juke ? 0.88 : 1);
      const cush = this.gear.cushions ? 0.85 : 1;
      const board = this.decor.flavors ? 0.8 : 1; // Ocean of Flavors: a raised hand waits longer
      const qd = decayBase * this.queueMul / 18;
      const anyDirty = this.booths.some(b => b.dirty);
      for (const p of this.parties) {
        if (p.flash > 0) p.flash -= dt;
        const moving = p.state === 'arrive' || p.state === 'queue' || p.state === 'toSeat' || p.state === 'leave';
        let arrived = false;
        if (moving) {
          const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy);
          const sp = (p.state === 'leave' ? 52 : 42) * dt;
          if (d <= sp) { p.x = p.tx; p.y = p.ty; arrived = true; } else { p.x += dx / d * sp; p.y += dy / d * sp; }
          p.walking = !arrived;
        }
        const crit = (p.T.critic && anyDirty) ? 2 : 1;
        const seat = p.booth ? cush * (p.booth.uph === 2 ? 0.8 : p.booth.uph === 1 ? 0.9 : 1) : cush; // Ch. 2 upholstery
        switch (p.state) {
          case 'arrive': if (arrived) p.state = 'queue'; p.hearts -= dt * qd; break;
          case 'queue': p.hearts -= dt * qd; p.qT = (p.qT || 0) + dt; break;
          case 'toSeat': if (arrived) { p.state = 'read'; p.t = p.T.read * (this.typeId === 'closing' ? 0.8 : 1) * (this.zone.read || 1); } break;
          case 'read': p.t -= dt; if (p.t <= 0) p.state = 'ready'; break;
          case 'ready': p.hearts -= dt * decayBase * seat * crit * board / 12; break;
          case 'waitFood':
            p.hearts -= dt * decayBase * seat * crit / 21;
            // getting impatient? they might ask for a float to tide them over
            if (this.fountainOn && !p.drink && !p.drinkRolled && p.hearts < p.max * 0.45) {
              p.drinkRolled = true;
              if (Math.random() < Math.min(0.9, SA.FOUNTAIN.rescueChance * this.floatMul)) this.requestDrink(p);
            }
            break;
          case 'eat': p.t -= dt; if (p.t <= 0) this.partyLeaves(p); break;
          case 'leave': if (arrived) p.gone = true; break;
        }
        if (p.hearts <= 0 && ['arrive', 'queue', 'read', 'ready', 'waitFood'].indexOf(p.state) >= 0) {
          if (this.rescues > 0) this.rescue(p); else this.walkout(p);
        }
      }
      this.parties = this.parties.filter(p => !p.gone);
    }

    canSeat(p, b) {
      return !!p && (p.state === 'queue' || p.state === 'arrive') && !b.party && !b.dirty && b.cap >= p.size;
    }

    seat(p, b, byHost) {
      if (!this.canSeat(p, b)) {
        let why = 'CAN\'T SEAT THERE';
        if (b.dirty) why = 'BUS THAT TABLE FIRST';
        else if (b.party) why = 'BOOTH TAKEN';
        else if (b.cap < p.size) why = 'PARTY OF ' + p.size + ' NEEDS A BIGGER BOOTH';
        this.float(why, b.x + b.w / 2, b.y + 30, '#ffb3c1');
        SA.Audio.play('full');
        return false;
      }
      this.queue.splice(this.queue.indexOf(p), 1);
      this.layoutQueue();
      b.party = p; p.booth = b; p.state = 'toSeat';
      p.tx = b.ax; p.ty = b.ay;
      const calm = Math.min(p.max, SA.SEAT_CALM);
      if (p.hearts < calm) { p.hearts = calm; p.flash = 0.8; this.float('♥ SETTLING IN', b.x + b.w / 2, b.y + 54, '#ff9db5'); }
      SA.Audio.play('seat');
      // the Podium Host does the seating, so the host gets tipped out of your tips instead of you
      // earning a match bonus; it leaves your hustle chain alone
      if (byHost) {
        const cut = this.host.head ? SA.HEAD_HOST.cut : SA.HOST.cut;
        this.stats.hostCut += cut; this.stats.hosted++;
        this.float('HOST SEATED · TIP-OUT -$' + cut, b.x + b.w / 2, b.y + 22, '#ffb3c1');
        if (this.selected === p) this.selected = null;
        return true;
      }
      const mult = this.action('seat');
      if (p.size === b.cap) {
        this.goalEvent('match', null, 1);
        const bonus = Math.round(8 * mult);
        this.stats.matchBonus += bonus;
        this.float('TABLE MATCH +$' + bonus, b.x + b.w / 2, b.y + 22, SA.Art.P.gold);
      }
      this.flags.seated = true;
      this.selected = null;
      return true;
    }

    // Podium Host: every few seconds, walk one guest who has waited a while to an empty booth
    // that fits their party exactly. Whoever you're dragging stays yours.
    updateHost(dt) {
      const h = this.host;
      if (!h) return;
      if (h.wave > 0) h.wave -= dt;
      if (h.note > 0) h.note -= dt;
      if (h.mode) { // walking the guest to their booth, then back out to the podium by the door
        const dx = h.tx - h.x, dy = h.ty - h.y, d = Math.hypot(dx, dy), sp = (h.mode === 'back' ? 70 : 42) * dt;
        h.walking = d > sp;
        if (d <= sp) {
          h.x = h.tx; h.y = h.ty;
          if (h.mode === 'escort') { h.mode = 'back'; h.tx = SA.LAYOUT.door.x + 6; h.ty = SA.LAYOUT.door.y + 6; } else h.mode = null;
        } else { h.x += dx / d * sp; h.y += dy / d * sp; }
      }
      h.cd -= dt;
      if (h.cd > 0) return;
      const H = h.head ? SA.HEAD_HOST : SA.HOST;
      for (const p of this.queue) {
        if (p.state !== 'queue' || (p.qT || 0) < H.wait || p === this.dragging || p === this.selected) continue;
        let b = this.booths.find(k => this.canSeat(p, k) && k.cap === p.size);
        // the Head Host will use a bigger booth for a party that has waited a while
        if (!b && h.head && (p.qT || 0) >= H.bigger) b = this.booths.filter(k => this.canSeat(p, k)).sort((x, y) => x.cap - y.cap)[0];
        if (!b) continue;
        this.seat(p, b, true);
        h.cd = H.cool; h.wave = 1.2; h.note = 5; h.booth = b;
        h.mode = 'escort'; h.x = p.x + 14; h.y = p.y + 2; h.tx = b.ax + (b.aisleRight === false ? -16 : 16); h.ty = b.ay;
        this.flags.hosted = true;
        return;
      }
      h.cd = 0.5; // nobody fits yet: look again shortly
    }

    // ---------------------------------------------------------------------------
    // The Bus Boy comes out from the back by the dish station, clears one dirty table and carries
    // the tub back; then he takes a break of `cool` seconds. The Head Busser waits on the floor and
    // goes straight from table to table. He leaves alone tables you've already sent your sailor to.
    // ---------------------------------------------------------------------------
    busTarget() {
      const sv = this.server, bb = this.busboy;
      const mine = (sv.current ? [sv.current] : []).concat(sv.tasks).filter(k => k.kind === 'booth').map(k => k.booth);
      const dirty = this.booths.filter(b => b.dirty && (bb.floor || mine.indexOf(b) < 0));
      return dirty.sort((a, b) => b.dirtyT - a.dirtyT)[0] || null;
    }
    walkTo(o, tx, ty, speed, dt) { // moves o toward (tx, ty); true once it's there
      const dx = tx - o.x, dy = ty - o.y, d = Math.hypot(dx, dy), sp = speed * dt;
      o.walking = d > sp;
      if (d <= sp) { o.x = tx; o.y = ty; return true; }
      o.x += dx / d * sp; o.y += dy / d * sp;
      return false;
    }
    updateBusboy(dt) {
      const bb = this.busboy;
      if (!bb) return;
      if (bb.cd > 0) bb.cd -= dt;
      if (bb.note > 0) bb.note -= dt;
      const home = bb.floor ? SA.LAYOUT.busFloor : SA.LAYOUT.busHome;
      switch (bb.mode) {
        case 'bus': { // clearing the table
          bb.actT -= dt;
          if (bb.actT > 0) return;
          if (bb.target && bb.target.dirty) this.crewBus(bb.target);
          bb.target = null; bb.carrying = !bb.floor; bb.cd = bb.cool;
          bb.mode = 'back';
          return;
        }
        case 'go': {
          if (!bb.target || !bb.target.dirty) { // you beat him to it
            bb.target = this.busTarget();
            if (!bb.target) { bb.mode = 'back'; return; }
          }
          const b = bb.target;
          const x = b.kind === 'stool' ? b.ax + 16 : b.ax + (b.aisleRight ? -18 : 18);
          if (this.walkTo(bb, x, b.ay + 2, bb.speed, dt)) { bb.mode = 'bus'; bb.actT = bb.floor ? 0.25 : 0.45; bb.walking = false; }
          return;
        }
        case 'back':
          if (bb.floor && bb.cd <= 0) { const nb = this.busTarget(); if (nb) { bb.target = nb; bb.mode = 'go'; return; } }
          if (this.walkTo(bb, home.x, home.y, bb.speed * (bb.carrying ? 1 : 1.2), dt)) { bb.mode = bb.floor ? 'idle' : null; bb.carrying = false; bb.walking = false; }
          return;
        default: { // in the back (or, for the Head Busser, waiting on the floor)
          if (bb.cd > 0) return;
          const b = this.busTarget();
          if (!b) { bb.cd = 0.4; return; }
          if (!bb.mode) { bb.x = home.x; bb.y = home.y; }
          bb.target = b; bb.mode = 'go';
        }
      }
    }
    // the Bus Boy's busing: he does the work, so he gets the tidy money and a tip-out from your tips
    // (no tidy bonus for you); it leaves your hustle chain alone
    crewBus(b) {
      b.dirty = false; b.dirtyT = 0;
      const cut = this.busboy.cut;
      this.stats.busCut += cut;
      this.stats.crewBus++;
      if (!this.stats.crewBusNote) { this.busboy.note = 5; this.busboy.noteBooth = b; this.stats.crewBusNote = true; }
      this.float('BUS BOY · TIP-OUT -$' + cut, b.x + b.w / 2, b.y + 30, '#ffb3c1');
      SA.Audio.play('bus');
    }

    action(type) {
      const ch = this.chain;
      if (ch.type === type) ch.count++;
      else if (ch.hold > 0 && ch.count >= 2) {
        // chain grace (string lights / windbreaker): one other task slips in without breaking the chain
        ch.hold = 0; ch.saved = 0.9;
        return 1;
      } else { ch.count = (this.gear.jukebox && ch.count >= 2) ? 2 : 1; ch.type = type; }
      ch.hold = this.grace;
      this.stats.bestChain = Math.max(this.stats.bestChain, ch.count);
      this.goalEvent('chain', null, ch.count);
      if (ch.count >= 2) { SA.Audio.play('chain', ch.count); ch.flash = 0.7; }
      return SA.chainMult(ch.count);
    }

    partyLeaves(p) {
      const b = p.booth;
      this.dropDrinks(p, 'FLOAT WENT FLAT');
      this.stats.orderTips += p.tip;
      SA.Audio.play('cash');
      if (b) {
        this.float('+$' + p.tip, b.x + b.w / 2, b.y + 26, SA.Art.P.gold, true);
        b.served = null;
        b.party = null;
        if (p.T.selfBus) this.float('BUSSED THEIR OWN!', b.x + b.w / 2, b.y + 42, '#bde0fe');
        else { b.dirty = true; b.dirtyT = 0; }
        p.x = b.ax; p.y = b.ay;
      }
      p.looks.forEach(L => L.mood = 'happy');
      p.booth = null;
      p.state = 'leave';
      p.tx = SA.LAYOUT.door.x; p.ty = SA.LAYOUT.door.y;
    }

    // Boardwalk Lifeguard: a whistle, and the guest about to leave stays with 2 hearts
    rescue(p) {
      this.rescues--;
      this.stats.rescued++;
      p.hearts = Math.min(p.max, 2); p.flash = 1;
      const fx = p.booth ? p.booth.x + p.booth.w / 2 : p.x + 34, fy = p.booth ? p.booth.y + 26 : p.y - 40;
      this.float('🛟 LIFEGUARD SAVE! (' + this.rescues + ' LEFT)', fx, fy, '#ff9db5', true);
      SA.Audio.play('bell');
    }

    walkout(p) {
      this.stats.walkouts++;
      if (p.T.critic) this.stats.criticWalk = true;
      const fx = p.booth ? p.booth.x + p.booth.w / 2 : p.x + 34, fy = p.booth ? p.booth.y + 26 : p.y - 40;
      this.float('WALKED OUT!', fx, fy, '#ff6b6b');
      SA.Audio.play('walkout');
      const qi = this.queue.indexOf(p);
      if (qi >= 0) { this.queue.splice(qi, 1); this.layoutQueue(); }
      if (p.ticket) {
        const ti = this.tickets.indexOf(p.ticket);
        if (ti >= 0) this.tickets.splice(ti, 1);
        if (this.focus === p.ticket.id) this.focus = this.tickets.length ? this.tickets[0].id : null;
      }
      this.pass = this.pass.filter(r => r.party !== p);
      this.server.hands = this.server.hands.map(h => (h && h.kind === 'order' && h.ready.party === p) ? null : h);
      this.dropDrinks(p);
      if (p.booth) {
        p.x = p.booth.ax; p.y = p.booth.ay;
        p.booth.party = null; p.booth.served = null;
      }
      if (this.selected === p) this.selected = null;
      p.looks.forEach(L => L.mood = 'angry');
      p.booth = null;
      p.state = 'leave';
      p.tx = SA.LAYOUT.door.x; p.ty = SA.LAYOUT.door.y;
    }

    // ---------------------------------------------------------------------------
    // Server (sailor) task queue
    // ---------------------------------------------------------------------------
    queueTask(task) {
      const sv = this.server;
      if (sv.tasks.length + (sv.current ? 1 : 0) >= 6) { this.float('TASK QUEUE FULL', sv.x, sv.y - 66, '#ffb3c1'); SA.Audio.play('full'); return; }
      sv.tasks.push(task);
      SA.Audio.play('click');
    }

    taskPoint(task) {
      if (task.kind === 'booth') {
        const b = task.booth;
        return { x: b.ax, y: b.ay };
      }
      if (task.kind === 'pass') {
        const ps = SA.LAYOUT.pass;
        return { x: ps.x + task.slot * ps.slotW + ps.slotW / 2, y: ps.y - 2 };
      }
      if (task.kind === 'drink') { const fl = SA.LAYOUT.floats; return { x: fl.x + fl.w / 2, y: fl.y - 2 }; }
      const d = SA.LAYOUT.dish;
      return { x: d.x + d.w / 2 - 6, y: d.y - 2 };
    }

    updateServer(dt) {
      const sv = this.server;
      if (this.tele) this.telekinesis();
      if (sv.actT > 0) {
        sv.actT -= dt;
        if (sv.actT <= 0) { const task = sv.current; sv.current = null; this.perform(task); }
        return;
      }
      if (!sv.current) {
        if (sv.tasks.length) sv.current = sv.tasks.shift();
        else { sv.walking = false; return; }
      }
      const pt = this.taskPoint(sv.current);
      const dx = pt.x - sv.x, dy = pt.y - sv.y, d = Math.hypot(dx, dy);
      const step = this.srvSpeed * dt;
      if (d <= step) { sv.x = pt.x; sv.y = pt.y; sv.walking = false; sv.actT = 0.16; }
      else { sv.x += dx / d * step; sv.y += dy / d * step; sv.walking = true; }
    }

    perform(task) {
      const sv = this.server;
      if (task.kind === 'booth') {
        const b = task.booth, p = b.party;
        // a float they ordered rides along with whatever else happens at the table
        let gave = false;
        if (p && p.drink && p.drink.made && !p.drink.served) {
          const di = sv.hands.findIndex(h => h && h.kind === 'drink' && h.item.party === p);
          if (di >= 0) { sv.hands[di] = null; this.giveDrink(p); gave = true; }
        }
        if (p && p.state === 'waitFood') {
          const hi = sv.hands.findIndex(h => h && h.kind === 'order' && h.ready.party === p);
          if (hi >= 0) { const r = sv.hands[hi].ready; sv.hands[hi] = null; this.serve(p, r); return; }
        }
        if (p && p.state === 'ready') { this.takeOrder(p); return; }
        if (b.dirty) { this.bus(b); return; }
        if (p && p.state === 'waitFood' && !gave) this.float('ORDER NOT IN HAND', b.x + b.w / 2, b.y + 30, '#fff');
        return;
      }
      if (task.kind === 'pass' || task.kind === 'dish' || task.kind === 'drink') this.dropTubs();
      if (task.kind === 'drink') {
        const it = task.item;
        if (it && this.fz.tray.indexOf(it) >= 0) {
          const hi = sv.hands.indexOf(null);
          if (hi < 0) { this.float('HANDS FULL!', sv.x, sv.y - 66, '#ffb3c1'); SA.Audio.play('full'); return; }
          sv.hands[hi] = { kind: 'drink', item: it };
          this.fz.tray.splice(this.fz.tray.indexOf(it), 1);
          SA.Audio.play('pickup');
          this.flags.floatPicked = true;
        }
        return;
      }
      if (task.kind === 'pass') {
        const r = task.ready;
        if (r && r.partial) { this.float('STILL MAKING THE REST OF IT', sv.x, sv.y - 66, '#bde0fe'); SA.Audio.play('full'); return; }
        if (r && this.pass.indexOf(r) >= 0) {
          const hi = sv.hands.indexOf(null);
          if (hi < 0) { this.float('HANDS FULL!', sv.x, sv.y - 66, '#ffb3c1'); SA.Audio.play('full'); return; }
          sv.hands[hi] = { kind: 'order', ready: r };
          this.pass.splice(this.pass.indexOf(r), 1);
          SA.Audio.play('pickup');
          this.flags.picked = true;
        }
      }
    }

    dropTubs() {
      const sv = this.server;
      let n = 0;
      sv.hands = sv.hands.map(h => { if (h && h.kind === 'tub') { n++; return null; } return h; });
      if (n) { SA.Audio.play('bus'); this.float('DISHES DROPPED', sv.x, sv.y - 66, '#dee2e6'); }
    }

    takeOrder(p) {
      if (this.tickets.length >= this.railMax) {
        this.float('TICKET RAIL FULL!', p.booth.x + p.booth.w / 2, p.booth.y + 30, '#ffb3c1');
        SA.Audio.play('full');
        return;
      }
      const b = p.booth;
      const tk = {
        id: this.uid(), party: p, booth: b, color: b.color, label: b.id, catering: false, regular: p.regular ? p.regular.name : null,
        secret: p.order.some(r => r.kind === 'pizza'),
        items: p.order.map(r => ({ recipe: r, done: false, hidden: -1, revealed: true })),
      };
      if (this.type.mystery) for (const it of tk.items) if (it.recipe.toppings.length) { it.hidden = SA.randi(0, it.recipe.toppings.length - 1); it.revealed = false; }
      this.tickets.push(tk);
      p.ticket = tk;
      p.state = 'waitFood';
      p.hearts = Math.min(p.max, p.hearts + 1.5);
      const sig = p.order.find(r => r.sig);
      if (sig) this.float('♥ FAVORITE: ' + sig.sig.toUpperCase(), b.x + b.w / 2, b.y + 14, '#ffb3d9');
      // a float with that? more likely with a big order; some regulars always have their usual
      if (this.fountainOn && !p.drink) {
        const big = p.T.batch || p.order.some(r => r.kind === 'pizza' || r.vessel === 'boat' || (r.scoops && r.scoops.length >= 3));
        if (p.regular && p.regular.drink) this.requestDrink(p, p.regular.drink);
        else if (Math.random() < Math.min(0.9, (big ? SA.FOUNTAIN.bigChance : SA.FOUNTAIN.smallChance) * this.floatMul)) this.requestDrink(p);
      }
      this.action('order');
      this.stats.orders++;
      SA.Audio.play('ticket');
      if (!this.focusTicket()) this.focus = tk.id;
      this.flags.ordered = true;
    }

    addCatering() {
      if (this.tickets.length >= this.railMax) { this.cateringAt.unshift(this.t + 12); return; }
      const items = [];
      for (let i = 0; i < 3; i++) items.push({ recipe: this.genIceCream({ simple: false, picky: 0 }), done: false, hidden: -1, revealed: true });
      this.tickets.push({ id: this.uid(), party: null, booth: null, color: SA.Art.P.gold, label: 'VIP', catering: true, secret: false, items });
      this.float('VIP CATERING ORDER ON THE RAIL!', 180, 70, SA.Art.P.gold, true, 'k');
      SA.Audio.play('ticket');
    }

    focusTicket() {
      if (this.focus === null) return null;
      const t = this.tickets.find(k => k.id === this.focus);
      if (!t) { this.focus = this.tickets.length ? this.tickets[0].id : null; return this.focus === null ? null : this.tickets[0]; }
      return t;
    }

    cycleFocus() {
      if (!this.tickets.length) return;
      const i = this.tickets.findIndex(k => k.id === this.focus);
      this.focus = this.tickets[(i + 1) % this.tickets.length].id;
      SA.Audio.play('click');
    }

    revealMystery() {
      if (!this.type.mystery) return;
      const f = this.focusTicket();
      if (!f) return;
      const it = f.items.find(i => !i.done);
      if (it && !it.revealed) { it.revealed = true; SA.Audio.play('switchOn'); }
    }

    findMatch(build) {
      const f = this.focusTicket();
      const ordered = f ? [f].concat(this.tickets.filter(t => t !== f)) : this.tickets.slice();
      for (const tk of ordered) for (const it of tk.items) if (!it.done && SA.Belt.matches(build, it.recipe)) return { ticket: tk, item: it };
      return null;
    }

    freePassSlot() {
      const used = this.pass.map(r => r.slot);
      for (let i = 0; i < this.passSlots; i++) if (used.indexOf(i) < 0) return i;
      return this.passSlots - 1;
    }

    ticketX(tk) { return 6 + this.tickets.indexOf(tk) * SA.railGeom(this.railMax).pitch; }

    onItemBuilt(tk, it, coaster) {
      it.done = true;
      this.combo++;
      this.stats.bestCombo = Math.max(this.stats.bestCombo, this.combo);
      this.goalEvent('combo', null, this.combo);
      const cm = this.comboMult();
      this.float(this.combo > 1 ? 'COMBO ' + this.combo + '  ' + cm.toFixed(1) + 'x' : 'PERFECT!', SA.clamp(coaster.x, 60, 250), SA.Belt.BELT_Y - 76, '#7bed9f', false, 'k');
      SA.Audio.play('good');
      const allDone = tk.items.every(i => i.done);
      const ps = SA.LAYOUT.pass;
      if (!allDone && tk.catering) {
        this.belt.flyers.push({ recipe: it.recipe, x0: coaster.x, y0: SA.Belt.BELT_Y, x1: this.ticketX(tk) + SA.railGeom(this.railMax).w / 2, y1: 44, zone: 'k', t: 0, dur: 0.4 });
        return;
      }
      if (!tk.catering) {
        // every finished dessert goes straight to the pick-up counter, and the order waits there
        // (with a faded preview of what's still coming) until all of it is made
        let ready = this.pass.find(r => r.ticket === tk);
        if (!ready) { ready = { id: this.uid(), ticket: tk, party: tk.party, slot: this.freePassSlot(), partial: true }; this.pass.push(ready); }
        this.belt.flyers.push({ recipe: it.recipe, x0: coaster.x, y0: SA.Belt.BELT_Y, x1: ps.x + ready.slot * ps.slotW + ps.slotW / 2, y1: ps.y + 6, zone: 'f', t: 0, dur: 0.45 });
        const n = tk.items.length, made = tk.items.filter(i => i.done).length;
        if (!allDone) {
          const next = tk.items.findIndex(i => !i.done) + 1;
          this.float(made + ' OF ' + n + ' ON THE COUNTER · NOW MAKE #' + next, 180, SA.Belt.BELT_Y - 58, '#bde0fe', false, 'k');
          this.float('BOOTH ' + tk.label + ': ' + made + ' OF ' + n + ' READY', ps.x + ps.w / 2, ps.y - 40, '#bde0fe');
          return;
        }
        ready.partial = false; ready.flash = 1;
        this.float('ORDER UP! BOOTH ' + tk.label + (n > 1 ? ' · ALL ' + n + ' READY' : ''), ps.x + ps.w / 2, ps.y - 40, '#ffffff');
      }
      tk.comboMult = cm;
      const ti = this.tickets.indexOf(tk);
      if (ti >= 0) this.tickets.splice(ti, 1);
      if (this.focus === tk.id) this.focus = this.tickets.length ? this.tickets[0].id : null;
      if (tk.catering) {
        const base = tk.items.reduce((a, i) => a + this.itemValue(i.recipe), 0);
        const tip = Math.round((base * 1.5 + 20) * cm);
        this.stats.catering += tip;
        this.float('VIP CATERING +$' + tip, 180, 40, SA.Art.P.gold, true, 'k');
        this.belt.flyers.push({ recipe: it.recipe, x0: coaster.x, y0: SA.Belt.BELT_Y, x1: 28, y1: 40, zone: 'f', t: 0, dur: 0.45 });
        SA.Audio.play('cash');
      }
    }

    // what a dessert on the belt would sell for: the price of the ingredients that went into it
    wasteValue(b) {
      if (!b) return 0;
      if (b.kind === 'pizza') return Math.min(36, 24 + 4 * b.toppings.length);
      let v = b.vessel ? SA.ING[b.vessel].value : 0;
      for (const f of b.scoops) v += SA.ING[f].value;
      if (b.sauce) v += SA.ING[b.sauce].value;
      for (const t of b.toppings) if (SA.ING[t]) v += SA.ING[t].value;
      return v;
    }

    // Trashing a coaster yourself costs $2. A wrong dessert that reaches the pass costs its whole
    // menu price: catching a mistake is always cheaper than sending it out.
    onTrash(label, x, c) {
      const wrong = label === 'WRONG ORDER';
      let fee = 2;
      if (wrong) { fee = Math.max(2, this.wasteValue(c && c.build)); this.stats.wrong++; this.stats.wrongFee += fee; } else this.stats.trashed++;
      const quick = this.quickTrash && !wrong && c && c.t0 != null && this.t - c.t0 <= this.quickTrash;
      if (quick && this.combo > 0) this.float('QUICK FIX: COMBO KEPT', 180, SA.Belt.BELT_Y - 76, '#8ff0e4', false, 'k');
      else if (!this.freezerUsed && this.combo > 0) { this.freezerUsed = true; this.float('DEEP-FREEZE SAVED YOUR COMBO', 180, SA.Belt.BELT_Y - 76, '#bde0fe', false, 'k'); }
      else if (this.cushion && this.combo > 1) {
        const was = this.combo; this.combo = Math.floor(this.combo / 2);
        this.float('CHANDELIER CUSHION: COMBO ' + was + ' → ' + this.combo, 180, SA.Belt.BELT_Y - 76, '#ffe8a3', false, 'k');
      } else this.combo = 0;
      this.float(label + ' -$' + fee, SA.clamp(x, 50, 300), SA.Belt.BELT_Y - 50, '#ff6b6b', wrong, 'k');
      SA.Audio.play(wrong ? 'bad' : 'trash');
    }

    serve(p, ready) {
      const tk = ready.ticket;
      // base tip boosts: loyalty level 4+ and the Golden Admiral uniform
      const baseMul = (this.loyalLv[p.type] >= SA.LOYALTY.tipLv ? 1 + SA.LOYALTY.tipBoost : 1) * (1 + (this.perk.baseTip || 0));
      const base = tk.items.reduce((a, i) => a + this.itemValue(i.recipe), 0) * baseMul + (this.gear.bell ? 2 : 0);
      const pizzas = tk.items.filter(i => i.recipe.kind === 'pizza').length;
      const favs = tk.items.filter(i => i.recipe.sig).length;
      const fast = p.hearts >= 4;
      const speed = fast ? (p.T.speedBonus || 4) : 0;
      const speedTip = (this.type.speedTip || 0) + (this.zone.speedTip || 0);
      const mult = this.action('serve');
      let tip = (base + speed) * mult * (tk.comboMult || 1);
      if (p.T.tipMult) tip *= p.T.tipMult;
      if (p.regular) tip *= 1.25;
      if (fast && speedTip) tip *= 1 + speedTip;
      const stash = 5 + (this.reno.marquee ? 4 : 0);
      tip += pizzas * stash;
      p.tip = Math.round(tip);
      p.state = 'eat';
      p.t = (p.T.batch ? 9 : 7) * this.type.eat * (this.zone.eat || 1);
      p.booth.served = tk.items.map(i => i.recipe);
      this.stats.served++;
      this.stats.secret += pizzas;
      this.stats.loyal[p.type] = (this.stats.loyal[p.type] || 0) + 1;
      if (favs) { this.stats.fav += favs * SA.LOYALTY.favBonus; this.stats.favServed += favs; }
      if (fast) this.stats.speedServes++;
      this.goalEvent('served', null, 1);
      if (fast) this.goalEvent('gold', null, 1);
      for (const it of tk.items) {
        const r = it.recipe;
        if (r.kind === 'pizza') { this.goalEvent('pizza', null, 1); continue; }
        this.goalEvent('vessel', r.vessel, 1);
        for (const f of r.scoops) this.goalEvent('flavor', f, 1);
        for (const tp of r.toppings) this.goalEvent('topping', tp, 1);
        if (r.sauce) this.goalEvent('sauce', null, 1);
      }
      const b = p.booth;
      this.float(fast ? 'GOLD SERVICE +$' + speed : 'SERVED', b.x + b.w / 2, b.y + 20, fast ? SA.Art.P.gold : '#fff');
      if (pizzas) this.float('SECRET STASH +$' + pizzas * stash, b.x + b.w / 2, b.y + 34, SA.Art.P.pink);
      if (favs) this.float('♥ FAVORITE +$' + favs * SA.LOYALTY.favBonus, b.x + b.w / 2, b.y + 48, '#ffb3d9');
      SA.Audio.play('seat');
      if (p.T.critic && p.hearts >= p.max - 1) {
        this.stats.criticRave = true;
        this.float('CRITIC RAVE! STARS x2', b.x + b.w / 2, b.y + 6, SA.Art.P.gold, true);
        SA.Audio.play('promote');
      }
      if (p.T.soothe && fast) {
        for (const o of this.parties) if (o !== p && o.booth && o.state !== 'eat') { o.hearts = Math.min(o.max, o.hearts + 1); o.flash = 0.8; }
        this.float('+1 ♥ TO THE ROOM', b.x + b.w / 2, b.y + 48, '#ff9db5');
      }
      this.flags.served = true;
    }

    bus(b) {
      const sv = this.server;
      if (this.decor.captain) { // Captain's Quarters: the bowls go straight to the back
        const [tx, ty] = SA.Art.tableSpot(b, 0, 1), d = SA.LAYOUT.dish;
        this.fx.push({ x0: tx, y0: ty, x1: d.x + d.w / 2, y1: d.y, t: 0, dur: 0.55, plain: true });
      } else {
        const hi = sv.hands.indexOf(null);
        if (hi < 0) { this.float('HANDS FULL!', b.x + b.w / 2, b.y + 30, '#ffb3c1'); SA.Audio.play('full'); return; }
        sv.hands[hi] = { kind: 'tub' };
      }
      b.dirty = false; b.dirtyT = 0;
      const mult = this.action('bus');
      const bonus = Math.round(2 * mult);
      this.stats.hustle += bonus;
      this.float('TIDY +$' + bonus, b.x + b.w / 2, b.y + 30, '#bde0fe');
      SA.Audio.play('bus');
      this.flags.bussed = true;
    }

    toggleSwitch() {
      if (this.rank < 4) {
        this.float('SECRET MENU UNLOCKS AT SENIOR CONE ARTIST', 180, 46, SA.Art.P.gold, false, 'k');
        SA.Audio.play('full');
        return;
      }
      this.belt.setSecret(!this.belt.secret);
      SA.Audio.play(this.belt.secret ? 'switchOn' : 'switchOff');
      this.float(this.belt.secret ? 'SECRET MENU: DESSERT PIZZAS!' : 'BACK TO SCOOPS', 180, SA.Belt.BELT_Y - 76, this.belt.secret ? SA.Art.P.pink : '#fff', false, 'k');
    }

    // ---------------------------------------------------------------------------
    // Chrome soda fountain: tap the fountain, drop a scoop, pull a tap. The float slides onto the
    // tray at the end of the pick-up counter; your sailor carries it to the booth that asked.
    // ---------------------------------------------------------------------------
    requestDrink(p, usual) {
      const C = SA.Career, fav = this.favFor(p.type);
      let d;
      if (usual) d = { soda: usual.soda, scoop: usual.scoop, sig: null };
      else if (fav && fav.r.kind === 'drink' && Math.random() < 0.6) d = { soda: fav.r.soda, scoop: fav.r.scoop, sig: fav.name };
      else {
        const sodas = C.ownedList('soda'), flavors = C.ownedList('scoop');
        d = { soda: SA.weighted(sodas.map(v => [v, SA.ING[v].malt ? 1 : 2])), scoop: SA.weighted(flavors.map(f => [f, f === this.special ? 2 : 1])) };
      }
      p.drink = Object.assign(d, { made: false, served: false, t: this.t });
      p.flash = 0.6;
    }
    // drink orders still waiting to be made, oldest first
    drinkQueue() {
      return this.parties.filter(p => p.drink && !p.drink.made && p.booth && p.state !== 'leave').sort((a, b) => a.drink.t - b.drink.t);
    }
    fountainTarget() { return this.drinkQueue()[0] || null; }
    // Float orders live on the ticket rail: on their party's ticket while it's up, then as a float
    // slip of their own in a free spot on the rail once the desserts are done.
    floatSlips() {
      return this.parties.filter(p => p.drink && !p.drink.served && p.booth && p.state !== 'leave' &&
        !(p.ticket && this.tickets.indexOf(p.ticket) >= 0)).sort((a, b) => a.drink.t - b.drink.t);
    }
    // is this party's float order showing on the rail? (if the rail is full, the booth shows it instead)
    floatOnRail(p) {
      if (p.ticket && this.tickets.indexOf(p.ticket) >= 0) return true;
      const i = this.floatSlips().indexOf(p);
      return i >= 0 && i < this.railMax - this.tickets.length;
    }
    // the buttons the order you're making needs next (for the NEW-item glow on the thumb bar)
    nextNeeded() {
      if (this.fz.mode) {
        const tgt = this.fountainFocus(), g = this.fz.glass || {};
        if (!tgt) return [];
        return [g.scoop ? null : tgt.drink.scoop, g.soda ? null : tgt.drink.soda].filter(Boolean);
      }
      const tk = this.focusTicket();
      const it = tk && tk.items.find(i => !i.done);
      if (!it) return [];
      const r = it.recipe, a = this.belt.active();
      const b = a && a.build && a.build.kind === r.kind ? a.build : null;
      if (b && b.over) return [];
      if (r.kind === 'pizza') {
        if (!b || !b.sauce) return [r.sauce];
        return r.toppings.filter(t => b.toppings.indexOf(t) < 0).slice(0, 1);
      }
      if (!b) return [r.vessel];
      if (b.vessel !== r.vessel) return [];
      for (let i = 0; i < r.scoops.length; i++) {
        if (b.scoops[i] !== r.scoops[i]) return b.scoops.length === i ? [r.scoops[i]] : [];
      }
      if (b.scoops.length > r.scoops.length) return [];
      if (r.sauce && b.sauce !== r.sauce) return b.sauce ? [] : [r.sauce];
      return r.toppings.filter(t => b.toppings.indexOf(t) < 0).slice(0, 1);
    }
    // the order the glass in hand is heading for: the oldest one that still fits what's in it
    fountainFocus() {
      const q = this.drinkQueue(), g = this.fz.glass;
      if (!g) return q[0] || null;
      return q.find(p => (!g.scoop || g.scoop === p.drink.scoop) && (!g.soda || g.soda === p.drink.soda)) || q[0] || null;
    }
    trayFull() { return this.fz.tray.length + (this.fz.pour ? 1 : 0) >= this.trayCap; }

    tapFountain() {
      const fz = this.fz, B = SA.FOUNTAIN_BOX, fx = B.x + B.w / 2;
      if (!this.fountainOn) { this.float('SODA FOUNTAIN UNLOCKS AT JUNIOR SCOOPER', 180, 150, SA.Art.P.gold, false, 'k'); SA.Audio.play('full'); return; }
      if (fz.mode) { // second tap = dump the glass
        if (fz.glass && (fz.glass.scoop || (fz.glass.soda && !fz.glass.auto))) this.spill('DUMPED', SA.FOUNTAIN.spill);
        fz.mode = false; fz.glass = null; SA.Audio.play('trash');
        return;
      }
      if (this.trayFull()) { this.float('FLOAT TRAY FULL: PICK ONE UP', 180, 150, '#ffb3c1', false, 'k'); SA.Audio.play('full'); return; }
      if (!this.fountainTarget()) { this.float('NO FLOAT ORDERS YET', fx - 40, 150, '#fff', false, 'k'); SA.Audio.play('full'); return; }
      fz.mode = true;
      fz.glass = { soda: fz.auto, scoop: null, auto: !!fz.auto };
      if (fz.auto) { fz.auto = null; fz.autoT = this.carbT; }
      this.flags.fountain = true;
      SA.Audio.play('glass');
    }
    fountainScoop(f) {
      const g = this.fz.glass;
      if (!this.fz.mode || !g) return;
      this.belt.flash(f);
      if (g.scoop) { this.float('ONE SCOOP PER FLOAT', 180, 150, '#fff', false, 'k'); SA.Audio.play('full'); return; }
      g.scoop = f;
      SA.Audio.play('scoop', 1);
      this.checkGlass();
    }
    fountainSoda(sd) {
      const g = this.fz.glass;
      if (!this.fz.mode || !g) return;
      this.belt.flash(sd);
      if (g.soda) { this.float(g.auto ? 'ALREADY POURED: ADD THE SCOOP' : 'ALREADY POURED', 180, 150, '#fff', false, 'k'); SA.Audio.play('full'); return; }
      g.soda = sd;
      SA.Audio.play('tap');
      this.checkGlass();
    }
    checkGlass() {
      const fz = this.fz, g = fz.glass;
      if (!g.scoop || !g.soda) return;
      fz.pour = { drink: { kind: 'drink', soda: g.soda, scoop: g.scoop }, t: 0, dur: this.pourT };
      fz.mode = false; fz.glass = null;
      SA.Audio.play('fizz');
    }
    spill(label, fee) {
      this.stats.spilled++;
      this.stats.spillFee += fee;
      this.float(label + ' -$' + fee, 180, 150, '#ff6b6b', false, 'k');
    }
    updateFountain(dt) {
      if (!this.fountainOn) return;
      const fz = this.fz;
      if (fz.pour) {
        fz.pour.t += dt;
        if (fz.pour.t >= fz.pour.dur) { const d = fz.pour.drink; fz.pour = null; this.finishDrink(d); }
      }
      // Auto-Carbonator pre-pours the soda for the next float on the board
      if (this.carbOn && !fz.auto && !fz.mode) {
        const tgt = this.fountainTarget();
        if (tgt) { fz.autoT -= dt; if (fz.autoT <= 0) { fz.auto = tgt.drink.soda; SA.Audio.play('tap'); } }
      }
    }
    finishDrink(d) {
      const p = this.drinkQueue().find(q => q.drink.soda === d.soda && q.drink.scoop === d.scoop);
      if (!p) { this.spill('NOBODY ORDERED THAT', SA.ING[d.soda].malt ? SA.FOUNTAIN.maltTip : SA.FOUNTAIN.tip); SA.Audio.play('bad'); return; }
      p.drink.made = true;
      const used = this.fz.tray.map(i => i.slot);
      let slot = 0; while (used.indexOf(slot) >= 0) slot++;
      const item = { id: this.uid(), drink: Object.assign({}, d, { sig: p.drink.sig }), party: p, slot };
      this.fz.tray.push(item);
      this.fz.flash = 0.5;
      this.flags.floatMade = true;
      const fl = SA.LAYOUT.floats;
      this.belt.flyers.push({ recipe: d, x0: SA.FOUNTAIN_BOX.x + 28, y0: SA.FOUNTAIN_BOX.y + 70, x1: fl.x + fl.w / 2, y1: fl.y + 6, zone: 'f', t: 0, dur: 0.45 });
      this.float('FLOAT UP! BOOTH ' + p.booth.id, fl.x + 8, fl.y - 40, '#bde0fe');
      SA.Audio.play('good');
    }
    giveDrink(p) {
      const F = SA.FOUNTAIN, d = p.drink, b = p.booth, malt = SA.ING[d.soda].malt;
      d.served = true;
      const hearts = malt ? F.maltHearts : F.hearts;
      if (p.state !== 'eat') { p.hearts = Math.min(p.max, p.hearts + hearts); p.flash = 0.8; }
      const tip = (malt ? F.maltTip : F.tip) + (this.perk.floatTip || 0);
      this.stats.soda += tip;
      this.stats.floats++;
      if (d.sig) { this.stats.fav += SA.LOYALTY.favBonus; this.stats.favServed++; }
      this.goalEvent('float', null, 1);
      this.flags.floatServed = true;
      this.float('FIZZ! +' + hearts + '♥ +$' + tip, b.x + b.w / 2, b.y + 8, '#8fe3f4');
      if (d.sig) this.float('♥ FAVORITE +$' + SA.LOYALTY.favBonus, b.x + b.w / 2, b.y + 60, '#ffb3d9');
      SA.Audio.play('cash');
    }
    // a party left: their float on the tray or in your hands goes flat
    dropDrinks(p, label) {
      if (!p.drink || p.drink.served) return;
      const sv = this.server;
      const n0 = this.fz.tray.length;
      this.fz.tray = this.fz.tray.filter(i => i.party !== p);
      let lost = n0 - this.fz.tray.length;
      sv.hands = sv.hands.map(h => { if (h && h.kind === 'drink' && h.item.party === p) { lost++; return null; } return h; });
      if (lost && label) this.float(label, SA.LAYOUT.floats.x + 8, SA.LAYOUT.floats.y - 30, '#dee2e6');
      p.drink.served = true;
    }

    // ---------------------------------------------------------------------------
    // Host podium: the sample tray refills everyone in line once per rush wave
    // ---------------------------------------------------------------------------
    samplesVisible() { return this.samples.ready && this.queue.length > 0 && !this.done; }
    useSamples() {
      if (!this.samplesVisible()) return false;
      this.samples.ready = false;
      this.stats.samples++;
      for (const p of this.queue) { p.hearts = p.max; p.flash = 0.8; }
      this.float('FREE SAMPLES! LINE HEARTS REFILLED', 120, 70, '#ffe8a3', true);
      SA.Audio.play('samples');
      return true;
    }

    // ---------------------------------------------------------------------------
    // After-Hours Rift: floating trays bus any dirty table your sailor walks past
    // ---------------------------------------------------------------------------
    telekinesis() {
      const sv = this.server, d = SA.LAYOUT.dish;
      for (const b of this.booths) {
        if (!b.dirty || Math.hypot(sv.x - b.ax, sv.y - b.ay) > 46) continue;
        b.dirty = false; b.dirtyT = 0;
        this.stats.hustle += 2; this.stats.tele++;
        this.float('✦ TELEKINETIC TIDY +$2', b.x + b.w / 2, b.y + 30, '#d7b8ff');
        const [tx, ty] = SA.Art.tableSpot(b, 0, 1);
        this.fx.push({ x0: tx, y0: ty, x1: d.x + d.w / 2, y1: d.y, t: 0, dur: 0.7 });
        SA.Audio.play('bus');
      }
    }

    // ---------------------------------------------------------------------------
    // First-shift coaching
    // ---------------------------------------------------------------------------
    updateHints() {
      const seen = SA.Career.s.hints;
      if (this.hint && this.hint.done()) { seen[this.hint.id] = true; SA.Career.save(); this.hint = null; }
      if (this.hint) return;
      const readyBooth = () => { const p = this.parties.find(q => q.state === 'ready'); return p && p.booth ? p.booth : this.booths[0]; };
      const servingBooth = () => { const h = this.server.hands.find(k => k && k.kind === 'order'); return h && h.ready.party && h.ready.party.booth ? h.ready.party.booth : this.booths[0]; };
      const dirtyBooth = () => this.booths.find(b => b.dirty) || this.booths[0];
      const list = [
        { id: 'seat', when: () => this.queue.some(p => p.state === 'queue'), done: () => this.flags.seated, text: 'Drag waiting guests onto an empty booth. Match the party size for +$8!', at: () => { const p = this.queue.find(q => q.state === 'queue'); return { x: 30, y: (p ? p.y : 228) + 4, zone: 'f' }; } },
        { id: 'order', when: () => this.parties.some(p => p.state === 'ready'), done: () => this.flags.ordered, text: 'A raised hand means they are ready. Tap the booth to take their order.', at: () => { const b = readyBooth(); return { x: b.x + b.w / 2, y: b.y + b.h, zone: 'f' }; } },
        { id: 'build', when: () => this.tickets.length > 0, done: () => this.flags.built, text: 'Build the ticket: tap a vessel, then scoops bottom-to-top, then sauce and toppings before it reaches the pass.', at: () => ({ x: 100, y: SA.KITCHEN.barY + 2, zone: 'k' }) },
        { id: 'pickup', when: () => this.pass.some(r => !r.partial), done: () => this.flags.picked, text: 'Order up! Tap the finished order on the pass counter to pick it up.', at: () => { const ps = SA.LAYOUT.pass, r = this.pass.find(k => !k.partial); return { x: ps.x + (r ? r.slot : 2) * ps.slotW + ps.slotW / 2, y: ps.y - 20, zone: 'f' }; } },
        { id: 'serve', when: () => this.server.hands.some(h => h && h.kind === 'order'), done: () => this.flags.served, text: 'Now tap their booth to serve it. Fast service earns gold tips.', at: () => { const b = servingBooth(); return { x: b.x + b.w / 2, y: b.y + b.h, zone: 'f' }; } },
        { id: 'bus', when: () => this.booths.some(b => b.dirty), done: () => this.flags.bussed, text: 'Dirty bowls block new guests. Tap the table to bus it.', at: () => { const b = dirtyBooth(); return { x: b.x + b.w / 2, y: b.y + b.h, zone: 'f' }; } },
      ];
      // new-feature tips show the first time each feature comes up, whatever your shift count
      const fl = SA.LAYOUT.floats, FB = SA.FOUNTAIN_BOX;
      const feats = [
        { id: 'partial', above: true, when: () => this.pass.some(r => r.partial), done: () => !this.pass.some(r => r.partial), text: 'Part of a bigger order is on the counter. Make the rest on the belt, then pick it all up together.', at: () => { const ps = SA.LAYOUT.pass, r = this.pass.find(k => k.partial); return { x: ps.x + (r ? r.slot : 2) * ps.slotW + ps.slotW / 2, y: ps.y - 30, zone: 'f' }; } },
        { id: 'float', when: () => this.fountainOn && !this.fz.mode && !!this.fountainTarget(), done: () => this.flags.fountain, text: 'A guest wants a float: see the blue FLOAT line on their ticket. Tap the chrome fountain to set out a frosted glass.', at: () => ({ x: FB.x + FB.w / 2, y: FB.y + 4, zone: 'k' }) },
        { id: 'floatBuild', when: () => this.fz.mode, done: () => this.flags.floatMade || !this.fz.mode, text: 'Drop their scoop, then pull their soda tap. The strip shows what they asked for.', at: () => ({ x: 180, y: SA.KITCHEN.barY + 2, zone: 'k' }) },
        { id: 'floatServe', when: () => this.fz.tray.length > 0, done: () => this.flags.floatPicked, text: 'Float up! Tap it on the counter, then tap their booth. Floats restore hearts and add a tip.', at: () => ({ x: fl.x + fl.w / 2, y: fl.y - 20, zone: 'f' }) },
        { id: 'host', above: true, when: () => !!this.host && this.host.note > 0, done: () => !this.host || this.host.note <= 0, text: 'Your Podium Host just seated a guest who was waiting. They only use booths that fit the party exactly, so the rest is up to you.', at: () => { const b = this.host.booth || this.booths[0]; return { x: b.x + b.w / 2, y: b.y + 20, zone: 'f' }; } },
        { id: 'busboy', above: true, when: () => !!this.busboy && this.busboy.note > 0, done: () => !this.busboy || this.busboy.note <= 0, text: this.busboy && this.busboy.floor ? 'Your Head Busser clears every table as the guests leave. You never have to bus again!' : 'Your Bus Boy just cleared a table for you (he takes a small tip-out). He comes out from the back every so often; upgrade him and he comes out more.', at: () => { const b = (this.busboy && this.busboy.noteBooth) || this.booths[0]; return { x: b.x + b.w / 2, y: b.y + 20, zone: 'f' }; } },
        { id: 'samples', when: () => this.samplesVisible(), done: () => !this.samples.ready, text: 'Tap SAMPLES to hand mini cones to the whole line: everyone\'s hearts refill. Once per rush wave.', at: () => ({ x: SA.LAYOUT.samples.x, y: SA.LAYOUT.samples.y + 10, zone: 'f' }) },
      ];
      for (const h of (this.hintsOn ? list : []).concat(feats)) if (!seen[h.id] && h.when()) { this.hint = h; break; }
    }

    // ---------------------------------------------------------------------------
    // Daily goals (live) and the star rating
    // ---------------------------------------------------------------------------
    goalEvent(kind, param, amount) {
      this.daily.goals.forEach((g, i) => {
        if (g.kind !== kind || (g.p && g.p !== param)) return;
        const max = SA.GOAL_KINDS[kind].max;
        this.gp[i] = max ? Math.max(this.gp[i], amount) : this.gp[i] + amount;
        const total = max ? Math.max(g.prog, this.gp[i]) : g.prog + this.gp[i];
        if (!g.done && !this.goalHit[i] && total >= g.t) {
          this.goalHit[i] = true;
          this.float('DAILY GOAL! +$' + g.reward, 180, 96, '#7bed9f', true);
          SA.Audio.play('chain', 4);
        }
      });
    }
    goalProgress(i) { // the day's progress including this shift
      const g = this.daily.goals[i], max = SA.GOAL_KINDS[g.kind].max;
      return Math.min(g.t, max ? Math.max(g.prog, this.gp[i]) : g.prog + this.gp[i]);
    }

    cleanGrade() { const d = this.stats.dirtySec; return d < 10 ? 'A' : d < 30 ? 'B' : d < 60 ? 'C' : 'D'; }
    starRating() {
      const st = this.stats;
      const total = st.served + st.walkouts;
      const sat = total ? st.served / total : 1;
      const clean = this.cleanGrade();
      let stars = 1;
      if (sat >= 0.85) stars++;
      if ((clean === 'A' || clean === 'B') && st.bestCombo >= 5) stars++;
      if (st.criticWalk) stars = Math.max(1, stars - 1);
      if (st.criticRave) stars = Math.min(5, stars * 2);
      return { stars, sat, clean };
    }

    // ---------------------------------------------------------------------------
    // Paystub
    // ---------------------------------------------------------------------------
    paystub() {
      const st = this.stats;
      const C = SA.Career;
      const menuBonus = Math.round(st.orderTips * this.menuPct); // Menu Bonus on every order tip
      const gross = st.orderTips + menuBonus + st.matchBonus + st.hustle + st.catering + st.soda + st.fav;
      const shiftBonus = Math.round(gross * (this.type.tipMult - 1));
      const prestigeBonus = Math.round((gross + shiftBonus) * (C.prestigeMult() - 1));
      const pinBonus = Math.round((gross + shiftBonus) * this.pinPct);
      const stipend = this.scheduled ? 50 : 0;
      const welcome = this.welcome ? SA.WELCOME_BACK : 0;
      const goalBonus = this.daily.goals.reduce((a, g, i) => a + (this.goalHit[i] ? g.reward : 0), 0);
      const restock = 15;
      const trashFee = st.trashed * 2;
      const wrongFee = st.wrongFee;
      const spillFee = st.spillFee;
      const cleanFee = this.reno.tile ? 0 : Math.min(40, Math.round(st.dirtySec * 0.25)); // Ch. 1 tile: no penalty
      // loyalty punch cards: level-ups this shift, and the VIP windfall at level 10
      const loyalUps = [];
      let windfall = 0;
      for (const t in st.loyal) {
        const before = C.s.loyal[t] || 0, lv0 = C.loyaltyLevel(t, before), lv1 = C.loyaltyLevel(t, before + st.loyal[t]);
        if (lv1 <= lv0) continue;
        loyalUps.push({ type: t, from: lv0, to: lv1 });
        if (lv1 >= SA.LOYALTY.vipLv && lv0 < SA.LOYALTY.vipLv) windfall += SA.LOYALTY.windfall;
      }
      const busCut = st.busCut, hostCut = st.hostCut; // tip-outs to your Bus Boy and Podium Host
      const net = Math.max(0, gross + shiftBonus + prestigeBonus + pinBonus + stipend + welcome + goalBonus + windfall - restock - trashFee - wrongFee - spillFee - cleanFee - busCut - hostCut);
      const { stars, sat, clean } = this.starRating();
      return {
        number: this.number, typeId: this.typeId, typeName: this.type.name, typeShort: this.type.short,
        clock: SA.fmtClock(this.type.clock[0]) + ' - ' + SA.fmtClock(this.type.clock[1]),
        scheduled: this.scheduled, credit: this.scheduled ? 1 : 0.25,
        served: st.served, secret: st.secret, walkouts: st.walkouts, bestCombo: st.bestCombo, trashed: st.trashed,
        orderTips: st.orderTips, menuBonus, menuPct: this.menuPct, matchBonus: st.matchBonus, hustle: st.hustle, catering: st.catering, crewBus: st.crewBus, busCut, hostCut,
        shiftBonus, shiftMult: this.type.tipMult, prestigeBonus, prestige: C.s.prestige, pinBonus, pinSets: C.pinSetsDone(),
        stipend, restock, trashFee, wrong: st.wrong, wrongFee, rescued: st.rescued, cleanFee, clean, net, stars, sat, criticRave: st.criticRave,
        soda: st.soda, floats: st.floats, spillFee, spilled: st.spilled, fav: st.fav, favServed: st.favServed, samples: st.samples, tele: st.tele, hosted: st.hosted,
        loyal: Object.assign({}, st.loyal), loyalUps, windfall, zone: this.zone.id, zoneName: this.zone.name, tileFree: !!this.reno.tile,
        bestChain: st.bestChain, speedServes: st.speedServes,
        welcome, goalBonus, goals: this.gp.slice(), goalsDate: this.daily.date,
        goalsHit: this.daily.goals.filter((g, i) => this.goalHit[i]).map(g => ({ text: SA.Career.goalText(g), reward: g.reward })),
        review: this.review ? { rank: this.review.rank, title: this.review.title, need: this.review.need } : null,
        theme: this.theme.name, special: this.special,
        why: { sat, clean, combo: st.bestCombo },
      };
    }
  }

  SA.Shift = Shift;
})(window.SA);
