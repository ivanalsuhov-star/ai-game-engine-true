import * as THREE from "three";
import type { System } from "../ecs/System.js";
import type { World, RuntimeEntity } from "../ecs/World.js";
import type {
  CameraComponent,
  GeometryKind,
  LightComponent,
  MaterialDef,
  MeshComponent,
} from "../scene/types.js";

function makeGeometry(geom: GeometryKind, size?: number[]): THREE.BufferGeometry {
  switch (geom) {
    case "sphere": {
      const r = size?.[0] ?? 0.5;
      return new THREE.SphereGeometry(r, 32, 16);
    }
    case "plane": {
      const [w, h] = size ?? [1, 1];
      return new THREE.PlaneGeometry(w, h);
    }
    case "cylinder": {
      const r = size?.[0] ?? 0.5;
      const h = size?.[1] ?? 1;
      return new THREE.CylinderGeometry(r, r, h, 32);
    }
    case "box":
    default: {
      const [x, y, z] = size ?? [1, 1, 1];
      return new THREE.BoxGeometry(x, y, z);
    }
  }
}

function makeMaterial(def?: MaterialDef): THREE.Material {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(def?.color ?? "#cccccc"),
    roughness: def?.roughness ?? 0.6,
    metalness: def?.metalness ?? 0.1,
  });
}

function makeLight(def: LightComponent): THREE.Light {
  const color = new THREE.Color(def.color ?? "#ffffff");
  const intensity = def.intensity ?? 1;
  switch (def.type) {
    case "ambient":
      return new THREE.AmbientLight(color, intensity);
    case "directional":
      return new THREE.DirectionalLight(color, intensity);
    case "point":
      return new THREE.PointLight(color, intensity, def.distance ?? 0);
  }
}

function makeCamera(def: CameraComponent, aspect: number): THREE.Camera {
  if (def.type === "orthographic") {
    const size = 5;
    return new THREE.OrthographicCamera(
      -size * aspect,
      size * aspect,
      size,
      -size,
      def.near ?? 0.1,
      def.far ?? 1000,
    );
  }
  return new THREE.PerspectiveCamera(
    def.fov ?? 60,
    aspect,
    def.near ?? 0.1,
    def.far ?? 1000,
  );
}

interface CachedNode {
  obj: THREE.Object3D;
  meshSig?: string;
}

function meshSignature(m: MeshComponent | undefined): string {
  if (!m) return "";
  return `${m.geometry}|${(m.size ?? []).join(",")}|${m.material?.color ?? ""}|${m.material?.roughness ?? ""}|${m.material?.metalness ?? ""}`;
}

/**
 * Drives the Three.js scene from the ECS world. Creates / updates / removes
 * Object3Ds to mirror entities each tick, and renders into the supplied
 * canvas.
 */
export class RenderSystem implements System {
  readonly name = "RenderSystem";
  readonly threeScene = new THREE.Scene();
  readonly renderer: THREE.WebGLRenderer;
  private readonly nodes = new Map<string, CachedNode>();
  private activeCamera: THREE.Camera | null = null;
  private activeCameraEntity: string | null = null;

  constructor(public readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(globalThis.devicePixelRatio ?? 1);
    this.resize();
  }

  setBackground(color: string): void {
    this.threeScene.background = new THREE.Color(color);
  }

  resize(width?: number, height?: number): void {
    const w = width ?? this.canvas.clientWidth ?? 800;
    const h = height ?? this.canvas.clientHeight ?? 600;
    this.renderer.setSize(w, h, false);
    if (this.activeCamera instanceof THREE.PerspectiveCamera) {
      this.activeCamera.aspect = w / h;
      this.activeCamera.updateProjectionMatrix();
    }
  }

  private syncEntity(e: RuntimeEntity): void {
    const cached = this.nodes.get(e.id);
    const tx = e.components.transform;
    const mesh = e.components.mesh;
    const light = e.components.light;
    const cam = e.components.camera;

    let obj: THREE.Object3D | null = cached?.obj ?? null;

    // Mesh: create or replace if signature changed.
    if (mesh) {
      const sig = meshSignature(mesh);
      if (!obj || cached?.meshSig !== sig || !(obj instanceof THREE.Mesh)) {
        if (obj) this.threeScene.remove(obj);
        const geometry = makeGeometry(mesh.geometry, mesh.size);
        const material = makeMaterial(mesh.material);
        const m = new THREE.Mesh(geometry, material);
        m.castShadow = mesh.castShadow ?? false;
        m.receiveShadow = mesh.receiveShadow ?? false;
        obj = m;
        this.threeScene.add(obj);
        this.nodes.set(e.id, { obj, meshSig: sig });
      }
    } else if (light) {
      if (!obj || !(obj instanceof THREE.Light)) {
        if (obj) this.threeScene.remove(obj);
        obj = makeLight(light);
        this.threeScene.add(obj);
        this.nodes.set(e.id, { obj });
      } else {
        // Cheap update of intensity / color.
        (obj as THREE.Light).intensity = light.intensity ?? 1;
        (obj as THREE.Light).color = new THREE.Color(light.color ?? "#ffffff");
      }
    } else if (cam) {
      if (!obj || !(obj instanceof THREE.Camera)) {
        if (obj) this.threeScene.remove(obj);
        const aspect =
          (this.canvas.clientWidth || 800) / (this.canvas.clientHeight || 600);
        obj = makeCamera(cam, aspect);
        this.threeScene.add(obj);
        this.nodes.set(e.id, { obj });
      }
      if (cam.active) {
        this.activeCamera = obj as THREE.Camera;
        this.activeCameraEntity = e.id;
      }
    }

    if (obj && tx) {
      const [px, py, pz] = tx.position ?? [0, 0, 0];
      obj.position.set(px ?? 0, py ?? 0, pz ?? 0);
      const [rx, ry, rz] = tx.rotation ?? [0, 0, 0];
      obj.rotation.set(rx ?? 0, ry ?? 0, rz ?? 0);
      const [sx, sy, sz] = tx.scale ?? [1, 1, 1];
      obj.scale.set(sx ?? 1, sy ?? 1, sz ?? 1);
    }
  }

  update(world: World): void {
    for (const e of world.entities.values()) this.syncEntity(e);

    // Remove nodes whose entities are gone.
    for (const [id, node] of this.nodes) {
      if (!world.entities.has(id)) {
        this.threeScene.remove(node.obj);
        this.nodes.delete(id);
        if (this.activeCameraEntity === id) {
          this.activeCamera = null;
          this.activeCameraEntity = null;
        }
      }
    }

    if (this.activeCamera) this.renderer.render(this.threeScene, this.activeCamera);
  }

  getActiveCamera(): THREE.Camera | null {
    return this.activeCamera;
  }

  setActiveCamera(camera: THREE.Camera): void {
    this.activeCamera = camera;
  }

  dispose(): void {
    this.renderer.dispose();
    this.nodes.clear();
  }
}
