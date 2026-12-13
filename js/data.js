// Scoops Ahoy: Starcourt Shift — static game data (ranks, menu, gear, decor, customers, shift types)
window.SA = window.SA || {};
(function (SA) {
  'use strict';

  // Portrait phone layout in logical units. Width is fixed; height stretches with the screen.
  // Screen = HUD (top) + spare wall + FLOOR (fixed) + KITCHEN (fixed, bottom).
  SA.W = 360;
  SA.HUD_H = 40;
  SA.FLOOR_H = 300;
  SA.KITCHEN_H = 310;
  SA.MIN_H = SA.HUD_H + SA.FLOOR_H + SA.KITCHEN_H; // 650
  SA.MAX_H = 800;
  SA.H = 700; // updated on resize
  // Tall phones: some of the spare height makes the thumb-bar buttons taller, the rest becomes
  // the shop-front marquee above the parlor.
  SA.setHeight = function (H) {
    SA.H = H;
    const bonus = SA.clamp(Math.floor((H - SA.MIN_H - 40) / 6), 0, 8);
    SA.KITCHEN.rowH = 44 + bonus;
    SA.KITCHEN_H = SA.KITCHEN.barY + 2 * (SA.KITCHEN.rowH + SA.KITCHEN.rowGap) + 2;
  };
  SA.floorTop = function () { return SA.H - SA.KITCHEN_H - SA.FLOOR_H; };
  SA.kitchenTop = function () { return SA.H - SA.KITCHEN_H; };
  // Ticket rail: the tickets share the full width, so 3 tickets are roomier than 4.
  SA.railGeom = function (n) {
    const gap = 5, w = Math.floor((SA.W - 12 - gap * (n - 1)) / n);
    return { w, pitch: w + gap };
  };

  // ---------------------------------------------------------------------------
  // Career ladder (dual-gate promotions: seniority + net career tips)
  // ---------------------------------------------------------------------------
  SA.RANKS = [
    { id: 1, title: 'Scoops Trainee', short: 'Trainee', sen: 0, tips: 0, est: 'Start',
      unlocks: ['2-Booth Parlor + Counter Stool', '3 Core Flavors', '2 Core Toppings'] },
    { id: 2, title: 'Junior Scooper', short: 'Junior', sen: 12, tips: 9500, est: '~6 days',
      unlocks: ['3rd Parlor Booth', 'Mint Chip License', 'Rainbow Sprinkles License', 'Tier 1 Gear'] },
    { id: 3, title: 'Cone Specialist', short: 'Specialist', sen: 28, tips: 27000, est: '~2 weeks',
      unlocks: ['Banana Boat Vessel', 'Hot Fudge & Caramel', 'Oreo Crumbles'] },
    { id: 4, title: 'Senior Cone Artist', short: 'Senior', sen: 50, tips: 58000, est: '~3.5 weeks',
      unlocks: ['Secret Menu Brass Switch (Dessert Pizzas)', 'Secret Menu Insiders', 'Tier 2 Gear'] },
    { id: 5, title: 'Assistant Shift Lead', short: 'Lead', sen: 85, tips: 120000, est: '~6 weeks',
      unlocks: ['4-Top Corner Booth', 'Cherries Jubilee License', 'Weekend Mall Madness Shifts', '4-Top Teen Squads'] },
    { id: 6, title: 'Shift Supervisor', short: 'Supervisor', sen: 130, tips: 235000, est: '~9 weeks',
      unlocks: ['After-Hours / Upside-Down Rift Mode', 'Starcourt Food Critic'] },
    { id: 7, title: 'Starcourt Manager', short: 'Manager', sen: 190, tips: 390000, est: '~3 months',
      unlocks: ['Golden Nautical Uniform', 'Master Tier 3 Gear', 'VIP Catering Orders'] },
    { id: 8, title: 'Admiral of Ahoy', short: 'Admiral', sen: 250, tips: 620000, est: '~4 months',
      unlocks: ['Prestige Star every 25 shifts (+5% permanent tip multiplier each)'] },
  ];

  SA.GEAR_TIER_RANK = { 1: 2, 2: 4, 3: 7 };

  // ---------------------------------------------------------------------------
  // Ingredients. cat: vessel | scoop | sauce | topping | pizzasauce
  // ---------------------------------------------------------------------------
  SA.ING = {
    cone: { cat: 'vessel', name: 'Waffle Cone', short: 'CONE', value: 10 },
    cup: { cat: 'vessel', name: 'Scoops Cup', short: 'CUP', value: 10 },
    boat: { cat: 'vessel', name: 'Banana Boat', short: 'BOAT', value: 16, license: 'lic_boat' },

    butterscotch: { cat: 'scoop', name: 'USS Butterscotch', short: 'BTRSCH', value: 3, col: '#f2bb4e', dark: '#b97d22', light: '#ffe39e' },
    chocolate: { cat: 'scoop', name: 'Classic Chocolate', short: 'CHOC', value: 3, col: '#7c4528', dark: '#4b2613', light: '#a9663e' },
    strawberry: { cat: 'scoop', name: 'Strawberry', short: 'STRAW', value: 3, col: '#f8a3c6', dark: '#d06b98', light: '#ffd6e8' },
    mint: { cat: 'scoop', name: 'Mint Chip', short: 'MINT', value: 4, col: '#a8eccb', dark: '#5fbf97', light: '#dcfff0', chips: '#3b2312', license: 'lic_mint' },
    jubilee: { cat: 'scoop', name: 'Cherries Jubilee', short: 'JUBILE', value: 5, col: '#e2477d', dark: '#a3204f', light: '#ff94b8', chips: '#5e0a1f', license: 'lic_jubilee' },

    fudge: { cat: 'sauce', name: 'Hot Fudge', short: 'FUDGE', value: 3, col: '#3d1c0c', light: '#6e3c20', license: 'lic_sauces' },
    caramel: { cat: 'sauce', name: 'Caramel Drizzle', short: 'CARAML', value: 3, col: '#c97a1e', light: '#f2ad4f', license: 'lic_sauces' },

    whip: { cat: 'topping', name: 'Whipped Cream', short: 'WHIP', value: 2 },
    cherry: { cat: 'topping', name: 'Maraschino Cherry', short: 'CHERRY', value: 2 },
    sprinkles: { cat: 'topping', name: 'Rainbow Sprinkles', short: 'SPRNKL', value: 2, license: 'lic_sprinkles' },
    oreo: { cat: 'topping', name: 'Oreo Crumbles', short: 'OREO', value: 3, license: 'lic_oreo' },

    chocsauce: { cat: 'pizzasauce', name: 'Chocolate Sauce', short: 'CHOC SC', col: '#4a2210', light: '#7d401d' },
    strawpuree: { cat: 'pizzasauce', name: 'Strawberry Puree', short: 'STRW PR', col: '#e0365e', light: '#ff7d98' },
  };

  SA.ORDER = {
    vessel: ['cone', 'cup', 'boat'],
    scoop: ['butterscotch', 'chocolate', 'strawberry', 'mint', 'jubilee'],
    sauce: ['fudge', 'caramel'],
    topping: ['whip', 'cherry', 'sprinkles', 'oreo'],
    pizzasauce: ['chocsauce', 'strawpuree'],
  };

  // Starcourt Supply Catalog — menu licenses (rank-gated, bought with wallet tips)
  SA.LICENSES = [
    { id: 'lic_mint', name: 'Mint Chip', cat: 'Scoop', rank: 2, cost: 1200, items: ['mint'], boost: '+$4 / scoop' },
    { id: 'lic_sprinkles', name: 'Rainbow Sprinkles', cat: 'Topping', rank: 2, cost: 900, items: ['sprinkles'], boost: '+$2 / topping' },
    { id: 'lic_boat', name: 'Banana Boat Dish', cat: 'Vessel', rank: 3, cost: 3000, items: ['boat'], boost: 'Base $16' },
    { id: 'lic_sauces', name: 'Hot Fudge & Caramel Drizzle', cat: 'Sauce', rank: 3, cost: 2500, items: ['fudge', 'caramel'], boost: '+$3 / sauce' },
    { id: 'lic_oreo', name: 'Oreo Crumbles', cat: 'Topping', rank: 3, cost: 2500, items: ['oreo'], boost: '+$3 / topping' },
    { id: 'lic_jubilee', name: 'Cherries Jubilee', cat: 'Scoop', rank: 5, cost: 18000, items: ['jubilee'], boost: '+$5 / scoop' },
  ];

  // Parlor gear (functional upgrades, tier-gated by rank)
  SA.GEAR = [
    { id: 'skates', tier: 1, name: 'Roller Skates', desc: 'Your sailor server moves 25% faster across the floor.', cost: 3000 },
    { id: 'motor', tier: 1, name: 'Slow-Churn Belt Motor', desc: 'Conveyor belt runs 10% slower. More time per build.', cost: 3500 },
    { id: 'rail', tier: 1, name: 'Magnetic Ticket Rail', desc: 'Hold 4 active tickets on the rail instead of 3.', cost: 4500 },
    { id: 'cushions', tier: 2, name: 'Plush Vinyl Cushions', desc: 'Seated guests lose patience 15% slower.', cost: 14000 },
    { id: 'bell', tier: 2, name: 'Brass Service Bell', desc: '+$2 base on every table delivery.', cost: 16000 },
    { id: 'tray', tier: 2, name: 'Triple-Decker Tray', desc: 'Carry 3 things at once (a third hand slot).', cost: 18000 },
    { id: 'scooper', tier: 3, name: 'Chrome Turbo Scooper', desc: '+$1 on every scoop served.', cost: 80000 },
    { id: 'jukebox', tier: 3, name: 'Neon Jukebox', desc: 'Broken hustle chains restart at 1.2x instead of 1.0x.', cost: 95000 },
    { id: 'freezer', tier: 3, name: 'Polar Deep-Freeze', desc: 'Your combo survives the first mistake each shift.', cost: 110000 },
  ];

  // Cozy 1985 mall decor (cosmetic, drawn into the parlor). rank = when it shows up in the shop.
  SA.DECOR = [
    { id: 'palms', name: 'Potted Palms', desc: 'A pair of breezy palms by the podium and pass.', cost: 300, rank: 1 },
    { id: 'lifering', name: 'Life Ring & Rope', desc: 'Classic nautical life ring for the back wall.', cost: 450, rank: 1 },
    { id: 'neon', name: 'Neon "OPEN" Sign', desc: 'Buzzing pink-and-teal neon over the booths.', cost: 700, rank: 1 },
    { id: 'wheel', name: "Ship's Wheel", desc: 'A varnished helm wheel mounted on the wall.', cost: 900, rank: 1 },
    { id: 'portholes', name: 'Porthole Windows', desc: 'Brass portholes looking out on a painted sea.', cost: 1200, rank: 1 },
    { id: 'floor', name: 'Glossy Floor Wax', desc: 'A soft shine and a subtle diner tile pattern on the parlor floor.', cost: 3000, rank: 2 },
    { id: 'arcade', name: 'Mini Arcade Cabinet', desc: 'A blinking upright cabinet in the corner.', cost: 4000, rank: 2 },
    { id: 'disco', name: 'Mirror Disco Ball', desc: 'Throws sparkles across the parlor floor.', cost: 9000, rank: 3 },
    { id: 'aquarium', name: 'Saltwater Aquarium', desc: 'A bubbling tank of tropical fish.', cost: 17000, rank: 4 },
  ];

  // Server uniforms (cosmetic). Colours: shirt, stripe, collar, tie, cap band, pants.
  SA.UNIFORMS = [
    { id: 'classic', name: 'Classic Sailor', desc: 'Crisp whites with a navy collar. The Scoops Ahoy original.', cost: 0, rank: 1,
      c: { shirt: '#ffffff', stripe: '#cfd9ea', collar: '#1d3557', tie: '#e63946', band: '#1d3557', pants: '#1d3557' } },
    { id: 'reef', name: 'Reef Teal', desc: 'Teal collar and a coral neckerchief.', cost: 1500, rank: 1,
      c: { shirt: '#ffffff', stripe: '#c9efe8', collar: '#1f8a7a', tie: '#ff7b39', band: '#1f8a7a', pants: '#1f4f5a' } },
    { id: 'flamingo', name: 'Flamingo Pink', desc: 'Pink stripes and a sunshine tie. Very Miami.', cost: 9000, rank: 3,
      c: { shirt: '#fff0f6', stripe: '#ffc2dc', collar: '#e83f8f', tie: '#ffd23f', band: '#e83f8f', pants: '#5a2a4a' } },
    { id: 'midnight', name: 'Midnight Navy', desc: 'Dress navy with white trim for the evening crowd.', cost: 14000, rank: 4,
      c: { shirt: '#2a3f6e', stripe: '#34508a', collar: '#f7f3ea', tie: '#ffd23f', band: '#f7f3ea', pants: '#16213d' } },
    { id: 'neon', name: 'Neon Arcade', desc: 'Black with laser-blue stripes and a lime tie.', cost: 35000, rank: 5,
      c: { shirt: '#22223a', stripe: '#3cf0ff', collar: '#ff4fa3', tie: '#b5ff3c', band: '#3cf0ff', pants: '#1a1a2e' } },
    { id: 'afterdark', name: 'After Dark', desc: 'Deep violet for the after-hours shifts.', cost: 60000, rank: 6,
      c: { shirt: '#3b1f5e', stripe: '#4c2a78', collar: '#b5179e', tie: '#e63946', band: '#7b2cbf', pants: '#1c0f30' } },
    { id: 'gold', name: 'Golden Nautical', desc: 'Earned, not bought: issued to every Starcourt Manager.', cost: 0, rank: 7, earned: true,
      c: { shirt: '#ffffff', stripe: '#cfd9ea', collar: '#1d3557', tie: '#ffc845', band: '#ffc845', pants: '#1d3557', gold: true } },
  ];

  // Locker pins: a collection shown on your staff badge. Bought in sets as you rank up.
  SA.PINS = [
    { set: 'Mall Rat', rank: 1, pins: [['bag', '🛍️', 'Shopping Bag', 400], ['ticket', '🎟️', 'Movie Stub', 500], ['token', '🕹️', 'Arcade Token', 650], ['mixtape', '📼', 'Mixtape', 800]] },
    { set: 'Boardwalk', rank: 3, pins: [['anchor', '⚓', 'Anchor', 2000], ['crab', '🦀', 'Hermit Crab', 2500], ['compass', '🧭', 'Compass', 3000], ['shell', '🐚', 'Seashell', 3500]] },
    { set: 'Radio Night', rank: 5, pins: [['radio', '📻', 'Boombox Radio', 14000], ['walkman', '🎧', 'Walkman', 17000], ['skate', '🛼', 'Roller Skate', 20000], ['guitar', '🎸', 'Air Guitar', 25000]] },
    { set: 'After Dark', rank: 6, pins: [['flashlight', '🔦', 'Flashlight', 28000], ['bike', '🚲', 'BMX Bike', 34000], ['waffles', '🧇', 'Frozen Waffles', 40000], ['lights', '💡', 'String Lights', 50000]] },
    { set: 'Mall Legends', rank: 7, pins: [['carousel', '🎠', 'Carousel Horse', 50000], ['popcorn', '🍿', 'Popcorn Cart', 60000], ['clapper', '🎬', 'Clapperboard', 75000], ['star', '🌟', 'Walk of Fame Star', 90000]] },
    { set: "Admiral's Cabinet", rank: 8, pins: [['trophy', '🏆', 'Golden Scoop', 75000], ['medal', '🎖️', "Admiral's Medal", 100000], ['map', '🗺️', 'Treasure Map', 125000], ['crown', '👑', 'Sundae Crown', 150000]] },
  ].map(st => Object.assign(st, { pins: st.pins.map(p => ({ id: p[0], icon: p[1], name: p[2], cost: p[3], rank: st.rank, set: st.set })) }));
  SA.PIN_LIST = [].concat.apply([], SA.PINS.map(st => st.pins));

  // Scheduled shifts: 2 a day, and unused ones save up (up to SCHED_CAP) for when you come back.
  SA.SCHED_PER_DAY = 2;
  SA.SCHED_CAP = 6;
  SA.WELCOME_BACK = 150; // bonus on the first shift after 2+ days away

  // Every weekday has its own flavour. Effects are mild; none changes the pay rates.
  // custMul: customer weight multipliers. vessel: vessel weight multipliers. scoops / tops: order-size weights.
  SA.WEEKDAYS = [
    { name: 'Family Sunday', blurb: 'Families pack the mall: bigger groups and more kids.', group: 0.15, custMul: { kid: 2 } },
    { name: 'Mellow Monday', blurb: 'A slow start to the week. Guests are extra patient.', decay: 0.88, spawn: 1.08 },
    { name: 'Two-Scoop Tuesday', blurb: 'Everybody wants a double today.', scoops: [[1, 22], [2, 60], [3, 18]] },
    { name: 'Sundae Wednesday', blurb: 'Toppings galore: more whip, cherries and extras.', tops: [[0, 8], [1, 42], [2, 50]] },
    { name: 'Cone Day Thursday', blurb: 'The waffle iron is hot. Cones fly off the counter.', vessel: { cone: 2.5 } },
    { name: 'Friday Premiere Night', blurb: 'A blockbuster premiere lets out tonight: more movie dates and a huge final rush.', custMul: { couple: 3 }, finalRush: 0.8 },
    { name: 'Saturday Crowds', blurb: 'Peak mall traffic. Groups everywhere, all day.', group: 0.12, spawn: 0.93 },
  ];

  // Regulars: they get to know you when you play on back-to-back days. Each always orders
  // "the usual" (starter ingredients only, so it is always on the menu), waits a little longer
  // and tips 25% more. Missing days only fades them slowly.
  SA.REGULARS = [
    { id: 'marge', name: 'Marge', job: 'mall walker', usual: { vessel: 'cup', scoops: ['strawberry'], toppings: ['whip'] },
      look: { skin: '#f5d0b0', skinShade: '#e3b896', hair: '#d9d9d9', hairStyle: 2, shirt: '#b5179e', pants: '#6c757d' } },
    { id: 'dale', name: 'Dale', job: 'night security', usual: { vessel: 'cone', scoops: ['chocolate', 'chocolate'], toppings: [] },
      look: { skin: '#8d5a3b', skinShade: '#774a2f', hair: '#2b1d12', hairStyle: 5, shirt: '#3d5a80', collar: '#ffc845', pants: '#1d2b53', acc: 'guardcap' } },
    { id: 'rita', name: 'Rita', job: 'record store', usual: { vessel: 'cone', scoops: ['butterscotch', 'strawberry'], toppings: ['cherry'] },
      look: { skin: '#e8b48a', skinShade: '#d39d72', hair: '#8b2c1c', hairStyle: 4, shirt: '#1a1a2e', stripe: '#ff4fa3', pants: '#2b2d42', acc: 'walkman' } },
    { id: 'gus', name: 'Gus', job: 'cinema projectionist', usual: { vessel: 'cup', scoops: ['chocolate', 'butterscotch'], toppings: ['whip', 'cherry'] },
      look: { skin: '#ffe0c4', skinShade: '#efc9a8', hair: '#5a3a1e', hairStyle: 0, shirt: '#6d2e46', pants: '#2b2d42' } },
    { id: 'lou', name: 'Lou', job: 'shoe store', usual: { vessel: 'cone', scoops: ['butterscotch'], toppings: ['whip'] },
      look: { skin: '#c68a5e', skinShade: '#ad744b', hair: '#111111', hairStyle: 3, shirt: '#2a9d8f', pants: '#3a4a6b' } },
    { id: 'ida', name: 'Ida', job: 'perfume counter', usual: { vessel: 'cup', scoops: ['strawberry', 'strawberry'], toppings: ['cherry'] },
      look: { skin: '#f5d0b0', skinShade: '#e3b896', hair: '#e8d27a', hairStyle: 1, shirt: '#ffafcc', pants: '#5c4033', acc: 'bag', bagCol: '#ffffff' } },
    { id: 'vince', name: 'Vince', job: 'arcade manager', usual: { vessel: 'cone', scoops: ['chocolate', 'strawberry', 'butterscotch'], toppings: ['whip'] },
      look: { skin: '#5e3a24', skinShade: '#4d2f1c', hair: '#111111', hairStyle: 5, shirt: '#ff7b39', pants: '#1d3557', acc: 'cap', capCol: '#1d3557' } },
  ];
  SA.REGULARS_MAX = SA.REGULARS.length;

  // Daily goals: three a day, picked from these by the date. Progress carries across the day's shifts.
  // max goals count the best single shift; the rest add up.
  SA.GOAL_REWARD = [100, 150, 200, 250, 400, 400, 600, 600]; // by rank
  SA.GOAL_KINDS = {
    served: { max: false, text: t => 'Serve ' + t + ' orders' },
    vessel: { max: false, text: (t, p) => 'Serve ' + t + ' desserts in a ' + SA.ING[p].name.replace('Scoops ', '').replace(' Dish', '') },
    flavor: { max: false, text: (t, p) => 'Serve ' + t + ' scoops of ' + SA.ING[p].name.replace('USS ', '').replace('Classic ', '') },
    topping: { max: false, text: (t, p) => 'Top ' + t + ' desserts with ' + SA.ING[p].name.replace('Maraschino ', '') },
    sauce: { max: false, text: t => 'Drizzle sauce on ' + t + ' desserts' },
    match: { max: false, text: t => 'Make ' + t + ' table matches' },
    gold: { max: false, text: t => 'Earn ' + t + ' gold service tips' },
    pizza: { max: false, text: t => 'Serve ' + t + ' dessert pizzas' },
    combo: { max: true, text: t => 'Reach a ' + t + '× combo in one shift' },
    chain: { max: true, text: t => 'Hit a ' + t + '-in-a-row hustle chain' },
    perfect: { max: true, text: () => 'Finish a shift with zero walkouts' },
  };

  // ---------------------------------------------------------------------------
  // Floor layout, in floor-local units (0,0 = top-left of the parlor floor, 360 x 300).
  // ax/ay = where the server stands to work the table (and where guests walk to).
  // ---------------------------------------------------------------------------
  SA.BOOTHS = [
    { id: 'A', cap: 2, rank: 1, x: 62, y: 40, w: 144, h: 96, color: '#e0524f', kind: 'booth' },
    { id: 'B', cap: 2, rank: 1, x: 212, y: 40, w: 144, h: 96, color: '#3d8fd1', kind: 'booth' },
    { id: 'C', cap: 2, rank: 2, x: 62, y: 142, w: 144, h: 96, color: '#f2994a', kind: 'booth' },
    { id: 'D', cap: 4, rank: 5, x: 212, y: 142, w: 144, h: 96, color: '#2bb5a0', kind: 'corner' },
    { id: 'S', cap: 1, rank: 1, x: 62, y: 244, w: 62, h: 56, color: '#9b5de5', kind: 'stool' },
  ];
  // The server works each booth from the centre aisle end of its table, so guests stay visible.
  SA.BOOTHS.forEach(b => {
    if (b.kind === 'stool') { b.ax = b.x + b.w + 8; b.ay = 250; return; }
    b.aisleRight = b.x + b.w / 2 < 180;
    b.ax = b.aisleRight ? b.x + b.w - 10 : b.x + 10; b.ay = b.y + b.h + 4;
  });

  SA.LAYOUT = {
    door: { x: 28, y: 42 },
    queueSlots: [{ x: 30, y: 96 }, { x: 30, y: 140 }, { x: 30, y: 184 }, { x: 30, y: 228 }],
    counter: { x: 128, y: 252, w: 232, h: 48 },
    pass: { x: 132, y: 252, w: 170, h: 48, slots: 5, slotW: 34 },
    dish: { x: 306, y: 252, w: 50, h: 48 },
    serverHome: { x: 216, y: 250 },
  };

  // Kitchen layout, in kitchen-local units (0,0 = top-left of the kitchen, 360 x 310)
  SA.KITCHEN = {
    railY: 0, railH: 82, ticketH: 70,
    stripY: 82, stripH: 28,
    beltTop: 110, beltY: 186, beltX0: 10, passX: 300, loadLead: 106, spacing: 60,
    barY: 214, rowH: 44, rowGap: 3,
  };

  // ---------------------------------------------------------------------------
  // Customer archetypes
  // ---------------------------------------------------------------------------
  SA.CUSTOMERS = {
    shopper: { name: 'Mall Shoppers', shift: 1, rank: 1, sizes: [1, 1, 2, 2, 2], hearts: 5, read: 3, weight: 10,
      desc: 'Balanced everyday visitors; order 1–2 scoop cones and cups.' },
    kid: { name: 'Arcade Kids', shift: 8, rank: 1, sizes: [1, 1, 2], hearts: 4, read: 2, weight: 6, simple: true, speedBonus: 8,
      desc: 'Energetic kids from the arcade; simple 1-scoop treats with big speed bonuses if served quickly.' },
    couple: { name: 'Cinema Couples', shift: 18, rank: 1, sizes: [2], hearts: 6, read: 6, weight: 5, tipMult: 1.25,
      desc: 'Movie dates who take longer reading menus and leave generous booth tips.' },
    insider: { name: 'Secret Menu Insiders', shift: 50, rank: 4, sizes: [1, 1, 2], hearts: 5, read: 3, weight: 5, secret: true,
      desc: 'Whisper Dessert Pizza orders; require flipping the Brass Switch mid-rush.' },
    security: { name: 'Mall Security & Staff', shift: 65, rank: 1, sizes: [1], hearts: 5, read: 2, weight: 3, selfBus: true, soothe: true,
      desc: 'Off-duty workers who bus their own dishes and restore +1 heart to the room when served fast.' },
    teens: { name: '4-Top Teen Squads', shift: 85, rank: 5, sizes: [4], hearts: 5, read: 4, weight: 4, batch: true,
      desc: 'Need the 4-top corner booth and drop 3–4 item batch tickets.' },
    critic: { name: 'Starcourt Food Critic', shift: 130, rank: 6, sizes: [1], hearts: 4, read: 4, weight: 0, critic: true,
      desc: 'Zero tolerance for dirty tables; a near-perfect delivery doubles your shift star rating.' },
  };

  // ---------------------------------------------------------------------------
  // Shift rotation. len = open (pre-closing) real-time seconds; clock in mall minutes.
  // Phase fields: until (fraction), spawn (sec between parties), belt, decay, group, picky
  // ---------------------------------------------------------------------------
  SA.SHIFT_TYPES = {
    standard: {
      name: 'Standard Day Shift', short: 'STANDARD', len: 240, clock: [660, 1020], tipMult: 1, patience: 1, speedTip: 0, eat: 1,
      blurb: 'Standard pacing with one midday food-court rush.',
      phases: [
        { name: 'OPENING PREP', until: 0.19, spawn: 12, belt: 1.0, decay: 1.0, group: 0, picky: 0 },
        { name: 'LUNCH / MATINEE RUSH', until: 0.5, spawn: 6.5, belt: 1.15, decay: 1.15, group: 0.15, picky: 0 },
        { name: 'AFTERNOON MALL LULL', until: 0.75, spawn: 11, belt: 1.0, decay: 0.9, group: 0, picky: 1 },
        { name: 'CINEMA LET-OUT RUSH', until: 1.0, spawn: 6, belt: 1.1, decay: 1.3, group: 0.35, picky: 0 },
      ],
    },
    closing: {
      name: 'Closing Sprint Shift', short: 'CLOSING SPRINT', len: 210, clock: [1110, 1320], tipMult: 1, patience: 1.2, speedTip: 0.15, eat: 0.75,
      blurb: 'Faster turnover, shorter patience, +15% on speed-bonus tips. Every 4th shift.',
      phases: [
        { name: 'EVENING OPEN', until: 0.15, spawn: 10, belt: 1.05, decay: 1.0, group: 0, picky: 0 },
        { name: 'DINNER RUSH', until: 0.5, spawn: 6, belt: 1.15, decay: 1.15, group: 0.2, picky: 0 },
        { name: 'TWILIGHT LULL', until: 0.68, spawn: 10, belt: 1.05, decay: 0.95, group: 0, picky: 1 },
        { name: 'FINAL CINEMA RUSH', until: 1.0, spawn: 5.5, belt: 1.15, decay: 1.3, group: 0.35, picky: 0 },
      ],
    },
    weekend: {
      name: 'Weekend Mall Madness', short: 'WEEKEND MADNESS', len: 315, clock: [660, 1200], tipMult: 1.35, patience: 1, speedTip: 0, eat: 1,
      blurb: 'Double-rush marathon (Matinee + Dinner waves). 1.35x total tips. Every 7th shift.',
      phases: [
        { name: 'OPENING PREP', until: 0.1, spawn: 11, belt: 1.0, decay: 1.0, group: 0, picky: 0 },
        { name: 'MATINEE WAVE', until: 0.32, spawn: 6, belt: 1.15, decay: 1.15, group: 0.2, picky: 0 },
        { name: 'MIDDAY LULL', until: 0.45, spawn: 10, belt: 1.0, decay: 0.9, group: 0, picky: 1 },
        { name: 'DINNER RUSH WAVE', until: 0.72, spawn: 5.8, belt: 1.2, decay: 1.2, group: 0.25, picky: 0 },
        { name: 'CINEMA LET-OUT RUSH', until: 1.0, spawn: 5.5, belt: 1.2, decay: 1.3, group: 0.35, picky: 0 },
      ],
    },
    rift: {
      name: 'After-Hours Rift Shift', short: 'AFTER-HOURS RIFT', len: 270, clock: [1380, 1560], tipMult: 2.0, patience: 1.05, speedTip: 0, eat: 1, mystery: true,
      blurb: 'Shutters down, neon flickering, spores drifting. Mystery Shadow Orders. 2.0x tips.',
      phases: [
        { name: 'LIGHTS OUT', until: 0.2, spawn: 11, belt: 1.05, decay: 1.0, group: 0, picky: 0 },
        { name: 'SPORE DRIFT', until: 0.5, spawn: 7, belt: 1.15, decay: 1.15, group: 0.15, picky: 0 },
        { name: 'STATIC LULL', until: 0.7, spawn: 10, belt: 1.05, decay: 0.95, group: 0, picky: 1 },
        { name: 'RIFT SURGE', until: 1.0, spawn: 6, belt: 1.2, decay: 1.3, group: 0.3, picky: 0 },
      ],
    },
  };

  // Hustle chain multipliers by consecutive same-type action count
  SA.CHAIN_MULT = [1.0, 1.0, 1.2, 1.5, 2.0];
  SA.chainMult = function (count) { return SA.CHAIN_MULT[Math.min(count, 4)] || 1; };

  SA.fmtMoney = function (n, cents) {
    const neg = n < 0; n = Math.abs(n);
    const s = cents ? n.toFixed(2) : Math.round(n).toString();
    const parts = s.split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-$' : '$') + parts.join('.');
  };

  SA.fmtClock = function (mins) {
    mins = ((Math.floor(mins) % 1440) + 1440) % 1440;
    let h = Math.floor(mins / 60); const m = mins % 60;
    const ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12; if (h === 0) h = 12;
    return h + ':' + (m < 10 ? '0' : '') + m + ' ' + ap;
  };

  SA.fmtDur = function (sec) {
    const m = Math.floor(sec / 60), s = Math.round(sec % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  };

  SA.rand = function (a, b) { return a + Math.random() * (b - a); };
  SA.randi = function (a, b) { return Math.floor(a + Math.random() * (b - a + 1)); };
  SA.pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };
  SA.clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  SA.weighted = function (entries) { // [[item, weight], ...]
    let total = 0; for (const e of entries) total += e[1];
    let r = Math.random() * total;
    for (const e of entries) { r -= e[1]; if (r <= 0) return e[0]; }
    return entries[entries.length - 1][0];
  };
})(window.SA);
