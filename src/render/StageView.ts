import * as THREE from 'three';
import type { PaintedLayer, StageArt } from './stages/StageArt';

interface LayerMesh {
  layer: PaintedLayer;
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  texture: THREE.CanvasTexture;
}

const basic = (map: THREE.Texture) =>
  new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false });

/** Turns a painted stage into parallax-scrolling planes plus a screen-space sky. */
export class StageView {
  readonly sky: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  readonly darken: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private layers: LayerMesh[] = [];
  private skyTexture: THREE.CanvasTexture;
  private time = 0;

  constructor(scene: THREE.Scene, art: StageArt) {
    this.skyTexture = new THREE.CanvasTexture(art.sky);
    this.skyTexture.colorSpace = THREE.SRGBColorSpace;
    this.sky = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), basic(this.skyTexture));
    this.sky.renderOrder = 0;
    scene.add(this.sky);

    art.layers.forEach((layer, i) => {
      const texture = new THREE.CanvasTexture(layer.canvas);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      if (layer.spec.drift) texture.wrapS = THREE.RepeatWrapping;
      const { spec } = layer;
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(spec.width, spec.top - spec.bottom), basic(texture));
      mesh.renderOrder = 1 + i;
      scene.add(mesh);
      this.layers.push({ layer, mesh, texture });
    });

    // Full-screen tint used to dim the stage during supers.
    this.darken = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ color: 0x1a1040, transparent: true, opacity: 0, depthTest: false, depthWrite: false }),
    );
    this.darken.renderOrder = 10;
    scene.add(this.darken);
  }

  update(dt: number, camera: THREE.OrthographicCamera, darkness: number): void {
    this.time += dt;
    const camX = camera.position.x;
    const camY = camera.position.y;
    const viewW = (camera.right - camera.left) / camera.zoom;
    const viewH = (camera.top - camera.bottom) / camera.zoom;
    this.sky.position.set(camX, camY, -1);
    this.sky.scale.set(viewW * 1.02, viewH * 1.02, 1);
    this.darken.position.set(camX, camY, 0);
    this.darken.scale.set(viewW * 1.1, viewH * 1.1, 1);
    this.darken.material.opacity = darkness * 0.6;
    for (const { layer, mesh, texture } of this.layers) {
      const { spec } = layer;
      mesh.position.set(spec.left + spec.width / 2 + camX * (1 - spec.parallax), (spec.top + spec.bottom) / 2, 0);
      if (spec.drift) texture.offset.x = (this.time * spec.drift) / spec.width;
    }
  }

  dispose(): void {
    this.skyTexture.dispose();
    this.sky.geometry.dispose();
    this.sky.material.dispose();
    this.darken.geometry.dispose();
    this.darken.material.dispose();
    for (const { mesh, texture } of this.layers) {
      texture.dispose();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
