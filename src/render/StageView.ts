import * as THREE from 'three';
import type { StageDefinition } from '../data/stages';

/** Size of the stage picture in the world (metres), from its scale and its shape. */
export function backdropSize(stage: StageDefinition, texture: THREE.Texture): { width: number; height: number } {
  const img = texture.image as { width: number; height: number };
  return { width: stage.heightM * (img.width / img.height), height: stage.heightM };
}

/** Height of the stage picture above the floor line, in metres: the "sky ceiling". */
export function backdropCeiling(stage: StageDefinition): number {
  return stage.heightM * stage.groundY;
}

/**
 * Draws a stage's background illustration as a plane fixed in the world, with
 * the picture's floor line at ground level. Because it is fixed in the world,
 * it pans and zooms exactly with the fighters – their feet stay planted on the
 * floor in the picture and nothing appears to slide.
 */
export class StageView {
  private backdrop: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  readonly darken: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

  constructor(scene: THREE.Scene, stage: StageDefinition, texture: THREE.Texture) {
    // Real-world scale: see StageDefinition.heightM.
    const { width, height } = backdropSize(stage, texture);
    texture.repeat.set(1, 1);
    texture.offset.set(0, 0);
    const b = stage.backdropBrightness;
    this.backdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ map: texture, color: new THREE.Color(b, b, b), depthTest: false, depthWrite: false }),
    );
    // Image row `groundY` (measured from the top) sits at world y = 0.
    this.backdrop.position.set(0, stage.groundY * height - height / 2, -1);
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

  update(camera: THREE.OrthographicCamera, darkness: number): void {
    const viewW = camera.right - camera.left;
    const viewH = camera.top - camera.bottom;
    this.darken.position.set(camera.position.x, camera.position.y, 0);
    this.darken.scale.set(viewW * 1.1, viewH * 1.1, 1);
    this.darken.material.opacity = darkness * 0.6;
  }

  dispose(): void {
    this.backdrop.geometry.dispose();
    this.backdrop.material.dispose();
    this.darken.geometry.dispose();
    this.darken.material.dispose();
  }
}
