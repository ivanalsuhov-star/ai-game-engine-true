# AI Game Engine

A small, AI-first 3D game engine for the web. Inspired by Unreal's
"editor + scenes + components" workflow but built so that **AI agents and LLMs
can autonomously create, modify, and run games** through a structured
interface — not by stitching together hidden binary tools.

- **Renderer:** [Three.js](https://threejs.org/) (WebGL)
- **Physics:** [cannon-es](https://pmndrs.github.io/cannon-es/)
- **Editor:** React + Vite GUI (scene tree, inspector, viewport, play/stop)
- **Agent layer:** REST API + `aige` CLI + JSON Schema for the scene format
- **Scenes:** versioned, human- and machine-readable JSON

## Layout

```
packages/
  engine/   Core: ECS, scene format, physics, renderer, scripting
  editor/   React-based GUI for human game makers
  agent/    CLI + REST server for AI agents to drive the engine
schemas/
  scene.schema.json   JSON Schema for the scene format
examples/
  spinning-cube/      Minimal scripted scene
  falling-tower/      Physics demo
```

## Quick start (humans)

```bash
pnpm install
pnpm --filter @aige/engine build      # transpile core (needed by editor & agent)
pnpm dev:editor                       # opens http://localhost:5173
```

In the editor:

1. Click **+ Cube / Sphere / Plane / Point Light** in the toolbar to add objects.
2. Click an entity in the **Scene** panel on the left to select it.
3. Edit its components in the **Inspector** on the right.
4. Hit **▶ Play** to run physics & scripts; **■ Stop** to return to edit mode.
5. Use **Save** to download `scene.json`, **Load…** to open one.

## Quick start (AI agents)

The `aige` CLI is the canonical agent-facing interface. It treats a directory
as a *project* containing one `scene.json` and operates on it with structured
commands. Every command writes JSON to stdout.

```bash
# 1. Initialize a new project (scene with camera, ground, lights pre-populated)
pnpm aige -p mygame init "My Game"

# 2. List entities
pnpm aige -p mygame list

# 3. Add a bouncing ball
pnpm aige -p mygame add '{
  "id": "ball",
  "components": {
    "transform": { "position": [0, 5, 0] },
    "mesh": { "geometry": "sphere", "size": [0.5], "material": {"color":"#e06464"} },
    "rigidBody": { "type": "dynamic", "mass": 1, "restitution": 0.7 }
  }
}'

# 4. Patch a single component
pnpm aige -p mygame set ball transform '{"position":[2,8,0]}'

# 5. Run the scene headlessly (physics only) and inspect end state
pnpm aige -p mygame simulate --seconds 1.5

# 6. Validate the scene against the schema
pnpm aige -p mygame validate
```

Or talk to the engine over HTTP — start the REST server once, then send JSON:

```bash
pnpm aige -p mygame serve --port 7777
```

```bash
curl http://localhost:7777/scene
curl -X POST http://localhost:7777/scene/entities \
  -H 'Content-Type: application/json' \
  -d '{"id":"cube","components":{"mesh":{"geometry":"box"}}}'
curl -X POST http://localhost:7777/simulate \
  -H 'Content-Type: application/json' -d '{"seconds":1}'
```

The full REST surface is documented in [`AGENTS.md`](./AGENTS.md). The scene
format is documented in [`schemas/scene.schema.json`](./schemas/scene.schema.json).

## Programmatic API

Drive the engine directly from JavaScript / TypeScript:

```ts
import { Engine, addEntity, emptyScene } from "@aige/engine";

let scene = emptyScene("Demo");
scene = addEntity(scene, {
  id: "cam",
  components: {
    transform: { position: [0, 4, 8] },
    camera: { type: "perspective", fov: 60, active: true },
  },
});
scene = addEntity(scene, {
  id: "ball",
  components: {
    transform: { position: [0, 5, 0] },
    mesh: { geometry: "sphere", size: [0.5] },
    rigidBody: { type: "dynamic", mass: 1 },
  },
});

const canvas = document.querySelector("canvas")!;
const engine = new Engine(scene, { canvas });
engine.registerScript("spin", () => ({
  update({ entity, dt }) {
    const r = entity.components.transform!.rotation ?? [0, 0, 0];
    entity.components.transform!.rotation = [r[0], r[1] + dt, r[2]];
  },
}));
engine.start();
```

For Node / CI use the headless entry:

```ts
import { HeadlessEngine } from "@aige/engine/headless";
const eng = new HeadlessEngine(scene);
eng.run(2.0); // simulate 2 seconds of physics
```

## Scene format (v1)

Every game is a single JSON document. The full schema lives in
[`schemas/scene.schema.json`](./schemas/scene.schema.json); a minimal scene:

```json
{
  "version": 1,
  "name": "Hello",
  "settings": { "gravity": [0, -9.81, 0] },
  "entities": [
    {
      "id": "cam",
      "components": {
        "transform": { "position": [0, 1, 5] },
        "camera": { "type": "perspective", "active": true }
      }
    }
  ]
}
```

Built-in components: `transform`, `mesh`, `light`, `camera`, `rigidBody`,
`script`. See `packages/engine/src/scene/types.ts` for exact TypeScript types.

## Development

```bash
pnpm install                  # install all workspace deps
pnpm -r build                 # build everything (engine, editor, agent)
pnpm test                     # run the full test suite (vitest)
pnpm typecheck                # tsc --noEmit across all packages
pnpm lint                     # eslint
```

CI runs lint + typecheck + tests + builds on every push.

## License

MIT
