# ⚓ Scoops Ahoy: Starcourt Shift

A phone-first time-management game set in a 1985 mall ice cream parlor. Hold your phone
upright and play one-handed. Every session is a shift: punch in, run the floor and the
conveyor through rush waves, survive Last Call, then punch out for a thermal paystub. Spend
your tips on gear, menu licenses and decor.

- **Front of house:** seat parties at matching booths, take orders, carry two orders at once,
  bus tables, and chain the same kind of action for a Hustle multiplier (1.0x → 2.0x).
- **Back of house:** build each ticket on a moving conveyor. Vessel first, then scoops
  bottom-to-top, then sauce and toppings before the coaster reaches the pass. Accurate builds
  grow your combo (up to 2.5x).
- **Secret Menu:** at Senior Cone Artist the brass switch puts cookie-dough crusts on the belt
  for dessert pizzas.
- **Chrome Soda Fountain** (Junior Scooper): guests ask for floats, especially with big orders
  or when they get impatient. The float shows as a blue FLOAT line on their ticket (or a float slip
  of its own once the desserts are done). Tap the fountain, drop their scoop, pull their soda tap (Root Beer,
  Cherry Cola, and Sweet Cream Malt from Senior Cone Artist), then carry the float from the tray
  at the end of the counter. A float restores +2♥ (malts +2.5♥) and tips +$5 (+$7).
- **Mall locations:** pick where you clock in on the time card. The Main Parlor; the Palace Arcade
  Snack Kiosk (Cone Specialist: quick orders, crowds of Arcade Kids, +15% speed tips); the Food
  Court Atrium (Assistant Shift Lead: two 4-top booths and cinema let-outs). The After-Hours Rift
  (Shift Supervisor) adds telekinesis: +2 carry slots, and tables bus themselves as you pass.
- **Upgrades:** the Upgrades button on the staff ID (its bubble counts what you can afford) opens
  one box per upgrade: what it does for you now, the next level, and what comes later. A promotion
  that opens new upgrades puts a nudge on the time card.
- **Host Stand** (4 levels): a velvet rope slows the line's patience loss, a sample tray refills
  everyone's hearts once per rush wave (needs a new flavor to sample), a Podium Host seats guests
  who have waited a few seconds, and the Head Host seats faster and uses bigger booths. The host
  takes a $3 tip-out per party instead of you earning the match bonus.
- **Bus Boy** (4 levels, from Junior Scooper): clears a dirty table every 20, 12, then 6 seconds,
  and at Starcourt Manager the Head Busser clears every table as guests leave. He takes a $1–2
  tip-out per table, and the tidy bonus is his.
- **Roller Skates** (3 levels): +25%, +40%, +55% floor speed, stacking with the Carhop uniform.
- **Menu:** Vanilla, Chocolate and Strawberry to start; Mint Chip, USS Butterscotch and Cherries
  Jubilee are licenses, along with toppings, sauces and the banana boat. Every license adds a Menu
  Bonus (+2–4%) to every order tip, and a new item's button wears a NEW sticker and glows when the
  order needs it for its first 3 shifts.
- **Renovations:** six chapters transform the main parlor, each with a before-and-after reveal,
  a perk that works at every location, and a Starcourt Courier postcard for the breakroom
  corkboard.
- **Locker Room:** two standard-issue uniforms (the navy Sailor Suit with the AHOY cap, and the
  Striped Pinafore), earned uniforms with perks (Roller-Skate Carhop, Vintage Soda Jerk, Neon
  Mall-Rat Windbreaker, Ship's Galley Whites with an express pass off the belt, Boardwalk Lifeguard
  who rescues two would-be walkouts a shift, Golden Admiral Dress Whites), plus cosmetic uniforms.
- **Decor with perks:** most decor is cosmetic, but the Ocean of Flavors board, Floats & Shakes
  signs, Captain's Quarters door (hands-free busing) and Ship's Wheel Chandelier (a mistake halves
  your combo instead of zeroing it) each help a little, at every location.
- **Mistakes:** trashing a coaster yourself costs $2; a wrong dessert that reaches the pass costs
  its full menu price.
- **Staff ID:** your sailor's photo in what you're wearing, your next promotion, and a pin board.
  Every complete set of four locker pins adds +1% to all your tips.
- **Ocean of Flavors:** the menu board on the time card shows every flavor, topping and float, what
  is still locked, and the flavor of the day. Hang it on the parlor wall from the Decor tab.
- **Loyalty punch cards:** every crowd type levels 1–10 as you serve them: +1 heart, +15% base
  tips, a signature favorite order, then VIP Regular with a windfall and a polaroid on the Wall of
  Regulars.
- **Career:** 8 ranks, each gated by seniority **and** net career tips, then a **Performance
  Review** shift (★★ for Junior Scooper, ★★★ after; the bar drops to ★★ after 3 tries). Built for
  1–3 shifts a day: about 6 days to Junior Scooper and about 4 months to Admiral of Ahoy.
- **Daily rhythm:** 2 Scheduled shifts a day (+1.0 seniority, +$50 stipend) that **save up to 6**
  when you skip days, plus Cover shifts (full tips, +0.25 seniority). Each weekday has a theme
  (Two-Scoop Tuesday, Friday Premiere Night…), there's a daily special flavor that pays double
  per scoop, three daily goals with tip bonuses, and a welcome-back bonus after 2+ days away.
- **Regulars:** seven mall regulars get to know you as you play on back-to-back days. They
  order "the usual", wait longer and tip 25% more; a break only fades them slowly.
