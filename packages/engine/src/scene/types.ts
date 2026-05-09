/**
 * JSON-serializable scene description.
 *
 * A Scene is the canonical, agent-editable representation of a game level.
 * Both the editor GUI and AI agents produce / consume this exact shape.
 */

export type Vec3 = [number, number, number];

/** Gradient skybox: vertical lerp from `top` color (zenith) to `bottom` (horizon). */
export interface GradientSkybox {
  kind: "gradient";
  top: string;
  bottom: string;
  /** Optional middle color for sunset / horizon band. */
  middle?: string;
  /** Where the middle band sits (0 = horizon, 1 = zenith). Default 0.5. */
  middleStop?: number;
}

/** Cubemap skybox referencing a texture asset id. */
export interface TextureSkybox {
  kind: "texture";
  textureAsset: string;
}

export type SkyboxDef = GradientSkybox | TextureSkybox;

export interface FogDef {
  /** "linear" with near/far, or "exp2" with density. */
  kind?: "linear" | "exp2";
  color: string;
  near?: number;
  far?: number;
  density?: number;
}

export interface SceneSettings {
  /** Gravity vector applied by the physics world. Default: [0,-9.81,0]. */
  gravity?: Vec3;
  /** Renderer clear color (CSS color string). Default: "#1a1a1a". Ignored if `skybox` is set. */
  background?: string;
  /** Ambient light color. Default: "#ffffff". */
  ambientColor?: string;
  /** Ambient light intensity. Default: 0.4. */
  ambientIntensity?: number;
  /** Optional skybox (gradient or cubemap). */
  skybox?: SkyboxDef;
  /** Optional global fog. */
  fog?: FogDef;
}

export type GeometryKind = "box" | "sphere" | "plane" | "cylinder" | "capsule" | "model";

export interface MaterialDef {
  /** CSS color string. */
  color?: string;
  /** Roughness 0..1. */
  roughness?: number;
  /** Metalness 0..1. */
  metalness?: number;
  /** Self-emissive color (CSS) for glowing meshes. */
  emissive?: string;
  /** Emissive intensity 0..n. */
  emissiveIntensity?: number;
  /** Optional asset id for a texture (loaded via AssetManager). */
  textureAsset?: string;
}

export interface TransformComponent {
  position?: Vec3;
  /** Euler XYZ in radians. */
  rotation?: Vec3;
  scale?: Vec3;
}

export interface MeshComponent {
  geometry: GeometryKind;
  /** Geometry-specific size.
   * - box: [x,y,z]
   * - sphere: [radius]
   * - plane: [w,h]
   * - cylinder: [radius, height]
   * - capsule: [radius, length]
   * - model: ignored (uses asset's native scale; use transform.scale instead)
   */
  size?: number[];
  /** For `geometry: "model"` — id of an `assets[]` entry with `kind: "model"`. */
  modelAsset?: string;
  material?: MaterialDef;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

export type LightKind = "ambient" | "directional" | "point" | "hemisphere" | "spot";

export interface LightComponent {
  type: LightKind;
  color?: string;
  intensity?: number;
  /** For point and spot lights. */
  distance?: number;
  /** For spot lights, in radians. Default Math.PI / 4. */
  angle?: number;
  /** For spot lights, 0..1. Default 0.1. */
  penumbra?: number;
  /** For hemisphere lights — sky color is `color`, ground color is here. */
  groundColor?: string;
  /** Casts shadows (directional / point / spot). */
  castShadow?: boolean;
}

export type CameraKind = "perspective" | "orthographic";

export interface CameraComponent {
  type: CameraKind;
  fov?: number;
  near?: number;
  far?: number;
  /** Marks this camera as the one rendered by the active viewport. */
  active?: boolean;
}

export type RigidBodyKind = "static" | "dynamic" | "kinematic";

export interface RigidBodyComponent {
  type: RigidBodyKind;
  /** Collider shape; defaults to the entity's mesh geometry. */
  shape?: GeometryKind;
  /** Collider size; defaults to the entity's mesh size. */
  shapeSize?: number[];
  /** Mass for dynamic bodies. Default: 1. */
  mass?: number;
  /** Linear damping 0..1. */
  linearDamping?: number;
  /** Angular damping 0..1. */
  angularDamping?: number;
  /** Restitution / bounciness 0..1. */
  restitution?: number;
  friction?: number;
}

export interface ScriptComponent {
  /** Name of a script registered via Engine.registerScript(). */
  name: string;
  /** Arbitrary parameters passed to the script. */
  params?: Record<string, unknown>;
}

export interface ComponentMap {
  transform?: TransformComponent;
  mesh?: MeshComponent;
  light?: LightComponent;
  camera?: CameraComponent;
  rigidBody?: RigidBodyComponent;
  script?: ScriptComponent;
}

export interface EntityDef {
  id: string;
  name?: string;
  /** Optional parent entity id (for scene-tree hierarchy). */
  parent?: string;
  components: ComponentMap;
  /** Free-form tags for agent queries. */
  tags?: string[];
}

export interface AssetDef {
  id: string;
  /** "texture" | "model" | "audio" | "cubemap". */
  kind: "texture" | "model" | "audio" | "cubemap";
  /** Relative URL or data URI. For cubemaps: comma-separated +X,-X,+Y,-Y,+Z,-Z. */
  url: string;
}

/**
 * UI overlay element rendered above the viewport.
 * Anchor either to a world position via `worldPosition`, or to an entity
 * (the engine projects the entity's transform.position to screen each frame),
 * or fixed to a screen edge via `screen`.
 */
export interface UIElementBase {
  id: string;
  visible?: boolean;
  /** Pixel offset applied after projection. */
  offset?: [number, number];
  /** Anchor by entity id — overlay tracks the entity each frame. */
  followEntity?: string;
  /** Anchor at a fixed world position (if `followEntity` is not set). */
  worldPosition?: Vec3;
  /** Anchor to a screen-space corner (if neither follow* nor worldPosition is set). */
  screen?: "top-left" | "top-right" | "bottom-left" | "bottom-right" | "top" | "bottom";
}

export interface UILabel extends UIElementBase {
  kind: "label";
  text: string;
  color?: string;
  /** Background color (CSS). */
  background?: string;
  /** Font size in px. */
  size?: number;
}

export interface UIHPBar extends UIElementBase {
  kind: "hpbar";
  value: number;
  max: number;
  /** Bar color (filled portion). */
  color?: string;
  /** Background color (empty portion). */
  trackColor?: string;
  /** Width in px. */
  width?: number;
  /** Optional label drawn above the bar. */
  label?: string;
}

export type UIElement = UILabel | UIHPBar;

export interface Scene {
  /** Scene format version. */
  version: 1;
  name: string;
  settings?: SceneSettings;
  assets?: AssetDef[];
  entities: EntityDef[];
  /** Optional UI overlay items rendered above the viewport. */
  ui?: UIElement[];
}

export const SCENE_VERSION = 1 as const;

export function emptyScene(name = "Untitled"): Scene {
  return {
    version: SCENE_VERSION,
    name,
    settings: {
      gravity: [0, -9.81, 0],
      background: "#1a1a1a",
      ambientColor: "#ffffff",
      ambientIntensity: 0.4,
    },
    assets: [],
    entities: [],
  };
}
