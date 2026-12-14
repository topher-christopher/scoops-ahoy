// Back-of-house: stainless conveyor with empty nautical coasters (or cookie crusts on the Secret Menu)
(function (SA) {
  'use strict';

  // Kitchen-local coordinates (see SA.KITCHEN). Coasters ride left -> right into the pass hatch.
  const K = SA.KITCHEN;
  const BELT_Y = K.beltY;          // y where coaster centres ride
  const X0 = K.beltX0, PASS_X = K.passX, SPACING = K.spacing;
  const LOAD_LEAD = K.loadLead;    // vessel drops only on coasters at least this far before the pass
  const LEN_SCALE = (PASS_X - X0) / 348; // keeps build time per coaster the same as the original belt

  function sortJoin(a) { return a.slice().sort().join(','); }
  const EXPRESS_DELAY = 0.35; // Galley Whites: a beat to see it finished before it whooshes off

  // could this build still become recipe r with more taps? (r is a bigger version of it)
  function grows(b, r) {
    if (b.kind !== r.kind) return false;
    if (!b.toppings.every(t => r.toppings.indexOf(t) >= 0) || (b.sauce && b.sauce !== r.sauce)) return false;
    if (b.kind === 'pizza') return true;
    return b.vessel === r.vessel && b.scoops.length <= r.scoops.length && b.scoops.every((f, i) => r.scoops[i] === f);
  }

  function matches(b, r) {
    if (!b || b.over || b.kind !== r.kind) return false;
    if (b.kind === 'icecream') {
      if (b.vessel !== r.vessel) return false;
      if (b.scoops.join(',') !== r.scoops.join(',')) return false;
      if ((b.sauce || '') !== (r.sauce || '')) return false;
    } else if (b.sauce !== r.sauce) return false;
    return sortJoin(b.toppings) === sortJoin(r.toppings);
  }

  class Belt {
    constructor(shift) {
      this.sh = shift;
      this.coasters = [];
      this.activeId = null;
      this.secret = false;
      this.offset = 0;
      this.flyers = [];
      this.press = {}; // button press flash timers
      for (let x = PASS_X - 30; x > X0 - 30; x -= SPACING) this.coasters.unshift(this.newCoaster(x));
    }

    get passX() { return PASS_X; }
    get beltY() { return BELT_Y; }

    speed() {
      const sh = this.sh;
      let v = (20 + 15 * sh.diff) * LEN_SCALE;
      v *= sh.phase ? sh.phase.belt : 1;
      if (SA.Career.s.gear.motor) v *= 0.9;
      return v;
    }

    newCoaster(x) {
      return { id: this.sh.uid(), x, state: this.secret ? 'crust' : 'empty', build: null, anim: 0, fall: 0, checked: false, sent: 0, drop: 0.25 };
    }

    active() {
      if (this.activeId === null) return null;
      const c = this.coasters.find(k => k.id === this.activeId);
      if (!c || c.checked || c.fall) { this.activeId = null; return null; }
      return c;
    }

    // The coaster the next vessel tap (or crust start) would land on
    lead(kind) {
      let best = null;
      const limit = PASS_X - LOAD_LEAD;
      for (const c of this.coasters) {
        if (c.checked || c.fall || c.build) continue;
        if (kind === 'crust' ? c.state !== 'crust' : c.state !== 'empty') continue;
        if (c.x < X0 + 8 || c.x > limit) continue;
        if (!best || c.x > best.x) best = c;
      }
      if (!best) { // fall back to the freshest coaster still on the line
        for (const c of this.coasters) {
          if (c.checked || c.fall || c.build) continue;
          if (kind === 'crust' ? c.state !== 'crust' : c.state !== 'empty') continue;
          if (c.x > PASS_X - 50) continue;
          if (!best || c.x < best.x) best = c;
        }
      }
      return best;
    }

    flash(id) { this.press[id] = 0.12; }

    setSecret(on) {
      this.secret = on;
      for (const c of this.coasters) {
        if (c.build || c.checked || c.fall) continue;
        c.state = on ? 'crust' : 'empty';
        c.drop = 0.2;
      }
      if (on) { const a = this.active(); if (a && a.build.kind === 'icecream') { /* keep finishing it */ } }
    }

    // ---- player actions ----------------------------------------------------
    tapVessel(v) {
      const sh = this.sh;
      this.flash(v);
      if (this.secret) { sh.float('SWITCH IS ON: CRUSTS ONLY', 180, BELT_Y - 60, SA.Art.P.pink, false, 'k'); SA.Audio.play('full'); return; }
      const c = this.lead('empty');
      if (!c) return;
      c.state = 'build';
      c.build = { kind: 'icecream', vessel: v, scoops: [], sauce: null, toppings: [], over: false };
      c.t0 = sh.t; // when the build started (the windbreaker's quick-trash grace)
      c.anim = 0.25;
      this.activeId = c.id;
      sh.flags.built = true;
      SA.Audio.play('vessel');
    }

    startPizza() {
      const c = this.lead('crust');
      if (!c) return null;
      c.state = 'build';
      c.build = { kind: 'pizza', sauce: null, toppings: [], over: false };
      c.t0 = this.sh.t;
      this.activeId = c.id;
      this.sh.flags.built = true;
      return c;
    }

    needActive() {
      this.sh.float(this.secret ? 'NO CRUST IN THE LOAD ZONE' : 'TAP A VESSEL FIRST', 180, BELT_Y - 60, '#fff', false, 'k');
      SA.Audio.play('full');
    }

    tapScoop(f) {
      this.flash(f);
      const c = this.active();
      if (!c || c.build.kind !== 'icecream') return this.needActive();
      if (c.build.scoops.length >= 3) c.build.over = true;
      else c.build.scoops.push(f);
      c.anim = 0.25;
      this.sh.revealMystery();
      SA.Audio.play('scoop', c.build.scoops.length);
    }

    tapSauce(s) {
      this.flash(s);
      const c = this.active();
      if (!c || c.build.kind !== 'icecream') return this.needActive();
      if (c.build.sauce) c.build.over = true;
      else c.build.sauce = s;
      SA.Audio.play('sauce');
    }

    tapPizzaSauce(s) {
      this.flash(s);
      // like a vessel tap: sauce starts a fresh pizza unless the active one is still unsauced
      let c = this.active();
      if (!c || c.build.kind !== 'pizza' || c.build.sauce) c = this.startPizza();
      if (!c) return this.needActive();
      c.build.sauce = s;
      this.sh.revealMystery();
      SA.Audio.play('sauce');
    }

    tapTopping(t) {
      this.flash(t);
      let c = this.active();
      if (!c && this.secret) c = this.startPizza();
      if (!c) return this.needActive();
      if (c.build.toppings.indexOf(t) >= 0) c.build.over = true;
      c.build.toppings.push(t);
      SA.Audio.play('topping');
    }

    trash() {
      this.flash('trash');
      const c = this.active();
      if (!c) { SA.Audio.play('full'); return; }
      this.dump(c, 'TRASHED');
    }

    dump(c, label) {
      c.fall = 0.001;
      if (c.id === this.activeId) this.activeId = null;
      this.sh.onTrash(label, c.x, c);
    }

    // ---- simulation -------------------------------------------------------
    update(dt) {
      const v = this.speed();
      this.offset = (this.offset + v * dt) % 8;
      for (const p in this.press) { this.press[p] -= dt; if (this.press[p] <= 0) delete this.press[p]; }
      for (const c of this.coasters) {
        c.x += v * dt;
        if (this.sh.express && c.build && !c.checked && !c.fall) this.express(c, dt);
        if (c.anim > 0) c.anim = Math.max(0, c.anim - dt);
        if (c.drop > 0) c.drop = Math.max(0, c.drop - dt);
        if (c.fall) c.fall += dt * 2.5;
        if (!c.checked && c.x >= PASS_X) {
          c.checked = true;
          if (c.fall) { /* already gone */ }
          else if (c.build && (c.build.kind === 'pizza' ? (c.build.sauce || c.build.toppings.length) : true)) this.evaluate(c);
          if (c.id === this.activeId) this.activeId = null;
        }
      }
      this.coasters = this.coasters.filter(c => c.x < PASS_X + 16 && (!c.fall || c.fall < 1));
      const first = this.coasters[0];
      if (!first || first.x > X0 - 30 + SPACING) {
        const x = first ? first.x - SPACING : X0 - 30;
        this.coasters.unshift(this.newCoaster(x));
      }
      for (const f of this.flyers) f.t += dt;
      this.flyers = this.flyers.filter(f => f.t < f.dur);
    }

    // Ship's Galley Whites: a finished dessert that matches an open ticket (and isn't still on its
    // way to becoming a bigger order on the rail) leaves the belt for the counter right away.
    express(c, dt) {
      const b = c.build, sig = JSON.stringify(b);
      if (c.expSig !== sig) { c.expSig = sig; c.expT = 0; }
      if (b.over || (b.kind === 'pizza' && !b.sauce) || !this.sh.findMatch(b)) { c.expT = 0; return; }
      for (const tk of this.sh.tickets) for (const it of tk.items) {
        if (!it.done && !matches(b, it.recipe) && grows(b, it.recipe)) { c.expT = 0; return; }
      }
      c.expT += dt;
      if (c.expT < EXPRESS_DELAY) return;
      c.checked = true;
      if (c.id === this.activeId) this.activeId = null;
      this.sh.float('EXPRESS!', SA.clamp(c.x, 40, 280), BELT_Y - 40, '#ffe8a3', false, 'k');
      this.evaluate(c);
    }

    evaluate(c) {
      const sh = this.sh;
      const hit = sh.findMatch(c.build);
      if (hit) {
        c.sent = 1;
        sh.onItemBuilt(hit.ticket, hit.item, c);
      } else {
        this.dump(c, 'WRONG ORDER');
      }
    }

    // ---- rendering (kitchen-local; caller translates to the kitchen top) ----
    draw(ctx, t) {
      const A = SA.Art, P = A.P;
      const top = BELT_Y - 14, h = 28;
      // rubber belt with moving treads
      ctx.fillStyle = '#3d4049'; ctx.beginPath(); ctx.roundRect(-4, top, PASS_X + 8, h, 6); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.rect(0, top, PASS_X + 4, h); ctx.clip();
      ctx.strokeStyle = '#2a2c33'; ctx.lineWidth = 2;
      for (let x = (this.offset * 1.5) % 12 - 12; x < PASS_X + 12; x += 12) { ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x - 5, top + h); ctx.stroke(); }
      ctx.restore();
      A.shape(ctx, P.steel, p => p.roundRect(-4, top - 3, PASS_X + 8, 5, 2.5), { cel: false, lw: 1 });
      A.shape(ctx, P.steel, p => p.roundRect(-4, top + h - 2, PASS_X + 8, 6, 3), { cel: false, lw: 1 });
      // load zone
      const limit = PASS_X - LOAD_LEAD;
      const zc = this.secret ? P.pink : '#2f9e6e';
      ctx.save(); ctx.setLineDash([5, 4]); ctx.strokeStyle = zc; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(X0, top + h + 7); ctx.lineTo(limit, top + h + 7); ctx.stroke(); ctx.restore();
      ctx.fillStyle = zc; ctx.beginPath(); ctx.roundRect(limit - 1, top - 16, 2, h + 25, 1); ctx.fill();
      A.text(ctx, '▸ ' + (this.secret ? 'CRUST ZONE' : 'LOAD ZONE'), X0, top - 9, { size: 7.5, col: zc, align: 'left' });

      const act = this.active();
      const leadC = act ? null : (this.secret ? this.lead('crust') : this.lead('empty'));
      ctx.save();
      ctx.beginPath(); ctx.rect(-6, K.beltTop, PASS_X + 8, K.barY - K.beltTop); ctx.clip();
      for (const c of this.coasters) {
        if (c.sent) continue;
        let y = BELT_Y;
        let alpha = 1;
        if (c.fall) { y += c.fall * c.fall * 40; alpha = Math.max(0, 1 - c.fall); }
        ctx.globalAlpha = alpha;
        const cx = c.x;
        A.blit(ctx, A.coasterSprite(), cx, y);
        if (c.id === this.activeId) {
          ctx.save(); ctx.strokeStyle = P.gold; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.ellipse(cx, y, 21, 7, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
        }
        const dropOff = c.drop > 0 ? -Math.round(c.drop * 40) : 0;
        if (c.state === 'crust' && !c.build) A.drawBuild(ctx, { kind: 'pizza', sauce: null, toppings: [] }, cx, y + 2 + dropOff, 1);
        if (c.build) A.drawBuild(ctx, c.build, cx, y + 2, 1, { squash: c.anim > 0 ? c.anim / 0.25 : 0 });
        if (c.build && c.build.over) A.text(ctx, '✕', cx + 14, y - 30, { size: 13, col: P.red, ol: '#fff', olw: 3 });
        ctx.globalAlpha = 1;
        if (c === leadC) {
          const bob = Math.sin(t * 6) * 1.5;
          const my = y - (c.state === 'crust' ? 26 : 22) + bob;
          A.shape(ctx, this.secret ? P.pink : '#57cc99', p => { p.roundRect(cx - 16, my - 12, 32, 12, 6); p.moveTo(cx - 4, my - 0.5); p.lineTo(cx, my + 5); p.lineTo(cx + 4, my - 0.5); }, { cel: false, lw: 1.2 });
          A.text(ctx, 'NEXT', cx, my - 5.5, { size: 7.5, col: '#0b2b1f' });
        }
      }
      ctx.restore();
    }

    // fly-ups from the belt to the pass / ticket rail: drawn in screen space by the renderer
    drawFlyers(ctx, toScreen) {
      for (const f of this.flyers) {
        const k = f.t / f.dur;
        const a = toScreen(f.x0, f.y0, 'k'), b = toScreen(f.x1, f.y1, f.zone || 'f');
        const x = a.x + (b.x - a.x) * k;
        const y = a.y + (b.y - a.y) * k - Math.sin(k * Math.PI) * 40;
        SA.Art.drawBuild(ctx, f.recipe, x, y, 1 - 0.45 * k);
      }
    }
  }

  Belt.matches = matches;
  Belt.BELT_Y = BELT_Y;
  SA.Belt = Belt;
})(window.SA);
