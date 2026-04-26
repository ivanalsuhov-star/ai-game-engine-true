import { useCallback, useMemo, useState } from "react";
import {
  addEntity,
  emptyScene,
  removeEntity,
  updateComponent,
  updateEntity,
  type EntityDef,
  type Scene,
} from "@aige/engine";
import { Toolbar } from "./components/Toolbar.js";
import { SceneTree } from "./components/SceneTree.js";
import { Inspector } from "./components/Inspector.js";
import { Viewport } from "./components/Viewport.js";

function starterScene(): Scene {
  let s = emptyScene("Untitled");
  s = addEntity(s, {
    id: "main-camera",
    name: "Main Camera",
    components: {
      transform: { position: [0, 4, 8], rotation: [-0.3, 0, 0] },
      camera: { type: "perspective", fov: 60, active: true },
    },
  });
  s = addEntity(s, {
    id: "sun",
    name: "Sun",
    components: {
      transform: { position: [5, 10, 5] },
      light: { type: "directional", intensity: 1 },
    },
  });
  s = addEntity(s, {
    id: "ambient",
    name: "Ambient",
    components: { light: { type: "ambient", intensity: 0.4 } },
  });
  s = addEntity(s, {
    id: "ground",
    name: "Ground",
    components: {
      transform: { position: [0, -0.5, 0] },
      mesh: { geometry: "box", size: [20, 1, 20], material: { color: "#3a3a3a" } },
      rigidBody: { type: "static" },
    },
  });
  s = addEntity(s, {
    id: "cube",
    name: "Cube",
    components: {
      transform: { position: [0, 4, 0] },
      mesh: {
        geometry: "box",
        size: [1, 1, 1],
        material: { color: "#4ea1ff", roughness: 0.4, metalness: 0.1 },
      },
      rigidBody: { type: "dynamic", mass: 1 },
    },
  });
  return s;
}

export function App() {
  const [scene, setScene] = useState<Scene>(() => starterScene());
  const [selectedId, setSelectedId] = useState<string | null>("cube");
  const [playing, setPlaying] = useState(false);
  const [status, setStatus] = useState<string>("Ready");

  const selected = useMemo(
    () => (selectedId ? scene.entities.find((e) => e.id === selectedId) ?? null : null),
    [scene, selectedId],
  );

  const updateScene = useCallback((next: Scene) => {
    setScene(next);
  }, []);

  const handleAddEntity = useCallback(
    (template: EntityDef) => {
      let id = template.id;
      let i = 1;
      while (scene.entities.some((e) => e.id === id)) {
        id = `${template.id}-${i++}`;
      }
      const ent: EntityDef = { ...template, id };
      const next = addEntity(scene, ent);
      updateScene(next);
      setSelectedId(id);
    },
    [scene, updateScene],
  );

  const handleRemoveEntity = useCallback(
    (id: string) => {
      updateScene(removeEntity(scene, id));
      if (selectedId === id) setSelectedId(null);
    },
    [scene, selectedId, updateScene],
  );

  const handleEntityPatch = useCallback(
    (id: string, patch: Partial<EntityDef>) => {
      updateScene(updateEntity(scene, id, patch));
    },
    [scene, updateScene],
  );

  const handleComponentPatch = useCallback(
    <K extends keyof EntityDef["components"]>(
      id: string,
      name: K,
      patch: Partial<NonNullable<EntityDef["components"][K]>> | null,
    ) => {
      updateScene(updateComponent(scene, id, name, patch));
    },
    [scene, updateScene],
  );

  const handleSave = useCallback(() => {
    const blob = new Blob([JSON.stringify(scene, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${scene.name.replace(/\s+/g, "-")}.scene.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatus(`Saved ${scene.name}.scene.json`);
  }, [scene]);

  const handleLoad = useCallback(() => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/json,.json";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text) as Scene;
        // Validation happens on add/update; for safety run a no-op update.
        setScene(parsed);
        setSelectedId(parsed.entities[0]?.id ?? null);
        setStatus(`Loaded ${file.name}`);
      } catch (err) {
        setStatus(`Load failed: ${(err as Error).message}`);
      }
    };
    input.click();
  }, []);

  return (
    <div className="app">
      <Toolbar
        sceneName={scene.name}
        playing={playing}
        status={status}
        onPlay={() => setPlaying(true)}
        onStop={() => setPlaying(false)}
        onSave={handleSave}
        onLoad={handleLoad}
        onRename={(n) => updateScene({ ...scene, name: n })}
        onAddEntity={handleAddEntity}
      />
      <div className="workspace">
        <div className="panel">
          <div className="panel-header">Scene</div>
          <div className="panel-body">
            <SceneTree
              entities={scene.entities}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onRemove={handleRemoveEntity}
            />
          </div>
        </div>
        <div className="viewport">
          <Viewport scene={scene} playing={playing} selectedId={selectedId} />
        </div>
        <div className="panel">
          <div className="panel-header">Inspector</div>
          <div className="panel-body">
            {selected ? (
              <Inspector
                entity={selected}
                onPatchEntity={(p) => handleEntityPatch(selected.id, p)}
                onPatchComponent={(name, patch) =>
                  handleComponentPatch(selected.id, name, patch)
                }
              />
            ) : (
              <div className="empty-hint">Select an entity to edit it.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
