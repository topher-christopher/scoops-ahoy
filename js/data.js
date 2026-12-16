// Scoops Ahoy: Starcourt Shift — static game data (ranks, menu, gear, decor, customers, shift types)
window.SA = window.SA || {};
(function (SA) {
  'use strict';

  // Version label from version.js (the one file to bump per release)
  SA.VERSION = self.SCOOPS_VERSION || '0';
  SA.BUILD = self.SCOOPS_BUILD || '';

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
  // Unlocks starting with '$' only open up in the Tip Jar Shop: you still buy them with tips.
  // The rest arrive free with the promotion.
  // ---------------------------------------------------------------------------
  SA.RANKS = [
    { id: 1, title: 'Scoops Trainee', short: 'Trainee', sen: 0, tips: 0, est: 'Start',
      unlocks: ['2-Booth Parlor + Counter Stool', '3 Core Flavors (Vanilla, Chocolate, Strawberry)', '2 Core Toppings'] },
    { id: 2, title: 'Junior Scooper', short: 'Junior', sen: 12, tips: 9500, est: '~6 days',
      unlocks: ['3rd Parlor Booth', 'Chrome Soda Fountain (floats)', '$Host Stand Lv 1: Velvet Rope', '$Bus Boy Lv 1', '$Roller Skates', '$Mint Chip', '$Rainbow Sprinkles', '$Ticket Rail & Belt Motor', '$Renovation Ch. 1', '$Ocean of Flavors Board'] },
    { id: 3, title: 'Cone Specialist', short: 'Specialist', sen: 28, tips: 27000, est: '~2 weeks',
      unlocks: ['Palace Arcade Snack Kiosk (new location)', '$USS Butterscotch', '$Banana Boat Dish', '$Hot Fudge & Caramel', '$Oreo Crumbles', '$Host Stand Lv 2: Sample Tray', '$Bus Boy Lv 2', '$Ball-Bearing Wheels', '$Twin Chrome Spouts', '$Renovation Ch. 2'] },
    { id: 4, title: 'Senior Cone Artist', short: 'Senior', sen: 50, tips: 58000, est: '~3.5 weeks',
      unlocks: ['Secret Menu Brass Switch (Dessert Pizzas)', 'Sweet Cream Malt Tap', 'Secret Menu Insiders', '$Triple-Decker Tray, Service Bell & Cushions', '$Auto-Carbonator', '$Renovation Ch. 2, Part 2'] },
    { id: 5, title: 'Assistant Shift Lead', short: 'Lead', sen: 85, tips: 120000, est: '~6 weeks',
      unlocks: ['Food Court Atrium (new location)', '4-Top Corner Booth', 'Weekend Mall Madness Shifts', '4-Top Teen Squads', '$Cherries Jubilee', '$Host Stand Lv 3: Podium Host', '$Bus Boy Lv 3', '$Neon Rocket Skates', '$Renovation Ch. 3 & 4'] },
    { id: 6, title: 'Shift Supervisor', short: 'Supervisor', sen: 130, tips: 235000, est: '~9 weeks',
      unlocks: ['After-Hours / Upside-Down Rift Mode', 'Telekinetic Assist (Rift)', 'Starcourt Food Critic', '$Renovation Ch. 5 & 6'] },
    { id: 7, title: 'Starcourt Manager', short: 'Manager', sen: 190, tips: 390000, est: '~3 months',
      unlocks: ['Golden Admiral Dress Whites', 'VIP Catering Orders', '$Host Stand Lv 4: Head Host', '$Bus Boy Lv 4: Head Busser', '$Master Gear (Scooper, Speakers, Deep-Freeze)'] },
    { id: 8, title: 'Admiral of Ahoy', short: 'Admiral', sen: 250, tips: 620000, est: '~4 months',
      unlocks: ['Prestige Star every 25 shifts (+5% permanent tip multiplier each)'] },
  ];
  // '$Tier 1 Gear' -> { text: 'Tier 1 Gear', shop: true }
  SA.unlockInfo = function (u) { return u[0] === '$' ? { text: u.slice(1), shop: true } : { text: u, shop: false }; };

  // ---------------------------------------------------------------------------
  // Ingredients. cat: vessel | scoop | sauce | topping | pizzasauce
  // ---------------------------------------------------------------------------
  SA.ING = {
    cone: { cat: 'vessel', name: 'Waffle Cone', short: 'CONE', value: 10 },
    cup: { cat: 'vessel', name: 'Scoops Cup', short: 'CUP', value: 10 },
    boat: { cat: 'vessel', name: 'Banana Boat', short: 'BOAT', value: 16, license: 'lic_boat' },

    vanilla: { cat: 'scoop', name: 'Classic Vanilla', short: 'VANILLA', value: 3, col: '#fbefcd', dark: '#d8c18a', light: '#fffbee', specks: '#7a5230' },
    chocolate: { cat: 'scoop', name: 'Classic Chocolate', short: 'CHOC', value: 3, col: '#7c4528', dark: '#4b2613', light: '#a9663e' },
    strawberry: { cat: 'scoop', name: 'Strawberry', short: 'STRAW', value: 3, col: '#f8a3c6', dark: '#d06b98', light: '#ffd6e8' },
    mint: { cat: 'scoop', name: 'Mint Chip', short: 'MINT', value: 4, col: '#a8eccb', dark: '#5fbf97', light: '#dcfff0', chips: '#3b2312', license: 'lic_mint' },
    butterscotch: { cat: 'scoop', name: 'USS Butterscotch', short: 'BTRSCH', value: 4, col: '#f2bb4e', dark: '#b97d22', light: '#ffe39e', license: 'lic_butterscotch' },
    jubilee: { cat: 'scoop', name: 'Cherries Jubilee', short: 'JUBILE', value: 5, col: '#e2477d', dark: '#a3204f', light: '#ff94b8', chips: '#5e0a1f', license: 'lic_jubilee' },

    fudge: { cat: 'sauce', name: 'Hot Fudge', short: 'FUDGE', value: 3, col: '#3d1c0c', light: '#6e3c20', license: 'lic_sauces' },
    caramel: { cat: 'sauce', name: 'Caramel Drizzle', short: 'CARAML', value: 3, col: '#c97a1e', light: '#f2ad4f', license: 'lic_sauces' },

    whip: { cat: 'topping', name: 'Whipped Cream', short: 'WHIP', value: 2 },
    cherry: { cat: 'topping', name: 'Maraschino Cherry', short: 'CHERRY', value: 2 },
    sprinkles: { cat: 'topping', name: 'Rainbow Sprinkles', short: 'SPRNKL', value: 2, license: 'lic_sprinkles' },
    oreo: { cat: 'topping', name: 'Oreo Crumbles', short: 'OREO', value: 3, license: 'lic_oreo' },

    chocsauce: { cat: 'pizzasauce', name: 'Chocolate Sauce', short: 'CHOC SC', col: '#4a2210', light: '#7d401d' },
    strawpuree: { cat: 'pizzasauce', name: 'Strawberry Puree', short: 'STRW PR', col: '#e0365e', light: '#ff7d98' },

    // Chrome soda fountain taps (Junior Scooper; the malt tap opens at Senior Cone Artist)
    rootbeer: { cat: 'soda', name: 'Root Beer', short: 'R.BEER', col: '#6b3418', light: '#a3622f', foam: '#f3e2c4', rank: 2 },
    cola: { cat: 'soda', name: 'Cherry Cola', short: 'COLA', col: '#8c1d33', light: '#c94a62', foam: '#ffdbe2', rank: 2 },
    malt: { cat: 'soda', name: 'Sweet Cream Malt', short: 'MALT', col: '#ead6ac', light: '#fff3da', foam: '#fffdf6', rank: 4, malt: true },
  };

  SA.ORDER = {
    vessel: ['cone', 'cup', 'boat'],
    // starters first; licensed flavors join at the end so the buttons you know never move
    scoop: ['vanilla', 'chocolate', 'strawberry', 'mint', 'butterscotch', 'jubilee'],
    sauce: ['fudge', 'caramel'],
    topping: ['whip', 'cherry', 'sprinkles', 'oreo'],
    pizzasauce: ['chocsauce', 'strawpuree'],
    soda: ['rootbeer', 'cola', 'malt'],
  };

  // The Podium Host (Host Stand Lv 3): seats a guest who has waited `wait` seconds in line, at most
  // once every `cool` seconds, and only into an empty booth that fits the party exactly. The Head
  // Host (Lv 4) is quicker and, when no exact fit is free, uses a bigger booth.
  // cut = the tip-out the host takes from your tips for each party they seat (you get no match bonus)
  SA.HOST = { wait: 4, cool: 9, cut: 3 };
  SA.HEAD_HOST = { wait: 2, cool: 5, bigger: 6, cut: 3 }; // bigger = seconds in line before a bigger booth will do

  // The Bus Boy, by level: he comes out from the back every `cool` seconds and clears one dirty
  // table, walking at `speed` (your sailor walks at 64), and takes a `cut` tip-out from your tips
  // for each table (the tidy bonus is his, not yours). The Head Busser waits on the floor and
  // clears every table as the guests stand up.
  SA.BUSBOY = [
    { cool: 20, speed: 36, cut: 1 },
    { cool: 12, speed: 46, cut: 1 },
    { cool: 6, speed: 60, cut: 2 },
    { cool: 0, speed: 130, floor: true, cut: 2 },
  ];
  // Roller Skates line: your sailor's floor speed by level (walking = 1)
  SA.SKATES = [1, 1.25, 1.4, 1.55];

  // The chrome soda fountain. Guests ask for a float with their order (more often with a big
  // 3-scoop, banana-boat, pizza or 4-top order) or when they get impatient waiting for food.
  // Handing it over restores hearts and adds a soda-jerk tip.
  SA.FOUNTAIN = {
    rank: 2, tip: 5, maltTip: 7, hearts: 2, maltHearts: 2.5,
    pour: 0.6,          // seconds of fizz after the last ingredient
    carbCool: 6,        // Auto-Carbonator: seconds to pre-pour the next soda
    bigChance: 0.5, smallChance: 0.16, rescueChance: 0.35, spill: 1, // spill = dumping a glass yourself
    // (a float nobody ordered costs its full soda-jerk tip instead)
  };

  // ---------------------------------------------------------------------------
  // Upgrades (the Upgrades tab of the Tip Jar Shop). Each upgrade is one line with levels you buy
  // in order; a one-level line is a single piece of gear. Every level is stored in the career's
  // gear list under its id. stack: true = each level adds to the last (the card lists them all);
  // otherwise each level replaces the one before. free = a level 0 that arrives with a promotion.
  // needsFlavor = needs a licensed scoop flavor on the menu first.
  // ---------------------------------------------------------------------------
  SA.UPGRADE_SECTIONS = [
    { id: 'crew', name: 'Crew', icon: '🧑‍🍳', blurb: 'hire help for the floor' },
    { id: 'sailor', name: 'Your Sailor', icon: '⚓', blurb: 'move faster, carry more' },
    { id: 'kitchen', name: 'Counter & Kitchen', icon: '🍨', blurb: 'more time and room to build' },
    { id: 'parlor', name: 'Guest Comfort', icon: '🛋️', blurb: 'calmer guests, longer chains' },
  ];
  SA.UPGRADES = [
    { id: 'host', section: 'crew', icon: '🎟️', name: 'Host Stand', stack: true,
      blurb: 'Keep the line by the door happy, then hire a host to seat it for you.',
      pitch: 'Go get that Host Stand to help out: your line by the door stays patient longer.',
      levels: [
        { id: 'rope', rank: 2, cost: 3500, name: 'Bell & Velvet Rope', desc: 'A brass podium and a velvet rope: guests waiting in line lose patience 25% slower.' },
        { id: 'samples', rank: 3, cost: 9000, needsFlavor: true, name: 'Waffle-Cone Sample Tray', desc: 'Mini cones of your newest flavor. Once per rush wave, tap SAMPLES over the line to refill every waiting guest\'s hearts.' },
        { id: 'host', rank: 5, cost: 24000, name: 'Podium Host', desc: 'A second sailor works the stand: about every 9 seconds they walk a guest who has waited 4+ seconds to an empty booth that fits their party exactly. They take a $3 tip-out for each party (no match bonus for you). You seat everyone else.' },
        { id: 'host2', rank: 7, cost: 80000, name: 'Head Host', desc: 'Your host seats a guest every 5 seconds after only 2 seconds in line, and puts a party in a bigger booth when no exact fit is free. Still a $3 tip-out per party.' },
      ] },
    { id: 'bus', section: 'crew', icon: '🧽', name: 'Bus Boy', stack: false,
      blurb: 'He clears dirty tables for you. Keep upgrading him until you never bus again.',
      pitch: 'Hire a Bus Boy to help out: he clears dirty tables for you.',
      levels: [
        { id: 'bus1', rank: 2, cost: 4000, name: 'Part-Time Bus Boy', desc: 'About every 20 seconds he comes out from the back and clears one dirty table. He takes a $1 tip-out per table (the tidy bonus is his). Slow on his feet, so you still bus most tables.' },
        { id: 'bus2', rank: 3, cost: 9500, name: 'Full-Time Bus Boy', desc: 'Clears a table about every 12 seconds, and walks a little quicker. $1 tip-out per table.' },
        { id: 'bus3', rank: 5, cost: 28000, name: 'Bus Boy with a Cart', desc: 'Clears a table about every 6 seconds, at a brisk pace. $2 tip-out per table.' },
        { id: 'bus4', rank: 7, cost: 90000, name: 'Head Busser', desc: 'Waits on the floor and clears every table the moment the guests stand up. You never bus again. $2 tip-out per table.' },
      ] },
    { id: 'skates', section: 'sailor', icon: '🛼', name: 'Roller Skates', stack: false,
      blurb: 'Your sailor gets everywhere faster. Stacks with the Roller-Skate Carhop uniform.',
      pitch: 'Lace up faster skates: your sailor gets everywhere quicker.',
      levels: [
        { id: 'skates', rank: 2, cost: 3000, name: 'Roller Skates', desc: 'Your sailor moves 25% faster across the floor.' },
        { id: 'skates2', rank: 3, cost: 7500, name: 'Ball-Bearing Wheels', desc: '40% faster than walking.' },
        { id: 'skates3', rank: 5, cost: 32000, name: 'Neon Rocket Skates', desc: '55% faster than walking, with a neon speed trail.' },
      ] },
    { id: 'tray', section: 'sailor', icon: '🍽️', name: 'Serving Tray',
      levels: [{ id: 'tray', rank: 4, cost: 18000, name: 'Triple-Decker Tray', desc: 'Carry 3 things at once (a third hand slot).' }] },
    { id: 'bell', section: 'sailor', icon: '🛎️', name: 'Service Bell',
      levels: [{ id: 'bell', rank: 4, cost: 16000, name: 'Brass Service Bell', desc: '+$2 base on every table delivery.' }] },
    { id: 'rail', section: 'kitchen', icon: '🧲', name: 'Ticket Rail',
      levels: [{ id: 'rail', rank: 2, cost: 4500, name: 'Magnetic Ticket Rail', desc: 'Hold 4 tickets on the rail instead of 3.' }] },
    { id: 'motor', section: 'kitchen', icon: '⚙️', name: 'Belt Motor',
      levels: [{ id: 'motor', rank: 2, cost: 3500, name: 'Slow-Churn Belt Motor', desc: 'The conveyor runs 10% slower. More time for every build.' }] },
    { id: 'fountain', section: 'kitchen', icon: '🥤', name: 'Soda Fountain', stack: true,
      blurb: 'Floats restore a table\'s hearts and add a soda-jerk tip.',
      free: { rank: 2, name: 'Chrome Soda Fountain', desc: 'Root Beer and Cherry Cola taps (Sweet Cream Malt joins at Senior Cone Artist). Installed free.' },
      levels: [
        { id: 'spouts', rank: 3, cost: 6000, name: 'Twin Chrome Spouts', desc: 'The float tray holds 2 finished drinks instead of 1.' },
        { id: 'carbonator', rank: 4, cost: 12000, name: 'Auto-Carbonator', desc: 'Pre-pours the next soda, so a float needs just one scoop tap.' },
      ] },
    { id: 'scooper', section: 'kitchen', icon: '🥄', name: 'Turbo Scooper',
      levels: [{ id: 'scooper', rank: 7, cost: 80000, name: 'Chrome Turbo Scooper', desc: '+$1 on every scoop served.' }] },
    { id: 'freezer', section: 'kitchen', icon: '🧊', name: 'Deep-Freeze',
      levels: [{ id: 'freezer', rank: 7, cost: 110000, name: 'Polar Deep-Freeze', desc: 'Your combo survives the first mistake each shift.' }] },
    { id: 'cushions', section: 'parlor', icon: '🪑', name: 'Booth Cushions',
      levels: [{ id: 'cushions', rank: 4, cost: 14000, name: 'Plush Vinyl Cushions', desc: 'Seated guests lose patience 15% slower.' }] },
    { id: 'speakers', section: 'parlor', icon: '🔊', name: 'Hi-Fi Speakers',
      levels: [{ id: 'jukebox', rank: 7, cost: 95000, name: 'Neon Hi-Fi Speakers', desc: 'A broken hustle chain restarts at 1.2x instead of 1.0x.' }] },
  ];
  // every level by id, with its line
  SA.UPGRADE_LEVELS = {};
  SA.UPGRADES.forEach(u => u.levels.forEach((lv, i) => { SA.UPGRADE_LEVELS[lv.id] = Object.assign(lv, { line: u.id, lv: i + 1 }); }));
  // When a promotion opens new upgrades, the hub suggests the first open one in this order.
  SA.UPGRADE_PICKS = ['host', 'bus', 'skates', 'rail', 'motor', 'fountain', 'tray', 'cushions', 'bell', 'scooper', 'freezer', 'speakers'];
  // how many levels of a line the career owns (levels are bought in order)
  SA.lineLevel = function (lineId, gear) {
    const u = SA.UPGRADES.find(x => x.id === lineId);
    let n = 0;
    if (u) for (const lv of u.levels) { if (gear[lv.id]) n++; else break; }
    return n;
  };

  // Parlor renovation chapters: bought in order, each changes how the parlor looks, adds a perk
  // (perks work at every location) and pins a Starcourt Courier postcard to the breakroom corkboard.
  SA.RENOS = [
    { id: 'tile', ch: 1, rank: 2, cost: 5000, name: 'Checkerboard Tile & Brass Trim',
      look: 'Worn linoleum becomes soft nautical tile, and the counter gets a brass edge.', perk: 'No more dirty-table penalty on your paystub.',
      card: { head: 'Scoops Ahoy Gets a Shine', body: 'New tile and polished brass for the food court\'s sweetest stop. Mall walkers say the floor is "almost too nice to walk on."' } },
    { id: 'vinyl', ch: 2, rank: 3, cost: 7000, needs: 'tile', name: 'Retro Nautical Booths: Vinyl',
      look: 'Fresh glossy vinyl and white piping on every booth.', perk: 'Guests in booths lose patience 10% slower.',
      card: { head: 'Premiere Night Packs the Booths', body: 'The summer\'s time-travel blockbuster sells out at Starcourt Cinema, and the couples pour into Scoops Ahoy\'s freshly upholstered booths.' } },
    { id: 'velvet', ch: 2, step: 2, rank: 4, cost: 15000, needs: 'vinyl', name: 'Retro Nautical Booths: Plush Velvet',
      look: 'Deep tufted velvet with brass buttons.', perk: 'Guests in booths lose patience 20% slower (replaces vinyl\'s 10%).',
      card: { head: 'Plush Velvet Sets Sail', body: '"Like sitting on a cloud with sprinkles on top," says one shopper who stayed for a second sundae.' } },
    { id: 'marquee', ch: 3, rank: 5, cost: 20000, needs: 'vinyl', name: 'Neon Starcourt Anchor & Menu Marquee',
      look: 'A glowing neon anchor and menu marquee light up the back wall.', perk: '+$4 tip on every Secret Menu dessert pizza.',
      card: { head: 'Neon Anchor Lights Up Level 1', body: 'You can see the new marquee from the cinema doors. Whispered Secret Menu orders are up all week.' } },
    { id: 'juke', ch: 4, rank: 5, cost: 26000, needs: 'marquee', name: '1985 Corner Jukebox',
      look: 'A bubbling jukebox in the corner, spinning synth-pop all shift.', perk: 'Every guest on the floor loses patience 12% slower.',
      card: { head: 'Jukebox Arrives: Synth-Pop on Tap', body: 'Twenty songs, a quarter a play. The whole line hums along while they wait.' } },
    { id: 'cabinet', ch: 5, rank: 6, cost: 48000, needs: 'juke', name: 'Palace Arcade Mini-Cabinet',
      look: 'A playable arcade cabinet by the line, high-score table and all.', perk: 'Waiting guests are entertained: their hearts never drop in line.',
      card: { head: 'Palace Arcade Opens a Satellite Cabinet', body: 'Waiting for a booth has never been this much fun. The high-score table filled up with initials by lunch.' } },
    { id: 'lights', ch: 6, rank: 6, cost: 55000, needs: 'cabinet', name: 'String Lights, Alphabet Wall & Polaroid Wall',
      look: 'Warm string lights, a hand-painted alphabet, and polaroids of your VIP Regulars.', perk: 'Hustle chains get a 1.5 s grace window. VIP Regular polaroids go up on the wall.',
      card: { head: 'A Wall of Starcourt Regulars', body: 'Cozy golden lights and polaroids of the mall\'s favorite faces. Nobody can explain the alphabet painted under the bulbs, but everybody loves it.' } },
  ];

  // Clock-in locations (picked on the time card). Rift shifts always run in the main parlor.
  SA.ZONES = [
    { id: 'parlor', name: 'Main Starcourt Parlor', short: 'Parlor', rank: 1, icon: '⚓',
      blurb: 'The classic nautical storefront. Balanced pacing.' },
    { id: 'arcade', name: 'Palace Arcade Snack Kiosk', short: 'Arcade', rank: 3, icon: '🕹️',
      blurb: 'A neon stand outside the arcade: quick orders, waves of impatient Arcade Kids, and +15% on gold-service tips.',
      custMul: { kid: 3 }, speedTip: 0.15, eat: 0.7, read: 0.75, decay: 1.1, scoops: [[1, 55], [2, 35], [3, 10]],
      colors: { A: '#d9439a', B: '#2aa9cc', C: '#8a5ae0', D: '#ec9a32', S: '#3fbf7f' } },
    { id: 'atrium', name: 'Starcourt Food Court Atrium', short: 'Atrium', rank: 5, icon: '🌴',
      blurb: 'The open atrium: two 4-top corner booths, and cinema let-outs that bring several tables in at once.',
      custMul: { couple: 1.5, teens: 1.25 }, burst: 3, booths: { B: { cap: 4, kind: 'corner' } },
      colors: { A: '#e0805a', B: '#3a9f86', C: '#d9a93e', D: '#5a8bd0', S: '#b874c6' } },
  ];

  // Loyalty punch cards: every crowd type levels up as you serve it, across all your shifts.
  // curve = share of the card filled at each level; size = parties served to fill the card.
  SA.LOYALTY = {
    curve: [0, 0.03, 0.07, 0.13, 0.2, 0.3, 0.42, 0.56, 0.75, 1],
    // sized so +15% tips arrives around Junior Scooper for shoppers, and the first VIP Regulars
    // turn up around Shift Supervisor, when the Polaroid Wall renovation opens
    size: { shopper: 1500, kid: 850, couple: 520, insider: 480, security: 300, teens: 400, critic: 40 },
    heartLv: 2, tipLv: 4, tipBoost: 0.15, favLv: 6, favBonus: 6, favChance: 0.3, vipLv: 10, windfall: 5000,
    fav: {
      shopper: { name: 'Food Court Classic', r: { kind: 'icecream', vessel: 'cone', scoops: ['vanilla', 'chocolate'], sauce: null, toppings: ['whip', 'cherry'] } },
      kid: { name: 'Galaga Triple-Berry Float', r: { kind: 'drink', soda: 'cola', scoop: 'strawberry' } },
      couple: { name: 'Split-Screen Banana Boat', r: { kind: 'icecream', vessel: 'boat', scoops: ['vanilla', 'chocolate', 'strawberry'], sauce: null, toppings: ['whip', 'cherry'] } },
      insider: { name: 'Starcourt Midnight Oreo Dessert Pizza', r: { kind: 'pizza', sauce: 'chocsauce', toppings: ['oreo', 'whip'] } },
      security: { name: 'Night-Watch Double Espresso Malt', r: { kind: 'drink', soda: 'malt', scoop: 'chocolate' } },
      teens: { name: 'Sleepover Sundae Stack', r: { kind: 'icecream', vessel: 'cup', scoops: ['strawberry', 'chocolate', 'mint'], sauce: null, toppings: ['sprinkles', 'whip'] } },
      critic: { name: 'Critic\'s Jubilee Coupe', r: { kind: 'icecream', vessel: 'cup', scoops: ['jubilee', 'chocolate'], sauce: 'fudge', toppings: ['cherry'] } },
    },
  };

  // Starcourt Supply Catalog — menu licenses (rank-gated, bought with wallet tips). menu = the
  // Menu Bonus each one adds to every order tip (a bigger menu brings in bigger spenders), so a new
  // item pays off on every table, not just the orders that use it.
  SA.LICENSES = [
    { id: 'lic_mint', name: 'Mint Chip', cat: 'Scoop', rank: 2, cost: 1200, items: ['mint'], boost: '+$4 / scoop', menu: 3 },
    { id: 'lic_sprinkles', name: 'Rainbow Sprinkles', cat: 'Topping', rank: 2, cost: 900, items: ['sprinkles'], boost: '+$2 / topping', menu: 2 },
    { id: 'lic_butterscotch', name: 'USS Butterscotch', cat: 'Scoop', rank: 3, cost: 2000, items: ['butterscotch'], boost: '+$4 / scoop', menu: 3 },
    { id: 'lic_boat', name: 'Banana Boat Dish', cat: 'Vessel', rank: 3, cost: 3000, items: ['boat'], boost: 'Base $16', menu: 3 },
    { id: 'lic_sauces', name: 'Hot Fudge & Caramel Drizzle', cat: 'Sauce', rank: 3, cost: 2500, items: ['fudge', 'caramel'], boost: '+$3 / sauce', menu: 3 },
    { id: 'lic_oreo', name: 'Oreo Crumbles', cat: 'Topping', rank: 3, cost: 2500, items: ['oreo'], boost: '+$3 / topping', menu: 2 },
    { id: 'lic_jubilee', name: 'Cherries Jubilee', cat: 'Scoop', rank: 5, cost: 18000, items: ['jubilee'], boost: '+$5 / scoop', menu: 4 },
  ];
  // A new menu item gets a NEW sticker on its button, and its button glows whenever the ticket you're
  // building needs it, for its first few shifts on the menu.
  SA.NEW_ITEM_SHIFTS = 3;

  // Cozy 1985 mall decor, drawn into the main parlor. rank = when it shows up in the shop.
  // Most of it is cosmetic; a piece with a perk lists it (decor perks work at every location).
  SA.DECOR = [
    { id: 'palms', name: 'Potted Palms', desc: 'A pair of breezy palms by the podium and pass.', cost: 300, rank: 1 },
    { id: 'lifering', name: 'Life Ring & Rope', desc: 'Classic nautical life ring for the back wall.', cost: 450, rank: 1 },
    { id: 'neon', name: 'Neon "OPEN" Sign', desc: 'Buzzing pink-and-teal neon over the booths.', cost: 700, rank: 1 },
    { id: 'wheel', name: "Ship's Wheel", desc: 'A varnished helm wheel mounted on the wall.', cost: 900, rank: 1 },
    { id: 'portholes', name: 'Porthole Windows', desc: 'Brass portholes looking out on a painted sea.', cost: 1200, rank: 1 },
    { id: 'stripes', name: 'Navy & White Striped Walls', desc: 'The classic Scoops Ahoy look: bold navy and white stripes with a red pinstripe, floor to ceiling.', cost: 1800, rank: 1 },
    { id: 'signs', name: 'Floats & Shakes Signs', desc: 'Cream-and-red price cards on the counter: ICE CREAM FLOATS $2.50.', cost: 2500, rank: 2,
      perk: 'Guests ask for fountain floats 25% more often.' },
    { id: 'floor', name: 'Glossy Floor Wax', desc: 'A soft shine and a subtle diner tile pattern on the parlor floor.', cost: 3000, rank: 2 },
    { id: 'flavors', name: 'Ocean of Flavors Menu Board', desc: 'The big cream menu board for the back wall. It lists every flavor you carry and today\'s special.', cost: 4500, rank: 2,
      perk: 'Guests with a raised hand browse the board: they lose patience 20% slower while they wait to order.' },
    { id: 'bananas', name: 'Banana Hook', desc: 'Fresh banana bunches hanging by the door, ready for banana boats.', cost: 3500, rank: 3 },
    { id: 'captain', name: 'Captain\'s Quarters Door', desc: 'A red porthole door to the back room behind the belt, brass plaque and all.', cost: 10000, rank: 3,
      perk: 'Busing never ties up your hands: dirty bowls go straight to the back, so busing uses no carry slot and you skip the dish drop.' },
    { id: 'disco', name: 'Mirror Disco Ball', desc: 'Throws sparkles across the parlor floor.', cost: 9000, rank: 3 },
    { id: 'aquarium', name: 'Saltwater Aquarium', desc: 'A bubbling tank of tropical fish.', cost: 17000, rank: 4 },
    { id: 'chandelier', name: 'Ship\'s Wheel Chandelier', desc: 'A varnished ship\'s wheel hung with glowing globe lights.', cost: 22000, rank: 5,
      perk: 'A small combo cushion: a mistake knocks your combo back to half instead of all the way to zero.' },
  ];

  // Server uniforms. Colours: shirt, stripe, collar, tie, cap band, pants; extras: hat (sailor |
  // garrison | captain | toque), bow, jacket + jacket2, skates + socks, gold trim.
  // Scoops Ahoy work-uniform details: plain (no body stripes), collarTrim (stripes along the sailor
  // collar), vee (striped tee in the neckline), scarf (knotted neckerchief with tails), tag (name
  // tag), ahoy (AHOY lettering on the cap band, in this colour), pinafore + skirt, sleeve, buttons.
  // The first two are standard issue. Locker Room uniforms (earn) are unlocked by a milestone and
  // carry a perk into every shift. The rest are cosmetic and bought in the shop.
  SA.UNIFORMS = [
    { id: 'classic', name: 'Scoops Ahoy Sailor Suit', desc: 'Navy sailor top with a striped collar, a red neckerchief, a striped tee and the AHOY cap. The original.', cost: 0, rank: 1, locker: true,
      perkText: 'Standard issue: balanced speed and tips.',
      c: { shirt: '#25397a', stripe: '#25397a', collar: '#25397a', collarTrim: '#ffffff', vee: '#e63946', tie: '#e63946', band: '#ffffff', ahoy: '#25397a', pants: '#1d2b55', plain: true, scarf: true, tag: '#e63946', sleeveTrim: '#ffffff' } },
    { id: 'pinafore', name: 'Scoops Ahoy Striped Pinafore', desc: 'Blue-and-white striped blouse, navy pinafore, white sailor collar, red neckerchief and the AHOY cap.', cost: 0, rank: 1, locker: true,
      perkText: 'Standard issue: balanced speed and tips.',
      c: { shirt: '#ffffff', stripe: '#4a6cc0', collar: '#ffffff', collarTrim: '#e63946', tie: '#e63946', band: '#ffffff', ahoy: '#25397a', pants: '#25397a', pinafore: '#25397a', skirt: true, scarf: true, tag: '#e63946', sleeve: '#dbe4f7' } },
    { id: 'carhop', name: '1985 Roller-Skate Carhop', desc: 'Striped knee socks and retro quad skates.', earn: { tips: 12000 }, locker: true,
      perk: { speed: 0.15 }, perkText: '+15% floor walking speed (on top of your Roller Skates upgrade), with a skate glide.',
      c: { shirt: '#ffffff', stripe: '#ffd1dc', collar: '#e63946', tie: '#ffd23f', band: '#e63946', pants: '#e63946', skates: true, socks: '#ffffff', sockStripe: '#e63946' } },
    { id: 'jerk', name: 'Vintage Soda Jerk', desc: 'A paper garrison cap and a red bowtie.', earn: { floats: 50 }, locker: true,
      perk: { floatTip: 4, pour: 0.5 }, perkText: '+$4 on every float and malt, and a faster chrome-tap pour.',
      c: { shirt: '#ffffff', stripe: '#f1f3f5', collar: '#ffffff', tie: '#e63946', band: '#e63946', pants: '#2b2d42', hat: 'garrison', bow: '#e63946' } },
    { id: 'windbreaker', name: 'Neon Mall-Rat Windbreaker', desc: 'A teal-and-pink 1985 windbreaker over the sailor shirt.', earn: { combo: 20 }, locker: true,
      perk: { grace: 2, quickTrash: 2 }, perkText: 'Hustle chains get a 2 s grace window, and a build you trash within 2 s of starting keeps your combo.',
      c: { shirt: '#20c2b0', stripe: '#20c2b0', collar: '#1d3557', tie: '#ffd23f', band: '#ff4fa3', pants: '#2b2d42', jacket: '#20c2b0', jacket2: '#ff4fa3', ahoy: '#ffffff' } },
    { id: 'galley', name: 'Ship\'s Galley Whites', desc: 'A double-breasted cook\'s jacket, a navy neckerchief and a tall paper toque.', earn: { served: 1000 }, locker: true,
      perk: { express: true }, perkText: 'Express pass: a dessert that matches its ticket shoots straight to the pick-up counter the moment it\'s finished, instead of riding out the belt.',
      c: { shirt: '#ffffff', stripe: '#ffffff', collar: '#ffffff', tie: '#25397a', band: '#ffffff', pants: '#3a3f55', plain: true, hat: 'toque', buttons: '#25397a', scarf: true } },
    { id: 'lifeguard', name: 'Boardwalk Lifeguard', desc: 'A red lifeguard tee, a whistle on a lanyard and a white sun visor.', earn: { clean: 8 }, locker: true,
      perk: { rescue: 2 }, perkText: 'Lifeguard on duty: the first 2 guests each shift who would walk out get rescued at 2 hearts instead.',
      c: { shirt: '#e63946', stripe: '#e63946', collar: '#e63946', tie: '#e63946', band: '#ffffff', pants: '#25397a', plain: true, nocollar: true, hat: 'visor', whistle: '#d9dee6', guard: '#ffffff' } },
    { id: 'gold', name: 'Golden Admiral Dress Whites', desc: 'A gold-braided nautical jacket and captain\'s cap.', earn: { rank: 7 }, rank: 7, locker: true,
      perk: { hands: 1, baseTip: 0.15 }, perkText: '+1 carry slot and +15% base tips on every order.',
      c: { shirt: '#ffffff', stripe: '#cfd9ea', collar: '#1d3557', tie: '#ffc845', band: '#ffc845', pants: '#1d3557', gold: true, hat: 'captain', tag: '#ffc845' } },
    { id: 'reef', name: 'Reef Teal', desc: 'Teal collar and a coral neckerchief.', cost: 1500, rank: 1,
      c: { shirt: '#ffffff', stripe: '#c9efe8', collar: '#1f8a7a', collarTrim: '#ffffff', tie: '#ff7b39', band: '#1f8a7a', ahoy: '#ffffff', pants: '#1f4f5a', scarf: true, tag: '#ff7b39' } },
    { id: 'flamingo', name: 'Flamingo Pink', desc: 'Pink stripes and a sunshine tie. Very Miami.', cost: 9000, rank: 3,
      c: { shirt: '#fff0f6', stripe: '#ffc2dc', collar: '#e83f8f', collarTrim: '#ffffff', tie: '#ffd23f', band: '#e83f8f', ahoy: '#ffffff', pants: '#5a2a4a', scarf: true, tag: '#e83f8f' } },
    { id: 'midnight', name: 'Midnight Navy', desc: 'Dress navy with white trim for the evening crowd.', cost: 14000, rank: 4,
      c: { shirt: '#2a3f6e', stripe: '#34508a', collar: '#f7f3ea', collarTrim: '#2a3f6e', tie: '#ffd23f', band: '#f7f3ea', ahoy: '#2a3f6e', pants: '#16213d', scarf: true, tag: '#ffd23f' } },
    { id: 'neon', name: 'Neon Arcade', desc: 'Black with laser-blue stripes and a lime tie.', cost: 35000, rank: 5,
      c: { shirt: '#22223a', stripe: '#3cf0ff', collar: '#ff4fa3', tie: '#b5ff3c', band: '#3cf0ff', ahoy: '#22223a', pants: '#1a1a2e', tag: '#b5ff3c' } },
    { id: 'afterdark', name: 'After Dark', desc: 'Deep violet for the after-hours shifts.', cost: 60000, rank: 6,
      c: { shirt: '#3b1f5e', stripe: '#4c2a78', collar: '#b5179e', tie: '#e63946', band: '#7b2cbf', ahoy: '#ffffff', pants: '#1c0f30', tag: '#b5179e' } },
  ];
  SA.UNIFORM_EARN = { // how each Locker Room milestone reads, and where its progress comes from
    tips: { text: n => 'Bank ' + SA.fmtMoney(n) + ' in career tips', have: s => s.careerTips },
    floats: { text: n => 'Serve ' + n + ' fountain floats', have: s => s.floats || 0 },
    combo: { text: n => 'Reach a ' + n + '× combo streak', have: s => s.bestCombo },
    served: { text: n => 'Serve ' + n.toLocaleString('en-US') + ' orders', have: s => s.totalServed },
    clean: { text: n => 'Finish ' + n + ' shifts with zero walkouts', have: s => s.cleanShifts || 0 },
    rank: { text: n => 'Make ' + SA.RANKS[n - 1].title, have: s => s.rank },
  };

  // Locker pins: a collection on the pin board of your staff ID. Bought in sets as you rank up;
  // every complete set adds PIN_SET_BONUS to all your tips.
  SA.PIN_SET_BONUS = 0.01;
  SA.PINS = [
    { set: 'Mall Rat', rank: 1, pins: [['bag', '🛍️', 'Shopping Bag', 400], ['ticket', '🎟️', 'Movie Stub', 500], ['token', '🕹️', 'Arcade Token', 650], ['mixtape', '📼', 'Mixtape', 800]] },
    { set: 'Soda Fountain', rank: 2, pins: [['float', '🥤', 'Root Beer Float', 1200], ['cola', '🍒', 'Cherry Cola', 1400], ['fizz', '🫧', 'Fizz Bubbles', 1600], ['icecube', '🧊', 'Ice Cube', 1800]] },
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
  // Sitting down calms a guest: anyone seated with fewer hearts is topped up to this many, so a guest
  // who waited too long in line still gives you time to take their order instead of storming out.
  SA.SEAT_CALM = 2;

  // Every weekday has its own flavour. Effects are mild; none changes the pay rates.
  // custMul: customer weight multipliers. vessel: vessel weight multipliers. scoops / tops: order-size weights.
  SA.WEEKDAYS = [
    { name: 'Family Sunday', blurb: 'Families pack the mall: bigger groups and more kids.', group: 0.15, custMul: { kid: 2 }, floats: 1.5,
      floatBlurb: 'Families pack the mall: bigger groups, more kids, and more float orders.' },
    { name: 'Mellow Monday', blurb: 'A slow start to the week. Guests are extra patient.', decay: 0.88, spawn: 1.08 },
    { name: 'Two-Scoop Tuesday', blurb: 'Everybody wants a double today.', scoops: [[1, 22], [2, 60], [3, 18]] },
    { name: 'Sundae Wednesday', blurb: 'Toppings galore: more whip, cherries and extras.', tops: [[0, 8], [1, 42], [2, 50]] },
    { name: 'Cone Day Thursday', blurb: 'The waffle iron is hot. Cones fly off the counter.', vessel: { cone: 2.5 } },
    { name: 'Friday Premiere Night', blurb: 'A blockbuster premiere lets out tonight: more movie dates and a huge final rush.', custMul: { couple: 3 }, finalRush: 0.8 },
    { name: 'Saturday Crowds', blurb: 'Peak mall traffic. Groups everywhere, all day.', group: 0.12, spawn: 0.93 },
  ];

  // Regulars: they get to know you when you play on back-to-back days. Each always orders
  // "the usual" (starter ingredients only, so it is always on the menu), waits a little longer
  // and tips 25% more. Missing days only fades them slowly. Some also have a usual float, which
  // they ask for once the soda fountain is in.
  SA.REGULARS = [
    { id: 'marge', name: 'Marge', job: 'mall walker', usual: { vessel: 'cup', scoops: ['strawberry'], toppings: ['whip'] },
      look: { skin: '#f5d0b0', skinShade: '#e3b896', hair: '#d9d9d9', hairStyle: 2, shirt: '#b5179e', pants: '#6c757d' } },
    { id: 'dale', name: 'Dale', job: 'night security', usual: { vessel: 'cone', scoops: ['chocolate', 'chocolate'], toppings: [] }, drink: { soda: 'rootbeer', scoop: 'chocolate' },
      look: { skin: '#8d5a3b', skinShade: '#774a2f', hair: '#2b1d12', hairStyle: 5, shirt: '#3d5a80', collar: '#ffc845', pants: '#1d2b53', acc: 'guardcap' } },
    { id: 'rita', name: 'Rita', job: 'record store', usual: { vessel: 'cone', scoops: ['vanilla', 'strawberry'], toppings: ['cherry'] },
      look: { skin: '#e8b48a', skinShade: '#d39d72', hair: '#8b2c1c', hairStyle: 4, shirt: '#1a1a2e', stripe: '#ff4fa3', pants: '#2b2d42', acc: 'walkman' } },
    { id: 'gus', name: 'Gus', job: 'cinema projectionist', usual: { vessel: 'cup', scoops: ['chocolate', 'vanilla'], toppings: ['whip', 'cherry'] },
      look: { skin: '#ffe0c4', skinShade: '#efc9a8', hair: '#5a3a1e', hairStyle: 0, shirt: '#6d2e46', pants: '#2b2d42' } },
    { id: 'lou', name: 'Lou', job: 'shoe store', usual: { vessel: 'cone', scoops: ['vanilla'], toppings: ['whip'] }, drink: { soda: 'cola', scoop: 'vanilla' },
      look: { skin: '#c68a5e', skinShade: '#ad744b', hair: '#111111', hairStyle: 3, shirt: '#2a9d8f', pants: '#3a4a6b' } },
    { id: 'ida', name: 'Ida', job: 'perfume counter', usual: { vessel: 'cup', scoops: ['strawberry', 'strawberry'], toppings: ['cherry'] },
      look: { skin: '#f5d0b0', skinShade: '#e3b896', hair: '#e8d27a', hairStyle: 1, shirt: '#ffafcc', pants: '#5c4033', acc: 'bag', bagCol: '#ffffff' } },
    { id: 'vince', name: 'Vince', job: 'arcade manager', usual: { vessel: 'cone', scoops: ['chocolate', 'strawberry', 'vanilla'], toppings: ['whip'] }, drink: { soda: 'cola', scoop: 'strawberry' },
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
    float: { max: false, text: t => 'Hand out ' + t + ' fountain floats' },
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
    // the line by the door: slot 0 is the FRONT (bottom of the column), newcomers join at the top by the
    // door, so nobody walks past the people already waiting
    queueSlots: [{ x: 30, y: 228 }, { x: 30, y: 184 }, { x: 30, y: 140 }, { x: 30, y: 96 }],
    counter: { x: 128, y: 252, w: 232, h: 48 },
    pass: { x: 132, y: 252, w: 170, h: 48, slots: 5, slotW: 34 },
    // once the soda fountain is in, the pass keeps 4 slots and its 5th spot becomes the float tray
    floats: { x: 270, y: 252, w: 34, h: 48 },
    dish: { x: 306, y: 252, w: 50, h: 48 },
    serverHome: { x: 216, y: 250 },
    busHome: { x: 336, y: 246 },          // the Bus Boy comes out from the back by the dish station
    busFloor: { x: 300, y: 244 },         // where the Head Busser waits on the floor
    podium: { x: 58, y: 44 },            // host podium beside the door (base centre)
    samples: { x: 30, y: 37, w: 56, h: 16 }, // the SAMPLES button over the head of the line
  };
  // Kitchen right column: the chrome soda fountain (kitchen-local)
  SA.FOUNTAIN_BOX = { x: 302, y: 112, w: 56, h: 98 };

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
