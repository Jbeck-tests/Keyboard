# Couch Quest

Living-room adventures for kids, and a set of sports for the grown-ups. The TV is the window, phones are the controls. Nothing to install.

| Adventure | What the kids do |
| --- | --- |
| **Star Patrol** | One flies by tilting, the others point their phones at the TV and blast. A flick of the pilot's phone does a barrel roll. Rocks and lasers crack the windscreen, and when the shields run out everyone shakes to fix the ship. Ends with a boss ship and torpedoes thrown by swinging the phones. |
| **Dino Ride** | Ride a T-Rex, Longneck or Pterodactyl. Steer, toss fruit to hungry babies, and really jump, duck and roar. Then the volcano goes up: steer away from falling rocks and outrun the lava behind you. |
| **Monster Arena** | Pick a monster, shake to charge, swing to attack, lift the phone to shield. They fight back: jump over shockwaves, lean away from charges and rocks, and swing at the right moment to bat an attack back. Then befriend the wild monsters. There are 24 to collect. |

One to four players. Nobody can lose, a narrator reads things aloud, and every motion also works by tapping.

### Couch Sports

Your timing, power and wrist decide every shot, with your arm as the racket, ball, club, bat, fist, sword or disc. There is no luck in a player's own shot, and a card says what you just did. The racket, bat, club, bowling arm and right glove follow the phone the whole time, wrist and all. Tennis and baseball begin with a short warm-up that measures how late your TV shows the picture (*Menu → Set the timing again* repeats it). Pick a character, a match length and how good the computer is. One player faces the computer; more play each other.

Each phone remembers whether its player is right- or left-handed, and left-handers get mirrored stances, grips and swings. When people play each other at tennis, the camera sits behind whoever is serving. In sword duels and table tennis the TV splits, so everyone sees from behind their own player. Aces, long rallies, strikes, home runs, long putts and knockdowns get a slow-motion replay; tap a phone to skip it.

Each sport also has a training game, picked under *Which game?*: target practice (tennis), spare practice (bowling), putting practice and closest to the pin (golf), the home run derby (baseball), mitt work with a coach (boxing), speed slice (swords), moving targets (archery), around the world (basketball), the return challenge (table tennis) and putting practice (disc golf). They keep your best score.

| Sport | How it plays |
| --- | --- |
| **Tennis** | Swing as the ring closes on the ball. A little early or late steers it into the corners, too much sends it wide. Faster swings hit harder, a wrist roll adds topspin, and long rallies speed up. Doubles with 3–4. |
| **Bowling** | Line up the dots, hold the pad, swing and let go. The ball follows the dots, and turning your wrist bends them. The pins are real physics. |
| **Golf** | Three holes with wind, bunkers, water and sloping greens. Point the phone at the floor, hold the pad and draw back to the white mark, then swing through. A straight wrist flies straight. Swings without holding the pad are just for practice. |
| **Baseball** | Early pulls it left, late pushes it right, perfect goes far. Pitch by picking a throw and a spot, raising the phone and throwing: the pitcher moves with your arm. 1 or 3 innings, or a home run derby. |
| **Boxing** | Jab, cross, hook and uppercut from how you punch. A ring closes on the glove that is coming: hold your thumb to guard or tilt to dodge, then counter. |
| **Sword Duel** | Slash in any direction to push the other fighter off a platform over the sea. Hold your thumb and turn the blade across theirs to block. If they block, cut along their blade. |
| **Archery** | Hold to draw, point the phone to aim, wait for the sight to settle and let go. Targets from 20 to 70 m, with wind to aim into and a piece of fruit hidden near each one. |
| **Basketball** | Hold to jump and flick your wrist at the top. Early goes long, late falls short. Five racks in a minute, or around the world. |
| **Table Tennis** | Small, quick swings. Timing picks the corner, a wrist roll adds topspin or slice, and high balls can be smashed. Doubles with 3–4. |
| **Disc Golf** | Three wooded holes. Aim, tip the disc to bend it round the trees, hold the pad, draw back across your body to the mark and fling it. |

Best scores and each character's skill points are saved in the TV's browser. *Little helper* phones get the normal controls here.

## Playing

