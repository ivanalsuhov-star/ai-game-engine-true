/**
 * REST server exposing the scene API for AI agents.
 *
 * Endpoints:
 *   GET    /scene                              read the full scene
 *   PUT    /scene                              replace the full scene
 *   GET    /scene/entities                     list entities
 *   POST   /scene/entities                     add an entity
 *   GET    /scene/entities/:id                 fetch one entity
 *   PATCH  /scene/entities/:id                 patch entity fields
 *   DELETE /scene/entities/:id                 remove entity
 *   PUT    /scene/entities/:id/components/:n   set/replace a component
 *   DELETE /scene/entities/:id/components/:n   remove a component
 *   POST   /simulate                           headless physics run, returns end state
 *   GET    /schema                             JSON Schema for the scene format
 */

import express, { type Express, type Request, type Response } from "express";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  validateScene,
  type ComponentMap,
  type EntityDef,
} from "@aige/engine/headless";
import {
  addEntityCmd,
  getEntityCmd,
  listEntities,
  patchEntityCmd,
  readScene,
  removeEntityCmd,
  resolveProject,
  setComponentCmd,
  simulate,
  writeScene,
  type ProjectPaths,
} from "./api.js";

export interface ServerOptions {
  projectRoot: string;
  schemaPath?: string;
}

export function createApp(options: ServerOptions): Express {
  const project: ProjectPaths = resolveProject(options.projectRoot);
  const app = express();
  app.use(express.json({ limit: "16mb" }));

  const wrap =
    (handler: (req: Request, res: Response) => Promise<unknown>) =>
    async (req: Request, res: Response) => {
      try {
        const out = await handler(req, res);
        if (!res.headersSent) res.json(out);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const status = /not found/i.test(msg) ? 404 : 400;
        res.status(status).json({ error: msg });
      }
    };

  app.get("/health", (_req, res) => res.json({ ok: true }));

  app.get("/scene", wrap(async () => readScene(project)));

  app.put(
    "/scene",
    wrap(async (req) => {
      const scene = validateScene(req.body);
      await writeScene(project, scene);
      return scene;
    }),
  );

  app.get("/scene/entities", wrap(async () => listEntities(project)));

  app.post(
    "/scene/entities",
    wrap(async (req) => {
      const entity = req.body as EntityDef;
      await addEntityCmd(project, entity);
      return entity;
    }),
  );

  app.get(
    "/scene/entities/:id",
    wrap(async (req) => {
      const id = req.params.id ?? "";
      const e = await getEntityCmd(project, id);
      if (!e) throw new Error(`Entity "${id}" not found`);
      return e;
    }),
  );

  app.patch(
    "/scene/entities/:id",
    wrap(async (req) => {
      const id = req.params.id ?? "";
      await patchEntityCmd(project, id, req.body as Partial<EntityDef>);
      return getEntityCmd(project, id);
    }),
  );

  app.delete(
    "/scene/entities/:id",
    wrap(async (req) => {
      const id = req.params.id ?? "";
      await removeEntityCmd(project, id);
      return { ok: true };
    }),
  );

  app.put(
    "/scene/entities/:id/components/:name",
    wrap(async (req) => {
      const id = req.params.id ?? "";
      const name = (req.params.name ?? "") as keyof ComponentMap;
      await setComponentCmd(project, id, name, req.body as never);
      return getEntityCmd(project, id);
    }),
  );

  app.delete(
    "/scene/entities/:id/components/:name",
    wrap(async (req) => {
      const id = req.params.id ?? "";
      const name = (req.params.name ?? "") as keyof ComponentMap;
      await setComponentCmd(project, id, name, null);
      return getEntityCmd(project, id);
    }),
  );

  app.post(
    "/simulate",
    wrap(async (req) => {
      const seconds = Number(req.body?.seconds ?? 1);
      const dt = Number(req.body?.dt ?? 1 / 60);
      return simulate(project, seconds, dt);
    }),
  );

  app.get(
    "/schema",
    wrap(async () => {
      const schemaPath =
        options.schemaPath ??
        path.resolve(
          path.dirname(fileURLToPath(import.meta.url)),
          "../../../schemas/scene.schema.json",
        );
      const text = await fs.readFile(schemaPath, "utf8");
      return JSON.parse(text);
    }),
  );

  return app;
}

export async function startServer(
  options: ServerOptions & { port?: number },
): Promise<{ port: number; close: () => Promise<void> }> {
  const app = createApp(options);
  const port = options.port ?? Number(process.env.PORT ?? 7777);
  return new Promise((resolve) => {
    const srv = app.listen(port, () => {
      const addr = srv.address();
      const actualPort = typeof addr === "object" && addr ? addr.port : port;
      // eslint-disable-next-line no-console
      console.log(
        `[aige-agent] REST server listening on http://localhost:${actualPort}`,
      );
      resolve({
        port: actualPort,
        close: () =>
          new Promise<void>((r, rej) =>
            srv.close((e) => (e ? rej(e) : r())),
          ),
      });
    });
  });
}

const isMain = (() => {
  try {
    return import.meta.url === `file://${process.argv[1]}`;
  } catch {
    return false;
  }
})();
if (isMain) {
  const root = process.env.AIGE_PROJECT_ROOT ?? process.cwd();
  startServer({ projectRoot: root }).catch((err) => {
    // eslint-disable-next-line no-console
    console.error(err);
    process.exit(1);
  });
}
