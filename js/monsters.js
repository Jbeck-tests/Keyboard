// Every collectable monster: who it is, what covers it, and how it moves.
import { THREE, group } from './kit.js';
import { creature, skin } from './creature.js';

/** What each element looks like and which element it is super against. */
export const TYPES = {
  fire: { shot: '🔥', color: '#ff7a4a', beats: ['leaf', 'ice'], moves: ['Fire Flick', 'Mega Inferno'], fx: ['#ff6a3d', '#ffc23d', '#fff0a0'] },
  water: { shot: '💧', color: '#59b8ff', beats: ['fire', 'stone'], moves: ['Bubble Pop', 'Mega Tsunami'], fx: ['#3fa9f5', '#a8e6ff', '#ffffff'] },
  zap: { shot: '⚡', color: '#ffd23d', beats: ['water', 'star'], moves: ['Zip Zap', 'Mega Thunder'], fx: ['#ffe14d', '#ffffff', '#ffb01f'] },
  leaf: { shot: '🍃', color: '#7ed957', beats: ['water', 'stone'], moves: ['Leaf Flip', 'Mega Vines'], fx: ['#5cc85a', '#b8f06a', '#ff8fc0'] },
  ice: { shot: '❄️', color: '#a8e4ff', beats: ['leaf', 'zap'], moves: ['Snow Toss', 'Mega Blizzard'], fx: ['#a8e4ff', '#ffffff', '#5fc0ff'] },
  stone: { shot: '🪨', color: '#d8b088', beats: ['fire', 'zap'], moves: ['Rock Roll', 'Mega Quake'], fx: ['#c8a880', '#8f8372', '#ffe0a8'] },
  star: { shot: '⭐', color: '#d8a0ff', beats: ['ice', 'fire'], moves: ['Star Spin', 'Mega Comet'], fx: ['#ffe9a0', '#d8a0ff', '#ffffff'] },
};
const scaly = { scale: .62, bumps: .013, big: .5 }, down = { scale: .7, bumps: .01 }, wet = { scale: .9, bumps: .005, wet: .7 }, stone = { scale: .24, bumps: .03, kind: 1 };
const M = (id, name, icon, type, hp, about, skinned, fur, more = {}) => ({ id, name, icon, type, hp, about, skin: skinned, fur, size: 1.7, ...more });
export const ROSTER = [
  M('ember', 'Embertail', '🦊', 'fire', 9, 'Its tail glows when it is happy.', down, { len: .5, density: .85 }),
  M('bubble', 'Bubbloon', '🫧', 'water', 9, 'Waves its frilly gills to say hello.', wet),
  M('zap', 'Zapkit', '⚡', 'zap', 9, 'Purrs like a thunderstorm.', down, { len: .42, density: .9 }),
  M('leaf', 'Thornling', '🦌', 'leaf', 9, 'Flowers bloom on its antlers.', down, { len: .34, density: 1 }),
  M('puff', 'Grumpuff', '🌩️', 'zap', 9, 'A grumpy cloud that loves hugs.', down, { len: .55, density: .62, wave: .34, droop: .1 }),
  M('frog', 'Lilyhop', '🐸', 'leaf', 9, 'Always wears its best flower.', wet),
  M('bunny', 'Moonbun', '🐰', 'star', 9, 'Naps under the full moon.', down, { len: .42, density: .9 }),
  M('crab', 'Snipsnap', '🦀', 'water', 10, 'Gives very gentle high fives.', { scale: .4, bumps: .012, wet: .5 }),
  M('hedge', 'Brambleberry', '🦔', 'leaf', 10, 'Grows its own snacks.', down, { len: .24, density: 1.1 }),
  M('penguin', 'Waddlefrost', '🐧', 'ice', 10, 'Slides everywhere on its tummy.', down, { len: .2, density: 1.15, droop: .8 }),
  M('trike', 'Tricerapup', '🦕', 'stone', 11, 'A baby with three horns to grow into.', { scale: .55, bumps: .014, big: .5 }),
  M('bee', 'Buzzbolt', '🐝', 'zap', 10, 'Its buzz can charge a phone.', { ...down, wings: true }, { len: .36, density: .95, droop: .2 }, { fly: true }),
  M('shroom', 'Shroomble', '🍄', 'leaf', 10, 'Its spots light up at bedtime.', { scale: .5, bumps: .008, kind: 1 }),
  M('octo', 'Octopuddle', '🐙', 'water', 11, 'Can hug eight friends at once.', { scale: .8, bumps: .008, wet: .6 }),
  M('snail', 'Swirlette', '🐌', 'water', 10, 'Painted its own shell.', wet),
  M('owl', 'Hootenglow', '🦉', 'star', 11, 'Real stars sleep in its feathers.', down, { len: .24, density: .75, droop: 1.1 }),
  M('yeti', 'Yetini', '☃️', 'ice', 11, 'Makes snowballs, never throws hard.', down, { len: .62, density: .75, wave: .3, droop: .8 }),
  M('magma', 'Magmashell', '🐢', 'fire', 12, 'Has a tiny volcano on its back.', { scale: .42, bumps: .016, kind: 0, glow: 5 }),
  M('geode', 'Geodillo', '💎', 'stone', 12, 'Rolls up into a sparkly ball.', { scale: .5, bumps: .012, big: .5 }),
  M('rock', 'Rockadoodle', '🐓', 'stone', 12, 'The boulder that crows.', stone),
  M('unicorn', 'Starhoof', '🦄', 'star', 12, 'Leaves glitter wherever it trots.', down, { len: .36, density: .9, wave: .3, droop: .9 }),
  M('dragon', 'Kaboomasaur', '🐲', 'fire', 17, 'King of the mountain.', { scale: .5, bumps: .016, big: .42 }, null, { boss: true, size: 1.6 }),
  M('mammoth', 'Mammofrost', '🦣', 'ice', 17, 'Brings the snow wherever it goes.', { scale: .5, bumps: .014 }, { len: .85, density: .55, wave: .34, droop: 1 }, { boss: true, size: 1.55 }),
  M('moss', 'Mossgrove', '🌳', 'leaf', 17, 'Birds nest in its antlers.', { scale: .3, bumps: .035, kind: 1 }, { len: .3, density: .8, wave: .3, droop: .3 }, { boss: true, size: 1.65 }),
];
export const DEX = Object.fromEntries(ROSTER.map(m => [m.id, Object.assign(m, { ...TYPES[m.type], beats: TYPES[m.type].beats })]));
export const STARTERS = ['ember', 'bubble', 'zap', 'leaf'];
export const portrait = (id, sparkle) => `assets/portraits/${id}${sparkle ? '_s' : ''}.webp`;

