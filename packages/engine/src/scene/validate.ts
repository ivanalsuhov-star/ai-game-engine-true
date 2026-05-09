import type { Scene, EntityDef, UIElement, Vec3 } from "./types.js";
import { SCENE_VERSION } from "./types.js";

export class SceneValidationError extends Error {
  constructor(
    message: string,
    public readonly path: string,
  ) {
    super(`${path}: ${message}`);
    this.name = "SceneValidationError";
  }
}

function isVec3(v: unknown): v is Vec3 {
  return (
    Array.isArray(v) &&
    v.length === 3 &&
    v.every((n) => typeof n === "number" && Number.isFinite(n))
  );
}

function checkVec3(v: unknown, path: string): void {
  if (v === undefined) return;
  if (!isVec3(v)) throw new SceneValidationError("expected [x,y,z] of finite numbers", path);
}

function checkEntity(e: EntityDef, path: string, ids: Set<string>): void {
  if (typeof e.id !== "string" || e.id.length === 0)
    throw new SceneValidationError("entity.id must be a non-empty string", path);
  if (ids.has(e.id))
    throw new SceneValidationError(`duplicate entity id "${e.id}"`, path);
  ids.add(e.id);
  if (!e.components || typeof e.components !== "object")
    throw new SceneValidationError("entity.components must be an object", path);

  const c = e.components;
  if (c.transform) {
    checkVec3(c.transform.position, `${path}.transform.position`);
    checkVec3(c.transform.rotation, `${path}.transform.rotation`);
    checkVec3(c.transform.scale, `${path}.transform.scale`);
  }
  if (c.mesh) {
    const allowed = ["box", "sphere", "plane", "cylinder", "capsule", "model"];
    if (!allowed.includes(c.mesh.geometry))
      throw new SceneValidationError(
        `mesh.geometry must be one of ${allowed.join(", ")}`,
        `${path}.mesh.geometry`,
      );
    if (c.mesh.geometry === "model" && typeof c.mesh.modelAsset !== "string")
      throw new SceneValidationError(
        "mesh.modelAsset is required when geometry is 'model'",
        `${path}.mesh.modelAsset`,
      );
  }
  if (c.rigidBody) {
    const allowed = ["static", "dynamic", "kinematic"];
    if (!allowed.includes(c.rigidBody.type))
      throw new SceneValidationError(
        `rigidBody.type must be one of ${allowed.join(", ")}`,
        `${path}.rigidBody.type`,
      );
    if (
      c.rigidBody.mass !== undefined &&
      (typeof c.rigidBody.mass !== "number" || c.rigidBody.mass < 0)
    )
      throw new SceneValidationError(
        "rigidBody.mass must be a non-negative number",
        `${path}.rigidBody.mass`,
      );
  }
  if (c.camera) {
    const allowed = ["perspective", "orthographic"];
    if (!allowed.includes(c.camera.type))
      throw new SceneValidationError(
        `camera.type must be one of ${allowed.join(", ")}`,
        `${path}.camera.type`,
      );
  }
  if (c.light) {
    const allowed = ["ambient", "directional", "point", "hemisphere", "spot"];
    if (!allowed.includes(c.light.type))
      throw new SceneValidationError(
        `light.type must be one of ${allowed.join(", ")}`,
        `${path}.light.type`,
      );
  }

  if (e.parent !== undefined && c.rigidBody)
    throw new SceneValidationError(
      "an entity with a parent cannot also have rigidBody (parent transforms apply only to the visual scene graph)",
      `${path}.parent`,
    );
}

function checkUIElement(u: UIElement, path: string, entityIds: Set<string>): void {
  if (typeof u.id !== "string" || u.id.length === 0)
    throw new SceneValidationError("ui.id must be a non-empty string", `${path}.id`);
  if (u.kind !== "label" && u.kind !== "hpbar")
    throw new SceneValidationError(
      "ui.kind must be 'label' or 'hpbar'",
      `${path}.kind`,
    );
  if (u.followEntity !== undefined && !entityIds.has(u.followEntity))
    throw new SceneValidationError(
      `ui.followEntity "${u.followEntity}" not found`,
      `${path}.followEntity`,
    );
  if (u.worldPosition !== undefined) checkVec3(u.worldPosition, `${path}.worldPosition`);
  if (u.kind === "hpbar") {
    if (typeof u.value !== "number" || typeof u.max !== "number" || u.max <= 0)
      throw new SceneValidationError(
        "hpbar requires numeric value and positive max",
        path,
      );
  }
  if (u.kind === "label" && typeof u.text !== "string")
    throw new SceneValidationError("label requires text", `${path}.text`);
}

/**
 * Validate a Scene object. Throws SceneValidationError on the first issue.
 * Returns the same object on success (typed) for convenience.
 */
export function validateScene(scene: unknown): Scene {
  if (!scene || typeof scene !== "object")
    throw new SceneValidationError("scene must be an object", "$");
  const s = scene as Partial<Scene>;
  if (s.version !== SCENE_VERSION)
    throw new SceneValidationError(
      `scene.version must equal ${SCENE_VERSION}`,
      "$.version",
    );
  if (typeof s.name !== "string")
    throw new SceneValidationError("scene.name must be a string", "$.name");
  if (!Array.isArray(s.entities))
    throw new SceneValidationError("scene.entities must be an array", "$.entities");

  const ids = new Set<string>();
  s.entities.forEach((e, i) => checkEntity(e, `$.entities[${i}]`, ids));

  // Check parent references resolve.
  s.entities.forEach((e, i) => {
    if (e.parent !== undefined && !ids.has(e.parent))
      throw new SceneValidationError(
        `parent "${e.parent}" not found`,
        `$.entities[${i}].parent`,
      );
  });

  if (s.settings?.gravity) checkVec3(s.settings.gravity, "$.settings.gravity");

  if (s.settings?.skybox) {
    const sb = s.settings.skybox;
    if (sb.kind !== "gradient" && sb.kind !== "texture")
      throw new SceneValidationError(
        "settings.skybox.kind must be 'gradient' or 'texture'",
        "$.settings.skybox.kind",
      );
    if (sb.kind === "gradient") {
      if (typeof sb.top !== "string" || typeof sb.bottom !== "string")
        throw new SceneValidationError(
          "gradient skybox requires top and bottom color strings",
          "$.settings.skybox",
        );
    }
  }

  if (s.settings?.fog) {
    if (typeof s.settings.fog.color !== "string")
      throw new SceneValidationError(
        "settings.fog.color must be a string",
        "$.settings.fog.color",
      );
  }

  if (s.ui !== undefined) {
    if (!Array.isArray(s.ui))
      throw new SceneValidationError("scene.ui must be an array", "$.ui");
    s.ui.forEach((u, i) => checkUIElement(u, `$.ui[${i}]`, ids));
  }

  return s as Scene;
}

export function isScene(value: unknown): value is Scene {
  try {
    validateScene(value);
    return true;
  } catch {
    return false;
  }
}
