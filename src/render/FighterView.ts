import * as THREE from 'three';
import { FRAME_NAMES, type FrameName } from '../core/types';
import { getSpriteSet, type RobotSpriteSet } from '../data/spriteMeta';
import type { Fighter } from '../game/Fighter';
import { fxTexture } from './FxTextures';

export type FrameTextures = Record<FrameName, THREE.Texture>;

/** Outline thickness in metres (about what 3 art pixels are on a full-size robot). */
const OUTLINE_WORLD = 0.02;
/** Seconds per shuffling step while crouch-walking. */
const CROUCH_STEP = 0.22;

const loader = new THREE.TextureLoader();
const textureCache = new Map<string, Promise<FrameTextures>>();

/** Loads (once) every pose image for a robot as GPU textures. */
export function loadRobotTextures(robotId: string): Promise<FrameTextures> {
  const set = getSpriteSet(robotId);
  // Keyed by art folder: the giant boss shares the Microduck's pictures.
  const key = set.robot.folder;
  let p = textureCache.get(key);
  if (!p) {
    p = Promise.all(FRAME_NAMES.map((f) => loader.loadAsync(set.frames[f].url).then(async (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      // Decode off the main thread now, so the first punch never hitches.
      await (t.image as HTMLImageElement).decode?.().catch(() => undefined);
      return [f, t] as const;
    }))).then((entries) => Object.fromEntries(entries) as FrameTextures);
    textureCache.set(key, p);
  }
  return p;
}

const VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAG = /* glsl */ `
uniform sampler2D map;
uniform vec3 tint;
uniform float flash;
uniform vec3 outlineColor;
uniform float outlineAlpha;
uniform vec2 texel;
uniform float opacity;
varying vec2 vUv;
void main() {
  vec4 c = texture2D(map, vUv);
  float n = 0.0;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.785398;
    n = max(n, texture2D(map, vUv + vec2(cos(a), sin(a)) * texel * 3.0).a);
  }
  float edge = clamp(n - c.a, 0.0, 1.0) * outlineAlpha;
  vec3 col = mix(c.rgb * tint, vec3(1.0, 1.0, 1.0), flash);
  vec3 rgb = mix(outlineColor, col, c.a);
  float alpha = max(c.a, edge) * opacity;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(rgb, alpha);
}`;

/**
 * Draws one fighter: picks the pose for the current state, flips it to face
 * the opponent, keeps the feet planted and adds a player-coloured outline.
 */
export class FighterView {
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  readonly shadow: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  /** Hexagonal energy shield shown while guarding. */
  readonly shield: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  /** Sad blue hearts circling the head while EMOTIONALLY DAMAGED (dazed). */
  readonly daze = new THREE.Group();
  private sprites: RobotSpriteSet;
  private textures: FrameTextures;
  /** Robot whose pictures are showing (changes when the fighter transforms). */
  private lookId: string;
  private lastFrame: FrameName | null = null;
  private shieldColor: THREE.Color;
  /** A nearly broken shield glows hot orange-red. */
  private static readonly WORN = new THREE.Color('#ff5a36');
  private squash = 0;