/** One living monster. Sparkly ones shimmer in rare colours. */
export function being(id, sparkle = false) {
  const m = DEX[id], c = creature(id, skin({ ...m.skin }), m.fur);
  if (sparkle) c.root.traverse(o => { if (!o.isMesh) return; const old = o.material, n = o.material = old.clone(); n.onBeforeCompile = (s, r) => { old.onBeforeCompile(s, r); s.uniforms.uT = shimmer; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( diffuse, opacity ); float keep=0.;').replace(/#include <roughnessmap_fragment>|float roughnessFactor=clamp/, S => `{ vec3 k=diffuseColor.rgb; float l=dot(k,vec3(.35,.5,.15)); float h=vRest.y*.32+vRest.x*.1+uT*.06; vec3 pal=.55+.45*cos(6.2832*(h+vec3(.0,.33,.67))); float eye=step(.25,${o.material === n && !old.alphaToCoverage ? 'vMat.y+vMat.z' : '1.'}); diffuseColor.rgb=mix(k,pal*(.12+l*1.5),eye*.72); }\n${S}`).replace('#include <opaque_fragment>', 'vec3 sp=floor(vRest*9.); float tw=fract(sin(dot(sp,vec3(12.9,78.2,37.7)))*43758.5); outgoingLight+=vec3(1.,.95,.8)*step(.972,tw)*pow(max(0.,sin(uT*2.4+tw*900.)),8.)*2.2*smoothstep(.45,.1,length(fract(vRest*9.)-.5));\n#include <opaque_fragment>'); }; n.customProgramCacheKey = () => old.customProgramCacheKey() + 'sparkle'; });
  const B = c.bones, rest = new Map(Object.entries(B).map(([k, b]) => [k, b.position.clone()])), names = Object.keys(B), many = k => names.filter(n => n.startsWith(k)), sides = ['R', 'L'], limbs = many('arm').filter(n => n.includes('_')), tail = many('tail'), trunk = many('trunk');
  /** t: seconds, mood: 0 calm to 1 fierce, sleepy: 0 to 1 */
  c.live = (t, mood = 0, sleepy = 0) => {
    const s = t + c.seed; c.blink(t, sleepy);
    if (B.head) { B.head.rotation.set(Math.sin(s * 1.3) * .035 - mood * .16, Math.sin(s * .55) * .16 * (1 - mood), Math.sin(s * .8) * .06 + sleepy * .2); B.head.position.y = rest.get('head').y + Math.sin(s * 2.6) * .025; }
    if (B.neck) B.neck.rotation.x = Math.sin(s * 1.1) * .05 - mood * .1; if (B.jaw) B.jaw.rotation.x = -Math.max(0, Math.sin(s * .9) - .7) * .3 - mood * .4; if (B.comb) B.comb.rotation.x = Math.sin(s * 5) * .04;
    sides.forEach((k, i) => {
      const g = i ? -1 : 1, twitch = Math.max(0, Math.sin(s * 1.1 + i * 2.1) - .93) * 5; if (B['ear' + k]) B['ear' + k].rotation.set(Math.sin(s * 1.7 + i) * .05 + mood * .25, 0, g * (Math.sin(s * 1.9 + i) * .05 - twitch * .5));
      if (B['arm' + k]) B['arm' + k].rotation.set(Math.sin(s * 1.6 + i * 1.5) * .12 + mood * .7, 0, g * (Math.sin(s * 1.9) * .05 + mood * .25)); if (B['claw' + k]) B['claw' + k].rotation.set(Math.sin(s * 3 + i * 2) * .14, 0, 0); if (B['hand' + k]) B['hand' + k].rotation.x = mood * .4;
      if (B['wing' + k]) { const f = m.fly ? Math.sin(t * 46) * .42 : Math.sin(s * (id === 'dragon' ? 2 + mood * 6 : 1.4 + mood * 14)) * (id === 'dragon' ? .2 : .06 + mood * .5); B['wing' + k].rotation.z = g * (f + (id === 'dragon' ? 0 : mood * .5)); }
      if (m.fly && B['leg' + k]) B['leg' + k].rotation.x = Math.sin(s * 3 + i) * .15;
    });
    tail.forEach((n, i) => B[n].rotation.set(Math.sin(s * 1.4 - i * .6) * .05, Math.sin(s * (2.2 + mood * 3) - i * .7) * .13, 0)); trunk.forEach((n, i) => B[n].rotation.set(Math.sin(s * 1.2 - i * .5) * .07 - mood * .16 * (i > 0), Math.sin(s * .8 - i * .4) * .06, 0));
    limbs.forEach(n => { const [a, j] = n.slice(3).split('_').map(Number); if (j) B[n].rotation.set(Math.sin(s * 1.6 + a * 1.3 - j * .8) * .07, Math.sin(s * 1.1 + a * 2.1 - j * .7) * .1, 0); });
    if (m.fly) B.body.position.y = rest.get('body').y + Math.sin(s * 2.2) * .22 + .3;
  };
  c.live(0); return c;
}
export const shimmer = { value: 0 };
export function monster(id, sparkle) { const root = new THREE.Group(), body = group(root), c = being(id, sparkle); body.add(c.root); return { root, body, c, M: DEX[id], sparkle }; }
/** Wild ones look towards the players. */
export function foe(F, sparkle) { const m = monster(F.id, sparkle); m.c.root.rotation.y = Math.PI; m.root.scale.setScalar(F.size); return m; }
