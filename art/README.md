# Putting your own art into Scoops Ahoy

Every picture in the game is a placeholder drawn in code. Each one has a **slot name**. Give a
slot a PNG and the game draws your image there instead. Slots you leave empty keep the
built-in placeholder, so you can swap art in one piece at a time.

## How to add a piece

1. Paint the piece on a transparent background at **3× the slot box** below. For example, a
   `24 × 30` slot becomes a `72 × 90` px PNG. 3× stays sharp on every current phone.
2. Save it in this `art/` folder, for example `art/scoop-chocolate.png`.
3. Open `art/manifest.js` and add a line:
   ```js
   'scoop.chocolate': 'art/scoop-chocolate.png',
   ```
4. Reload the game. If a file can't be found, the browser console names the slot, and the
   placeholder stays in its place.

**Boxes and anchors.** Sizes are in game units. The phone screen is 360 units wide. The
**anchor** is the point inside your box that the game places at the spot (for example, between
a guest's feet). Keep that point in the same place in every image that shares a slot
family, so things line up when they swap.

**Tip:** start from a screenshot. The placeholders already sit at the right size and anchor, so
painting over a 3× screenshot crop gives you a ready-made template.

## Desserts (built from parts)

Desserts are stacked from parts at run time. One scoop image is reused for the 1st, 2nd and 3rd
scoop, and the same parts appear on the belt, tickets, recipe strip, pass and tables.

| Slot | Box (units) | PNG at 3× | Anchor | Notes |
|---|---|---|---|---|
| `vessel.cone` | 24 × 30 | 72 × 90 | bottom centre (the tip) | Scoops stack from the top edge |
| `vessel.cup` | 26 × 26 | 78 × 78 | bottom centre | Scoops stack from the top edge |
| `vessel.boat` | 48 × 16 | 144 × 48 | bottom centre | Scoops sit side by side |
| `scoop.butterscotch`, `.chocolate`, `.strawberry`, `.mint`, `.jubilee` | 22 × 20 | 66 × 60 | centre of the ball | Stacked 9.5 units apart |
| `sauce.fudge`, `sauce.caramel` | 22 × 16 | 66 × 48 | 11, 10 = top scoop's centre | Drizzle over the top scoop |
| `topping.whip` | 18 × 18 | 54 × 54 | bottom centre | Sits on the top scoop |
| `topping.cherry` | 12 × 16 | 36 × 48 | 6, 14 | Goes on the whip, or on the scoop |
| `topping.sprinkles` | 20 × 12 | 60 × 36 | 10, 8 = top scoop's centre | Also scattered on pizzas |
| `topping.oreo` | 22 × 14 | 66 × 42 | 11, 9 = top scoop's centre | Also scattered on pizzas |
| `crust` | 40 × 16 | 120 × 48 | 20, 12 = centre of the crust top | Secret-menu dessert pizza base |
| `pizzasauce.chocsauce`, `pizzasauce.strawpuree` | 32 × 12 | 96 × 36 | 16, 7 | Sauce layer on the crust |
| `coaster` | 40 × 14 | 120 × 42 | centre | Empty coaster riding the belt |

## People

Guests are random (skin, hair, outfit) until you give a customer type its own art. Once you do,
every guest of that type uses your images.

| Slot | Box | PNG at 3× | Anchor | Notes |
|---|---|---|---|---|
| `guest.<type>.stand` | 48 × 72 | 144 × 216 | 24, 70 (between the feet) | In line and walking |
| `guest.<type>.sit` | 52 × 64 | 156 × 192 | 26, 52 (waist at the table top) | Upper body only; the table hides the rest |
| `guest.<type>.hand` | 52 × 64 | 156 × 192 | 26, 52 | Seated with a hand up (ready to order) |
| `server.stand` | 52 × 76 | 156 × 228 | 26, 74 | Your sailor |
| `server.walk` | 52 × 76 | 156 × 228 | 26, 74 | Alternates with `.stand` while walking. Your PNGs replace every uniform from the shop, since uniforms recolour the drawn sailor |

`<type>` is one of `shopper`, `kid`, `couple`, `insider`, `security`, `teens` or `critic`. Kids
are drawn at 86% size.

## Booths and backgrounds

| Slot | Box | PNG at 3× | Anchor | Notes |
|---|---|---|---|---|
| `booth.back` / `booth.front` | 148 × 100 | 444 × 300 | 2, 2 | 2-top booths. Back goes behind guests (bench); front goes over them (table + pedestal). The table top is 60% of the way down. |
| `corner.back` / `corner.front` | 148 × 100 | 444 × 300 | 2, 2 | The 4-top corner booth |
| `stool.back` / `stool.front` | 66 × 60 | 198 × 180 | 2, 2 | The café stool and its little table |
| `bg.floor` | 360 × 300 | 1080 × 900 | top-left | The whole parlor floor: back-wall strip (top 38), open floor, pick-up counter (bottom 48) |
| `bg.wall` | 360 × 160 | 1080 × 480 | bottom-left | Shop front above the floor on tall phones. Only the bottom part shows on shorter phones, so keep key details low |
| `bg.kitchen` | 360 × 310 | 1080 × 930 | top-left | Ticket rail (0–82), recipe strip (82–110), belt backsplash (110–214), thumb bar (214–310; on tall phones the thumb bar grows, so paint extra at the bottom) |

If you replace a background, the booth letters, counter labels and button labels are still drawn
on top by the game.

## Buttons and decor

| Slot | Box | PNG at 3× | Anchor | Notes |
|---|---|---|---|---|
| `icon.<ingredient>` | 32 × 32 | 96 × 96 | centre | Thumb-bar and recipe-strip icon. Ingredient ids: `cone cup boat butterscotch chocolate strawberry mint jubilee fudge caramel whip cherry sprinkles oreo chocsauce strawpuree` |
| `icon.trash` | 32 × 32 | 96 × 96 | centre | Trash button |
| `decor.portholes` | 24 × 24 | 72 × 72 | centre | Drawn twice on the back wall |
| `decor.wheel` | 28 × 28 | 84 × 84 | centre | Back wall |
| `decor.lifering` | 26 × 26 | 78 × 78 | centre | Back wall |
| `decor.aquarium` | 58 × 25 | 174 × 75 | top-left | Back wall, right end (replaces the animated fish too) |
| `decor.neon` | 38 × 14 | 114 × 42 | centre | Over the door |
| `decor.palms` | 40 × 44 | 120 × 132 | bottom centre of the pot | Bottom-left corner |
| `decor.arcade` | 22 × 54 | 66 × 162 | top-left | Bottom-left corner |
| `decor.disco` | 14 × 14 | 42 × 42 | centre | Hangs over the aisle |
| `decor.floor` | 360 × 214 | 1080 × 642 | top-left | Floor-wax overlay; keep it subtle |

## Not covered by slots (yet)

Hearts, speech bubbles, the HUD, tickets, floating text and the menu screens are still drawn in
code. The menu screens are HTML and CSS (`css/style.css`), so their colours and fonts are easy
to change there.
