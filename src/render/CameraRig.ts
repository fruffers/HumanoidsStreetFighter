import * as THREE from 'three';
import { clamp, damp } from '../core/math';
import { GAME } from '../game/config';
import type { FightSimulation } from '../game/FightSimulation';

/** Closest zoom (metres of world visible vertically) – keeps the backdrop crisp. */
const MIN_VIEW = 5.4;
/** Fraction of the screen below the ground line. */
const GROUND_MARGIN = 0.1;

/**
 * Frames both fighters wherever they are, follows big jumps and shakes on
 * impact. The backdrop is fixed in the world, so zooming and panning never
 * make the fighters appear to slide over the floor.
 */
export class CameraRig {
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
  private viewH = 4.5;
  private x = 0;
  private bottom = -0.6;
  private shake = 0;
  private aspect = 16 / 9;
  /** Top of the stage picture: the camera never shows above it. */
  ceiling = Infinity;
  /** Bottom of the stage picture (metres, below the floor): the camera never shows below it. */
  floorLimit = -Infinity;
  /** Size of the stage picture (metres): the camera never shows past its edges. */
  backdropWidth = 16.5;
  backdropHeight = 9.3;

  setAspect(aspect: number): void {
    this.aspect = aspect;
  }

  addShake(amount: number): void {
    this.shake = Math.min(0.6, this.shake + amount);
  }

  update(dt: number, sim: FightSimulation, snap = false): void {
    // Frame everyone still standing (fall back to everyone present).
    const present = sim.fighters.filter((f) => !f.removed);
    const standing = present.filter((f) => f.health > 0);
    const group = standing.length ? standing : present;
    const tallest = Math.max(...group.map((f) => f.height));
    const minX = Math.min(...group.map((f) => f.x));
    const maxX = Math.max(...group.map((f) => f.x));
    // Never show past the edges of the background picture.
    const maxView = Math.min(GAME.maxCameraView, this.backdropWidth / this.aspect, this.backdropHeight);
    const minView = Math.min(MIN_VIEW, maxView);
    let targetX = (minX + maxX) / 2;
    const span = maxX - minX + tallest * 0.9 + 1.4;
    const top = Math.max(...group.map((f) => f.y + f.height)) + 0.35;
    let targetH = Math.max(span / this.aspect, tallest * 1.65 + 0.8, top / (0.9 - GROUND_MARGIN));

    const freeze = sim.superFreeze;
    if (freeze) {
      const f = sim.fighters[freeze.slot];
      targetX = f.x;
      targetH = f.height * 1.7 + 0.9;
    }
    targetH = clamp(targetH, minView, maxView);

    const k = snap ? 1000 : freeze ? 10 : targetH > this.viewH ? 7 : 3;
    this.viewH = damp(this.viewH, targetH, k, dt);
    const halfW = (this.viewH * this.aspect) / 2;
    const limit = Math.max(0, this.backdropWidth / 2 - halfW);
    // Clamp after damping too: a fast zoom-out must never reveal past the picture's edge.
    this.x = clamp(damp(this.x, clamp(targetX, -limit, limit), snap ? 1000 : 5, dt), -limit, limit);
    let targetBottom = -GROUND_MARGIN * this.viewH;
    if (top > targetBottom + this.viewH * 0.9) targetBottom = top - this.viewH * 0.9;
    this.bottom = Math.max(this.floorLimit, Math.min(damp(this.bottom, targetBottom, snap ? 1000 : 5, dt), this.ceiling - this.viewH));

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
