import * as THREE from 'three';
import { randRange } from '../core/math';
import type { Hazard } from '../game/Hazard';
import { Projectile, RoastBubble } from '../game/Hazard';
import { fxTexture, FX_TEXTURE_NAMES, speechBubbleTexture, type FxTextureName } from './FxTextures';

export interface ParticleSpec {
  tex: FxTextureName | THREE.Texture;
  x: number;
  y: number;
  vx?: number;
  vy?: number;
  gravity?: number;
  life: number;
  size: number;
  endSize?: number;
  /** Non-uniform x stretch (e.g. speed lines). */
  aspect?: number;
  spin?: number;
  rotation?: number;
  color?: THREE.ColorRepresentation;
  additive?: boolean;
  opacity?: number;
  order?: number;
  flipX?: boolean;
}

interface Particle extends Required<Omit<ParticleSpec, 'tex' | 'color' | 'flipX'>> {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  age: number;
  flip: number;
}

const POOL_SIZE = 260;

/** Pooled sprite particles for sparks, dust, bolts, auras, projectiles and afterimages. */
export class EffectsSystem {
  private pool: Particle[] = [];
  private active: Particle[] = [];
  private geometry = new THREE.PlaneGeometry(1, 1);
  private hazardMeshes = new Map<Hazard, THREE.Group>();

  constructor(private scene: THREE.Scene) {
    for (let i = 0; i < POOL_SIZE; i++) {
      const mesh = new THREE.Mesh(this.geometry, new THREE.MeshBasicMaterial({ map: fxTexture('spark'), transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide }));
      mesh.visible = false;
      scene.add(mesh);
      this.pool.push({ mesh, age: 0, flip: 1 } as Particle);
    }
  }

  spawn(spec: ParticleSpec): void {
    const p = this.pool.pop() ?? this.active.shift();
    if (!p) return;
    const m = p.mesh.material;
    m.map = typeof spec.tex === 'string' ? fxTexture(spec.tex) : spec.tex;
    m.color.set(spec.color ?? 0xffffff);
    m.blending = spec.additive ? THREE.AdditiveBlending : THREE.NormalBlending;
    Object.assign(p, {
      x: spec.x, y: spec.y, vx: spec.vx ?? 0, vy: spec.vy ?? 0, gravity: spec.gravity ?? 0,
      life: spec.life, size: spec.size, endSize: spec.endSize ?? spec.size, aspect: spec.aspect ?? 1,
      spin: spec.spin ?? 0, rotation: spec.rotation ?? 0, additive: !!spec.additive, opacity: spec.opacity ?? 1,
      order: spec.order ?? 30, age: 0, flip: spec.flipX ? -1 : 1,
    });
    p.mesh.renderOrder = p.order;
    p.mesh.visible = true;
    this.active.push(p);
  }

  /** Spawn one of every effect off-screen so textures/shaders are ready before the first hit. */
  warmUp(): void {
    for (const tex of FX_TEXTURE_NAMES) {
      this.spawn({ tex, x: 0, y: 1, life: 0.05, size: 0.01, opacity: 0.01 });
      this.spawn({ tex, x: 0, y: 1, life: 0.05, size: 0.01, opacity: 0.01, additive: true });
    }
  }

  // --- Named effects -----------------------------------------------------------

