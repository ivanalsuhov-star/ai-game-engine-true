import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import type { System } from "../ecs/System.js";
import type { World, RuntimeEntity } from "../ecs/World.js";
import type {
  AssetDef,
  CameraComponent,
  GeometryKind,
  LightComponent,
  MaterialDef,
  MeshComponent,
  SceneSettings,
  SkyboxDef,
} from "../scene/types.js";

function makeGeometry(geom: GeometryKind, size?: number[]): THREE.BufferGeometry | null {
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
    case "capsule": {
      const r = size?.[0] ?? 0.4;
      const len = size?.[1] ?? 1;
      // CapsuleGeometry exists in three.js >=0.140; total height = len + 2r.
      return new THREE.CapsuleGeometry(r, len, 8, 16);
    }
    case "model":
      // Handled separately via GLTF loading.
      return null;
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
    emissive: def?.emissive ? new THREE.Color(def.emissive) : new THREE.Color(0x000000),
    emissiveIntensity: def?.emissiveIntensity ?? 1,
  });
}

function makeLight(def: LightComponent): THREE.Light {
  const color = new THREE.Color(def.color ?? "#ffffff");
  const intensity = def.intensity ?? 1;
  switch (def.type) {
    case "ambient":
      return new THREE.AmbientLight(color, intensity);
    case "directional": {
      const l = new THREE.DirectionalLight(color, intensity);
      l.castShadow = !!def.castShadow;
      return l;
    }
    case "point": {
      const l = new THREE.PointLight(color, intensity, def.distance ?? 0);
      l.castShadow = !!def.castShadow;
      return l;
    }
    case "hemisphere": {
      const ground = new THREE.Color(def.groundColor ?? "#222233");
      return new THREE.HemisphereLight(color, ground, intensity);
    }
    case "spot": {
      const l = new THREE.SpotLight(
        color,
        intensity,
        def.distance ?? 0,
        def.angle ?? Math.PI / 4,
        def.penumbra ?? 0.1,
      );
      l.castShadow = !!def.castShadow;
      return l;
    }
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
  parentId?: string;
  /** Pending model load — true while GLTF fetch is in flight. */
  loadingModel?: boolean;
}

function meshSignature(m: MeshComponent | undefined): string {
  if (!m) return "";
  const mat = m.material;
  return [
    m.geometry,
    (m.size ?? []).join(","),
    m.modelAsset ?? "",
    mat?.color ?? "",
    mat?.roughness ?? "",
    mat?.metalness ?? "",
    mat?.emissive ?? "",
    mat?.emissiveIntensity ?? "",
  ].join("|");
}

const SKY_VERTEX = /* glsl */ `
varying vec3 vWorldPos;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const SKY_FRAGMENT = /* glsl */ `
uniform vec3 topColor;
uniform vec3 bottomColor;
uniform vec3 middleColor;
uniform float middleStop;
uniform float useMiddle;
varying vec3 vWorldPos;
void main() {
  // Vertical position normalized to [0,1] via direction.y.
  float h = normalize(vWorldPos).y * 0.5 + 0.5;
  vec3 col;
  if (useMiddle > 0.5) {
    if (h < middleStop) {
      float t = h / max(middleStop, 0.0001);
      col = mix(bottomColor, middleColor, t);
    } else {
      float t = (h - middleStop) / max(1.0 - middleStop, 0.0001);
      col = mix(middleColor, topColor, t);
    }
  } else {
    col = mix(bottomColor, topColor, h);
  }
  gl_FragColor = vec4(col, 1.0);
}
`;

function buildSkyMesh(def: SkyboxDef, assets: AssetDef[]): THREE.Object3D {
  if (def.kind === "gradient") {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: SKY_VERTEX,
      fragmentShader: SKY_FRAGMENT,
      uniforms: {
        topColor: { value: new THREE.Color(def.top) },
        bottomColor: { value: new THREE.Color(def.bottom) },
        middleColor: { value: new THREE.Color(def.middle ?? def.top) },
        middleStop: { value: def.middleStop ?? 0.5 },
        useMiddle: { value: def.middle ? 1 : 0 },
      },
    });
    const geo = new THREE.SphereGeometry(500, 32, 16);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = "skybox";
    return mesh;
  }
  // Cubemap: assets[].url is comma-separated 6 faces.
  const a = assets.find((x) => x.id === def.textureAsset);
  if (a) {
    const urls = a.url.split(",").map((u) => u.trim());
    if (urls.length === 6) {
      const tex = new THREE.CubeTextureLoader().load(urls);
      const fakeBg = new THREE.Object3D();
      fakeBg.userData.skyTexture = tex;
      return fakeBg;
    }
  }
  const fallback = new THREE.Mesh(
    new THREE.SphereGeometry(500, 32, 16),
    new THREE.MeshBasicMaterial({ color: 0x000000, side: THREE.BackSide }),
  );
  return fallback;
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
  private skyMesh: THREE.Object3D | null = null;
  private modelCache = new Map<string, THREE.Group>();
  private readonly gltfLoader = new GLTFLoader();
  private assets: AssetDef[] = [];
  /** Latest projected screen position of every entity, for HUD overlay use. */
  readonly screenPositions = new Map<string, { x: number; y: number; visible: boolean }>();

  constructor(public readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(globalThis.devicePixelRatio ?? 1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.resize();
  }

  setBackground(color: string): void {
    this.threeScene.background = new THREE.Color(color);
  }

  /** Apply scene settings (background / skybox / fog) and bind asset list. */
  applySettings(settings: SceneSettings, assets: AssetDef[]): void {
    this.assets = assets;
    // Clear previous sky.
    if (this.skyMesh) {
      this.threeScene.remove(this.skyMesh);
      this.skyMesh = null;
    }
    this.threeScene.background = null;
    this.threeScene.fog = null;

    if (settings.skybox) {
      const sky = buildSkyMesh(settings.skybox, assets);
      if (sky.userData.skyTexture) {
        this.threeScene.background = sky.userData.skyTexture as THREE.CubeTexture;
      } else {
        this.threeScene.add(sky);
        this.skyMesh = sky;
      }
    } else if (settings.background) {
      this.threeScene.background = new THREE.Color(settings.background);
    }

    if (settings.fog) {
      const f = settings.fog;
      if (f.kind === "exp2") {
        this.threeScene.fog = new THREE.FogExp2(f.color, f.density ?? 0.02);
      } else {
        this.threeScene.fog = new THREE.Fog(f.color, f.near ?? 10, f.far ?? 60);
      }
    }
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

  private replaceObject(id: string, obj: THREE.Object3D, parentObj: THREE.Object3D, meshSig?: string): void {
    const cached = this.nodes.get(id);
    if (cached?.obj && cached.obj !== obj) {
      cached.obj.parent?.remove(cached.obj);
    }
    parentObj.add(obj);
    this.nodes.set(id, { obj, meshSig, parentId: cached?.parentId });
  }

  private loadModelInto(id: string, modelAsset: string, mesh: MeshComponent): THREE.Object3D {
    const a = this.assets.find((x) => x.id === modelAsset);
    if (!a) {
      // Asset missing — show a magenta placeholder cube so it's obvious.
      const placeholder = new THREE.Mesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshStandardMaterial({ color: 0xff00ff }),
      );
      placeholder.name = `missing-asset:${modelAsset}`;
      return placeholder;
    }
    const placeholder = new THREE.Group();
    const cached = this.modelCache.get(modelAsset);
    if (cached) {
      placeholder.add(cached.clone(true));
      return placeholder;
    }
    // Async load — once loaded, swap into place.
    this.gltfLoader.load(
      a.url,
      (gltf) => {
        this.modelCache.set(modelAsset, gltf.scene);
        // Apply emissive/material override if requested.
        if (mesh.material) {
          gltf.scene.traverse((o) => {
            if ((o as THREE.Mesh).isMesh) {
              const m = (o as THREE.Mesh).material;
              if (m && (m as THREE.MeshStandardMaterial).isMaterial) {
                const std = m as THREE.MeshStandardMaterial;
                if (mesh.material?.color) std.color = new THREE.Color(mesh.material.color);
                if (mesh.material?.emissive)
                  std.emissive = new THREE.Color(mesh.material.emissive);
              }
            }
          });
        }
        placeholder.add(gltf.scene.clone(true));
      },
      undefined,
      (err) => {
        // eslint-disable-next-line no-console
        console.warn(`[aige] failed to load model "${modelAsset}":`, err);
      },
    );
    return placeholder;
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
      if (!obj || cached?.meshSig !== sig || (!(obj instanceof THREE.Mesh) && !(obj instanceof THREE.Group))) {
        if (obj) obj.parent?.remove(obj);
        let newObj: THREE.Object3D;
        if (mesh.geometry === "model" && mesh.modelAsset) {
          newObj = this.loadModelInto(e.id, mesh.modelAsset, mesh);
        } else {
          const geometry = makeGeometry(mesh.geometry, mesh.size);
          if (!geometry) {
            newObj = new THREE.Group();
          } else {
            const material = makeMaterial(mesh.material);
            const m = new THREE.Mesh(geometry, material);
            m.castShadow = mesh.castShadow ?? false;
            m.receiveShadow = mesh.receiveShadow ?? false;
            newObj = m;
          }
        }
        obj = newObj;
        // Will be reparented below in pass 2.
        this.threeScene.add(obj);
        this.nodes.set(e.id, { obj, meshSig: sig, parentId: cached?.parentId });
      }
    } else if (light) {
      if (!obj || !(obj instanceof THREE.Light)) {
        if (obj) obj.parent?.remove(obj);
        obj = makeLight(light);
        this.threeScene.add(obj);
        this.nodes.set(e.id, { obj, parentId: cached?.parentId });
      } else {
        const l = obj as THREE.Light;
        l.intensity = light.intensity ?? 1;
        l.color = new THREE.Color(light.color ?? "#ffffff");
        if (light.type === "hemisphere" && (l as THREE.HemisphereLight).isHemisphereLight) {
          (l as THREE.HemisphereLight).groundColor = new THREE.Color(
            light.groundColor ?? "#222233",
          );
        }
      }
    } else if (cam) {
      if (!obj || !(obj instanceof THREE.Camera)) {
        if (obj) obj.parent?.remove(obj);
        const aspect =
          (this.canvas.clientWidth || 800) / (this.canvas.clientHeight || 600);
        obj = makeCamera(cam, aspect);
        this.threeScene.add(obj);
        this.nodes.set(e.id, { obj, parentId: cached?.parentId });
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

  /** Reparent each node to match `entity.parent`. Runs after syncEntity for all entities. */
  private applyHierarchy(world: World): void {
    for (const e of world.entities.values()) {
      const node = this.nodes.get(e.id);
      if (!node) continue;
      const desired = e.parent;
      if (node.parentId === desired) continue;
      const targetParent =
        desired ? this.nodes.get(desired)?.obj ?? this.threeScene : this.threeScene;
      // Detach if already in another parent.
      if (node.obj.parent && node.obj.parent !== targetParent) {
        node.obj.parent.remove(node.obj);
      }
      targetParent.add(node.obj);
      node.parentId = desired;
    }
  }

  private updateScreenPositions(): void {
    if (!this.activeCamera) return;
    const w = this.canvas.clientWidth || 800;
    const h = this.canvas.clientHeight || 600;
    const v = new THREE.Vector3();
    for (const [id, node] of this.nodes) {
      node.obj.getWorldPosition(v);
      v.project(this.activeCamera);
      const x = (v.x * 0.5 + 0.5) * w;
      const y = (-v.y * 0.5 + 0.5) * h;
      const visible = v.z > -1 && v.z < 1;
      this.screenPositions.set(id, { x, y, visible });
    }
  }

  update(world: World): void {
    for (const e of world.entities.values()) this.syncEntity(e);
    this.applyHierarchy(world);

    // Remove nodes whose entities are gone.
    for (const [id, node] of this.nodes) {
      if (!world.entities.has(id)) {
        node.obj.parent?.remove(node.obj);
        this.nodes.delete(id);
        this.screenPositions.delete(id);
        if (this.activeCameraEntity === id) {
          this.activeCamera = null;
          this.activeCameraEntity = null;
        }
      }
    }

    if (this.activeCamera) {
      this.renderer.render(this.threeScene, this.activeCamera);
      this.updateScreenPositions();
    }
  }

  getActiveCamera(): THREE.Camera | null {
    return this.activeCamera;
  }

  setActiveCamera(camera: THREE.Camera): void {
    this.activeCamera = camera;
  }

  /** Returns the Three.js Object3D bound to the given entity id, if any. */
  getObject(entityId: string): THREE.Object3D | null {
    return this.nodes.get(entityId)?.obj ?? null;
  }

  /** Project a world position to screen coords (px). Returns null if behind camera. */
  projectToScreen(world: [number, number, number]): { x: number; y: number; visible: boolean } | null {
    if (!this.activeCamera) return null;
    const v = new THREE.Vector3(world[0], world[1], world[2]).project(this.activeCamera);
    return {
      x: (v.x * 0.5 + 0.5) * (this.canvas.clientWidth || 800),
      y: (-v.y * 0.5 + 0.5) * (this.canvas.clientHeight || 600),
      visible: v.z > -1 && v.z < 1,
    };
  }

  dispose(): void {
    this.renderer.dispose();
    this.nodes.clear();
    this.modelCache.clear();
  }
}
