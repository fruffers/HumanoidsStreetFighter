import * as THREE from 'three';
import { getStage, stageImageUrl, type StageDefinition } from '../data/stages';
import type { FightSimulation } from '../game/FightSimulation';
import { CameraRig } from './CameraRig';
import { EffectsSystem } from './EffectsSystem';
import { FighterView, loadRobotTextures, type FrameTextures } from './FighterView';
import { StageView, backdropCeiling, backdropSize } from './StageView';

export interface FightAssets {
  stage: StageDefinition;
  backdrop: THREE.Texture;
  /** Pose textures by robot id. */
  textures: Map<string, FrameTextures>;
}

/** Loads/paints everything a fight needs before it starts (no pop-in). */
export async function loadFightAssets(stageId: string, robotIds: string[]): Promise<FightAssets> {
  const stage = getStage(stageId);
  const ids = [...new Set(robotIds)];
  const [backdrop, ...sets] = await Promise.all([loadBackdrop(stage), ...ids.map((id) => loadRobotTextures(id))]);
  return { stage, backdrop, textures: new Map(ids.map((id, i) => [id, sets[i]])) };
}

const backdropCache = new Map<string, Promise<THREE.Texture>>();

/** Loads (once) a stage's background picture as a texture. */
export function loadBackdrop(stage: StageDefinition): Promise<THREE.Texture> {
  let p = backdropCache.get(stage.id);
  if (!p) {
    p = new THREE.TextureLoader().loadAsync(stageImageUrl(stage)).then((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    });
    backdropCache.set(stage.id, p);
  }
  return p;
}

/** Three.js presentation of a FightSimulation. Read-only towards the simulation. */
export class FightRenderer {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private rig = new CameraRig();
  private stage: StageView;
  /** One view per simulation fighter, indexed by slot (created as fighters join). */
  private fighters: FighterView[] = [];
  private effects: EffectsSystem;
  private tint: [number, number, number];
  private outlines = true;
  private resizeObserver: ResizeObserver;
  private unsubscribers: (() => void)[] = [];
  private time = 0;
  private darkness = 0;
  private ghostTimer = 0;
  private first = true;

  constructor(private host: HTMLElement, private sim: FightSimulation, private assets: FightAssets, outlines = true) {
    this.outlines = outlines;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.setClearColor(0x1a1040);
    this.renderer.domElement.className = 'fight-canvas';
    host.appendChild(this.renderer.domElement);
    if (import.meta.env.DEV) (window as unknown as { __renderer?: THREE.WebGLRenderer }).__renderer = this.renderer;

    this.stage = new StageView(this.scene, assets.stage, assets.backdrop);
    this.rig.ceiling = backdropCeiling(assets.stage);
    const size = backdropSize(assets.stage, assets.backdrop);
    this.rig.backdropWidth = size.width;
    this.rig.backdropHeight = size.height;
    this.rig.floorLimit = -(1 - assets.stage.groundY) * size.height;
    this.tint = assets.stage.fighterTint;
    for (const f of sim.fighters) this.addView(f.slot);
    this.effects = new EffectsSystem(this.scene);
    this.effects.warmUp();
    // Upload every pose and the backdrop to the GPU up front (no mid-fight hitches).
    for (const set of assets.textures.values()) for (const t of Object.values(set)) this.renderer.initTexture(t);
    this.renderer.initTexture(assets.backdrop);
    // Compile every shader now (incl. hidden pooled effects and guard shields) so the first hit never stalls.
    const hidden: THREE.Object3D[] = [];
    this.scene.traverse((o) => {
      if (!o.visible) {
        hidden.push(o);
        o.visible = true;
      }
    });
    this.renderer.compile(this.scene, this.rig.camera);
    for (const o of hidden) o.visible = false;
    this.bindEvents();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(host);
    this.resize();
  }

  /** Creates the view for a fighter (at start, or when a wave enemy joins). */
  private addView(slot: number) {
    const f = this.sim.fighters[slot];
    const texturesFor = (robotId: string) => {
      const textures = this.assets.textures.get(robotId);
      if (!textures) throw new Error(`Textures for ${robotId} were not preloaded`);
      return textures;
    };
    // Mirror matches: copies of the same robot on the player side get a tint shift.
    const twin = f.label === 'DUCK' ? 0 : this.fighters.filter((v) => v.fighter.robot.id === f.robot.id && v.fighter.label !== 'DUCK').length;
    const view = new FighterView(f, texturesFor, this.tint, twin, this.outlines);
    this.fighters[slot] = view;
    this.scene.add(view.shadow, view.mesh, view.shield, view.daze);
  }

  private removeView(slot: number) {
    const view = this.fighters[slot];
    if (!view) return;
    this.scene.remove(view.shadow, view.mesh, view.shield, view.daze);
    view.dispose();
    delete this.fighters[slot];
  }

