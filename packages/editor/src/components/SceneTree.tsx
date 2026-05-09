import type { EntityDef } from "@aige/engine";

export interface SceneTreeProps {
  entities: EntityDef[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
}

function entityIcon(e: EntityDef): string {
  if (e.components.camera) return "📷";
  if (e.components.light) return "💡";
  if (e.components.mesh) {
    switch (e.components.mesh.geometry) {
      case "box":
        return "■";
      case "sphere":
        return "●";
      case "plane":
        return "▭";
      case "cylinder":
        return "▮";
    }
  }
  return "•";
}

export function SceneTree(props: SceneTreeProps) {
  if (props.entities.length === 0) {
    return <div className="empty-hint">Empty scene. Use the toolbar to add entities.</div>;
  }
  return (
    <div>
      {props.entities.map((e) => (
        <div
          key={e.id}
          className={`entity-row ${e.id === props.selectedId ? "selected" : ""}`}
          onClick={() => props.onSelect(e.id)}
        >
          <span style={{ marginRight: 6, width: 16 }}>{entityIcon(e)}</span>
          <span style={{ flex: 1 }}>{e.name ?? e.id}</span>
          <span className="badge">{e.id}</span>
          <button
            onClick={(ev) => {
              ev.stopPropagation();
              if (confirm(`Delete entity "${e.id}"?`)) props.onRemove(e.id);
            }}
            style={{ marginLeft: 6, padding: "1px 6px", fontSize: 10 }}
            title="Delete entity"
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