1. Host this folder on any **https** site (GitHub Pages works: Settings → Pages → Deploy from a branch → `/ (root)`). Phones only share motion with https pages.
2. Open the site in a browser on the TV. A laptop plugged in by HDMI works best; built-in TV browsers are often too slow for 3D.
3. Press **Let's go!**, scan the QR code with each phone, tap **Join!** and allow motion.

Tips: hold phones with two hands or use a wrist strap, since kids will swing them. `F` toggles full screen, `Esc` returns to the lobby. **Menu** on a phone has *Switch seats* for fair turns.
No phone? Press `K` in the lobby: arrows steer, mouse aims and fires, space does the moves, `1`–`3` pick battle moves.

### The Monster Book

Everyone starts with four monsters: Ember, Bubble, Zap and Leaf. Each battle brings two wild monsters and a boss, and ones you haven't met come first. A befriended monster goes in the **Monster Book** and can be picked for the next battle.
There are 24 in all, and each also has a rare sparkly rainbow version. Open the book from the lobby, on the TV or a phone.

The book is saved in the TV's browser. Clearing that browser's site data, or playing on another computer, starts a new one.

### Toddlers and preschoolers

The three adventures get tense, but nobody can lose. Too many knocks only means everyone shakes their phone until the ship, dinosaur or monsters are ready again. The pace button on the TV gives younger children longer warnings and slower attacks.

The default pace is *little kids*: slower, softer roars, fewer hazards, bigger catch zones. Change it on the start screen.
On a toddler's phone turn on **little helper** in the lobby. The whole screen becomes one button, aiming is automatic, it can't get knocked out, and it can't start, stop or quit the game. Menus on every phone need a one second hold.

### Graphics

The first load is about 24 MB, and another 15 MB of monsters arrive in the background while you play. Then the browser caches it all. Quality drops by itself if the computer can't keep up, or pick a level with the **Graphics** button on the start screen (`?q=0` to `?q=3` also works).

## How it works

Plain HTML and JavaScript with no build step. `js/tv.js` runs the game and decides what each phone shows; `js/phone.js` just draws that and streams tilt, aim and shake.
Devices connect directly over WebRTC. The free public PeerJS broker introduces them, so internet access is needed to join. Use `?broker=host:port` for your own.

| File | Purpose |
| --- | --- |
| `js/motion.js` | Sensor readings → steering, aim, shake, swing |
| `js/net.js` | Pairing and reconnecting |
| `js/gfx.js` | Renderer, bloom, film colour and automatic quality levels |
| `js/assets.js` | Loads photo textures and scans; metal, lava, water and leaf materials |
| `js/creature.js` | Scaly skin, fur and posable skeletons |
| `js/valley.js`, `js/cosmos.js` | The prehistoric valley; space and planets |
| `js/kit.js` | Particles, HUD and the `Mission` base class |
| `js/space.js`, `js/dino.js`, `js/battle.js` | The adventures |
| `js/sports/` | The five sports, their athletes, moves and rules |
| `js/monsters.js` | The 24 monsters: names, elements, moves and how they come alive |
| `js/models.js`, `js/audio.js` | Dinosaurs and ships; synthesised sound, music and voice |

To add an adventure, extend `Mission`, write its story as a `*script()` generator, and list it in `MISSIONS` in `js/tv.js`.

Tests: `npm test`. Local run: `npm start`, then add `?debug` to expose `window.cq`.

The creatures are sculpted by code. Edit `tools/creatures.py` (dinosaurs), `tools/athletes.py` (people) or `tools/monsters.py`, then run `python3 sculpt.py trex` inside `tools/` (needs `numpy scipy scikit-image fast-simplification`).

To add a monster, sculpt it, add a line to `ROSTER` in `js/monsters.js`, and draw its book pictures with `tools/portraits.html`.

## Credits

- Scanned rocks, plants, logs, fruit, ground textures and skies: [Poly Haven](https://polyhaven.com), CC0.
- Trees generated with [ez-tree](https://github.com/dgreenheck/ez-tree) (MIT), using its leaf textures.
- Earth images from [three-globe](https://github.com/vasturiano/three-globe) (MIT).
- three.js, PeerJS, cannon-es (pin physics) and fonts: licences in `vendor/`.
