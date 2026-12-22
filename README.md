# Couch Quest

A living-room adventure for kids. The TV is the window, phones are the controls. Nothing to install.

| Adventure | What the kids do |
| --- | --- |
| **Star Patrol** | One flies by tilting, the others point their phones at the TV and blast. Ends with a boss ship and a torpedo launched by swinging the phone. |
| **Dino Ride** | Ride a T-Rex, Longneck or Pterodactyl. Steer, toss fruit to hungry babies, and really jump, duck and roar to outrun a volcano. |
| **Monster Arena** | Pick a monster, shake to charge, swing to attack, lift the phone to shield, then befriend the wild monsters. |

One to four players. Nobody can lose, a narrator reads things aloud, and every motion also works by tapping.

## Playing

1. Host this folder on any **https** site (GitHub Pages works: Settings → Pages → Deploy from a branch → `/ (root)`). Phones only share motion with https pages.
2. Open the site in a browser on the TV. A laptop plugged in by HDMI works best; built-in TV browsers are often too slow for 3D.
3. Press **Let's go!**, scan the QR code with each phone, tap **Join!** and allow motion.

Tips: hold phones with two hands or use a wrist strap, since kids will swing them. `F` toggles full screen, `Esc` returns to the lobby. **Menu** on a phone has *Switch seats* for fair turns.
No phone? Press `K` in the lobby: arrows steer, mouse aims and fires, space does the moves, `1`–`3` pick battle moves.

### Toddlers and preschoolers

The default pace is *little kids*: slower, softer roars, fewer hazards, bigger catch zones. Change it on the start screen.
On a toddler's phone turn on **little helper** in the lobby. The whole screen becomes one button, aiming is automatic, it can't get knocked out, and it can't start, stop or quit the game. Menus on every phone need a one second hold.

## How it works

Plain HTML and JavaScript with no build step. `js/tv.js` runs the game and decides what each phone shows; `js/phone.js` just draws that and streams tilt, aim and shake.
Devices connect directly over WebRTC. The free public PeerJS broker introduces them, so internet access is needed to join. Use `?broker=host:port` for your own.

| File | Purpose |
| --- | --- |
| `js/motion.js` | Sensor readings → steering, aim, shake, swing |
| `js/net.js` | Pairing and reconnecting |
| `js/kit.js` | Models, particles, HUD and the `Mission` base class |
| `js/space.js`, `js/dino.js`, `js/battle.js` | The adventures |
| `js/models.js`, `js/audio.js` | Characters; synthesised sound, music and voice |

To add an adventure, extend `Mission`, write its story as a `*script()` generator, and list it in `MISSIONS` in `js/tv.js`.

Tests: `npm test`. Local run: `npm start`, then add `?debug` to expose `window.cq`.
