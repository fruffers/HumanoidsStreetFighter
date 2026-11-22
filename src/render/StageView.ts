import * as THREE from 'three';
import { clamp } from '../core/math';
import type { StageDefinition } from '../data/stages';

/** Extra zoom applied on top of "cover" so there is room to pan. */
const PAN_MARGIN = 1.14;

/**
 * Draws a stage's background illustration behind the fighters. The image is
 * cover-fitted to the screen and gently pans/zooms with the camera for a
 * parallax feel, so it always fills the view whatever the window shape.
 */
export class StageView {
  private backdrop: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  readonly darken: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private imageAspect: number;

  constructor(scene: THREE.Scene, private stage: StageDefinition, private texture: THREE.Texture) {
    const img = texture.image as { width: number; height: number };
    this.imageAspect = img.width / img.height;
    const b = stage.backdropBrightness;
    this.backdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: texture, color: new THREE.Color(b, b, b), depthTest: false, depthWrite: false }),
    );
    this.backdrop.renderOrder = 0;
    scene.add(this.backdrop);

    // Full-screen tint used to dim the stage during supers.
    this.darken = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ color: 0x1a1040, transparent: true, opacity: 0, depthTest: false, depthWrite: false }),
    );
    this.darken.renderOrder = 10;
    scene.add(this.darken);
  }

  /**
   * @param panX  -1..1 how far the camera is towards the stage's left/right edge
   * @param zoom  0..1 how zoomed-in the camera is (1 = closest)
   * @param lift  0..1 how far the camera has risen (big jumps)
   */
  update(camera: THREE.OrthographicCamera, darkness: number, panX: number, zoom: number, lift: number): void {
    const viewW = camera.right - camera.left;
    const viewH = camera.top - camera.bottom;
    const { x, y } = camera.position;
    this.backdrop.position.set(x, y, -1);
    this.backdrop.scale.set(viewW * 1.01, viewH * 1.01, 1);
    this.darken.position.set(x, y, 0);
    this.darken.scale.set(viewW * 1.1, viewH * 1.1, 1);
    this.darken.material.opacity = darkness * 0.6;

    // Cover-fit: fraction of the image visible in each direction.
    const screenAspect = viewW / viewH;
    let fx = 1;
    let fy = 1;
    if (screenAspect > this.imageAspect) fy = this.imageAspect / screenAspect;
    else fx = screenAspect / this.imageAspect;
    const z = PAN_MARGIN * (1 + clamp(zoom, 0, 1) * 0.12);
    fx /= z;
    fy /= z;
    const t = this.texture;
    t.repeat.set(fx, fy);
    const px = 0.5 + clamp(panX, -1, 1) * 0.5;
    // Texture v runs bottom-up: alignY 1 keeps the bottom of the picture.
    const align = clamp(this.stage.alignY - clamp(lift, 0, 1) * 0.6, 0, 1);
    t.offset.set((1 - fx) * px, (1 - fy) * (1 - align));
  }

  dispose(): void {
    this.backdrop.geometry.dispose();
    this.backdrop.material.dispose();
    this.darken.geometry.dispose();
    this.darken.material.dispose();
  }
}
