import { THREE, V, Mission, geo, part, limb, build, group, glow, emoji, sky, sunlight, worldPos, clamp, damp, rand, pick, hud } from './kit.js';
import { FOES, MONSTERS, foe, monster } from './models.js';

export class Battle extends Mission {
  static music = 'battle';
  constructor(ctx) {
    super(ctx); const s = this.scene; sky(s, '#1c1f5e', '#6b4bb8', '#ff9f7a'); s.fog = new THREE.Fog('#a06aa8', 45, 170); this.sun = sunlight(s, { color: '#ffd9b0', intensity: 2.6, skyColor: '#b9a8ff', ground: '#5c4a7a', amb: 1.7, dir: [-22, 34, 26], area: 30 });
    this.camera.fov = 50; this.camera.updateProjectionMatrix(); this.hearts = 6; this.camK = 0; this.#arena();
    const n = Math.max(1, this.players.length); this.team = [];
    this.players.forEach((p, i) => {
      const m = monster(p.monster || Object.keys(MONSTERS)[i % 4]), x = (i - (n - 1) / 2) * (n > 3 ? 4.6 : 5.4); m.root.position.set(x, 0, 3 + Math.abs(x) * -.12); m.root.rotation.y = -x * -.03; m.root.scale.setScalar(1.05); s.add(m.root);
      const tag = emoji(p.avatar, 1.2, p.color); tag.position.y = 5.3; m.root.add(tag); const bub = new THREE.Mesh(geo.sphere(2.9, 20, 14), new THREE.MeshBasicMaterial({ color: '#7fe0ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); bub.position.y = 2.1; m.root.add(bub);
      p.b = { ph: 'wait', c: 0, move: 0, t: 0, m, bub, sh: 0, hop: 0 }; this.team.push(p);
    });
  }
  #arena() {
    const s = this.scene, g = new THREE.CircleGeometry(150, 48).rotateX(-Math.PI / 2), floor = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#4f9a5c', roughness: 1 })); floor.receiveShadow = true; s.add(floor);
    const ringed = (r, c, y) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: c, roughness: 1 })); m.position.set(0, y, -5); m.receiveShadow = true; s.add(m); };
    ringed(21, '#f4e3b5', .02); ringed(20, '#dbb87a', .04); ringed(7, '#f4e3b5', .06); ringed(6.3, '#dbb87a', .08); const parts = [], glowers = [];
    for (let i = 0; i < 46; i++) { const a = i * .1366, r = rand(27, 40), x = Math.cos(a) * r, z = Math.sin(a) * r - 5; if (z > 8) continue; const h = rand(3, 11); if (i % 3 === 0) { const c = pick(['#7fe0ff', '#ff8fd0', '#b9a0ff']); glowers.push(part(geo.cone(rand(.8, 1.7), h, 5), c, [x, h / 2 - .3, z], [rand(-.2, .2), 0, rand(-.2, .2)])); } else parts.push(part(geo.ball(rand(2, 4)), pick(['#7d6a94', '#8d7aa0', '#6b5a86']), [x, 1, z], [rand(3), rand(3), 0], [1, 1.1, 1])); }
    for (let i = 0; i < 26; i++) { const a = Math.PI + rand(Math.PI), r = rand(70, 120); parts.push(part(geo.cone(rand(14, 26), rand(18, 46), 5), pick(['#5a4a8c', '#6b559c', '#4d4080']), [Math.cos(a) * r, 6, Math.sin(a) * r])); }
    for (let i = 0; i < 60; i++) { const a = rand(6.3), r = rand(21.5, 27); parts.push(part(geo.cone(.25, rand(.8, 1.8), 4), pick(['#6cc36a', '#3f8a50', '#8fdc78']), [Math.cos(a) * r, .4, Math.sin(a) * r - 5])); }
    s.add(build(parts)); s.add(build(glowers, { mat: new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#8a6adf', emissiveIntensity: .55, roughness: .3 }) }));
  }
  ui(p) {
    const b = p.b, M = b.m.M; if (this.catching) return { ctl: 'wait', title: M.name, msg: 'Get ready!', color: M.color };
    if (b.ph === 'choose') return { ctl: 'moves', title: M.name, hint: 'Pick your move!', color: M.color, moves: [{ id: 0, icon: M.shot, label: M.moves[0], sub: 'Fast' }, { id: 1, icon: M.shot + '💥', label: M.moves[1], sub: 'Shake to charge' }, { id: 2, icon: '💖', label: 'Team Cheer', sub: 'Heal hearts' }] };
    if (b.ph === 'charge') return { ctl: 'wait', title: M.name, color: M.color, prompt: { g: 'shake', label: 'SHAKE!', icon: M.shot }, meter: b.c };
    if (b.ph === 'swing') return { ctl: 'wait', title: M.name, color: M.color, prompt: { g: 'swing', label: 'SWING to attack!', icon: M.shot } };
    return { ctl: 'wait', title: M.name, color: M.color, msg: b.ph === 'dizzy' ? '😵‍💫 Dizzy!' : b.ph === 'rest' ? 'Great attack!' : 'Watch the TV!' };
  }
  action(p, a, v) { if (a === 'move' && p.b.ph === 'choose') { p.b.move = clamp(+v | 0, 0, 2); p.b.c = 0; p.b.t = 0; p.b.ph = p.b.move === 0 ? 'swing' : 'charge'; this.ctx.fx(p, 'pop'); } }
  gesture(p) { super.gesture(p); if (p.little && !this.prompt && p.b.ph === 'choose' && this.foe) { p.b.move = 0; this.attack(p); return; } if (!this.prompt && p.b.ph === 'swing' && p.b.t < 0) this.attack(p); }
  ready() { for (const p of this.team) { p.b.ph = 'choose'; p.b.t = 0; } }

  *script() {
    const { say, sfx } = this.ctx; hud.goal('⚔️', 'Monster Arena'); hud.callout('MONSTER ARENA', 'Your monsters are ready!', 3); say('Welcome to the monster arena! Your monsters are ready to battle!'); for (const p of this.team) { p.b.hop = 1; sfx('chirp'); yield .7; } yield 2;
    for (const F of FOES) {
      const f = this.foe = { ...foe(F), F, max: (this.ctx.gentle ? .75 : 1) * F.hp * (.45 + .55 * Math.max(1, this.team.length)), hit: 0, lunge: 0, dizzy: false }; f.hp = f.max; f.root.position.set(0, 26, -13); this.scene.add(f.root); this.drop = true; yield () => f.root.position.y <= .05; this.drop = false; this.jolt(1); sfx('thud'); sfx(F.boss ? 'bigroar' : 'grumble'); this.fx.burst(V(0, .5, -13), ['#f4e3b5', '#dbb87a'], 40, { speed: 14, size: .5, up: 3, gravity: 10 });
      const W = Object.values(MONSTERS).find(m => m.type === F.weak); hud.callout((F.boss ? 'BOSS! ' : 'A WILD ') + F.name.toUpperCase(), F.boss ? 'The king of the mountain!' : 'appeared!', 3); say(F.boss ? `Oh wow! It is the boss! ${F.name}!` : `A wild ${F.name} appeared! It looks grumpy.`); yield 3.4;
      say('Pick a move on your phone!'); this.ready(); let next = this.t + (F.boss ? 10 : 12);
      while (f.hp > 0) {
        yield () => f.hp <= 0 || this.t > next; if (f.hp <= 0) break;
        // The foe attacks: everyone lifts their phone like a shield.
        f.rage = true; sfx('grumble'); say(pick(['Shields up!', 'Look out! Shields up!', 'Hold up your shield!'])); this.ask('shield', 'SHIELDS UP! Lift your phone high!', '🛡️'); yield this.ctx.gentle ? 4 : 3;
        const did = this.did; this.prompt = null; f.rage = false; f.lunge = 1; sfx('whoosh'); yield .25;
        for (const p of this.team) { const at = worldPos(p.b.m.root).add(V(0, 2.4, 0)); this.shots.fire(group(null, [0, 0, 0], glow(F.boss ? '#ff5a3d' : '#b98cff', 4), emoji(F.icon, 1.8)), worldPos(f.root).add(V(0, 5, 2)), at, { time: .55, done: q => { if (p.little || did.has(p) || p.b.sh > .3) { sfx('shield'); this.star(p, 2, q); this.fx.burst(q, ['#7fe0ff', '#fff'], 22, { speed: 9, size: .22 }); this.ctx.fx(p, 'shield'); } else { sfx('hit'); this.jolt(.5); this.hearts = Math.max(0, this.hearts - 1); p.b.ph = 'dizzy'; p.b.t = 2.2; this.fx.burst(q, ['#ffce3d', '#ff5f8f'], 22, { speed: 8, size: .3 }); this.ctx.fx(p, 'bump'); } } }); }
        yield 1.4;
        if (this.hearts <= 0) { hud.callout('OH NO!', 'Our monsters need a cheer!', 2.5); say('Our monsters are tired! Shake your phones and cheer for them!'); yield* this.shakeUntilFull('SHAKE and CHEER!', '💖'); this.hearts = 6; sfx('ring'); for (const p of this.team) { p.b.hop = 1; this.fx.burst(worldPos(p.b.m.root).add(V(0, 3, 0)), ['#ff7aa8', '#fff'], 18, { speed: 6, size: .28, up: 4 }); } this.ready(); }
        next = this.t + (F.boss ? 8 : 10);
      }
      f.dizzy = true; for (const p of this.team) p.b.ph = 'wait'; hud.callout(F.name.toUpperCase() + ' IS DIZZY!', "Now's your chance!", 2.2); say(`${F.name} is dizzy! Throw your friend ball! Swing!`); yield 1.2;
      this.catching = true; this.ask('swing', 'SWING to throw the Friend Ball!', '🔮'); const t0 = this.t; yield () => this.did.size && this.t - t0 > .4 || this.t - t0 > 10; this.prompt = null; sfx('whoosh');
      const orb = group(null, [0, 0, 0], build([part(geo.sphere(1.2, 20, 14), '#ffd447', [0, 0, 0], [0, 0, 0], 1, true), part(geo.torus(1.2, .16, 6, 24), '#ffffff', [0, 0, 0], [Math.PI / 2, 0, 0]), part(geo.sphere(.36), '#ff5f8f', [0, 0, 1.08], [0, 0, 0], 1, true)])); let hit = false; const thrower = [...this.did][0] || this.team[0], from = thrower ? worldPos(thrower.b.m.root).add(V(0, 4, 0)) : V(0, 4, 4); this.shots.fire(orb, from, V(0, 5, -13), { time: .9, arc: 5, spin: 14, done: () => hit = true }); yield () => hit;
      hud.flash('#fff', .8); sfx('zapbig'); this.fx.burst(V(0, 5, -13), ['#ffd447', '#fff', '#ff8fd0'], 50, { speed: 15, size: .4 }); this.scene.remove(f.root); this.scene.add(orb); orb.rotation.set(0, 0, 0); orb.position.set(0, 5, -13); this.orb = { o: orb, vy: 0, w: 0 }; this.camK = 1; yield 1.1;
      for (let i = 0; i < 3; i++) { this.orb.w = 1; sfx('wobble'); hud.callout(['WOBBLE…', 'WOBBLE…', 'WOBBLE…!'][i], '', .9); yield 1; }
      this.fx.burst(orb.position, ['#ffd447', '#fff', '#7fe0ff', '#ff8fd0'], 60, { speed: 13, size: .35, up: 6, gravity: 8 }); sfx('win'); this.ctx.album(F); for (const p of this.team) { this.star(p, 5); p.b.hop = 2; } hud.callout('NEW FRIEND!', `${F.name} joined your team!`, 3.6); say(`Yay! ${F.name} is your new friend!`); yield 4; this.scene.remove(orb); this.orb = null; this.catching = false; this.camK = 0; this.foe = null; this.hearts = 6; yield .6;
    }
    hud.callout('CHAMPIONS!', 'Every monster is your friend!', 5); say('You are the monster champions! Every monster is your friend!'); hud.goal('🏆', 'Monster champions!'); FOES.forEach((F, i) => { const m = foe(F); m.root.position.set((i - 1) * 8, 0, -9); this.scene.add(m.root); (this.pals ||= []).push(m); });
    for (let i = 0; i < 12; i++) { this.fx.burst(V(rand(-16, 16), rand(8, 16), -14), [pick(['#ff5f8f', '#ffd84d', '#4dffb0', '#59c8ff']), '#fff'], 34, { speed: 10, size: .35, life: 1.3, gravity: 6 }); if (i % 2) sfx('pop'); yield .5; }
    this.ctx.finish('🏆', 'Monster champions!');
  }
  attack(p) {
    const b = p.b, f = this.foe; b.ph = 'rest'; b.t = 1.1; b.hop = 1; const { sfx } = this.ctx; if (!f || f.hp <= 0) return; const M = b.m.M, from = worldPos(b.m.root).add(V(0, 3, -1.4));
    if (b.move === 2) { this.hearts = Math.min(6, this.hearts + 2); sfx('ring'); this.star(p, 1, from); for (const q of this.team) this.fx.burst(worldPos(q.b.m.root).add(V(0, 3, 0)), ['#ff7aa8', '#ffc2dd'], 14, { speed: 5, size: .3, up: 5 }); return; }
    const mega = b.move === 1, sup = M.type === f.F.weak, dmg = (mega ? 3.2 : 1) * (sup ? 1.5 : 1), n = mega ? 7 : 1; sfx(mega ? 'zapbig' : 'toss'); if (mega) hud.flash(M.color, .3);
    for (let i = 0; i < n; i++) { const o = group(null, [0, 0, 0], glow(M.color, mega ? 5 : 3), emoji(M.shot, mega ? 2.2 : 1.6)); this.shots.fire(o, from.clone().add(V(rand(-1, 1) * (mega ? 1.4 : 0), i * .3, 0)), () => worldPos(f.root).add(V(0, 5, 1.5)), { time: .4 + i * .08, arc: 1 + (i % 3), trail: q => Math.random() < .6 && this.fx.burst(q, M.fx, 1, { speed: 1.5, size: .25, life: .4 }), done: at => {
      this.fx.burst(at, M.fx, mega ? 16 : 20, { speed: 11, size: .35 }); if (i < n - 1) return; if (f.hp <= 0) return; f.hp -= dmg; f.hit = 1; sfx(mega ? 'boom' : 'hit'); this.jolt(mega ? .7 : .25); this.star(p, mega ? 3 : 1, at); this.ctx.fx(p, 'hit'); if (sup) hud.pop(this.camera, at.clone().add(V(0, 2.5, 0)), 'SUPER HIT!', '#ffe14d');
    } }); }
  }
  update(dt) {
    const cam = this.camera, f = this.foe; this.ck = damp(this.ck || 0, this.camK, 2.5, dt); const sway = Math.sin(this.t * .35) * 1.6;
    cam.position.set(sway * (1 - this.ck), 7.6 - this.ck * 3, 19.5 - this.ck * 19); cam.lookAt(0, 4 - this.ck * 2, -8 - this.ck * 5); this.shakeCam(.7);
    for (const p of this.team) {
      const b = p.b, m = b.m; b.t -= dt; b.hop = Math.max(0, b.hop - dt * 1.6);
      if (this.prompt?.g === 'shield' && p.up > .92 && !this.upSeen.get(p)) this.didMove(p); if (this.prompt?.g === 'shield' && p.up < .85) this.upSeen.set(p, false);
      b.sh = damp(b.sh, this.did?.has(p) && this.prompt?.g === 'shield' ? 1 : 0, this.prompt ? 9 : 2.2, dt); b.bub.material.opacity = b.sh * .45;
      if ((b.ph === 'rest' || b.ph === 'dizzy') && b.t <= 0) b.ph = 'choose';
      if (b.ph === 'charge' && !this.prompt) { b.c += dt * (.05 + p.energy / 1.7); if (Math.random() < b.c * dt * 24) this.fx.burst(worldPos(m.root).add(V(rand(-2, 2), rand(0, 4), 0)), m.M.fx, 1, { speed: 1, size: .25, up: 4 }); if (b.c >= 1) { b.ph = 'swing'; b.c = 1; b.t = .5; this.ctx.fx(p, 'ready'); } }
      const breathe = Math.sin(this.t * 3 + m.root.position.x), buzz = b.ph === 'charge' ? b.c * .12 : 0; m.body.scale.set(1 - breathe * .02, 1 + breathe * .03, 1 - breathe * .02); m.body.position.set(rand(-buzz, buzz), Math.abs(Math.sin(b.hop * Math.PI)) * 2, b.ph === 'rest' ? -Math.sin(clamp(b.t / 1.1) * Math.PI) * 1.6 : 0); m.body.rotation.z = b.ph === 'dizzy' ? Math.sin(this.t * 9) * .22 : 0; m.body.rotation.y = -.22;
    }
    if (f) {
      if (this.drop) f.root.position.y = Math.max(0, f.root.position.y - 34 * dt);
      f.hit = Math.max(0, f.hit - dt * 2.4); f.lunge = Math.max(0, f.lunge - dt * 1.5); const br = Math.sin(this.t * 2.4), rage = f.rage ? .13 : 0; f.body.scale.set(1 - br * .02 + f.hit * .1, 1 + br * .035 - f.hit * .14, 1); f.body.position.set(rand(-1, 1) * (f.hit * .16 + rage), Math.abs(br) * .15, Math.sin(f.lunge * Math.PI) * 1.8 - f.hit * .4); f.body.rotation.z = f.dizzy ? Math.sin(this.t * 6) * .25 : Math.sin(this.t * 1.2) * .04; f.body.rotation.x = f.rage ? -.16 : 0;
      if (f.dizzy && Math.random() < dt * 10) this.fx.burst(worldPos(f.root).add(V(Math.cos(this.t * 4) * 3, 10, Math.sin(this.t * 4) * 3)), ['#ffe14d', '#fff'], 1, { speed: .6, size: .35 });
      if (f.max && !this.catching && !f.dizzy) hud.goal(f.F.icon, `${f.F.name}   ${'❤️'.repeat(this.hearts)}${'🤍'.repeat(6 - this.hearts)}`, f.hp / f.max, '#ff5f6d');
    }
    if (this.orb) { const o = this.orb; o.vy -= 26 * dt; o.o.position.y += o.vy * dt; if (o.o.position.y < 1.2) { o.o.position.y = 1.2; o.vy = Math.abs(o.vy) > 4 ? -o.vy * .45 : 0; } o.w = Math.max(0, o.w - dt * 1.4); o.o.rotation.z = Math.sin(o.w * 14) * .5 * o.w; }
    this.pals?.forEach((m, i) => { m.body.position.y = Math.abs(Math.sin(this.t * 5 + i)) * 1.2; });
  }
}