  hitSpark(x: number, y: number, heavy: boolean, color: string): void {
    this.spawn({ tex: 'spark', x, y, life: heavy ? 0.28 : 0.2, size: heavy ? 0.5 : 0.32, endSize: heavy ? 1.1 : 0.7, rotation: Math.random() * 6, order: 32 });
    this.spawn({ tex: 'ring', x, y, life: 0.25, size: 0.2, endSize: heavy ? 1.4 : 0.9, color, additive: true, order: 31 });
    const debris: FxTextureName[] = ['bolt', 'screw', 'gear', 'star'];
    const n = heavy ? 9 : 5;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = randRange(2, heavy ? 6 : 4);
      this.spawn({
        tex: debris[i % debris.length], x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp + 2, gravity: 12,
        life: randRange(0.4, 0.7), size: randRange(0.08, 0.14), spin: randRange(-12, 12), order: 33,
        color: i % 4 === 3 ? '#ffe14d' : '#ffffff',
      });
    }
  }

  blockSpark(x: number, y: number): void {
    this.spawn({ tex: 'shield', x, y, life: 0.22, size: 0.6, endSize: 0.85, color: '#bde8ff', order: 32, opacity: 0.9 });
    for (let i = 0; i < 4; i++) this.spawn({ tex: 'star', x, y, vx: randRange(-2, 2), vy: randRange(1, 3), gravity: 8, life: 0.35, size: 0.08, spin: 8, color: '#bde8ff', order: 33 });
  }

  dust(x: number, y: number, dir: number, count = 3): void {
    for (let i = 0; i < count; i++) {
      this.spawn({ tex: 'puff', x: x + randRange(-0.1, 0.1), y: y + 0.08, vx: dir * randRange(0.4, 1.4), vy: randRange(0.2, 0.6), life: randRange(0.35, 0.55), size: randRange(0.18, 0.3), endSize: 0.5, opacity: 0.75, color: '#f3ecff', order: 15 });
    }
  }

  jumpBurst(x: number, y: number, double: boolean, color: string): void {
    if (double) {
      this.spawn({ tex: 'ring', x, y, life: 0.3, size: 0.2, endSize: 0.9, color, additive: true, order: 18 });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        this.spawn({ tex: 'star', x, y, vx: Math.cos(a) * 2, vy: Math.sin(a) * 2, life: 0.4, size: 0.1, endSize: 0.02, color, order: 18 });
      }
    } else {
      this.dust(x, y, -1, 2);
      this.dust(x, y, 1, 2);
    }
  }

  superAura(x: number, y: number, height: number, color: string): void {
    this.spawn({ tex: 'rays', x, y: y + height * 0.55, life: 0.8, size: height * 1.2, endSize: height * 2.4, spin: 1.5, color, additive: true, order: 11, opacity: 0.9 });
    this.spawn({ tex: 'orb', x, y: y + height * 0.5, life: 0.8, size: height * 1.1, endSize: height * 1.6, color, additive: true, order: 11 });
    for (let i = 0; i < 14; i++) {
      this.spawn({ tex: 'star', x: x + randRange(-0.6, 0.6), y: y + randRange(0, height), vy: randRange(0.8, 2.2), life: randRange(0.5, 0.9), size: randRange(0.06, 0.12), color: i % 2 ? '#ffffff' : color, spin: 4, order: 22 });
    }
  }

  speedLines(camX: number, camY: number, viewW: number, viewH: number, dir: number): void {
    for (let i = 0; i < 3; i++) {
      this.spawn({ tex: 'speedline', x: camX + randRange(-viewW / 2, viewW / 2), y: camY + randRange(-viewH / 2, viewH / 2), vx: -dir * 18, life: 0.25, size: 1.6, aspect: 1, opacity: 0.6, order: 35 });
    }
  }

  shockwaveBlast(x: number, color: string): void {
    this.spawn({ tex: 'ring', x, y: 0.05, life: 0.5, size: 0.4, endSize: 3.2, color, additive: true, order: 14 });
    this.dust(x - 0.3, 0, -1, 5);
    this.dust(x + 0.3, 0, 1, 5);
  }

  ghost(texture: THREE.Texture, mesh: THREE.Object3D, color: string): void {
    this.spawn({
      tex: texture, x: mesh.position.x, y: mesh.position.y, life: 0.22, size: Math.abs(mesh.scale.y), aspect: Math.abs(mesh.scale.x / mesh.scale.y),
      color, opacity: 0.55, order: 19, flipX: mesh.scale.x < 0, additive: true,
    });
  }

  koBurst(x: number, y: number): void {
    for (let i = 0; i < 3; i++) this.spawn({ tex: 'ring', x, y, life: 0.6 + i * 0.15, size: 0.3, endSize: 3 + i, color: ['#ff4fa3', '#22d3ee', '#ffe14d'][i], additive: true, order: 34 });
    this.hitSpark(x, y, true, '#ffffff');
  }

  // --- Hazards (projectiles & shockwaves) ------------------------------------------

  syncHazards(hazards: readonly Hazard[], dt: number): void {
    for (const h of hazards) {
      let g = this.hazardMeshes.get(h);
      if (!g) {
        g = this.createHazardMesh(h);
        this.hazardMeshes.set(h, g);
        this.scene.add(g);
      }
      g.position.set(h.x, h.kind === 'shockwave' ? 0 : h.y, 0);
      const inner = g.children[1];
      if (inner && h.kind === 'projectile') inner.rotation.z -= dt * 8 * h.dir;
      if (h instanceof RoastBubble) g.rotation.z = Math.sin(h.age * 9) * 0.06;
      if (h.kind === 'projectile' && Math.random() < 0.6) {
        const color = (h as Projectile | RoastBubble).color;
        this.spawn({ tex: 'orb', x: h.x - h.dir * 0.2, y: h.y + randRange(-0.08, 0.08), vx: -h.dir * 1.5, life: 0.25, size: 0.35, endSize: 0.05, color, additive: true, order: 26 });
      }
      if (h.kind === 'shockwave') {
        const s = 1 + Math.sin(h.age * 30) * 0.08;
        g.scale.set(h.dir * s, s, 1);
        if (Math.random() < 0.5) this.dust(h.x, 0, -h.dir, 1);
      }
    }
    for (const [h, g] of this.hazardMeshes) {
      if (!hazards.includes(h)) {
        this.scene.remove(g);
        g.traverse((o) => {
          if (o instanceof THREE.Mesh) o.material.dispose();
        });
        this.hazardMeshes.delete(h);
        this.spawn({ tex: 'spark', x: h.x, y: h.kind === 'shockwave' ? 0.3 : h.y, life: 0.25, size: 0.4, endSize: 0.9, order: 32 });
      }
    }
  }

  private createHazardMesh(h: Hazard): THREE.Group {
    const g = new THREE.Group();
    const mat = (tex: FxTextureName, color: THREE.ColorRepresentation, additive = false) =>
      new THREE.MeshBasicMaterial({ map: fxTexture(tex), color, transparent: true, depthTest: false, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide });
    if (h instanceof RoastBubble) {
      // A speech bubble with the roast written in it (sized to the bubble, never mirrored).
      const bubble = new THREE.Mesh(this.geometry, new THREE.MeshBasicMaterial({ map: speechBubbleTexture(h.text, h.dir === 1, h.color), transparent: true, depthTest: false, depthWrite: false }));
      bubble.scale.set(h.width, h.width / 2, 1);
      bubble.renderOrder = 29;
      g.add(bubble);
      return g;
    }
    if (h instanceof Projectile) {
      const glow = new THREE.Mesh(this.geometry, mat('orb', h.color, true));
      glow.scale.setScalar(1.3);
      glow.renderOrder = 27;
      const look = h.look === 'heart' ? 'heart' : h.look === 'ball' ? 'ball' : h.look === 'star' ? 'starShot' : 'orb';
      const core = new THREE.Mesh(this.geometry, mat(look, look === 'orb' ? '#ffffff' : '#ffffff'));
      core.scale.setScalar(look === 'orb' ? 0.55 : 0.6);
      core.renderOrder = 28;
      g.add(glow, core);
    } else {
      const wave = new THREE.Mesh(this.geometry, mat('wave', (h as { color?: string }).color ?? '#ffffff', true));
      wave.scale.set(0.9, 0.7, 1);
      wave.position.y = 0.3;
      wave.renderOrder = 27;
      const core = new THREE.Mesh(this.geometry, mat('wave', '#ffffff', true));
      core.scale.set(0.55, 0.45, 1);
      core.position.y = 0.2;
      core.renderOrder = 28;
      g.add(wave, core);
    }
    return g;
  }

  update(dt: number): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const p = this.active[i];
      p.age += dt;
      const t = p.age / p.life;
      if (t >= 1) {
        p.mesh.visible = false;
        this.active.splice(i, 1);
        this.pool.push(p);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.spin * dt;
      const size = p.size + (p.endSize - p.size) * t;
      p.mesh.position.set(p.x, p.y, 0);
      p.mesh.scale.set(size * p.aspect * p.flip, size, 1);
      p.mesh.rotation.z = p.rotation;
      p.mesh.material.opacity = p.opacity * (t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3);
    }
  }

  dispose(): void {
    for (const p of [...this.pool, ...this.active]) {
      this.scene.remove(p.mesh);
      p.mesh.material.dispose();
    }
    for (const g of this.hazardMeshes.values()) this.scene.remove(g);
    this.geometry.dispose();
  }
}
