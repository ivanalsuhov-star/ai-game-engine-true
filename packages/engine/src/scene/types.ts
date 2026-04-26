/**
 * JSON-serializable scene description.
 *
 * A Scene is the canonical, agent-editable representation of a game level.
 * Both the editor GUI and AI agents produce / consume this exact shape.
 */

export type Vec3 = [number, number, number];

export interface SceneSettings {
  /** Gravity vector applied by the physics world. Default: [0,-9.81,0]. */
  gravity?: Vec3;
  /** Renderer clear color (CSS color string). Default: "#1a1a1a". */
  background?: string;
  /** Ambient light color. Default: "#ffffff". */
  ambientColor?: string;
  /** Ambient light intensity. Default: 0.4. */
  ambientIntensity?: number;
}

export type GeometryKind = "box" | "sphere" | "plane" | "cylinder";

export interface MaterialDef {
  /** CSS color string. */
  color?: string;
  /** Roughness 0..1. */
  roughness?: number;
  /** Metalness 0..1. */
  metalness?: number;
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
  /** Geometry-specific size. box: [x,y,z]; sphere: [radius]; plane: [w,h]; cylinder: [r,h]. */
  size?: number[];
  material?: MaterialDef;
  castShadow?: boolean;
  receiveShadow?: boolean;
}

export type LightKind = "ambient" | "directional" | "point";

export interface LightComponent {
  type: LightKind;
  color?: string;
  intensity?: number;
  /** For point lights. */
  distance?: number;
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
  /** "texture" | "model" | "audio". */
  kind: "texture" | "model" | "audio";
  /** Relative URL or data URI. */
  url: string;
}

export interface Scene {
  /** Scene format version. */
  version: 1;
  name: string;
  settings?: SceneSettings;
  assets?: AssetDef[];
  entities: EntityDef[];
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