  /**
   * @param texturesFor the preloaded pose textures of a robot (or form).
   * @param twin 0 for the first fighter using this robot, 1+ for copies (mirror
   *   matches) – copies get a slightly shifted tint so they can be told apart.
   */
  constructor(readonly fighter: Fighter, private texturesFor: (robotId: string) => FrameTextures, tint: [number, number, number], twin = 0, outlines = true) {
    this.lookId = fighter.look.id;
    this.sprites = getSpriteSet(this.lookId);
    this.textures = texturesFor(this.lookId);
    const color = fighter.colors.rgb;
    this.shieldColor = new THREE.Color(...color);
    const shifts: [number, number, number][] = [[1, 1, 1], [0.86, 1, 1.18], [1.15, 0.95, 0.85], [0.9, 1.15, 0.9]];
    const k = shifts[twin % shifts.length];
    const t = [tint[0] * k[0], tint[1] * k[1], tint[2] * k[2]];
    const material = new THREE.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        map: { value: this.textures.idle1 },
        tint: { value: new THREE.Vector3(...t) },
        flash: { value: 0 },
        outlineColor: { value: new THREE.Vector3(...color) },
        outlineAlpha: { value: outlines ? 0.95 : 0 },
        texel: { value: new THREE.Vector2(1 / 320, 1 / 320) },
        opacity: { value: 1 },
      },
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
    this.mesh.renderOrder = 20;
    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: fxTexture('shadow'), transparent: true, depthTest: false, depthWrite: false }),
    );
    this.shadow.renderOrder = 12;
    this.shield = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      // Normal (not additive) blending, so the colour – cyan when fresh, orange when worn – shows on any background.
      new THREE.MeshBasicMaterial({ map: fxTexture('shield'), color: new THREE.Color(...color), transparent: true, depthTest: false, depthWrite: false }),
    );
    this.shield.renderOrder = 22;
    this.shield.visible = false;
    const heartMat = new THREE.MeshBasicMaterial({ map: fxTexture('heart'), color: '#7dd3fc', transparent: true, depthTest: false, depthWrite: false });
    for (let i = 0; i < 3; i++) {
      const heart = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), heartMat);
      heart.renderOrder = 23;
      this.daze.add(heart);
    }
    this.daze.visible = false;
  }

  /** Shows or hides the player-coloured outline. */
  setOutline(on: boolean): void {
    this.mesh.material.uniforms.outlineAlpha.value = on ? 0.95 : 0;
  }

  /** Current pose texture + transform (used for afterimages). */
  get currentTexture(): THREE.Texture {
    return this.mesh.material.uniforms.map.value;
  }

  update(dt: number, time: number, order: number): FrameName {
    const f = this.fighter;
    const visible = !f.removed;
    this.mesh.visible = this.shadow.visible = visible;
    if (!visible) {
      this.shield.visible = false;
      return this.lastFrame ?? 'idle1';
    }
    // Transformed (e.g. the GD01 dropping onto all fours): switch to the new form's pictures.
    if (f.look.id !== this.lookId) {
      this.lookId = f.look.id;
      this.sprites = getSpriteSet(this.lookId);
      this.textures = this.texturesFor(this.lookId);
      this.lastFrame = null;
    }
    const frame = f.currentFrame(time);
    const geo = this.sprites.frames[frame];
    const u = this.mesh.material.uniforms;
    if (frame !== this.lastFrame) {
      u.map.value = this.textures[frame];
      // The outline is a fixed thickness in the world, not in image pixels – otherwise
      // high-resolution art shown small (the Microduck) gets an invisibly thin outline.
      u.texel.value.set(Math.max(1 / geo.pixelsW, OUTLINE_WORLD / 3 / geo.width), Math.max(1 / geo.pixelsH, OUTLINE_WORLD / 3 / geo.height));
      if (frame === 'land' && this.lastFrame && this.lastFrame.startsWith('jump')) this.squash = 1;
      this.lastFrame = frame;
    }
    this.squash = Math.max(0, this.squash - dt * 6);
    u.flash.value = Math.min(1, f.flash * 0.85);
    // Flickers while untouchable (getting up, or the dodge at the start of a sprint).
    const untouchable = (f.invulnerable > 0 && f.state !== 'super') || f.isDodging;
    u.opacity.value = untouchable && Math.floor(time * 20) % 2 === 0 ? 0.55 : 1;

    const ppm = this.sprites.pixelsPerMeter;
    const flip = f.facing * (geo.facesLeft ? -1 : 1);
    // Crouch-walking has a single crouched pose, so it shuffles: a little hop and waddle per step.
    const shuffling = f.state === 'crouch' && Math.abs(f.vx) > 0.05;
    const step = shuffling ? Math.abs(Math.sin((f.stateTime * Math.PI) / CROUCH_STEP)) : 0;
    const sx = 1 + this.squash * 0.08 - step * 0.035;
    const sy = 1 - this.squash * 0.08 + step * 0.035;
    const w = geo.width * sx;
    const h = geo.height * sy;
    const shake = f.flash > 0.4 ? (Math.random() - 0.5) * 0.04 : 0;
    const cx = f.x + flip * ((geo.pixelsW / 2 - geo.anchorX) / ppm) * sx + shake;
    const cy = f.y + ((geo.anchorBottom - geo.pixelsH / 2) / ppm) * sy + step * 0.025 * geo.height;
    this.mesh.position.set(cx, cy, 0);
    this.mesh.scale.set(w * flip, h, 1);
    this.mesh.renderOrder = order;

    // Guard shield in front of the fighter.
    this.shield.visible = f.isGuarding;
    if (f.isGuarding) {
      // The shield wears down as it takes hits: it shrinks a little and turns from the
      // player's colour to orange-red.
      const strength = f.shieldFraction;
      const size = Math.max(0.55, f.height * 0.8) * (0.85 + 0.15 * strength);
      const pulse = 1 + Math.sin(time * 14) * 0.04 + (f.state === 'block' ? 0.12 : 0);
      // About to break: a warning blink between orange and white that shows on any stage.
      const warningBlink = strength < 0.35 && Math.floor(time * 8) % 2 === 0;
      if (warningBlink) this.shield.material.color.setRGB(1, 1, 1);
      else this.shield.material.color.copy(this.shieldColor).lerp(FighterView.WORN, 1 - strength);
      this.shield.position.set(f.x + f.facing * f.stats.hurtWidth * 0.6, f.y + f.height * 0.5, 0);
      this.shield.scale.set(size * 0.6 * pulse, size * pulse, 1);
      this.shield.material.opacity = f.state === 'block' || strength < 0.35 ? 1 : 0.85;
    }

    // EMOTIONALLY DAMAGED: little blue hearts orbit the robot's head.
    this.daze.visible = f.state === 'dazed';
    if (this.daze.visible) {
      const r = Math.max(0.18, f.stats.hurtWidth * 0.6);
      const size = Math.max(0.14, f.height * 0.11);
      this.daze.position.set(f.x, f.y + f.height * 0.9 + size, 0);
      this.daze.children.forEach((h, i) => {
        const a = time * 4 + (i * Math.PI * 2) / 3;
        h.position.set(Math.cos(a) * r, Math.sin(a) * r * 0.25, 0);
        const s = size * (0.85 + 0.15 * Math.sin(a));
        h.scale.set(s, s, 1);
      });
    }

    const lift = Math.min(1, f.y / 2.5);
    const sw = f.stats.hurtWidth * 2.2 * (1 - lift * 0.5);
    this.shadow.position.set(f.x, 0.0, 0);
    this.shadow.scale.set(sw, sw * 0.28, 1);
    this.shadow.material.opacity = 1 - lift * 0.6;
    return frame;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.shadow.geometry.dispose();
    this.shadow.material.dispose();
    this.shield.geometry.dispose();
    this.shield.material.dispose();
    this.daze.children.forEach((h) => (h as THREE.Mesh).geometry.dispose());
    ((this.daze.children[0] as THREE.Mesh).material as THREE.Material).dispose();
  }
}
