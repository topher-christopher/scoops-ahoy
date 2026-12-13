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
- **Career:** 8 ranks, each gated by seniority **and** net career tips, then a **Performance
  Review** shift (★★ for Junior Scooper, ★★★ after; the bar drops to ★★ after 3 tries). Built for
  1–3 shifts a day: about 6 days to Junior Scooper and about 4 months to Admiral of Ahoy.
- **Daily rhythm:** 2 Scheduled shifts a day (+1.0 seniority, +$50 stipend) that **save up to 6**
  when you skip days, plus Cover shifts (full tips, +0.25 seniority). Each weekday has a theme
  (Two-Scoop Tuesday, Friday Premiere Night…), there's a daily special flavor that pays double
  per scoop, three daily goals with tip bonuses, and a welcome-back bonus after 2+ days away.
- **Regulars:** seven mall regulars get to know you as you play on back-to-back days. They
  order "the usual", wait longer and tip 25% more; a break only fades them slowly.
- **Tip Jar Shop:** menu licenses, gear, decor, server uniforms and collectible locker pins,
  priced against measured earnings so a typical player can buy each rank's items shortly before
  the next promotion. The rotation adds Closing Sprints (every 4th shift), Weekend Mall Madness
  (every 7th, from Assistant Shift Lead) and an optional After-Hours Rift mode (from Shift
  Supervisor).
- A tribute plaque, the receipt and the training manual honor Steve and Robin, the original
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

Progress saves in the browser (localStorage), separately on each device.

### Controls

| Action | Touch | Keyboard (desktop) |
|---|---|---|
| Seat a party | Drag from the line by the door onto a booth (or tap party, then booth) | |
| Take order / serve / bus | Tap the booth | |
| Pick up a finished order | Tap it on the PICK UP counter | |
| Focus a ticket | Tap it on the rail (tap the recipe strip to cycle) | `Tab` |
| Vessel | Bottom buttons, first row | `1` `2` `3` |
| Scoops (bottom → top) | Bottom buttons, first row | `Q` `W` `E` `R` `T` |
| Sauce | Bottom buttons, second row | `A` `S` |
| Toppings | Bottom buttons, second row | `Z` `X` `C` `V` |
| Trash the active coaster | Swipe down on the belt, or TRASH | `Space` |
| Secret Menu switch | The brass switch at the right of the recipe strip | `B` |
| Pause | ⏸ top right | `Esc` / `P` |

## Project layout

```
index.html            page shell, phone meta tags, script order
manifest.webmanifest  home-screen app settings (name, icons, portrait)
sw.js                 offline cache (network first, cached copy when offline)
icons/                home-screen icons
css/style.css         hub, shop, paystub and overlay styling
art/manifest.js       YOUR art: map slot names to PNG files
art/README.md         every art slot with its size and anchor point
js/data.js            ranks, menu, licenses, gear, decor, customers, shift types, screen layout
js/save.js            career save, saved-up shifts, daily goals, regulars, reviews, shop
js/audio.js           procedural SFX and step-sequenced synth music
js/art.js             cartoon placeholder art, sprite cache, art-slot loader
js/belt.js            conveyor, coasters, build matching, secret-menu crusts
js/shift.js           one shift: phases, spawning, parties, server tasks, tickets, tips, paystub
js/render.js          portrait scene rendering and touch hit-testing
js/ui.js              HTML screens: timecard, shop, career ladder, manual, settings, paystub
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
