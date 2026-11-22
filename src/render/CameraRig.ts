import * as THREE from 'three';
import { clamp, damp } from '../core/math';
import type { FightSimulation } from '../game/FightSimulation';
import { GAME } from '../game/config';

const MIN_VIEW = 2.5;
const MAX_VIEW = 5.6;
/** Extra zoom-out allowed while someone is high in the air (moon jumps). */
const JUMP_VIEW = 7.4;
/** Fraction of the screen below the ground line. */
const GROUND_MARGIN = 0.14;

/** Frames both fighters, zooms with distance, follows big jumps and shakes on impact. */
export class CameraRig {
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
  private viewH = 4;
  private x = 0;
  private bottom = -0.5;
  private shake = 0;
  private aspect = 16 / 9;

  /** -1..1: camera position across the stage (for background parallax). */
  get panX(): number {
    return clamp(this.x / GAME.stageHalfWidth, -1, 1);
  }

  /** 0..1: 1 when zoomed fully in. */
  get zoom(): number {
    return clamp((MAX_VIEW - this.viewH) / (MAX_VIEW - MIN_VIEW), 0, 1);
  }

  /** 0..1: how far the camera has risen to follow a jump. */
  get lift(): number {
    return clamp((this.bottom + GROUND_MARGIN * this.viewH) / this.viewH, 0, 1);
  }

  setAspect(aspect: number): void {
    this.aspect = aspect;
  }

  addShake(amount: number): void {
    this.shake = Math.min(0.6, this.shake + amount);
  }

  update(dt: number, sim: FightSimulation, snap = false): void {
    const [a, b] = sim.fighters;
    const tallest = Math.max(a.height, b.height);
    let targetX = (a.x + b.x) / 2;
    const span = Math.abs(a.x - b.x) + tallest * 0.9 + 1.6;
    const top = Math.max(a.y + a.height, b.y + b.height) + 0.35;
    // Zoom out to keep jumpers in view (pan only once fully zoomed out).
    let targetH = clamp(Math.max(span / this.aspect, tallest * 1.65 + 0.8), MIN_VIEW, MAX_VIEW);
    targetH = Math.max(targetH, Math.min(JUMP_VIEW, top / (0.9 - GROUND_MARGIN)));

    const freeze = sim.superFreeze;
    if (freeze) {
      const f = sim.fighters[freeze.slot];
      targetX = f.x;
      targetH = clamp(f.height * 1.7 + 0.9, MIN_VIEW * 0.8, MAX_VIEW);
    }

    // Zoom out quickly (keep jumpers and the ground in view), settle back in gently.
    const k = snap ? 1000 : freeze ? 14 : targetH > this.viewH ? 9 : 4;
    this.viewH = damp(this.viewH, targetH, k, dt);
    const halfW = (this.viewH * this.aspect) / 2;
    const limit = Math.max(0, GAME.stageHalfWidth + 1.2 - halfW);
    this.x = damp(this.x, clamp(targetX, -limit, limit), k, dt);
    let targetBottom = -GROUND_MARGIN * this.viewH;
    if (top > targetBottom + this.viewH * 0.9) targetBottom = top - this.viewH * 0.9;
    this.bottom = damp(this.bottom, targetBottom, snap ? 1000 : 5, dt);

    this.shake = Math.max(0, this.shake - dt * 1.6);
    const sx = (Math.random() - 0.5) * this.shake * 0.5;
    const sy = (Math.random() - 0.5) * this.shake * 0.5;

    const cam = this.camera;
    cam.left = -halfW;
    cam.right = halfW;
    cam.top = this.viewH / 2;
    cam.bottom = -this.viewH / 2;
    cam.position.set(this.x + sx, this.bottom + this.viewH / 2 + sy, 5);
    cam.updateProjectionMatrix();
  }
}