  private bindEvents() {
    const ev = this.sim.events;
    const fx = this.effects;
    const color = (slot: number) => this.sim.fighters[slot].colors.main;
    this.unsubscribers.push(
      ev.on('fighterAdded', ({ slot }) => this.addView(slot)),
      ev.on('fighterRemoved', ({ slot }) => {
        const f = this.sim.fighters[slot];
        fx.dust(f.x, 0, 0, 4);
        this.removeView(slot);
      }),
      ev.on('hit', (h) => {
        if (h.blocked) fx.blockSpark(h.x, h.y);
        else fx.hitSpark(h.x, h.y, h.heavy, color(h.attacker));
      }),
      ev.on('counter', (c) => {
        fx.hitSpark(c.x, c.y, true, color(c.slot));
        fx.koBurst(c.x, c.y);
      }),
      ev.on('heartbreak', (h) => fx.hitSpark(h.x, h.y, true, '#7dd3fc')),
      ev.on('pop', (p) => {
        fx.hitSpark(p.x, p.y, true, '#ffffff');
        fx.blockSpark(p.x, p.y);
      }),
      ev.on('guardBreak', (g) => {
        // The shield shatters into sparks.
        for (let i = 0; i < 3; i++) fx.blockSpark(g.x + (Math.random() - 0.5) * 0.4, g.y + (Math.random() - 0.5) * 0.6);
        fx.koBurst(g.x, g.y);
      }),
      ev.on('jump', (j) => fx.jumpBurst(j.x, j.y, j.double, color(j.slot))),
      ev.on('land', (l) => fx.dust(l.x, 0, 0, l.hard ? 5 : 2)),
      ev.on('dust', (d) => fx.dust(d.x, d.y, d.dir, 3)),
      ev.on('superStart', ({ slot }) => {
        const f = this.sim.fighters[slot];
        fx.superAura(f.x, f.y, f.height, f.robot.accent);
      }),
      ev.on('shockwave', (s) => fx.shockwaveBlast(s.x, '#ffffff')),
      ev.on('clash', (c) => fx.hitSpark(c.x, c.y, true, '#ffffff')),
      ev.on('shake', (s) => this.rig.addShake(s.amount)),
      ev.on('ko', ({ loser }) => {
        const f = this.sim.fighters[loser];
        fx.koBurst(f.x, f.y + f.height * 0.6);
      }),
    );
  }

  private resize() {
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(w, h, false);
    this.rig.setAspect(w / h);
  }

  /** Called every animation frame after the simulation stepped. */
  frame(dt: number): void {
    this.time += dt;
    const sim = this.sim;
    this.rig.update(dt, sim, this.first);
    this.first = false;
    const cam = this.rig.camera;
    this.darkness += ((sim.superFreeze ? 1 : 0) - this.darkness) * Math.min(1, dt * 10);
    this.stage.update(cam, this.darkness);

    for (const f of sim.fighters) {
      if (f.removed) continue;
      // Attackers in front, the downed and the giant boss behind.
      const order = f.isGiant ? 18 : f.health <= 0 ? 19 : f.isAttacking ? 21 : f.slot === 0 ? 20.5 : 20;
      this.fighters[f.slot]?.update(dt, this.time, order);
    }

    // Afterimages while sprinting or rushing.
    this.ghostTimer -= dt;
    if (this.ghostTimer <= 0) {
      this.ghostTimer = 0.045;
      for (const f of sim.fighters) {
        const view = this.fighters[f.slot];
        if (f.removed || !view) continue;
        const rushing = f.state === 'super' && f.vx !== 0;
        if (f.state === 'sprint' || rushing) this.effects.ghost(view.currentTexture, view.mesh, rushing ? f.robot.accent : f.colors.main);
      }
    }
    if (sim.superFreeze && Math.random() < 0.5) {
      const w = cam.right - cam.left;
      const h = cam.top - cam.bottom;
      this.effects.speedLines(cam.position.x, cam.position.y, w, h, sim.fighters[sim.superFreeze.slot].facing);
    }
    this.effects.syncHazards(sim.hazards, dt);
    this.effects.update(sim.superFreeze ? dt * 0.5 : dt);
    this.renderer.render(this.scene, cam);
  }

  /** Turns the player-coloured outlines on or off (also for fighters that join later). */
  setOutlines(on: boolean): void {
    this.outlines = on;
    for (const v of this.fighters) v?.setOutline(on);
  }

  /** World position -> CSS pixels inside the host element. */
  project(x: number, y: number): { x: number; y: number } {
    const v = new THREE.Vector3(x, y, 0).project(this.rig.camera);
    return { x: ((v.x + 1) / 2) * this.host.clientWidth, y: ((1 - v.y) / 2) * this.host.clientHeight };
  }

  dispose(): void {
    this.unsubscribers.forEach((u) => u());
    this.resizeObserver.disconnect();
    this.effects.dispose();
    this.stage.dispose();
    this.fighters.forEach((f) => f?.dispose());
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
