# AGENTS — AI Agent Interface

This document is the **contract** between the AI Game Engine and any AI agent
that wants to drive it. If you are an LLM reading this in-context, treat it as
authoritative.

## Mental model

A game is a single JSON file (`scene.json`). Editing the game means editing
this JSON. The engine never has hidden state — what's in `scene.json` is the
game.

A scene contains **entities**. Each entity has an `id` (the stable handle you
use in patches) and a bag of **components** that give it behavior:

| Component   | Purpose                                                  |
| ----------- | -------------------------------------------------------- |
| `transform` | position / rotation / scale                              |
| `mesh`      | what to render (box / sphere / plane / cylinder)         |
| `light`     | ambient / directional / point                            |
| `camera`    | perspective / orthographic, mark `active: true` to use   |
| `rigidBody` | static / dynamic / kinematic — drives physics            |
| `script`    | named script registered on the engine, plus `params`     |

Every scene operation goes through `validateScene()` — invalid input is
rejected with a path-prefixed error message (e.g. `$.entities[2].rigidBody.type: rigidBody.type must be one of static, dynamic, kinematic`).

## Three ways to drive the engine

### 1) CLI — `aige`

Designed for shell-based agents. Every command emits JSON. Examples:

```bash
aige -p mygame init "My Game"
aige -p mygame list
aige -p mygame get ball
aige -p mygame add '{"id":"box","components":{"mesh":{"geometry":"box"}}}'
aige -p mygame patch ball '{"name":"The Ball","tags":["enemy"]}'
aige -p mygame set ball transform '{"position":[1,2,3]}'
aige -p mygame set ball rigidBody null     # remove a component
aige -p mygame remove ball
aige -p mygame simulate --seconds 1
aige -p mygame validate
aige -p mygame serve --port 7777
```

`-p / --project` defaults to the current working directory. The CLI exits
non-zero on any validation error so it composes well with shell pipelines.

### 2) REST API

Start it with `aige serve` (or `pnpm dev:agent`). All bodies are JSON.

| Method   | Path                                          | Body               | Returns                   |
| -------- | --------------------------------------------- | ------------------ | ------------------------- |
| `GET`    | `/health`                                     |                    | `{ ok: true }`            |
| `GET`    | `/scene`                                      |                    | full Scene                |
| `PUT`    | `/scene`                                      | full Scene         | the validated Scene       |
| `GET`    | `/scene/entities`                             |                    | `EntityDef[]`             |
| `POST`   | `/scene/entities`                             | `EntityDef`        | the added entity          |
| `GET`    | `/scene/entities/:id`                         |                    | `EntityDef` or 404        |
| `PATCH`  | `/scene/entities/:id`                         | `Partial<Entity>`  | updated entity            |
| `DELETE` | `/scene/entities/:id`                         |                    | `{ ok: true }`            |
| `PUT`    | `/scene/entities/:id/components/:name`        | component patch    | updated entity            |
| `DELETE` | `/scene/entities/:id/components/:name`        |                    | updated entity            |
| `POST`   | `/simulate`                                   | `{ seconds, dt }`  | `{ ticks, entities[] }`   |
| `GET`    | `/schema`                                     |                    | the JSON Schema           |

Validation errors return `400` with `{ "error": "...path: message..." }`.
Missing entities return `404`.

### 3) Programmatic (`@aige/engine`, `@aige/agent`)

Import from the workspace packages directly. The `headless` entry of `@aige/engine`
is safe to import from Node and never touches three.js.

```ts
import { addEntity, HeadlessEngine, validateScene } from "@aige/engine/headless";
import { initProject, simulate, resolveProject } from "@aige/agent";
```

## Scene format reference

```ts
// version is locked at 1 and gates schema-breaking changes
type Scene = {
  version: 1;
  name: string;
  settings?: {
    gravity?: [number, number, number];   // default [0,-9.81,0]
    background?: string;                  // CSS color, default "#1a1a1a"
    ambientColor?: string;
    ambientIntensity?: number;
  };
  assets?: { id: string; kind: "texture" | "model" | "audio"; url: string }[];
  entities: EntityDef[];
};

type EntityDef = {
  id: string;             // unique within the scene; immutable
  name?: string;          // human-readable
  parent?: string;        // optional parent id
  tags?: string[];        // free-form, useful for `findByTag()`
  components: ComponentMap;
};
```

For exact component shapes see
[`packages/engine/src/scene/types.ts`](./packages/engine/src/scene/types.ts) and
[`schemas/scene.schema.json`](./schemas/scene.schema.json).

## Patterns for AI agents

### Building a level from scratch

```bash
aige init "Platformer"
aige add '{"id":"player","components":{"transform":{"position":[0,2,0]},"mesh":{"geometry":"box","size":[0.6,1.2,0.6],"material":{"color":"#4ea1ff"}},"rigidBody":{"type":"dynamic","mass":1}}}'
aige add '{"id":"plat-1","components":{"transform":{"position":[3,1,0]},"mesh":{"geometry":"box","size":[3,0.5,3],"material":{"color":"#3a3a3a"}},"rigidBody":{"type":"static"}}}'
aige simulate --seconds 1   # sanity check that the player falls onto the platform
```

### Iterating on an existing scene

Always read first, then patch. Component patches are *merged* into the existing
component, so you only need to send the fields you're changing:

```bash
aige get player
aige set player transform '{"position":[0,5,0]}'  # only position changes
aige simulate --seconds 0.5                        # verify your edit
```

### Verifying behavior without a browser

`simulate` runs scripts + physics headlessly and returns the final position &
rotation of every entity. Use it as your test loop. It never opens a window
and is safe to call thousands of times.

### Common mistakes

- **Forgetting `version: 1`** when sending a full scene to `PUT /scene`.
- **Setting `camera.active` on multiple cameras** — only the last one wins, but
  you should mark exactly one as active.
- **Putting required fields in a patch when the component already exists** —
  patches are merged, so e.g. `set ball mesh '{"size":[2,2,2]}'` is fine even
  though `mesh.geometry` is required (it's already there).
- **Using floating-point ids** — `id` is always a string.
