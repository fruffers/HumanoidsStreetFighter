import * as THREE from 'three';
import { PLAYER_COLORS } from '../core/types';
import { getStage, stageImageUrl, type StageDefinition } from '../data/stages';
import type { FightSimulation } from '../game/FightSimulation';
import { CameraRig } from './CameraRig';
import { EffectsSystem } from './EffectsSystem';
import { FighterView, loadRobotTextures, type FrameTextures } from './FighterView';
import { StageView } from './StageView';

export interface FightAssets {
  stage: StageDefinition;
  backdrop: THREE.Texture;
  textures: [FrameTextures, FrameTextures];
}

/** Loads/paints everything a fight needs before it starts (no pop-in). */
export async function loadFightAssets(stageId: string, robots: [string, string]): Promise<FightAssets> {
  const stage = getStage(stageId);
  const [t0, t1, backdrop] = await Promise.all([loadRobotTextures(robots[0]), loadRobotTextures(robots[1]), loadBackdrop(stage)]);
  return { stage, backdrop, textures: [t0, t1] };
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
  private fighters: [FighterView, FighterView];
  private effects: EffectsSystem;
  private resizeObserver: ResizeObserver;
  private unsubscribers: (() => void)[] = [];
  private time = 0;
  private darkness = 0;
  private ghostTimer = 0;
  private first = true;

  constructor(private host: HTMLElement, private sim: FightSimulation, assets: FightAssets) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.className = 'fight-canvas';
    host.appendChild(this.renderer.domElement);
    if (import.meta.env.DEV) (window as unknown as { __renderer?: THREE.WebGLRenderer }).__renderer = this.renderer;

    this.stage = new StageView(this.scene, assets.stage, assets.backdrop);
    const tint = assets.stage.fighterTint;
    const mirror = sim.fighters[0].robot.id === sim.fighters[1].robot.id;
    this.fighters = [
      new FighterView(sim.fighters[0], assets.textures[0], tint, mirror),
      new FighterView(sim.fighters[1], assets.textures[1], tint, mirror),
    ];
    for (const v of this.fighters) this.scene.add(v.shadow, v.mesh, v.shield);
    this.effects = new EffectsSystem(this.scene);
    this.effects.warmUp();
    // Upload every pose and the backdrop to the GPU up front (no mid-fight hitches).
    for (const set of assets.textures) for (const t of Object.values(set)) this.renderer.initTexture(t);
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

  private bindEvents() {
    const ev = this.sim.events;
    const fx = this.effects;
    const color = (slot: 0 | 1) => PLAYER_COLORS[slot].main;
    this.unsubscribers.push(
      ev.on('hit', (h) => {
        if (h.blocked) fx.blockSpark(h.x, h.y);
        else fx.hitSpark(h.x, h.y, h.heavy, color(h.attacker));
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
    this.stage.update(cam, this.darkness, this.rig.panX, this.rig.zoom, this.rig.lift);

    const [a, b] = sim.fighters;
    const aFront = a.isAttacking || (!b.isAttacking && a.slot === 0);
    this.fighters[0].update(dt, this.time, aFront);
    this.fighters[1].update(dt, this.time, !aFront);

    // Afterimages while sprinting or rushing.
    this.ghostTimer -= dt;
    if (this.ghostTimer <= 0) {
      this.ghostTimer = 0.045;
      sim.fighters.forEach((f, i) => {
        const rushing = f.state === 'super' && f.vx !== 0;
        if (f.state === 'sprint' || rushing) this.effects.ghost(this.fighters[i].currentTexture, this.fighters[i].mesh, rushing ? f.robot.accent : PLAYER_COLORS[f.slot].main);
      });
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
    this.fighters.forEach((f) => f.dispose());
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