- **Tip Jar Shop:** upgrades and menu licenses, renovations, decor,
  uniforms and collectible locker pins, priced against measured earnings so a typical player can
  buy each rank's functional items shortly before the next promotion. The rotation adds Closing Sprints (every 4th shift), Weekend Mall Madness
  (every 7th, from Assistant Shift Lead) and an optional After-Hours Rift mode (from Shift
  Supervisor).
- A tribute plaque, the receipt and the Employee Handbook honor Steve and Robin, the original
  Scoops Ahoy crew.

No build step and no dependencies: plain HTML, CSS and JavaScript. The screen is 360 units
wide and stretches to fit your phone's height. The art is smooth cartoon placeholders drawn in
code, rendered sharp at your screen's pixel density. Every piece can be swapped for your own
PNGs: see [art/README.md](art/README.md). The sound effects and synth soundtrack are generated
with WebAudio.

## Play

On a computer, serve the folder and open <http://localhost:8085>:

```bash
python3 tools/devserver.py 8085
```

On a desktop browser the game shows as a phone-shaped column. You can also open `index.html`
directly from disk.

### On your phone

- **Same Wi-Fi, quickest:** run the server with `--lan` and open the address it prints on your
  phone.
  ```bash
  python3 tools/devserver.py 8085 --lan
  ```
- **Hosted:** put the folder on any HTTPS static host (GitHub Pages works). Then use Share →
  **Add to Home Screen** on iPhone, or Install app on Android. It opens full-screen like an app,
  locks to portrait, and works offline after the first visit.

Progress saves in the browser (localStorage), separately on each device. **Settings → Back up
your career** copies a save code or saves a `.json` backup file (Save to Files on iPhone/iPad), and
restores either one, to move a career to another device. Make a backup before removing the
home-screen app, since removing it can erase that app's storage.

### Releasing an update

Bump `SCOOPS_VERSION` (and `SCOOPS_BUILD`) in `version.js` with every push. The version shows in
Settings and at the bottom of the time card. An installed copy reads `version.js` from the server
whenever it comes back on screen; if the number there is higher, the time card shows **Update now**,
which reloads into the new files with the career untouched. No need to delete and re-add the
home-screen app.

### Controls

| Action | Touch | Keyboard (desktop) |
|---|---|---|
| Seat a party | Drag from the line by the door onto a booth (or tap party, then booth) | |
| Take order / serve / bus | Tap the booth | |
| Pick up a finished order | Tap it on the PICK UP counter | |
| Focus a ticket | Tap it on the rail (tap the recipe strip to cycle) | `Tab` |
| Vessel | Bottom buttons, first row | `1` `2` `3` |
| Scoops (bottom → top) | Bottom buttons, first row | `Q` `W` `E` `R` `T` `Y` |
| Sauce | Bottom buttons, second row | `A` `S` |
| Toppings | Bottom buttons, second row | `Z` `X` `C` `V` |
| Trash the active coaster | Swipe down on the belt, or TRASH | `Space` |
| Secret Menu switch | The brass switch at the right of the recipe strip | `B` |
| Soda fountain | Tap the chrome fountain right of the belt, then a scoop and a soda tap (tap it again to dump) | `F`, then `Q`–`Y` and `A` `S` `D` |
| Pick up / hand out a float | Tap it on the FLOATS tray, then tap the booth | |
| Free samples for the line | The SAMPLES button over the line (once per rush wave) | `G` |
| Pause | ⏸ top right | `Esc` / `P` |

## Project layout

```
index.html            page shell, phone meta tags, script order
manifest.webmanifest  home-screen app settings (name, icons, portrait)
version.js            version number + release date (bump per release; sw.js and the game read it)
sw.js                 offline cache (network first, cached copy when offline)
icons/                home-screen icons
css/style.css         hub, shop, paystub and overlay styling
art/manifest.js       YOUR art: map slot names to PNG files
art/README.md         every art slot with its size and anchor point
js/data.js            ranks, menu, licenses, gear, fountain, podium, renovations, locations,
                      uniforms, loyalty cards, decor, customers, shift types, screen layout
js/save.js            career save, saved-up shifts, daily goals, regulars, loyalty, reviews, shop
js/audio.js           procedural SFX and step-sequenced synth music
js/art.js             cartoon placeholder art, sprite cache, art-slot loader
js/belt.js            conveyor, coasters, build matching, secret-menu crusts
js/shift.js           one shift: phases, spawning, parties, server tasks, tickets, tips, paystub
js/render.js          portrait scene rendering and touch hit-testing
js/ui.js              HTML screens: staff ID, timecard, menu board, punch cards, corkboard, quick start,
                      shop, career ladder, handbook, settings, paystub
js/sharecard.js       the shareable 1080x1350 shift card (Share / Save image / Copy as text)
js/main.js            boot, game loop, screen fitting, input, haptics
tools/devserver.py    static server; can also save dev screenshots, or serve to your phone
```

## Dev mode

Add `?dev` to the URL to get dev buttons on the timecard (add seniority or tips, meet the next
rank's gates, force a rank-up, pretend a day or three have passed) and `SA.debug` helpers in the
console:

- `SA.debug.step(seconds)` advances the simulation deterministically.
- `SA.debug.shot(name)` saves a PNG of the canvas to `screenshots/` (needs `tools/devserver.py`).

Add `?fast` for 60-second shifts and `?hints` to force the coaching tips on. The offline cache
is skipped while `?dev` is in the URL.

> "Scoops Ahoy", "Starcourt Mall" and the Upside-Down are names from Netflix's *Stranger Things*.
> This is an unofficial fan project with original code and art. Rename it before distributing it publicly.
