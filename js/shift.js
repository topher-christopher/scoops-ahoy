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
      this.booths = SA.BOOTHS.filter(b => s.rank >= b.rank).map(b => Object.assign({}, b, { party: null, dirty: false, dirtyT: 0, served: null }));
      this.locked = SA.BOOTHS.filter(b => s.rank < b.rank);
      this.queue = [];
      this.parties = [];
      this.tickets = [];
      this.railMax = s.gear.rail ? 4 : 3;
      this.pass = [];
      const home = SA.LAYOUT.serverHome;
      this.server = { x: home.x, y: home.y, tasks: [], current: null, actT: 0, hands: new Array(s.gear.tray ? 3 : 2).fill(null), walking: false };
      this.srvSpeed = 64 * (s.gear.skates ? 1.25 : 1);
      this.chain = { type: null, count: 0, flash: 0 };
      this.combo = 0;
      this.freezerUsed = !s.gear.freezer;
      this.stats = {
        orderTips: 0, matchBonus: 0, hustle: 0, catering: 0, served: 0, secret: 0, walkouts: 0, trashed: 0,
        bestCombo: 0, dirtySec: 0, criticRave: false, criticWalk: false, speedServes: 0, turnedAway: 0, orders: 0, bestChain: 0,
      };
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
      if (this.done) { this.doneT += dt; this.belt.update(dt); return; }
      this.t += dt;

      if (!this.lastCall) {
        const frac = this.t / this.len;
        let idx = this.type.phases.findIndex(p => frac < p.until);
        if (idx < 0) idx = this.type.phases.length - 1;
        if (idx !== this.phaseIdx) {
          this.phaseIdx = idx;
          this.showBanner(this.phase.name, idx % 2 ? 'CUSTOMERS SURGING - BELT SPEEDING UP' : 'BREATHE. BUS TABLES. PREP THE PICKY ONES.');
          SA.Audio.play('phase');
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
          if (Math.random() < this.phase.group + (this.theme.group || 0) + (this.finalRush() ? 0.1 : 0)) this.spawnParty();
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
      this.updateServer(dt);
      this.belt.update(dt);

      for (const b of this.booths) if (b.dirty) { b.dirtyT += dt; if (b.dirtyT > 5) this.stats.dirtySec += dt; }

      if (this.lastCall && (this.floorClear() || this.lastCallT > 150)) {
        this.done = true; this.doneT = 0;
        this.tickets = [];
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

    // ---------------------------------------------------------------------------
    // Customers
    // ---------------------------------------------------------------------------
    pickType() {
      const entries = [];
      for (const id in SA.CUSTOMERS) {
        const T = SA.CUSTOMERS[id];
        if (T.weight <= 0 || this.number < T.shift || this.rank < T.rank) continue;
        if (id === 'teens' && !this.booths.some(b => b.cap >= 4)) continue;
        entries.push([id, T.weight * ((this.theme.custMul && this.theme.custMul[id]) || 1)]);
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
      const p = {
        id: this.uid(), type: typeId, T, size, hearts: T.hearts, max: T.hearts, state: 'arrive',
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
      const p = {
        id: this.uid(), type: 'shopper', T, size: 1, hearts: T.hearts + 1, max: T.hearts + 1, state: 'arrive',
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
      return items;
    }

    genIceCream(o) {
      const C = SA.Career;
      const vessels = C.ownedList('vessel'), flavors = C.ownedList('scoop'), sauces = C.ownedList('sauce'), tops = C.ownedList('topping');
      const th = this.theme;
      const vessel = SA.weighted(vessels.map(v => [v, (v === 'boat' ? 2 : 4) * ((th.vessel && th.vessel[v]) || 1)]));
      let ns;
      if (vessel === 'boat') ns = o.simple ? 2 : 3;
      else if (o.simple) ns = 1;
      else ns = SA.weighted(th.scoops || [[1, 45 - 15 * o.picky], [2, 40], [3, 15 + 20 * o.picky + (o.critic ? 20 : 0)]]);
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
      const decayBase = this.type.patience * this.phase.decay * (1 + 0.25 * this.diff) * (this.theme.decay || 1);
      const cush = this.gear.cushions ? 0.85 : 1;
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
        switch (p.state) {
          case 'arrive': if (arrived) p.state = 'queue'; p.hearts -= dt * decayBase / 18; break;
          case 'queue': p.hearts -= dt * decayBase / 18; break;
          case 'toSeat': if (arrived) { p.state = 'read'; p.t = p.T.read * (this.typeId === 'closing' ? 0.8 : 1); } break;
          case 'read': p.t -= dt; if (p.t <= 0) p.state = 'ready'; break;
          case 'ready': p.hearts -= dt * decayBase * cush * crit / 12; break;
          case 'waitFood': p.hearts -= dt * decayBase * cush * crit / 21; break;
          case 'eat': p.t -= dt; if (p.t <= 0) this.partyLeaves(p); break;
          case 'leave': if (arrived) p.gone = true; break;
        }
        if (p.hearts <= 0 && ['arrive', 'queue', 'read', 'ready', 'waitFood'].indexOf(p.state) >= 0) this.walkout(p);
      }
      this.parties = this.parties.filter(p => !p.gone);
    }

    canSeat(p, b) {
      return !!p && (p.state === 'queue' || p.state === 'arrive') && !b.party && !b.dirty && b.cap >= p.size;
    }

    seat(p, b) {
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
      const mult = this.action('seat');
      if (p.size === b.cap) {
        this.goalEvent('match', null, 1);
        const bonus = Math.round(8 * mult);
        this.stats.matchBonus += bonus;
        this.float('TABLE MATCH +$' + bonus, b.x + b.w / 2, b.y + 22, SA.Art.P.gold);
      }
      SA.Audio.play('seat');
      this.flags.seated = true;
      this.selected = null;
      return true;
    }

    action(type) {
      const ch = this.chain;
      if (ch.type === type) ch.count++;
      else { ch.count = (this.gear.jukebox && ch.count >= 2) ? 2 : 1; ch.type = type; }
      this.stats.bestChain = Math.max(this.stats.bestChain, ch.count);
      this.goalEvent('chain', null, ch.count);
      if (ch.count >= 2) { SA.Audio.play('chain', ch.count); ch.flash = 0.7; }
      return SA.chainMult(ch.count);
    }

    partyLeaves(p) {
      const b = p.booth;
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
      const d = SA.LAYOUT.dish;
      return { x: d.x + d.w / 2 - 6, y: d.y - 2 };
    }

    updateServer(dt) {
      const sv = this.server;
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
        if (p && p.state === 'waitFood') {
          const hi = sv.hands.findIndex(h => h && h.kind === 'order' && h.ready.party === p);
          if (hi >= 0) { const r = sv.hands[hi].ready; sv.hands[hi] = null; this.serve(p, r); return; }
        }
        if (p && p.state === 'ready') { this.takeOrder(p); return; }
        if (b.dirty) { this.bus(b); return; }
        if (p && p.state === 'waitFood') this.float('ORDER NOT IN HAND', b.x + b.w / 2, b.y + 30, '#fff');
        return;
      }
      if (task.kind === 'pass' || task.kind === 'dish') this.dropTubs();
      if (task.kind === 'pass') {
        const r = task.ready;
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
      for (let i = 0; i < SA.LAYOUT.pass.slots; i++) if (used.indexOf(i) < 0) return i;
      return SA.LAYOUT.pass.slots - 1;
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
      if (!allDone) {
        this.belt.flyers.push({ recipe: it.recipe, x0: coaster.x, y0: SA.Belt.BELT_Y, x1: this.ticketX(tk) + SA.railGeom(this.railMax).w / 2, y1: 44, zone: 'k', t: 0, dur: 0.4 });
        return;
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
        return;
      }
      const slot = this.freePassSlot();
      const ready = { id: this.uid(), ticket: tk, party: tk.party, slot };
      this.pass.push(ready);
      this.belt.flyers.push({ recipe: it.recipe, x0: coaster.x, y0: SA.Belt.BELT_Y, x1: ps.x + slot * ps.slotW + ps.slotW / 2, y1: ps.y + 6, zone: 'f', t: 0, dur: 0.45 });
      this.float('ORDER UP! BOOTH ' + tk.label, ps.x + ps.w / 2, ps.y - 40, '#ffffff');
    }

    onTrash(label, x) {
      this.stats.trashed++;
      if (!this.freezerUsed && this.combo > 0) { this.freezerUsed = true; this.float('DEEP-FREEZE SAVED YOUR COMBO', 180, SA.Belt.BELT_Y - 76, '#bde0fe', false, 'k'); }
      else this.combo = 0;
      this.float(label + ' -$2', SA.clamp(x, 50, 300), SA.Belt.BELT_Y - 50, '#ff6b6b', false, 'k');
      SA.Audio.play(label === 'WRONG ORDER' ? 'bad' : 'trash');
    }

    serve(p, ready) {
      const tk = ready.ticket;
      const base = tk.items.reduce((a, i) => a + this.itemValue(i.recipe), 0) + (this.gear.bell ? 2 : 0);
      const pizzas = tk.items.filter(i => i.recipe.kind === 'pizza').length;
      const fast = p.hearts >= 4;
      const speed = fast ? (p.T.speedBonus || 4) : 0;
      const mult = this.action('serve');
      let tip = (base + speed) * mult * (tk.comboMult || 1);
      if (p.T.tipMult) tip *= p.T.tipMult;
      if (p.regular) tip *= 1.25;
      if (fast && this.type.speedTip) tip *= 1 + this.type.speedTip;
      tip += pizzas * 5;
      p.tip = Math.round(tip);
      p.state = 'eat';
      p.t = (p.T.batch ? 9 : 7) * this.type.eat;
      p.booth.served = tk.items.map(i => i.recipe);
      this.stats.served++;
      this.stats.secret += pizzas;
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
      if (pizzas) this.float('SECRET STASH +$' + pizzas * 5, b.x + b.w / 2, b.y + 34, SA.Art.P.pink);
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
      const hi = sv.hands.indexOf(null);
      if (hi < 0) { this.float('HANDS FULL!', b.x + b.w / 2, b.y + 30, '#ffb3c1'); SA.Audio.play('full'); return; }
      sv.hands[hi] = { kind: 'tub' };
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
    // First-shift coaching
    // ---------------------------------------------------------------------------
    updateHints() {
      if (!this.hintsOn) return;
      const seen = SA.Career.s.hints;
      if (this.hint && this.hint.done()) { seen[this.hint.id] = true; SA.Career.save(); this.hint = null; }
      if (this.hint) return;
      const readyBooth = () => { const p = this.parties.find(q => q.state === 'ready'); return p && p.booth ? p.booth : this.booths[0]; };
      const servingBooth = () => { const h = this.server.hands.find(k => k && k.kind === 'order'); return h && h.ready.party && h.ready.party.booth ? h.ready.party.booth : this.booths[0]; };
      const dirtyBooth = () => this.booths.find(b => b.dirty) || this.booths[0];
      const list = [
        { id: 'seat', when: () => this.queue.some(p => p.state === 'queue'), done: () => this.flags.seated, text: 'Drag waiting guests onto an empty booth. Match the party size for +$8!', at: () => ({ x: 30, y: 100, zone: 'f' }) },
        { id: 'order', when: () => this.parties.some(p => p.state === 'ready'), done: () => this.flags.ordered, text: 'A raised hand means they are ready. Tap the booth to take their order.', at: () => { const b = readyBooth(); return { x: b.x + b.w / 2, y: b.y + b.h, zone: 'f' }; } },
        { id: 'build', when: () => this.tickets.length > 0, done: () => this.flags.built, text: 'Build the ticket: tap a vessel, then scoops bottom-to-top, then sauce and toppings before it reaches the pass.', at: () => ({ x: 100, y: SA.KITCHEN.barY + 2, zone: 'k' }) },
        { id: 'pickup', when: () => this.pass.length > 0, done: () => this.flags.picked, text: 'Order up! Tap the finished order on the pass counter to pick it up.', at: () => { const ps = SA.LAYOUT.pass, r = this.pass[0]; return { x: ps.x + (r ? r.slot : 2) * ps.slotW + ps.slotW / 2, y: ps.y - 20, zone: 'f' }; } },
        { id: 'serve', when: () => this.server.hands.some(h => h && h.kind === 'order'), done: () => this.flags.served, text: 'Now tap their booth to serve it. Fast service earns gold tips.', at: () => { const b = servingBooth(); return { x: b.x + b.w / 2, y: b.y + b.h, zone: 'f' }; } },
        { id: 'bus', when: () => this.booths.some(b => b.dirty), done: () => this.flags.bussed, text: 'Dirty bowls block new guests. Tap the table to bus it.', at: () => { const b = dirtyBooth(); return { x: b.x + b.w / 2, y: b.y + b.h, zone: 'f' }; } },
      ];
      for (const h of list) if (!seen[h.id] && h.when()) { this.hint = h; break; }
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
      const gross = st.orderTips + st.matchBonus + st.hustle + st.catering;
      const shiftBonus = Math.round(gross * (this.type.tipMult - 1));
      const prestigeBonus = Math.round((gross + shiftBonus) * (C.prestigeMult() - 1));
      const stipend = this.scheduled ? 50 : 0;
      const welcome = this.welcome ? SA.WELCOME_BACK : 0;
      const goalBonus = this.daily.goals.reduce((a, g, i) => a + (this.goalHit[i] ? g.reward : 0), 0);
      const restock = 15;
      const trashFee = st.trashed * 2;
      const cleanFee = Math.min(40, Math.round(st.dirtySec * 0.25));
      const net = Math.max(0, gross + shiftBonus + prestigeBonus + stipend + welcome + goalBonus - restock - trashFee - cleanFee);
      const { stars, sat, clean } = this.starRating();
      return {
        number: this.number, typeId: this.typeId, typeName: this.type.name, typeShort: this.type.short,
        clock: SA.fmtClock(this.type.clock[0]) + ' - ' + SA.fmtClock(this.type.clock[1]),
        scheduled: this.scheduled, credit: this.scheduled ? 1 : 0.25,
        served: st.served, secret: st.secret, walkouts: st.walkouts, bestCombo: st.bestCombo, trashed: st.trashed,
        orderTips: st.orderTips, matchBonus: st.matchBonus, hustle: st.hustle, catering: st.catering,
        shiftBonus, shiftMult: this.type.tipMult, prestigeBonus, prestige: C.s.prestige,
        stipend, restock, trashFee, cleanFee, clean, net, stars, sat, criticRave: st.criticRave,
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
