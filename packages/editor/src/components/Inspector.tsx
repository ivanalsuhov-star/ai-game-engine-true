import type {
  ComponentMap,
  EntityDef,
  GeometryKind,
  RigidBodyKind,
  Vec3,
} from "@aige/engine";
import { Vec3Field } from "./Vec3Field.js";

export interface InspectorProps {
  entity: EntityDef;
  onPatchEntity: (patch: Partial<EntityDef>) => void;
  onPatchComponent: <K extends keyof ComponentMap>(
    name: K,
    patch: Partial<NonNullable<ComponentMap[K]>> | null,
  ) => void;
}

const ALL_COMPONENTS: (keyof ComponentMap)[] = [
  "transform",
  "mesh",
  "light",
  "camera",
  "rigidBody",
  "script",
];

const DEFAULT_COMPONENT: { [K in keyof ComponentMap]-?: ComponentMap[K] } = {
  transform: { position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] },
  mesh: { geometry: "box", size: [1, 1, 1], material: { color: "#cccccc" } },
  light: { type: "point", color: "#ffffff", intensity: 1 },
  camera: { type: "perspective", fov: 60, active: false },
  rigidBody: { type: "dynamic", mass: 1 },
  script: { name: "", params: {} },
};

export function Inspector({
  entity,
  onPatchEntity,
  onPatchComponent,
}: InspectorProps) {
  const c = entity.components;
  const missing = ALL_COMPONENTS.filter((n) => !c[n]);

  return (
    <div className="inspector">
      <div className="section">
        <h3>Entity</h3>
        <div className="row">
          <label>id</label>
          <span style={{ color: "var(--muted)" }}>{entity.id}</span>
        </div>
        <div className="row">
          <label>name</label>
          <input
            value={entity.name ?? entity.id}
            onChange={(e) => onPatchEntity({ name: e.target.value })}
          />
        </div>
        <div className="row">
          <label>tags</label>
          <input
            value={entity.tags?.join(", ") ?? ""}
            onChange={(e) =>
              onPatchEntity({
                tags: e.target.value
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean),
              })
            }
          />
        </div>
      </div>

      {c.transform && (
        <div className="section">
          <h3>
            Transform
            <button
              className="danger"
              style={{ float: "right", padding: "1px 6px", fontSize: 10 }}
              onClick={() => onPatchComponent("transform", null)}
            >
              Remove
            </button>
          </h3>
          <Vec3Field
            label="position"
            value={c.transform.position ?? [0, 0, 0]}
            onChange={(v) => onPatchComponent("transform", { position: v })}
          />
          <Vec3Field
            label="rotation (rad)"
            value={c.transform.rotation ?? [0, 0, 0]}
            onChange={(v) => onPatchComponent("transform", { rotation: v })}
          />
          <Vec3Field
            label="scale"
            value={c.transform.scale ?? [1, 1, 1]}
            onChange={(v) => onPatchComponent("transform", { scale: v })}
          />
        </div>
      )}

      {c.mesh && (
        <div className="section">
          <h3>
            Mesh
            <button
              className="danger"
              style={{ float: "right", padding: "1px 6px", fontSize: 10 }}
              onClick={() => onPatchComponent("mesh", null)}
            >
              Remove
            </button>
          </h3>
          <div className="row">
            <label>geometry</label>
            <select
              value={c.mesh.geometry}
              onChange={(e) =>
                onPatchComponent("mesh", { geometry: e.target.value as GeometryKind })
              }
            >
              <option value="box">box</option>
              <option value="sphere">sphere</option>
              <option value="plane">plane</option>
              <option value="cylinder">cylinder</option>
            </select>
          </div>
          <Vec3Field
            label="size"
            value={padTo3(c.mesh.size)}
            onChange={(v) => onPatchComponent("mesh", { size: v })}
          />
          <div className="row">
            <label>color</label>
            <input
              type="color"
              value={c.mesh.material?.color ?? "#cccccc"}
              onChange={(e) =>
                onPatchComponent("mesh", {
                  material: { ...c.mesh!.material, color: e.target.value },
                })
              }
            />
          </div>
          <div className="row">
            <label>roughness</label>
            <input
              type="number"
              step={0.05}
              min={0}
              max={1}
              value={c.mesh.material?.roughness ?? 0.6}
              onChange={(e) =>
                onPatchComponent("mesh", {
                  material: {
                    ...c.mesh!.material,
                    roughness: Number(e.target.value),
                  },
                })
              }
            />
          </div>
        </div>
      )}

      {c.rigidBody && (
        <div className="section">
          <h3>
            RigidBody
            <button
              className="danger"
              style={{ float: "right", padding: "1px 6px", fontSize: 10 }}
              onClick={() => onPatchComponent("rigidBody", null)}
            >
              Remove
            </button>
          </h3>
          <div className="row">
            <label>type</label>
            <select
              value={c.rigidBody.type}
              onChange={(e) =>
                onPatchComponent("rigidBody", {
                  type: e.target.value as RigidBodyKind,
                })
              }
            >
              <option value="static">static</option>
              <option value="dynamic">dynamic</option>
              <option value="kinematic">kinematic</option>
            </select>
          </div>
          {c.rigidBody.type === "dynamic" && (
            <div className="row">
              <label>mass</label>
              <input
                type="number"
                step={0.1}
                min={0}
                value={c.rigidBody.mass ?? 1}
                onChange={(e) =>
                  onPatchComponent("rigidBody", { mass: Number(e.target.value) })
                }
              />
            </div>
          )}
          <div className="row">
            <label>restitution</label>
            <input
              type="number"
              step={0.05}
              min={0}
              max={1}
              value={c.rigidBody.restitution ?? 0.2}
              onChange={(e) =>
                onPatchComponent("rigidBody", {
                  restitution: Number(e.target.value),
                })
              }
            />
          </div>
        </div>
      )}

      {c.light && (
        <div className="section">
          <h3>
            Light
            <button
              className="danger"
              style={{ float: "right", padding: "1px 6px", fontSize: 10 }}
              onClick={() => onPatchComponent("light", null)}
            >
              Remove
            </button>
          </h3>
          <div className="row">
            <label>type</label>
            <select
              value={c.light.type}
              onChange={(e) =>
                onPatchComponent("light", {
                  type: e.target.value as "ambient" | "directional" | "point",
                })
              }
            >
              <option value="ambient">ambient</option>
              <option value="directional">directional</option>
              <option value="point">point</option>
            </select>
          </div>
          <div className="row">
            <label>color</label>
            <input
              type="color"
              value={c.light.color ?? "#ffffff"}
              onChange={(e) =>
                onPatchComponent("light", { color: e.target.value })
              }
            />
          </div>
          <div className="row">
            <label>intensity</label>
            <input
              type="number"
              step={0.1}
              min={0}
              value={c.light.intensity ?? 1}
              onChange={(e) =>
                onPatchComponent("light", { intensity: Number(e.target.value) })
              }
            />
          </div>
        </div>
      )}

      {c.camera && (
        <div className="section">
          <h3>
            Camera
            <button
              className="danger"
              style={{ float: "right", padding: "1px 6px", fontSize: 10 }}
              onClick={() => onPatchComponent("camera", null)}
            >
              Remove
            </button>
          </h3>
          <div className="row">
            <label>type</label>
            <select
              value={c.camera.type}
              onChange={(e) =>
                onPatchComponent("camera", {
                  type: e.target.value as "perspective" | "orthographic",
                })
              }
            >
              <option value="perspective">perspective</option>
              <option value="orthographic">orthographic</option>
            </select>
          </div>
          {c.camera.type === "perspective" && (
            <div className="row">
              <label>fov</label>
              <input
                type="number"
                value={c.camera.fov ?? 60}
                onChange={(e) =>
                  onPatchComponent("camera", { fov: Number(e.target.value) })
                }
              />
            </div>
          )}
          <div className="row">
            <label>active</label>
            <input
              type="checkbox"
              checked={c.camera.active ?? false}
              onChange={(e) =>
                onPatchComponent("camera", { active: e.target.checked })
              }
            />
          </div>
        </div>
      )}

      {c.script && (
        <div className="section">
          <h3>
            Script
            <button
              className="danger"
              style={{ float: "right", padding: "1px 6px", fontSize: 10 }}
              onClick={() => onPatchComponent("script", null)}
            >
              Remove
            </button>
          </h3>
          <div className="row">
            <label>name</label>
            <input
              value={c.script.name}
              onChange={(e) =>
                onPatchComponent("script", { name: e.target.value })
              }
            />
          </div>
          <textarea
            rows={3}
            placeholder='params (JSON), e.g. {"speed":1}'
            defaultValue={JSON.stringify(c.script.params ?? {}, null, 2)}
            onBlur={(e) => {
              try {
                onPatchComponent("script", { params: JSON.parse(e.target.value) });
              } catch {
                /* ignore invalid JSON */
              }
            }}
          />
        </div>
      )}

      {missing.length > 0 && (
        <div className="add-component">
          <span style={{ alignSelf: "center", color: "var(--muted)" }}>+ add:</span>
          {missing.map((name) => (
            <button
              key={name}
              onClick={() =>
                onPatchComponent(
                  name,
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  DEFAULT_COMPONENT[name] as any,
                )
              }
            >
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function padTo3(arr: number[] | undefined): Vec3 {
  return [arr?.[0] ?? 1, arr?.[1] ?? 1, arr?.[2] ?? 1];
}
