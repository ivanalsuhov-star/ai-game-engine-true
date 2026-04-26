import type { EntityDef } from "@aige/engine";

export interface ToolbarProps {
  sceneName: string;
  playing: boolean;
  status: string;
  onPlay: () => void;
  onStop: () => void;
  onSave: () => void;
  onLoad: () => void;
  onRename: (name: string) => void;
  onAddEntity: (template: EntityDef) => void;
}

const TEMPLATES: { label: string; build: () => EntityDef }[] = [
  {
    label: "Cube",
    build: () => ({
      id: "cube",
      name: "Cube",
      components: {
        transform: { position: [0, 2, 0] },
        mesh: { geometry: "box", size: [1, 1, 1], material: { color: "#4ea1ff" } },
        rigidBody: { type: "dynamic", mass: 1 },
      },
    }),
  },
  {
    label: "Sphere",
    build: () => ({
      id: "sphere",
      name: "Sphere",
      components: {
        transform: { position: [0, 2, 0] },
        mesh: { geometry: "sphere", size: [0.5], material: { color: "#e06464" } },
        rigidBody: { type: "dynamic", mass: 1 },
      },
    }),
  },
  {
    label: "Plane",
    build: () => ({
      id: "plane",
      name: "Plane",
      components: {
        transform: { position: [0, 0, 0], rotation: [-Math.PI / 2, 0, 0] },
        mesh: { geometry: "plane", size: [10, 10], material: { color: "#3a3a3a" } },
      },
    }),
  },
  {
    label: "Point Light",
    build: () => ({
      id: "point-light",
      name: "Point Light",
      components: {
        transform: { position: [0, 4, 0] },
        light: { type: "point", intensity: 1, color: "#ffeebb", distance: 20 },
      },
    }),
  },
];

export function Toolbar(props: ToolbarProps) {
  return (
    <div className="toolbar">
      <h1>AI Game Engine</h1>
      <input
        value={props.sceneName}
        onChange={(e) => props.onRename(e.target.value)}
        style={{ width: 160 }}
      />
      {props.playing ? (
        <button className="danger" onClick={props.onStop}>
          ■ Stop
        </button>
      ) : (
        <button className="primary" onClick={props.onPlay}>
          ▶ Play
        </button>
      )}
      <button onClick={props.onLoad}>Load…</button>
      <button onClick={props.onSave}>Save</button>
      <span style={{ width: 12 }} />
      <span style={{ color: "var(--muted)" }}>Add:</span>
      {TEMPLATES.map((t) => (
        <button key={t.label} onClick={() => props.onAddEntity(t.build())}>
          + {t.label}
        </button>
      ))}
      <div className="spacer" />
      <span className="status">{props.status}</span>
    </div>
  );
}
