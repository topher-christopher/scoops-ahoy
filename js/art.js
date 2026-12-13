// Scoops Ahoy art: smooth storybook-cartoon placeholders drawn with canvas paths and cached
// as crisp sprites at the device's pixel density. Every visual has a named slot: list a PNG
// for that slot in art/manifest.js and it replaces the drawn placeholder (see art/README.md).
(function (SA) {
  'use strict';

  const P = {
    ink: '#2e2442', gold: '#ffd23f', gold2: '#d4a72c', pink: '#ff4fa3', red: '#e0524f', red2: '#b5202e',
    navy: '#1f2d52', navy2: '#24365f', navy3: '#16213d', paper: '#fffaf0', cream: '#fff4e2', mint: '#57cc99',
    neon: '#3cf0ff', steel: '#cfd8e2', steelDark: '#7d8794', floor: '#f1e4cc', wall: '#a9d8e6', wood: '#7a4f36',
    sky: '#9fb3d9', white: '#ffffff', green: '#2ec27e', orange: '#ff9f43', mad: '#ff6b6b',
  };
  const OL = P.ink;
  const LW = 1.6;

  // roundRect arrived in Safari 16 / Chrome 99; older phones get this small fallback.
  if (typeof CanvasRenderingContext2D !== 'undefined' && !CanvasRenderingContext2D.prototype.roundRect) {
    CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
      r = Math.max(0, Math.min(Array.isArray(r) ? r[0] : (r || 0), Math.abs(w) / 2, Math.abs(h) / 2));
      this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r);
      this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
      return this;
    };
  }
  const FONT = '"SF Pro Rounded", ui-rounded, "Nunito", "Arial Rounded MT Bold", "Trebuchet MS", system-ui, sans-serif';

  // ---------------------------------------------------------------------------
  // colour + path helpers
  // ---------------------------------------------------------------------------
  function hx(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); }
  function hex(a) { return '#' + a.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join(''); }
  function mix(a, b, k) { const x = hx(a), y = hx(b); return hex(x.map((v, i) => v + (y[i] - v) * k)); }
  const lt = (h, k) => mix(h, '#ffffff', k);
  const dk = (h, k) => mix(h, '#1d1233', k);

  // Fill a path with a flat colour, a cel-shaded rim on the lower right, and an ink outline.
  function shape(c, col, path, o) {
    o = o || {};
    c.beginPath(); path(c);
    c.fillStyle = col; c.fill();
    if (o.cel !== false) {
      c.save(); c.beginPath(); path(c); c.clip();
      c.fillStyle = dk(col, o.shade || 0.2); c.fillRect(-500, -500, 1500, 1500);
      c.translate(-(o.sx == null ? 2.2 : o.sx), -(o.sy == null ? 2.4 : o.sy));
      c.beginPath(); path(c); c.fillStyle = col; c.fill();
      c.restore();
    }
    if (o.stroke !== false) {
      c.beginPath(); path(c);
      c.lineWidth = o.lw || LW; c.lineJoin = 'round'; c.lineCap = 'round'; c.strokeStyle = o.ol || OL; c.stroke();
    }
  }
  function shine(c, x, y, rx, ry, a) {
    c.save(); c.globalAlpha = a == null ? 0.5 : a; c.fillStyle = '#fff';
    c.beginPath(); c.ellipse(x, y, rx, ry, -0.5, 0, Math.PI * 2); c.fill(); c.restore();
  }
  function text(c, s, x, y, o) {
    o = o || {};
    c.font = (o.w || 800) + ' ' + (o.size || 10) + 'px ' + FONT;
    c.textAlign = o.align || 'center'; c.textBaseline = o.base || 'middle';
    if (o.ol) { c.lineWidth = o.olw || 3; c.lineJoin = 'round'; c.strokeStyle = o.ol; c.strokeText(s, x, y); }
    c.fillStyle = o.col || '#fff'; c.fillText(s, x, y);
  }
  function measure(c, s, size, w) { c.font = (w || 800) + ' ' + (size || 10) + 'px ' + FONT; return c.measureText(s).width; }
  function rr(c, x, y, w, h, r, col) { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); }

  // ---------------------------------------------------------------------------
  // Sprite cache (rendered at device resolution)
  // ---------------------------------------------------------------------------
  let PX = 2;
  const cache = new Map();
  function setScale(px) { px = Math.min(4, Math.max(1, px)); if (Math.abs(px - PX) > 0.01) { PX = px; cache.clear(); bgCache.clear(); } }
  function sprite(key, sc, w, h, ax, ay, fn) {
    const k = key + '@' + sc;
    let s = cache.get(k);
    if (!s) {
      if (cache.size > 700) cache.clear();
      const r = PX * sc;
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.ceil(w * r)); cv.height = Math.max(1, Math.ceil(h * r));
      const g = cv.getContext('2d');
      g.scale(r, r); g.translate(ax, ay);
      fn(g);
      s = { cv, w: w * sc, h: h * sc, ax: ax * sc, ay: ay * sc };
      cache.set(k, s);
    }
    return s;
  }
  function blit(c, s, x, y) { c.drawImage(s.cv, x - s.ax, y - s.ay, s.w, s.h); }

  // ---------------------------------------------------------------------------
  // Art slots: your own PNGs (listed in art/manifest.js) replace these drawings.
  // Box sizes are logical units; paint at 3x (e.g. a 24x30 slot -> 72x90 px PNG).
  // ax/ay = anchor point inside the box (where the game positions it).
  // ---------------------------------------------------------------------------
  const SLOTS = {};
  function spec(key, w, h, ax, ay, desc) { SLOTS[key] = { w, h, ax, ay, desc }; }
  spec('vessel.cone', 24, 30, 12, 30, 'Waffle cone. Anchor: tip at bottom centre. Scoops stack from the top edge.');
  spec('vessel.cup', 26, 26, 13, 26, 'Scoops paper cup. Anchor: bottom centre. Scoops stack from the top edge.');
  spec('vessel.boat', 48, 16, 24, 16, 'Banana-boat dish. Anchor: bottom centre. Scoops sit side by side on top.');
  ['butterscotch', 'chocolate', 'strawberry', 'mint', 'jubilee'].forEach(f => spec('scoop.' + f, 22, 20, 11, 11, 'One scoop. Anchor: centre of the ball. Stacked 9.5 units apart.'));
  ['fudge', 'caramel'].forEach(s => spec('sauce.' + s, 22, 16, 11, 10, 'Sauce drizzle laid over the top scoop. Anchor: top scoop centre.'));
  spec('topping.whip', 18, 18, 9, 18, 'Whipped cream. Anchor: bottom centre, sits on top of the top scoop.');
  spec('topping.cherry', 12, 16, 6, 14, 'Cherry with stem. Anchor: centre-bottom of the cherry ball.');
  spec('topping.sprinkles', 20, 12, 10, 8, 'Sprinkles scattered on the top scoop. Anchor: top scoop centre.');
  spec('topping.oreo', 22, 14, 11, 9, 'Cookie crumbles on the top scoop. Anchor: top scoop centre.');
  spec('crust', 40, 16, 20, 12, 'Secret-menu cookie-crust pizza base (3/4 view). Anchor: centre of the crust top.');
  ['chocsauce', 'strawpuree'].forEach(s => spec('pizzasauce.' + s, 32, 12, 16, 7, 'Pizza sauce layer. Anchor: centre of the crust top.'));
  spec('coaster', 40, 14, 20, 7, 'Empty belt coaster (3/4 view). Anchor: centre.');
  Object.keys(SA.CUSTOMERS).forEach(t => {
    spec('guest.' + t + '.stand', 48, 72, 24, 70, 'Standing ' + SA.CUSTOMERS[t].name + ' guest. Anchor: between the feet.');
    spec('guest.' + t + '.sit', 52, 64, 26, 52, 'Seated guest, upper body (the table hides the rest). Anchor: waist at the table-top line.');
    spec('guest.' + t + '.hand', 52, 64, 26, 52, 'Seated guest with a hand raised (ready to order). Same box as .sit.');
  });
  spec('server.stand', 52, 76, 26, 74, 'Your sailor server, standing. Anchor: between the feet.');
  spec('server.walk', 52, 76, 26, 74, 'Server mid-stride (alternates with .stand while walking).');
  ['booth', 'corner'].forEach(k => {
    spec(k + '.back', 148, 100, 2, 2, (k === 'corner' ? '4-top corner booth' : '2-top booth') + ' bench back, drawn behind the guests. Box = the booth footprint (144x96) plus a 2-unit margin.');
    spec(k + '.front', 148, 100, 2, 2, 'Table and pedestal, drawn in front of the guests. Same box as .back.');
  });
  spec('stool.back', 66, 60, 2, 2, 'Counter stool seat, behind the guest.');
  spec('stool.front', 66, 60, 2, 2, 'Little round cafe table, in front of the guest.');
  spec('bg.floor', 360, 300, 0, 0, 'The whole parlor floor including the back wall strip (top 38 units) and the pass counter (bottom 48 units).');
  spec('bg.wall', 360, 160, 0, 160, 'Extra wall above the floor on tall phones. Anchor: bottom-left (it grows upward).');
  spec('bg.kitchen', 360, 310, 0, 0, 'Kitchen: ticket rail, recipe strip, backsplash and belt frame, thumb-bar backdrop.');
  Object.keys(SA.ING).forEach(id => spec('icon.' + id, 32, 32, 16, 16, 'Thumb-bar button icon for ' + SA.ING[id].name + '. Anchor: centre.'));
  spec('icon.trash', 32, 32, 16, 16, 'Thumb-bar trash button icon.');
  spec('decor.portholes', 24, 24, 12, 12, 'One porthole window (drawn twice on the back wall). Anchor: centre.');
  spec('decor.wheel', 28, 28, 14, 14, "Ship's wheel on the back wall. Anchor: centre.");
  spec('decor.lifering', 26, 26, 13, 13, 'Life ring on the back wall. Anchor: centre.');
  spec('decor.aquarium', 58, 25, 0, 0, 'Wall aquarium, top-right of the back wall. Anchor: top-left.');
  spec('decor.palms', 40, 44, 20, 44, 'Potted palm in the bottom-left corner of the floor. Anchor: bottom centre of the pot.');
  spec('decor.floor', 360, 214, 0, 0, 'Floor-wax overlay (shine / subtle tiles) over the open floor. Anchor: top-left of the floor below the wall.');
  spec('decor.neon', 38, 14, 19, 7, 'Neon OPEN sign over the door. Anchor: centre.');
  spec('decor.arcade', 22, 54, 0, 0, 'Arcade cabinet in the bottom-left corner. Anchor: top-left.');
  spec('decor.disco', 14, 14, 7, 7, 'Disco ball hanging over the aisle. Anchor: centre.');

  const slotImgs = {};
  function loadSlots() {
    const man = SA.ART_MANIFEST || {};
    for (const k in man) {
      if (!man[k]) continue;
      const img = new Image();
      img.onload = () => { slotImgs[k] = img; cache.clear(); bgCache.clear(); };
      img.onerror = () => console.warn('Scoops Ahoy art slot "' + k + '" could not load ' + man[k]);
      img.src = man[k];
    }
  }
  function slot(c, key, x, y, sc) {
    const img = slotImgs[key];
    if (!img) return false;
    const s = SLOTS[key] || { w: img.width / 3, h: img.height / 3, ax: 0, ay: 0 };
    sc = sc || 1;
    c.drawImage(img, x - s.ax * sc, y - s.ay * sc, s.w * sc, s.h * sc);
    return true;
  }
  const hasSlot = (k) => !!slotImgs[k];

  // ---------------------------------------------------------------------------
  // Desserts
  // ---------------------------------------------------------------------------
  function flav(f) { return SA.ING[f].col; }

  function drawVessel(g, v) { // origin = base centre; returns y of the rim top
    if (v === 'cone') {
      if (slot(g, 'vessel.cone', 0, 0)) return -30;
      const body = p => { p.moveTo(-10, -24); p.lineTo(10, -24); p.lineTo(1.2, -0.5); p.quadraticCurveTo(0, 1.4, -1.2, -0.5); p.closePath(); };
      shape(g, '#e3a556', body, { sx: 2, sy: 0 });
      g.save(); g.beginPath(); body(g); g.clip(); g.strokeStyle = dk('#e3a556', 0.3); g.lineWidth = 0.9;
      for (let k = -40; k < 30; k += 5) { g.beginPath(); g.moveTo(k, -30); g.lineTo(k + 30, 0); g.moveTo(k + 30, -30); g.lineTo(k, 0); g.stroke(); }
      g.restore();
      shape(g, '#cf8c3c', p => p.roundRect(-11.5, -28, 23, 6, 3), { cel: false });
      shine(g, -6, -26, 3, 0.9, 0.45);
      return -28;
    }
    if (v === 'cup') {
      if (slot(g, 'vessel.cup', 0, 0)) return -26;
      const body = p => { p.moveTo(-11, -20); p.lineTo(11, -20); p.lineTo(8, 0); p.lineTo(-8, 0); p.closePath(); };
      shape(g, '#fbfbf8', body, { sx: 2, sy: 0 });
      g.save(); g.beginPath(); body(g); g.clip();
      for (let k = -12, i = 0; k < 12; k += 6, i++) { g.fillStyle = i % 2 ? '#e63946' : '#1d3557'; g.fillRect(k + 1.5, -20, 2.6, 20); }
      g.restore();
      g.beginPath(); body(g); g.lineWidth = LW; g.strokeStyle = OL; g.stroke();
      shape(g, '#ffffff', p => p.roundRect(-12.5, -24, 25, 5, 2.5), { cel: false });
      return -24;
    }
    if (v === 'boat') {
      if (slot(g, 'vessel.boat', 0, 0)) return -16;
      shape(g, '#f7d154', p => p.ellipse(-12, -9, 11, 3.2, -0.15, 0, Math.PI * 2), { cel: false, lw: 1.1 });
      shape(g, '#f7d154', p => p.ellipse(12, -9, 11, 3.2, 0.15, 0, Math.PI * 2), { cel: false, lw: 1.1 });
      shape(g, '#cfeaf5', p => { p.moveTo(-22, -8); p.quadraticCurveTo(0, -3, 22, -8); p.lineTo(16, 0); p.quadraticCurveTo(0, 2.5, -16, 0); p.closePath(); }, { sx: 0, sy: 1.6 });
      shine(g, -9, -4.5, 6, 1, 0.7);
      return -9;
    }
    return 0;
  }

  function scoopPath(sx, sy, r) {
    return p => {
      p.arc(sx, sy, r, Math.PI * 0.94, Math.PI * 2.06);
      const yb = sy + r * 0.38;
      p.quadraticCurveTo(sx + r * 0.95, yb + 3.2, sx + r * 0.55, yb + 1);
      p.quadraticCurveTo(sx + r * 0.3, yb + 5, sx + r * 0.02, yb + 1.6);
      p.quadraticCurveTo(sx - r * 0.3, yb + 4.2, sx - r * 0.58, yb + 1);
      p.quadraticCurveTo(sx - r * 0.96, yb + 3, sx - r * 0.99, sy + r * 0.2);
      p.closePath();
    };
  }
  function drawScoop(g, f, sx, sy) {
    if (slot(g, 'scoop.' + f, sx, sy)) return;
    const col = flav(f);
    shape(g, col, scoopPath(sx, sy, 9), { sx: 2.4, sy: 2.6 });
    shine(g, sx - 3.5, sy - 4, 2.6, 1.5, 0.55);
    const chips = SA.ING[f].chips;
    if (chips) {
      g.fillStyle = chips;
      [[-4, 0], [2, -3], [4, 2], [-1, 3], [-5, -5], [5, -4]].forEach(([a, d]) => { g.beginPath(); g.roundRect(sx + a, sy + d, 1.8, 1.4, 0.5); g.fill(); });
    }
  }
  function drawSauce(g, s, tx, ty) {
    if (slot(g, 'sauce.' + s, tx, ty)) return;
    const col = SA.ING[s].col;
    shape(g, col, p => {
      p.moveTo(tx - 8.6, ty - 1); p.arc(tx, ty, 8.8, Math.PI * 1.03, Math.PI * 1.97);
      p.lineTo(tx + 8.4, ty + 2.5); p.arc(tx + 7, ty + 2.5, 1.4, 0, Math.PI); p.lineTo(tx + 5.6, ty - 0.5);
      p.quadraticCurveTo(tx + 3, ty + 1, tx + 1.5, ty); p.lineTo(tx + 1.5, ty + 4.5); p.arc(tx, ty + 4.5, 1.5, 0, Math.PI); p.lineTo(tx - 1.5, ty);
      p.quadraticCurveTo(tx - 5, ty + 1, tx - 7, ty - 0.5); p.closePath();
    }, { cel: false });
    shine(g, tx - 3, ty - 6, 2.2, 1, 0.4);
  }
  function drawSprinkles(g, tx, ty, spread) {
    if (slot(g, 'topping.sprinkles', tx, ty)) return;
    const cols = ['#ff4fa3', '#3cf0ff', '#ffd23f', '#7bed9f', '#ffffff', '#ff8c42', '#9b5de5'];
    const pts = [[-5, -6, 0.6], [-1, -8, -0.4], [3, -6, 1.2], [6, -3, 0.2], [-6, -2, 1.5], [1, -3, -1], [-3, -4, 0.9]];
    pts.forEach(([a, d, rot], i) => {
      g.save(); g.translate(tx + a * (spread || 1), ty + d * (spread ? 0.6 : 1)); g.rotate(rot); g.fillStyle = cols[i];
      g.beginPath(); g.roundRect(-1.6, -0.6, 3.2, 1.3, 0.6); g.fill(); g.restore();
    });
  }
  function drawOreo(g, tx, ty, spread) {
    if (slot(g, 'topping.oreo', tx, ty)) return;
    g.fillStyle = '#2a1d18';
    [[-5, -5], [-1, -7], [3, -5], [6, -2], [-6, -1], [1, -3]].forEach(([a, d]) => { g.beginPath(); g.roundRect(tx + a * (spread || 1), ty + d * (spread ? 0.6 : 1), 2.2, 1.8, 0.6); g.fill(); });
    if (!spread) {
      shape(g, '#2a1d18', p => p.ellipse(tx + 4, ty - 9, 4.2, 3.6, 0.5, 0, Math.PI * 2), { cel: false, lw: 1, ol: '#120a08' });
      shape(g, '#f6f1e7', p => p.ellipse(tx + 4, ty - 9, 3.2, 1, 0.5, 0, Math.PI * 2), { cel: false, stroke: false });
    }
  }
  function drawWhip(g, tx, ty) { // ty = top of the scoop; returns the new top
    if (slot(g, 'topping.whip', tx, ty + 2)) return ty - 14;
    shape(g, '#fffaf2', p => p.ellipse(tx, ty + 0.5, 7.2, 3.6, 0, 0, Math.PI * 2), { sx: 0, sy: 1.6 });
    shape(g, '#fffaf2', p => p.ellipse(tx + 0.5, ty - 3.2, 5.2, 3, 0, 0, Math.PI * 2), { sx: 0, sy: 1.4 });
    shape(g, '#fffaf2', p => { p.moveTo(tx - 3, ty - 5); p.quadraticCurveTo(tx, ty - 10.5, tx + 3.4, ty - 5); p.closePath(); }, { sx: 0, sy: 1 });
    return ty - 9;
  }
  function drawCherry(g, tx, cy) {
    if (slot(g, 'topping.cherry', tx, cy + 3.4)) return;
    g.strokeStyle = '#4f7d24'; g.lineWidth = 1.2; g.lineCap = 'round';
    g.beginPath(); g.moveTo(tx + 0.5, cy - 2.5); g.quadraticCurveTo(tx + 2, cy - 8, tx + 5, cy - 9); g.stroke();
    shape(g, '#e0243f', p => p.arc(tx, cy, 3.4, 0, Math.PI * 2), { sx: 1, sy: 1, lw: 1.2 });
    shine(g, tx - 1.2, cy - 1.3, 1.2, 0.8, 0.8);
  }

  function drawIceCream(g, b) {
    const tops = b.toppings || [];
    const rim = b.vessel ? drawVessel(g, b.vessel) : 0;
    const pos = [];
    if (b.vessel === 'boat') {
      const n = b.scoops.length;
      b.scoops.forEach((f, i) => pos.push([(i - (n - 1) / 2) * 11, rim - 4 - (n === 3 && i === 1 ? 3 : 0)]));
    } else b.scoops.forEach((f, i) => pos.push([0, rim - 5 - i * 9.5]));
    const order = b.vessel === 'boat' && pos.length === 3 ? [0, 2, 1] : pos.map((_, i) => i);
    order.forEach(i => drawScoop(g, b.scoops[i], pos[i][0], pos[i][1]));
    let topIdx = pos.length - 1;
    if (b.vessel === 'boat' && pos.length === 3) topIdx = 1;
    const tp = pos[topIdx] || [0, rim + 4];
    const [tx, ty] = tp;
    if (b.sauce) drawSauce(g, b.sauce, tx, ty);
    if (tops.includes('sprinkles')) drawSprinkles(g, tx, ty);
    if (tops.includes('oreo')) drawOreo(g, tx, ty);
    let cy = ty - 12;
    if (tops.includes('whip')) cy = drawWhip(g, tx, ty - 7) - 3;
    if (tops.includes('cherry')) drawCherry(g, tx, cy);
  }

  function drawPizza(g, b) {
    if (!slot(g, 'crust', 0, -4)) {
      shape(g, '#b57636', p => p.ellipse(0, -2, 18, 7, 0, 0, Math.PI * 2), { cel: false });
      shape(g, '#e0a35a', p => p.ellipse(0, -4.5, 18, 6.6, 0, 0, Math.PI * 2), { cel: false });
      g.fillStyle = '#c98a45';
      [[-9, -5], [7, -6], [-2, -3], [11, -3], [-13, -3.5]].forEach(([a, d]) => { g.beginPath(); g.arc(a, d, 0.9, 0, Math.PI * 2); g.fill(); });
    }
    if (b.sauce && !slot(g, 'pizzasauce.' + b.sauce, 0, -4.5)) {
      const col = SA.ING[b.sauce].col;
      shape(g, col, p => p.ellipse(0, -4.8, 14, 4.6, 0, 0, Math.PI * 2), { cel: false, lw: 1 });
      shine(g, -5, -6.5, 4, 0.9, 0.35);
    }
    const t = b.toppings || [];
    if (t.includes('sprinkles')) drawSprinkles(g, 0, -1.5, 1.6);
    if (t.includes('oreo')) drawOreo(g, 0, -1.5, 1.7);
    if (t.includes('whip')) [[-8, -5], [7, -6], [0, -2.5]].forEach(([a, d]) => { shape(g, '#fffaf2', p => p.ellipse(a, d, 3.4, 2, 0, 0, Math.PI * 2), { sx: 0, sy: 0.8, lw: 1 }); });
    if (t.includes('cherry')) [[-3, -7], [10, -4], [-11, -3]].forEach(([a, d]) => { shape(g, '#e0243f', p => p.arc(a, d, 2.2, 0, Math.PI * 2), { sx: 0.6, sy: 0.6, lw: 1 }); shine(g, a - 0.7, d - 0.8, 0.8, 0.5, 0.8); });
  }

  function recipeKey(r, hidden) {
    const tops = (r.toppings || []).filter((_, i) => i !== hidden).slice().sort().join(',');
    if (r.kind === 'pizza') return 'z:' + (r.sauce || '') + ':' + tops;
    return 'i:' + (r.vessel || '') + ':' + r.scoops.join(',') + ':' + (r.sauce || '') + ':' + tops;
  }
  // Sprite of a finished (or in-progress) dessert. Anchor = base centre (where it meets the coaster/table).
  function buildSprite(r, sc, hidden) {
    const h = hidden == null ? -1 : hidden;
    const r2 = h >= 0 ? Object.assign({}, r, { toppings: r.toppings.filter((_, i) => i !== h) }) : r;
    return sprite('b' + recipeKey(r, h), sc || 1, 54, 92, 27, 86, g => { if (r.kind === 'pizza') drawPizza(g, r2); else drawIceCream(g, r2); });
  }
  function drawBuild(c, r, x, y, sc, opts) {
    opts = opts || {};
    const s = buildSprite(r, sc || 1, opts.hidden);
    if (opts.squash) {
      const k = opts.squash;
      c.save(); c.translate(x, y); c.scale(1 + 0.12 * k, 1 - 0.12 * k); blit(c, s, 0, 0); c.restore();
    } else blit(c, s, x, y);
  }

  // Button + recipe-chip icons. Anchor = centre.
  function iconSprite(id, sc) {
    return sprite('icon:' + id, sc || 1, 36, 36, 18, 18, g => {
      if (slot(g, 'icon.' + id, 0, 0)) return;
      const ing = SA.ING[id];
      const cat = ing ? ing.cat : id;
      if (cat === 'scoop') { drawScoop(g, id, 0, 1); return; }
      if (cat === 'vessel') {
        if (id === 'boat') { g.translate(0, 6); g.scale(0.72, 0.72); drawIceCream(g, { vessel: 'boat', scoops: [], toppings: [] }); return; }
        g.translate(0, id === 'cone' ? 13 : 11); g.scale(0.85, 0.85); drawVessel(g, id); return;
      }
      if (cat === 'sauce' || cat === 'pizzasauce') {
        const col = ing.col;
        if (cat === 'pizzasauce') {
          shape(g, '#e0a35a', p => p.ellipse(0, 6, 13, 5.2, 0, 0, Math.PI * 2), { cel: false });
          shape(g, col, p => p.ellipse(0, 5.4, 9.5, 3.3, 0, 0, Math.PI * 2), { cel: false, lw: 1 });
          shape(g, col, p => p.roundRect(-4.5, -12, 9, 14, 3.5), {});
          shape(g, '#f7f3ea', p => p.roundRect(-3, -15, 6, 4, 1.5), { cel: false, lw: 1 });
          return;
        }
        shape(g, col, p => p.roundRect(-6.5, -8, 13, 17, 4.5), {});
        shape(g, '#f7f3ea', p => p.roundRect(-4, -11, 8, 4, 1.5), { cel: false, lw: 1 });
        shape(g, '#f7f3ea', p => { p.moveTo(-2, -11); p.lineTo(0, -16); p.lineTo(2, -11); p.closePath(); }, { cel: false, lw: 1 });
        shine(g, -3, -3, 1.4, 3, 0.4);
        return;
      }
      if (id === 'whip') { drawWhip(g, 0, 6); return; }
      if (id === 'cherry') { g.scale(1.5, 1.5); drawCherry(g, -0.5, 3); return; }
      if (id === 'sprinkles') { g.scale(1.6, 1.6); drawSprinkles(g, 0, 4); return; }
      if (id === 'oreo') {
        shape(g, '#2a1d18', p => p.arc(0, 0, 8, 0, Math.PI * 2), { cel: false, ol: '#120a08' });
        shape(g, '#f6f1e7', p => p.ellipse(0, 0, 6.2, 1.8, 0, 0, Math.PI * 2), { cel: false, stroke: false });
        g.fillStyle = '#4a3a33'; for (let a = 0; a < 6; a++) { g.beginPath(); g.arc(Math.cos(a) * 4.6, Math.sin(a) * 4.6 - 0.5, 0.8, 0, Math.PI * 2); g.fill(); }
        return;
      }
      if (id === 'trash') {
        shape(g, '#8d99ae', p => { p.moveTo(-8, -6); p.lineTo(8, -6); p.lineTo(6, 10); p.lineTo(-6, 10); p.closePath(); });
        g.strokeStyle = dk('#8d99ae', 0.35); g.lineWidth = 1.2; [-3, 0, 3].forEach(x => { g.beginPath(); g.moveTo(x, -3); g.lineTo(x * 0.85, 7); g.stroke(); });
        shape(g, '#adb5bd', p => p.roundRect(-10, -10, 20, 4, 2), { cel: false, lw: 1.2 });
        shape(g, '#adb5bd', p => p.roundRect(-3, -13, 6, 3, 1.5), { cel: false, lw: 1 });
        return;
      }
      if (id === 'crust') { g.translate(0, 6); drawPizza(g, { sauce: null, toppings: [] }); }
    });
  }

  function coasterSprite() {
    return sprite('coaster', 1, 42, 22, 21, 12, g => {
      g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.ellipse(0, 2.5, 18, 5, 0, 0, Math.PI * 2); g.fill();
      if (slot(g, 'coaster', 0, 0)) return;
      shape(g, '#f7f3ea', p => p.ellipse(0, 0, 18, 5.5, 0, 0, Math.PI * 2), { cel: false });
      g.lineWidth = 1.8; g.setLineDash([3.5, 2.5]); g.strokeStyle = '#1d3557'; g.beginPath(); g.ellipse(0, 0, 13.5, 3.8, 0, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#e63946'; g.lineDashOffset = 3; g.stroke(); g.setLineDash([]);
    });
  }

  // ---------------------------------------------------------------------------
  // People
  // ---------------------------------------------------------------------------
  let pid = 0;
  function lookId(L) { if (!L._id) L._id = ++pid; return L._id; }

  function hairBack(g, x, y, L) {
    const r = 10, st = L.hairStyle;
    if (L.acc === 'cap' || L.acc === 'guardcap') return;
    if (st === 1) shape(g, L.hair, p => p.roundRect(x - r - 2.5, y - 6, 2 * r + 5, r + 13, 6), { sx: 1.5, sy: 0 });
    else if (st === 2) {
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (0.85 + i * 0.165);
        shape(g, L.hair, p => p.arc(x + Math.cos(a) * (r + 1), y + 1 + Math.sin(a) * (r + 1), 5.2, 0, Math.PI * 2), { sx: 1.2, sy: 1.2 });
      }
    } else if (st === 4) {
      g.save(); g.translate(x + r + 2, y - 3); g.rotate(0.5);
      shape(g, L.hair, p => p.ellipse(0, 4, 4.2, 8, 0, 0, Math.PI * 2), { sx: 1.2, sy: 1.2 });
      g.restore();
      shape(g, L.band || '#ff4fa3', p => p.ellipse(x + r + 1, y - 5, 2.4, 3.4, 0.4, 0, Math.PI * 2), { cel: false, lw: 1 });
    }
  }
  function hairFront(g, x, y, L) {
    const r = 10, st = L.hairStyle, col = L.hair;
    if (L.acc === 'cap' || L.acc === 'guardcap') {
      const cc = L.acc === 'guardcap' ? '#1d2b53' : (L.capCol || '#e63946');
      shape(g, col, p => { p.moveTo(x - r - 0.5, y + 1); p.lineTo(x - r - 0.5, y - 4); p.lineTo(x - r + 3, y - 4); p.lineTo(x - r + 3, y + 1); p.closePath(); }, { cel: false, lw: 1 });
      shape(g, cc, p => { p.moveTo(x - r - 1, y - 2); p.bezierCurveTo(x - r - 1, y - r - 6, x + r + 1, y - r - 6, x + r + 1, y - 2); p.closePath(); });
      if (L.acc === 'guardcap') {
        shape(g, '#111a33', p => p.ellipse(x, y - 2.5, r + 3, 2.6, 0, 0, Math.PI * 2), { cel: false });
        shape(g, '#ffc845', p => { p.moveTo(x, y - 11); p.lineTo(x + 2.5, y - 8); p.lineTo(x, y - 5); p.lineTo(x - 2.5, y - 8); p.closePath(); }, { cel: false, lw: 0.8 });
      } else {
        shape(g, dk(cc, 0.1), p => p.ellipse(x + 7, y - 2.5, 9, 2.6, -0.08, 0, Math.PI * 2), { cel: false });
        shape(g, '#ffffff', p => p.arc(x, y - 9, 2.2, 0, Math.PI * 2), { cel: false, lw: 0.8 });
      }
      return;
    }
    if (st === 5) {
      g.save(); g.beginPath(); g.rect(x - 14, y - 16, 28, 11); g.clip();
      shape(g, col, p => p.ellipse(x, y - 0.5, r + 0.8, r + 0.6, 0, 0, Math.PI * 2), { sx: 1, sy: 1.5 });
      g.restore();
    } else if (st === 3) {
      shape(g, col, p => {
        p.moveTo(x - r - 1, y + 1); p.lineTo(x - r - 3, y - 7); p.lineTo(x - 6, y - 9); p.lineTo(x - 7, y - r - 6);
        p.lineTo(x - 2, y - r - 2); p.lineTo(x + 1, y - r - 7); p.lineTo(x + 4, y - r - 2); p.lineTo(x + 9, y - r - 5);
        p.lineTo(x + 8, y - 6); p.lineTo(x + r + 3, y - 6); p.lineTo(x + r + 1, y + 1);
        p.quadraticCurveTo(x + 5, y - 6, x - 2, y - 5); p.quadraticCurveTo(x - 7, y - 4, x - r + 1, y + 0.5); p.closePath();
      }, { sx: 1.5, sy: 2 });
    } else if (st === 1) {
      shape(g, col, p => {
        p.moveTo(x - r - 2, y + 7); p.lineTo(x - r - 2, y - 2);
        p.bezierCurveTo(x - r - 2, y - r - 5, x + r + 2, y - r - 5, x + r + 2, y - 2);
        p.lineTo(x + r + 2, y + 7); p.lineTo(x + r - 1.5, y + 7); p.lineTo(x + r - 1.5, y - 3.5);
        p.lineTo(x - r + 1.5, y - 3.5); p.lineTo(x - r + 1.5, y + 7); p.closePath();
      }, { sx: 1.5, sy: 2 });
    } else {
      shape(g, col, p => {
        p.moveTo(x - r - 1.2, y + 2);
        p.bezierCurveTo(x - r - 2, y - r - 5, x + r + 2, y - r - 5, x + r + 1.2, y + 2);
        p.quadraticCurveTo(x + r - 2, y - 5, x + 5, y - 5.5);
        p.quadraticCurveTo(x + 2, y - 3, x - 1, y - 6.5);
        p.quadraticCurveTo(x - 6, y - 4, x - r + 1, y - 0.5);
        p.closePath();
      }, { sx: 1.5, sy: 2 });
      if (st === 2) for (let i = 0; i < 4; i++) shape(g, col, p => p.arc(x - 6 + i * 4, y - r - 1 + (i % 2), 3.4, 0, Math.PI * 2), { sx: 1, sy: 1, lw: 1 });
    }
    shine(g, x - 3, y - r + 1, 3.5, 1.4, 0.3);
  }
  function head(g, x, y, L, mood, blink) {
    const r = 10;
    hairBack(g, x, y, L);
    shape(g, L.skin, p => p.arc(x - r + 0.4, y + 1.5, 2.6, 0, Math.PI * 2), { cel: false, lw: 1.2 });
    shape(g, L.skin, p => p.arc(x + r - 0.4, y + 1.5, 2.6, 0, Math.PI * 2), { cel: false, lw: 1.2 });
    shape(g, L.skin, p => p.ellipse(x, y, r, r * 1.03, 0, 0, Math.PI * 2), { sx: 2.2, sy: 2 });
    const cross = mood === 'mad' || mood === 'angry';
    g.save(); g.globalAlpha = cross ? 0.6 : 0.35; g.fillStyle = cross ? '#ff4d4d' : '#ff7b8a';
    g.beginPath(); g.arc(x - 6, y + 4.5, 1.9, 0, Math.PI * 2); g.arc(x + 6, y + 4.5, 1.9, 0, Math.PI * 2); g.fill(); g.restore();
    const ey = y + 1.5;
    g.fillStyle = OL; g.strokeStyle = OL; g.lineCap = 'round';
    if (L.acc === 'shades') {
      shape(g, '#16141f', p => { p.roundRect(x - 7.5, ey - 2.5, 6.5, 4.5, 2); p.roundRect(x + 1, ey - 2.5, 6.5, 4.5, 2); }, { cel: false, lw: 1 });
      g.lineWidth = 1; g.beginPath(); g.moveTo(x - 1, ey - 1); g.lineTo(x + 1, ey - 1); g.stroke();
      shine(g, x - 5.5, ey - 1.3, 1.4, 0.6, 0.6); shine(g, x + 3, ey - 1.3, 1.4, 0.6, 0.6);
    } else if (blink) {
      g.lineWidth = 1.1; g.beginPath(); g.moveTo(x - 5, ey); g.lineTo(x - 2.2, ey); g.moveTo(x + 2.2, ey); g.lineTo(x + 5, ey); g.stroke();
    } else {
      g.beginPath(); g.ellipse(x - 3.6, ey, 1.45, 2.05, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(x + 3.6, ey, 1.45, 2.05, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 3.2, ey - 0.8, 0.55, 0, Math.PI * 2); g.arc(x + 4, ey - 0.8, 0.55, 0, Math.PI * 2); g.fill();
    }
    if (L.acc === 'beret') { // critic's round specs
      g.strokeStyle = '#8a6d1d'; g.lineWidth = 0.9; g.beginPath(); g.arc(x - 3.6, ey, 2.8, 0, Math.PI * 2); g.moveTo(x + 6.4, ey); g.arc(x + 3.6, ey, 2.8, 0, Math.PI * 2); g.moveTo(x - 0.8, ey); g.lineTo(x + 0.8, ey); g.stroke();
    }
    g.strokeStyle = OL; g.lineWidth = 1.1;
    g.beginPath();
    if (mood === 'happy') g.arc(x, y + 4.8, 2.6, 0.15 * Math.PI, 0.85 * Math.PI);
    else if (cross) g.arc(x, y + 8.4, 2.4, 1.2 * Math.PI, 1.8 * Math.PI);
    else { g.moveTo(x - 1.8, y + 6.5); g.lineTo(x + 1.8, y + 6.5); }
    g.stroke();
    if (cross) { g.beginPath(); g.moveTo(x - 5.5, ey - 4.2); g.lineTo(x - 2, ey - 3); g.moveTo(x + 5.5, ey - 4.2); g.lineTo(x + 2, ey - 3); g.stroke(); }
    hairFront(g, x, y, L);
    if (L.acc === 'beret') {
      shape(g, '#7a1f3d', p => p.ellipse(x - 1, y - r + 1, r + 2, 4.2, -0.15, 0, Math.PI * 2));
      shape(g, '#7a1f3d', p => p.arc(x - 1, y - r - 3.2, 1.4, 0, Math.PI * 2), { cel: false, lw: 1 });
    }
    if (L.acc === 'walkman') {
      g.strokeStyle = '#4a4e69'; g.lineWidth = 1.8; g.beginPath(); g.arc(x, y - 1, r + 1.5, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
      shape(g, '#ff7b39', p => p.roundRect(x - r - 3, y - 2, 4, 6.5, 2), { cel: false, lw: 1 });
      shape(g, '#ff7b39', p => p.roundRect(x + r - 1, y - 2, 4, 6.5, 2), { cel: false, lw: 1 });
    }
    if (L.sailor) {
      const band = L.uni ? L.uni.band : L.gold ? '#ffc845' : '#1d3557';
      shape(g, '#ffffff', p => { p.moveTo(x - 10.5, y - 7); p.bezierCurveTo(x - 11, y - 18, x + 11, y - 18, x + 10.5, y - 7); p.closePath(); }, { sx: 1, sy: 1.5 });
      shape(g, band, p => p.roundRect(x - 11, y - 9, 22, 4, 2), { cel: false, lw: 1 });
    }
  }

  function torso(g, L, x, top, bottom, hw) { // hw = half width at the hips
    const path = p => {
      p.moveTo(x - hw, bottom); p.bezierCurveTo(x - hw - 1.5, top + 8, x - hw + 2.5, top, x, top);
      p.bezierCurveTo(x + hw - 2.5, top, x + hw + 1.5, top + 8, x + hw, bottom); p.closePath();
    };
    shape(g, L.shirt, path, { sx: 3, sy: 0 });
    g.save(); g.beginPath(); path(g); g.clip();
    if (L.stripe) { g.fillStyle = L.stripe; for (let k = top + 8; k < bottom; k += 6) g.fillRect(x - hw - 3, k, hw * 2 + 6, 2.4); }
    if (L.sailor) { g.fillStyle = L.uni ? L.uni.stripe : '#cfd9ea'; for (let k = top + 11; k < bottom; k += 4.5) g.fillRect(x - hw - 3, k, hw * 2 + 6, 1.6); }
    if (L.sleeve) { g.fillStyle = L.sleeve; g.fillRect(x - hw - 4, top, 6, bottom - top); g.fillRect(x + hw - 2, top, 6, bottom - top); }
    g.restore();
    g.beginPath(); path(g); g.lineWidth = LW; g.strokeStyle = OL; g.stroke();
    if (L.sailor) {
      shape(g, L.uni ? L.uni.collar : '#1d3557', p => { p.moveTo(x - 9, top + 0.8); p.lineTo(x, top + 12); p.lineTo(x + 9, top + 0.8); p.closePath(); }, { cel: false, lw: 1 });
      if (L.gold) { g.strokeStyle = '#ffc845'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(x - 7, top + 2); g.lineTo(x, top + 10); g.lineTo(x + 7, top + 2); g.stroke(); }
      shape(g, L.uni ? L.uni.tie : L.gold ? '#ffc845' : '#e63946', p => { p.moveTo(x - 4, top + 10); p.lineTo(x + 4, top + 10); p.lineTo(x, top + 17); p.closePath(); }, { cel: false, lw: 1 });
    } else if (L.collar) {
      shape(g, L.collar, p => { p.moveTo(x - 6, top + 0.5); p.lineTo(x, top + 6); p.lineTo(x + 6, top + 0.5); p.lineTo(x + 3, top + 0.5); p.lineTo(x, top + 3); p.lineTo(x - 3, top + 0.5); p.closePath(); }, { cel: false, lw: 0.9 });
      if (L.acc === 'guardcap') shape(g, '#ffc845', p => p.arc(x - 6, top + 9, 2, 0, Math.PI * 2), { cel: false, lw: 0.8 });
    } else {
      shape(g, lt(L.shirt, 0.25), p => { p.moveTo(x - 5, top + 0.7); p.lineTo(x, top + 5.5); p.lineTo(x + 5, top + 0.7); }, { cel: false, lw: 1 });
    }
  }

  function personPose(L, pose, mood, frame) {
    const seated = pose === 'sit' || pose === 'hand' || pose === 'eat';
    const blink = frame === 2;
    const sc = L.kid ? 0.86 : 1;
    const key = 'p' + lookId(L) + pose + mood + frame;
    if (seated) {
      return sprite(key, sc, 56, 68, 28, 54, g => {
        const wy = 2, hy = wy - 30;
        if (pose === 'hand') {
          shape(g, L.sleeve || L.shirt, p => { p.moveTo(7, wy - 15); p.quadraticCurveTo(17, wy - 24, 17, wy - 38); p.lineTo(22, wy - 38); p.quadraticCurveTo(22, wy - 20, 11, wy - 10); p.closePath(); });
          shape(g, L.skin, p => p.ellipse(19.5, wy - 41, 3.6, 4.4, 0, 0, Math.PI * 2), { sx: 1, sy: 1, lw: 1.2 });
        }
        shape(g, L.sleeve || L.shirt, p => p.roundRect(-15.5, wy - 18, 5, 20, 2.5), { cel: false, lw: 1.1 });
        if (pose !== 'hand') shape(g, L.sleeve || L.shirt, p => p.roundRect(10.5, wy - 18, 5, 20, 2.5), { cel: false, lw: 1.1 });
        torso(g, L, 0, wy - 19.5, wy + 4, 12.5);
        shape(g, L.skinShade, p => p.roundRect(-3.2, wy - 23, 6.4, 5, 1.5), { cel: false, lw: 1 });
        head(g, 0, hy, L, mood, blink);
        if (pose === 'eat') {
          g.strokeStyle = '#adb5bd'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(9, hy + 14); g.lineTo(3, hy + 7); g.stroke();
          shape(g, L.skin, p => p.arc(9.5, hy + 14.5, 2.6, 0, Math.PI * 2), { cel: false, lw: 1 });
        }
      });
    }
    const walk = pose === 'walk';
    return sprite(key, sc, 52, 78, 26, 72, g => {
      const sw = walk ? (frame === 1 ? 2.4 : -2.4) : 0;
      const wy = -17;
      const pants = L.pants || '#2b3a67';
      shape(g, pants, p => p.roundRect(-8.5 + sw * 0.4, wy - 2, 7.5, 17 - (walk && frame === 1 ? 1.5 : 0), 3), { sx: 1.2, sy: 0 });
      shape(g, pants, p => p.roundRect(1 - sw * 0.4, wy - 2, 7.5, 17 - (walk && frame !== 1 ? 1.5 : 0), 3), { sx: 1.2, sy: 0 });
      const shoe = L.shoe || '#f4f1ea';
      shape(g, shoe, p => p.roundRect(-10 + sw * 0.6, -4 - (walk && frame === 1 ? 1.5 : 0), 9, 4.5, 2.2), { cel: false, lw: 1.1 });
      shape(g, shoe, p => p.roundRect(1 - sw * 0.6, -4 - (walk && frame !== 1 ? 1.5 : 0), 9, 4.5, 2.2), { cel: false, lw: 1.1 });
      shape(g, L.sleeve || L.shirt, p => p.roundRect(-14 - sw * 0.3, wy - 18, 5, 16, 2.5), { cel: false, lw: 1.1 });
      shape(g, L.skin, p => p.arc(-11.5 - sw * 0.3, wy - 1, 2.6, 0, Math.PI * 2), { cel: false, lw: 1 });
      if (L.acc === 'bag') {
        g.strokeStyle = OL; g.lineWidth = 1; g.beginPath(); g.arc(-11.5, wy + 1, 3, Math.PI, 0); g.stroke();
        shape(g, L.bagCol || '#ff4fa3', p => p.roundRect(-17, wy + 1, 11, 12, 2), {});
      }
      torso(g, L, 0, wy - 21, wy + 1, 11);
      if (L.acc === 'popcorn') {
        shape(g, '#ffffff', p => { p.moveTo(6, wy - 14); p.lineTo(16, wy - 14); p.lineTo(14.5, wy - 2); p.lineTo(7.5, wy - 2); p.closePath(); });
        g.fillStyle = '#e63946'; g.fillRect(8.6, wy - 13.5, 1.8, 11); g.fillRect(12, wy - 13.5, 1.8, 11);
        g.fillStyle = '#fff6c2'; [[8, -15.5], [11, -16.5], [14, -15.5], [9.5, -17.5], [12.5, -18]].forEach(([a, d]) => { g.beginPath(); g.arc(a, wy + d, 2, 0, Math.PI * 2); g.fill(); });
        shape(g, L.skin, p => p.arc(11.5, wy - 6, 2.6, 0, Math.PI * 2), { cel: false, lw: 1 });
      } else {
        shape(g, L.sleeve || L.shirt, p => p.roundRect(9 + sw * 0.3, wy - 18, 5, 16, 2.5), { cel: false, lw: 1.1 });
        shape(g, L.skin, p => p.arc(11.5 + sw * 0.3, wy - 1, 2.6, 0, Math.PI * 2), { cel: false, lw: 1 });
      }
      shape(g, L.skinShade, p => p.roundRect(-3.2, wy - 25, 6.4, 5, 1.5), { cel: false, lw: 1 });
      head(g, 0, wy - 33, L, mood, blink);
    });
  }

  // pose: stand | walk | sit | hand | eat. Seated poses anchor at the waist (table top); standing at the feet.
  function drawPerson(c, x, y, L, pose, t, opts) {
    opts = opts || {};
    const mood = L.mood || opts.mood || 'ok';
    const seed = (lookId(L) * 1.7) % 4;
    const blink = ((t + seed) % 4) < 0.13;
    let frame = blink ? 2 : 0;
    let bob = 0;
    let ePose = pose;
    if (pose === 'walk') { const ph = Math.floor((t + seed) * 5) % 2; frame = ph; bob = ph ? -1 : 0; }
    if (pose === 'eat' && Math.floor((t + seed) * 1.6) % 2 === 0) ePose = 'sit';
    if (opts.type) {
      const key = 'guest.' + opts.type + '.' + (pose === 'walk' || pose === 'stand' ? 'stand' : pose === 'hand' ? 'hand' : 'sit');
      if (hasSlot(key)) { slot(c, key, x, y + bob, L.kid ? 0.86 : 1); return; }
    }
    blit(c, personPose(L, ePose, mood, frame), x, y + bob);
  }

  const SERVER_LOOK = { skin: '#f6d2b5', skinShade: '#dfae8e', hair: '#3b2412', hairStyle: 0, shirt: '#ffffff', pants: '#1d3557', shoe: '#2b2d42', sailor: true, _id: -1 };
  // one cached look per uniform (SA.UNIFORMS); 'gold' trims the collar in gold
  const SERVER_LOOKS = {};
  function serverLook(id) {
    const u = (SA.UNIFORMS || []).find(v => v.id === id) || (SA.UNIFORMS || [])[0];
    if (!u) return SERVER_LOOK;
    if (!SERVER_LOOKS[u.id]) SERVER_LOOKS[u.id] = Object.assign({}, SERVER_LOOK, { shirt: u.c.shirt, pants: u.c.pants, uni: u.c, gold: !!u.c.gold, _id: 0 });
    return SERVER_LOOKS[u.id];
  }
  function drawServer(c, x, y, t, walking, hands, uniform) {
    const L = serverLook(uniform === true ? 'gold' : uniform || 'classic');
    const ph = walking ? Math.floor(t * 6) % 2 : 0;
    const key = walking && ph ? 'server.walk' : 'server.stand';
    if (!slot(c, key, x, y - (walking && ph ? 1 : 0))) {
      const blink = (t % 3.7) < 0.12;
      blit(c, personPose(L, walking ? 'walk' : 'stand', 'happy', walking ? ph : (blink ? 2 : 0)), x, y - (walking && ph ? 1 : 0));
    }
    // carried items on a tray over the shoulder
    const held = hands.filter(Boolean);
    if (held.length) {
      const tx = x + 14, ty = y - 50;
      shape(c, '#cfd8e2', p => p.ellipse(tx, ty, 8 + held.length * 5, 2.6, 0, 0, Math.PI * 2), { cel: false, lw: 1.1 });
      held.forEach((h, i) => {
        const ix = tx + (i - (held.length - 1) / 2) * 11;
        if (h.kind === 'tub') {
          shape(c, '#adb5bd', p => p.roundRect(ix - 5.5, ty - 6, 11, 6, 2), { cel: false, lw: 1 });
          rr(c, ix - 4, ty - 8, 3, 3, 1, '#f1f3f5');
        } else {
          drawBuild(c, h.ready.ticket.items[0].recipe, ix, ty - 1, 0.42);
          rr(c, ix - 4, ty + 3, 8, 3, 1.5, h.ready.ticket.color);
        }
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Booths, stool, status bits
  // ---------------------------------------------------------------------------
  function boothKind(b) { return b.kind === 'corner' ? 'corner' : b.kind === 'stool' ? 'stool' : 'booth'; }
  function boothBack(b) {
    const k = boothKind(b);
    return sprite('bb' + b.id + k + b.color, 1, b.w + 4, b.h + 4, 2, 2, g => {
      if (slot(g, k + '.back', 0, 0)) return;
      const w = b.w, h = b.h, col = b.color;
      if (k === 'stool') {
        g.fillStyle = 'rgba(30,16,50,0.12)'; g.beginPath(); g.ellipse(w / 2, h - 2, 22, 4, 0, 0, Math.PI * 2); g.fill();
        shape(g, '#c9d3dc', p => p.roundRect(w / 2 - 3, h - 22, 6, 20, 2), { cel: false, lw: 1.2 });
        shape(g, col, p => p.ellipse(w / 2, h - 24, 12, 4, 0, 0, Math.PI * 2), { cel: false });
        return;
      }
      const backH = h * 0.6;
      g.fillStyle = 'rgba(30,16,50,0.13)'; g.beginPath(); g.ellipse(w / 2, h - 1, w * 0.44, 5, 0, 0, Math.PI * 2); g.fill();
      shape(g, col, p => p.roundRect(0, 0, w, backH, 14));
      shape(g, lt(col, 0.2), p => p.roundRect(3, 3, w - 6, 11, 8), { cel: false, lw: 1 });
      g.strokeStyle = dk(col, 0.28); g.lineWidth = 1.2; g.lineCap = 'round';
      for (let x = 20; x < w - 12; x += 20) { g.beginPath(); g.moveTo(x, 18); g.lineTo(x, backH - 7); g.stroke(); }
      g.fillStyle = dk(col, 0.3);
      for (let x = 20; x < w - 12; x += 20) { g.beginPath(); g.arc(x, 19, 1.2, 0, Math.PI * 2); g.fill(); }
    });
  }
  function boothFront(b) {
    const k = boothKind(b);
    return sprite('bf' + b.id + k + b.color, 1, b.w + 4, b.h + 4, 2, 2, g => {
      if (slot(g, k + '.front', 0, 0)) return;
      const w = b.w, h = b.h;
      if (k === 'stool') {
        const ty = h - 22;
        shape(g, '#7d8794', p => p.roundRect(w / 2 - 2.5, ty + 4, 5, 18, 2), { cel: false, lw: 1 });
        shape(g, '#7d8794', p => p.ellipse(w / 2, h - 2, 9, 2.4, 0, 0, Math.PI * 2), { cel: false, lw: 1 });
        shape(g, '#eaf6f1', p => p.ellipse(w / 2, ty + 1, 24, 6, 0, 0, Math.PI * 2), { sx: 0, sy: 1.6 });
        shape(g, '#cfd8e2', p => { p.ellipse(w / 2, ty + 3, 24, 6, 0, 0, Math.PI); }, { cel: false, lw: 1.1 });
        shape(g, b.color, p => p.roundRect(w - 16, h - 14, 14, 12, 3.5), { cel: false, lw: 1.1 });
        text(g, b.id, w - 9, h - 8, { size: 8.5 });
        return;
      }
      const ty = h * 0.6, tx = 9, tw = w - 18;
      g.fillStyle = '#7d8794'; g.fillRect(w / 2 - 3.5, ty + 18, 7, h - ty - 22);
      shape(g, '#7d8794', p => p.ellipse(w / 2, h - 4, 14, 3.5, 0, 0, Math.PI * 2), { cel: false, lw: 1 });
      shape(g, '#eaf6f1', p => p.roundRect(tx, ty, tw, 15, 6), { sx: 0, sy: 2 });
      g.save(); g.globalAlpha = 0.45; g.strokeStyle = '#7fc8b5'; g.lineWidth = 1.2;
      [[tx + 16, ty + 5], [tx + tw - 30, ty + 8], [tx + tw / 2 + 10, ty + 4]].forEach(([a, c2]) => { g.beginPath(); g.moveTo(a, c2 + 3); g.quadraticCurveTo(a + 4, c2 - 2, a + 9, c2 + 2); g.stroke(); });
      g.restore();
      shape(g, '#cfd8e2', p => p.roundRect(tx - 1, ty + 12, tw + 2, 7, 3.5), { cel: false });
      shine(g, tx + 14, ty + 14.5, 6, 0.9, 0.7);
      const px = b.aisleRight ? 6 : w - 22;
      shape(g, b.color, p => p.roundRect(px, h - 16, 16, 13, 4), { cel: false, lw: 1.2 });
      text(g, b.id, px + 8, h - 9.5, { size: 9 });
      if (k === 'corner') { const qx = b.aisleRight ? 26 : w - 56; shape(g, '#ffd23f', p => p.roundRect(qx, h - 16, 30, 13, 4), { cel: false, lw: 1.1 }); text(g, '4-TOP', qx + 15, h - 9.5, { size: 7, col: OL }); }
    });
  }
  function tableTop(b) { return b.kind === 'stool' ? b.y + b.h - 21 : b.y + b.h * 0.6 + 2; }
  function seatX(b, i, n) {
    if (b.kind === 'stool') return b.x + b.w / 2;
    const gap = n >= 3 ? 31 : 46;
    return b.x + b.w / 2 + (i - (n - 1) / 2) * gap;
  }
  function tableSpot(b, i, n) { // where served desserts sit
    if (b.kind === 'stool') return [b.x + b.w / 2 + 11, tableTop(b) + 1];
    const tt = tableTop(b) + 7;
    if (n === 1) return [b.x + b.w / 2 + 28, tt];
    return [b.x + b.w / 2 + (i - (n - 1) / 2) * (n > 2 ? 28 : 46) + (n > 2 ? 0 : 14), tt];
  }
  function drawHandsOnTable(c, b, x, L) {
    const y = tableTop(b) + 1;
    c.fillStyle = L.skin; c.strokeStyle = OL; c.lineWidth = 1;
    [x - 9.5, x + 9.5].forEach(hx2 => { c.beginPath(); c.arc(hx2, y, 2.7, 0, Math.PI * 2); c.fill(); c.stroke(); });
  }
  function drawDirty(c, b) {
    const n = b.kind === 'corner' ? 3 : b.kind === 'stool' ? 1 : 2;
    for (let i = 0; i < n; i++) {
      const [x, y] = tableSpot(b, i, n);
      shape(c, '#f1f3f5', p => { p.moveTo(x - 8, y - 6); p.lineTo(x + 8, y - 6); p.quadraticCurveTo(x + 7, y, x, y); p.quadraticCurveTo(x - 7, y, x - 8, y - 6); p.closePath(); }, { cel: false, lw: 1.2 });
      rr(c, x - 6, y - 6.5, 12, 2.5, 1.2, ['#8a4b2a', '#f8a3c6', '#f2bb4e'][i % 3]);
      c.strokeStyle = '#adb5bd'; c.lineWidth = 1.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(x + 2, y - 6); c.lineTo(x + 7, y - 12); c.stroke();
      c.fillStyle = 'rgba(138,75,42,0.45)'; c.beginPath(); c.ellipse(x - 10, y + 1, 3, 1.2, 0, 0, Math.PI * 2); c.fill();
    }
  }

  function heartPath(x, y, s) {
    return p => { p.moveTo(x, y + 3 * s); p.bezierCurveTo(x - 5.5 * s, y - 1 * s, x - 2.5 * s, y - 5.5 * s, x, y - 2.6 * s); p.bezierCurveTo(x + 2.5 * s, y - 5.5 * s, x + 5.5 * s, y - 1 * s, x, y + 3 * s); };
  }
  function heartSprite(state) {
    return sprite('heart' + state, 1, 12, 11, 6, 5.5, g => {
      const path = heartPath(0, 0, 0.95);
      shape(g, state === 0 ? '#e6d9e0' : '#ff4d6d', path, { cel: false, lw: 1.1 });
      if (state === 1) { g.save(); g.beginPath(); path(g); g.clip(); g.fillStyle = '#e6d9e0'; g.fillRect(0, -6, 7, 12); g.restore(); g.beginPath(); path(g); g.lineWidth = 1.1; g.strokeStyle = OL; g.stroke(); }
      if (state) shine(g, -2, -1.5, 1.2, 0.8, 0.6);
    });
  }
  function drawHearts(c, x, y, n, max, blinkOff, small) {
    const step = small ? 8 : 10.5;
    for (let i = 0; i < max; i++) {
      const st = i < Math.floor(n + 1e-6) ? 2 : (i < n ? 1 : 0);
      if (blinkOff && st) continue;
      const s = heartSprite(st);
      if (small) c.drawImage(s.cv, x + i * step - 4.5, y - 4, 9, 8.2);
      else blit(c, s, x + i * step, y);
    }
  }
  function drawBubble(c, x, y, kind, t, col) {
    const s = sprite('bub' + kind + (col || ''), 1, 34, 32, 17, 28, g => {
      shape(g, kind === 'secret' ? '#ffe3f1' : P.paper, p => { p.roundRect(-14, -26, 28, 22, 9); p.moveTo(-4, -5); p.lineTo(-8, 2); p.lineTo(2, -5); }, { cel: false, lw: 1.4 });
      if (kind === 'hand') { shape(g, '#f6d2b5', p => { p.roundRect(-5, -20, 10, 11, 3.5); p.roundRect(-5.5, -23, 3, 6, 1.5); p.roundRect(-2, -24, 3, 6, 1.5); p.roundRect(1.5, -23, 3, 6, 1.5); }, { cel: false, lw: 1 }); }
      else if (kind === 'secret') { g.save(); g.translate(0, -10); g.scale(0.55, 0.55); drawPizza(g, { sauce: 'strawpuree', toppings: ['cherry', 'whip'] }); g.restore(); text(g, '!', 10, -20, { size: 9, col: P.pink }); }
      else if (kind === 'ticket') {
        rr(g, -7, -21, 14, 13, 2, '#ffffff'); g.strokeStyle = OL; g.lineWidth = 0.9; g.strokeRect(-7, -21, 14, 13);
        rr(g, -7, -21, 14, 3.5, 1, col || P.red); g.fillStyle = '#9aa5b1'; for (let k = 0; k < 3; k++) g.fillRect(-5, -15.5 + k * 2.6, 10 - k * 3, 1.3);
      } else if (kind === 'read') {
        shape(g, '#e0524f', p => { p.moveTo(0, -11); p.lineTo(-9, -13); p.lineTo(-9, -22); p.lineTo(0, -20); p.closePath(); }, { cel: false, lw: 1 });
        shape(g, '#e0524f', p => { p.moveTo(0, -11); p.lineTo(9, -13); p.lineTo(9, -22); p.lineTo(0, -20); p.closePath(); }, { cel: false, lw: 1 });
        g.fillStyle = '#fff'; g.fillRect(-7, -19, 5, 1); g.fillRect(-7, -16.5, 4, 1); g.fillRect(2, -19, 5, 1); g.fillRect(2, -16.5, 4, 1);
      } else if (kind === 'eat') { shape(g, '#ff4d6d', heartPath(0, -15, 1.2), { cel: false, lw: 1.1 }); }
    });
    const bob = kind === 'hand' || kind === 'secret' ? Math.sin(t * 6) * 1.2 : 0;
    blit(c, s, x, y + bob);
  }

  function drawStatic(c, x, y, w, h, t) {
    const f = Math.floor(t * 14);
    for (let i = 0; i < 10; i++) {
      const rx = (i * 37 + f * 13) % Math.max(1, Math.floor(w - 2)), ry = (i * 23 + f * 7) % Math.max(1, Math.floor(h - 2));
      c.fillStyle = (i + f) % 3 ? '#c9a7e0' : '#ff4fa3'; c.fillRect(x + rx, y + ry, 2, 2);
    }
    text(c, '?', x + w / 2, y + h / 2, { size: 9, col: '#7b2cbf' });
  }

  // ---------------------------------------------------------------------------
  // Backgrounds
  // ---------------------------------------------------------------------------
  const bgCache = new Map();
  function bgSprite(key, w, h, ax, ay, fn) { // separate cache so sprite-cache clears don't redraw big backgrounds
    const k = key + '@' + PX;
    let s = bgCache.get(k);
    if (!s) {
      if (bgCache.size > 12) bgCache.clear();
      const cv = document.createElement('canvas');
      cv.width = Math.ceil(w * PX); cv.height = Math.ceil(h * PX);
      const g = cv.getContext('2d'); g.scale(PX, PX); g.translate(ax, ay); fn(g);
      s = { cv, w, h, ax, ay }; bgCache.set(k, s);
    }
    return s;
  }

  function floorBG(decor, extra) {
    extra = Math.max(0, Math.round(extra));
    const dkey = Object.keys(decor).filter(k => decor[k]).sort().join(',');
    return bgSprite('floor' + dkey + ':' + extra, SA.W, SA.FLOOR_H + extra, 0, extra, g => {
      const W = SA.W;
      // extra wall for tall phones
      const marquee = extra >= 46;
      if (extra > 0 && !slot(g, 'bg.wall', 0, 0)) drawFacade(g, extra);
      if (slot(g, 'bg.floor', 0, 0)) return;
      // floor: calm, low-contrast
      g.fillStyle = P.floor; g.fillRect(0, 36, W, SA.FLOOR_H - 36);
      g.save(); g.globalAlpha = 0.07; g.strokeStyle = '#7a5c3a'; g.lineWidth = 1;
      for (let y = 66; y < 252; y += 30) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); g.stroke(); }
      g.restore();
      if (decor.floor && !slot(g, 'decor.floor', 0, 38)) {
        g.save(); g.globalAlpha = 0.045; g.fillStyle = '#e0524f';
        for (let y = 36; y < 252; y += 30) for (let x = ((y - 36) / 30) % 2 ? 30 : 0; x < W; x += 60) g.fillRect(x, y, 30, 30);
        g.globalAlpha = 0.35; g.fillStyle = '#ffffff';
        [[70, 120], [250, 90], [170, 210], [310, 230]].forEach(([x, y]) => { g.beginPath(); g.ellipse(x, y, 26, 3, -0.2, 0, Math.PI * 2); g.fill(); });
        g.restore();
      }
      // back wall strip
      g.fillStyle = P.wall; g.fillRect(0, 0, W, 30);
      g.save(); g.globalAlpha = 0.25; g.strokeStyle = '#ffffff'; g.lineWidth = 2;
      for (let x = -10; x < W; x += 30) { g.beginPath(); g.moveTo(x, 13); g.quadraticCurveTo(x + 7.5, 8, x + 15, 13); g.quadraticCurveTo(x + 22.5, 18, x + 30, 13); g.stroke(); }
      g.restore();
      g.fillStyle = '#1f3a66'; g.fillRect(0, 28, W, 10);
      g.fillStyle = '#f7f3ea'; g.fillRect(0, 28, W, 2.5);
      g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, 38, W, 3);
      // door (mall entrance)
      shape(g, '#cfd8e2', p => p.roundRect(4, -4, 50, 42, 3), { cel: false });
      shape(g, '#8fd3f4', p => p.roundRect(8, 0, 20, 36, 2), { cel: false, lw: 1.1 });
      shape(g, '#8fd3f4', p => p.roundRect(30, 0, 20, 36, 2), { cel: false, lw: 1.1 });
      shine(g, 14, 10, 2, 7, 0.5); shine(g, 36, 10, 2, 7, 0.5);
      rr(g, 24, 16, 2, 8, 1, '#7d8794'); rr(g, 32, 16, 2, 8, 1, '#7d8794');
      // sign (the big marquee above takes the name on tall screens)
      shape(g, P.cream, p => p.roundRect(152, 3, 108, 21, 10.5), { cel: false });
      if (marquee) text(g, 'EST. 1985 ★ MALL LEVEL 1', 206, 14, { size: 7.5, col: '#5a6b8c' });
      else text(g, 'SCOOPS AHOY', 206, 14, { size: 11.5, col: P.red });
      if (decor.portholes) [80, 116].forEach(px => { if (slot(g, 'decor.portholes', px, 14)) return; shape(g, '#d4a72c', p => p.arc(px, 14, 11, 0, Math.PI * 2), { cel: false }); shape(g, '#5fb7d6', p => p.arc(px, 14, 7.5, 0, Math.PI * 2), { cel: false, lw: 1 }); shine(g, px - 2.5, 11.5, 2.6, 1.3, 0.6); });
      if (decor.wheel && !slot(g, 'decor.wheel', 137, 15)) {
        g.strokeStyle = '#8a5a3c'; g.lineWidth = 2.2; g.lineCap = 'round';
        for (let a = 0; a < 8; a++) { const an = a * Math.PI / 4; g.beginPath(); g.moveTo(137 + Math.cos(an) * 3, 15 + Math.sin(an) * 3); g.lineTo(137 + Math.cos(an) * 12.5, 15 + Math.sin(an) * 12.5); g.stroke(); }
        g.lineWidth = 2.4; g.beginPath(); g.arc(137, 15, 9, 0, Math.PI * 2); g.stroke();
        shape(g, '#b07a4f', p => p.arc(137, 15, 3, 0, Math.PI * 2), { cel: false, lw: 1 });
      }
      if (decor.lifering && !slot(g, 'decor.lifering', 280, 15)) {
        g.lineWidth = 6; g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(280, 15, 8.5, 0, Math.PI * 2); g.stroke();
        g.strokeStyle = '#e63946'; for (let a = 0; a < 4; a++) { g.beginPath(); g.arc(280, 15, 8.5, a * Math.PI / 2, a * Math.PI / 2 + 0.6); g.stroke(); }
        g.lineWidth = 1.2; g.strokeStyle = OL; g.beginPath(); g.arc(280, 15, 11.5, 0, Math.PI * 2); g.moveTo(285.5, 15); g.arc(280, 15, 5.5, 0, Math.PI * 2); g.stroke();
      }
      if (decor.aquarium && !slot(g, 'decor.aquarium', 298, 2)) {
        shape(g, '#2a6f97', p => p.roundRect(298, 2, 58, 25, 3), { cel: false });
        g.fillStyle = '#4fb3d9'; g.fillRect(300, 6, 54, 19);
        g.fillStyle = '#e9c46a'; g.fillRect(300, 21, 54, 4);
        g.fillStyle = '#2d6a4f'; [306, 346].forEach(x => { g.beginPath(); g.moveTo(x, 22); g.quadraticCurveTo(x - 3, 13, x + 1, 8); g.quadraticCurveTo(x + 2, 15, x + 3, 22); g.fill(); });
      }
      if (decor.palms && !slot(g, 'decor.palms', 32, 298)) {
        g.strokeStyle = '#8a5a3c'; g.lineWidth = 2; g.beginPath(); g.moveTo(31, 290); g.quadraticCurveTo(29, 272, 32, 262); g.stroke();
        g.fillStyle = '#4caf50';
        [-2.2, -1.4, -0.5, 0.4, 1.2].forEach(a => { g.save(); g.translate(32, 262); g.rotate(a); g.beginPath(); g.ellipse(10, 0, 11, 3, 0.25, 0, Math.PI * 2); g.fill(); g.restore(); });
        shape(g, '#c1693c', p => { p.moveTo(23, 286); p.lineTo(41, 286); p.lineTo(38, 298); p.lineTo(26, 298); p.closePath(); }, {});
      }
      // pass counter
      const ct = SA.LAYOUT.counter;
      shape(g, '#e0524f', p => p.roundRect(ct.x, ct.y + 9, ct.w + 4, ct.h - 9, 2), { sx: 0, sy: 3 });
      g.fillStyle = 'rgba(255,255,255,0.85)'; for (let x = ct.x + 8; x < ct.x + ct.w; x += 16) g.fillRect(x, ct.y + 13, 8, ct.h - 17);
      shape(g, '#f7f3ea', p => p.roundRect(ct.x - 2, ct.y, ct.w + 6, 11, 4), { cel: false });
      shape(g, '#cfd8e2', p => p.roundRect(ct.x - 2, ct.y + 9, ct.w + 6, 4, 2), { cel: false, lw: 1 });
      const ps = SA.LAYOUT.pass;
      rr(g, ps.x + ps.w / 2 - 24, ct.y + 33, 48, 12, 6, P.navy);
      text(g, 'PICK UP', ps.x + ps.w / 2, ct.y + 39.5, { size: 7.5, col: '#fff' });
      for (let i = 0; i < ps.slots; i++) { g.fillStyle = 'rgba(0,0,0,0.08)'; g.beginPath(); g.ellipse(ps.x + i * ps.slotW + ps.slotW / 2, ct.y + 6, 12, 3, 0, 0, Math.PI * 2); g.fill(); }
      // dish tub
      const d = SA.LAYOUT.dish;
      shape(g, '#8d99ae', p => { p.moveTo(d.x + 6, d.y - 4); p.lineTo(d.x + d.w - 6, d.y - 4); p.lineTo(d.x + d.w - 9, d.y + 8); p.lineTo(d.x + 9, d.y + 8); p.closePath(); });
      rr(g, d.x + 7, d.y + 33, 38, 12, 6, P.navy);
      text(g, 'DISHES', d.x + d.w / 2 + 1, d.y + 39.5, { size: 7, col: '#fff' });
    });
  }

  // Shop front above the parlor on tall screens: mall wall, marquee sign, striped awning.
  function drawFacade(g, extra) {
    const W = SA.W;
    const wg = g.createLinearGradient(0, -extra, 0, 0); wg.addColorStop(0, '#e9dcf5'); wg.addColorStop(1, '#d9c8ec');
    g.fillStyle = wg; g.fillRect(0, -extra, W, extra);
    g.save(); g.globalAlpha = 0.35; g.strokeStyle = '#ffffff'; g.lineWidth = 1;
    for (let x = 30; x < W; x += 60) { g.beginPath(); g.moveTo(x, -extra); g.lineTo(x, 0); g.stroke(); }
    g.restore();
    // awning
    const ah = Math.min(20, extra - 4), ay = -ah - 2;
    if (ah > 6) {
      g.save(); g.beginPath(); g.rect(0, ay, W, ah + 6); g.clip();
      for (let x = 0, i = 0; x < W; x += 20, i++) {
        g.fillStyle = i % 2 ? '#ffffff' : '#e0524f';
        g.beginPath(); g.moveTo(x, ay); g.lineTo(x + 20, ay); g.lineTo(x + 20, ay + ah); g.arc(x + 10, ay + ah, 10, 0, Math.PI); g.closePath(); g.fill();
      }
      g.restore();
      g.strokeStyle = OL; g.lineWidth = 1.4;
      g.beginPath(); for (let x = 0; x < W; x += 20) { g.moveTo(x + 20, ay + ah); g.arc(x + 10, ay + ah, 10, 0, Math.PI); } g.stroke();
      g.beginPath(); g.moveTo(0, ay); g.lineTo(W, ay); g.stroke();
      g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, ay - 3, W, 3);
    }
    // marquee
    if (extra >= 46) {
      const mh = Math.min(64, extra - ah - 12), mw = Math.min(300, 150 + mh * 2.4);
      const mx = W / 2 - mw / 2, my = ay - 6 - mh;
      shape(g, '#1f2d52', p => p.roundRect(mx, my, mw, mh, mh / 2.6), { cel: false, lw: 2 });
      shape(g, '#fff4e2', p => p.roundRect(mx + 5, my + 5, mw - 10, mh - 10, mh / 3.2), { cel: false, lw: 1.2 });
      const bulbs = Math.floor(mw / 14);
      for (let i = 0; i < bulbs; i++) {
        const bx = mx + 10 + i * (mw - 20) / (bulbs - 1);
        g.fillStyle = i % 2 ? '#ffd23f' : '#fff6c2'; g.beginPath(); g.arc(bx, my + 2.5, 1.8, 0, Math.PI * 2); g.arc(bx, my + mh - 2.5, 1.8, 0, Math.PI * 2); g.fill();
      }
      const fs = Math.min(28, mh * 0.5);
      const cone = buildSprite({ kind: 'icecream', vessel: 'cone', scoops: ['strawberry', 'mint'], sauce: null, toppings: ['cherry'] }, 1);
      const cs = Math.min(1, (mh - 12) / 56);
      g.drawImage(cone.cv, mx + 16, my + mh / 2 - 30 * cs, 54 * cs * 0.8, 92 * cs * 0.8);
      g.drawImage(cone.cv, mx + mw - 16 - 54 * cs * 0.8, my + mh / 2 - 30 * cs, 54 * cs * 0.8, 92 * cs * 0.8);
      text(g, 'SCOOPS AHOY', W / 2, my + mh / 2 + 1, { size: fs, w: 900, col: P.red, ol: OL, olw: Math.max(3, fs / 6) });
    }
  }

  function kitchenBG() {
    return bgSprite('kitchen' + SA.KITCHEN_H, SA.W, SA.KITCHEN_H, 0, 0, g => {
      if (slot(g, 'bg.kitchen', 0, 0)) return;
      const K = SA.KITCHEN, W = SA.W;
      // rail
      g.fillStyle = P.wood; g.fillRect(0, 0, W, K.railH);
      g.save(); g.globalAlpha = 0.18; g.strokeStyle = '#3a2318'; g.lineWidth = 1;
      for (let y = 6; y < K.railH; y += 7) { g.beginPath(); g.moveTo(0, y + 0.5); g.bezierCurveTo(90, y - 2, 200, y + 3, W, y); g.stroke(); }
      g.restore();
      shape(g, '#d4a72c', p => p.roundRect(-2, 4, W + 4, 5, 2.5), { cel: false, lw: 1 });
      // recipe strip
      g.fillStyle = '#fff6e6'; g.fillRect(0, K.stripY, W, K.stripH);
      g.fillStyle = 'rgba(0,0,0,0.08)'; g.fillRect(0, K.stripY + K.stripH - 2, W, 2);
      // backsplash
      g.fillStyle = '#b9c6d3'; g.fillRect(0, K.beltTop, W, K.barY - K.beltTop);
      g.save(); g.globalAlpha = 0.2; g.strokeStyle = '#ffffff'; g.lineWidth = 1;
      for (let x = 0; x < W; x += 24) { g.beginPath(); g.moveTo(x + 0.5, K.beltTop); g.lineTo(x + 0.5, K.beltY - 16); g.stroke(); }
      for (let y = K.beltTop + 20; y < K.beltY - 16; y += 20) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); g.stroke(); }
      g.restore();
      // pass hatch at the end of the belt
      shape(g, '#2f6f8f', p => p.roundRect(K.passX + 4, K.beltTop + 6, W - K.passX - 8, 50, 8), { cel: false });
      g.fillStyle = '#1d4d66'; g.beginPath(); g.roundRect(K.passX + 10, K.beltTop + 30, W - K.passX - 20, 22, 4); g.fill();
      text(g, 'TO THE', K.passX + W / 2 - K.passX / 2, K.beltTop + 14, { size: 7, col: '#cfe8f5' });
      text(g, 'PASS ▲', K.passX + W / 2 - K.passX / 2, K.beltTop + 23, { size: 9, col: '#fff' });
      // thumb bar
      const bg = g.createLinearGradient(0, K.barY, 0, SA.KITCHEN_H); bg.addColorStop(0, P.navy2); bg.addColorStop(1, '#17223f');
      g.fillStyle = bg; g.fillRect(0, K.barY, W, SA.KITCHEN_H - K.barY);
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, K.barY, W, 1);
    });
  }

  SA.Art = {
    P, FONT, lt, dk, mix, shape, shine, text, measure, rr, setScale, get px() { return PX; },
    SLOTS, loadSlots, slot, hasSlot,
    buildSprite, drawBuild, iconSprite, coasterSprite, recipeKey,
    drawPerson, drawServer, serverLook, personPose,
    boothBack, boothFront, tableTop, seatX, tableSpot, drawHandsOnTable, drawDirty,
    drawHearts, drawBubble, drawStatic, floorBG, kitchenBG, blit, sprite,
    clearCaches() { cache.clear(); bgCache.clear(); },
  };
})(window.SA);
