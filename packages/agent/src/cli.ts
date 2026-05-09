#!/usr/bin/env node
/**
 * `aige` — Command-line interface for the AI Game Engine.
 *
 * Designed to be ergonomic for AI agents: every command writes machine-
 * readable JSON to stdout and accepts JSON arguments. Pair with `jq` or
 * direct API calls.
 */

import { Command } from "commander";
import {
  addEntityCmd,
  getEntityCmd,
  initProject,
  listEntities,
  patchEntityCmd,
  readScene,
  removeEntityCmd,
  resolveProject,
  setComponentCmd,
  simulate,
} from "./api.js";
import { startServer } from "./server.js";
import type { ComponentMap, EntityDef } from "@aige/engine/headless";

function parseJson<T>(raw: string, what: string): T {
  try {
    return JSON.parse(raw) as T;
  } catch (err) {
    throw new Error(`Invalid JSON for ${what}: ${(err as Error).message}`);
  }
}

const program = new Command();
program
  .name("aige")
  .description("AI Game Engine — agent-friendly CLI")
  .option("-p, --project <dir>", "project root (defaults to cwd)", ".")
  .version("0.1.0");

program
  .command("init")
  .description("Initialize a new game project (writes scene.json)")
  .argument("[name]", "scene name", "MyGame")
  .action(async (name: string, _opts, cmd) => {
    const project = resolveProject(cmd.parent?.opts().project);
    const scene = await initProject(project, name);
    console.log(JSON.stringify({ ok: true, scenePath: project.scenePath, scene }, null, 2));
  });

program
  .command("scene")
  .description("Print the full scene JSON")
  .action(async (_opts, cmd) => {
    const project = resolveProject(cmd.parent?.opts().project);
    console.log(JSON.stringify(await readScene(project), null, 2));
  });

program
  .command("list")
  .description("List entities in the scene")
  .action(async (_opts, cmd) => {
    const project = resolveProject(cmd.parent?.opts().project);
    console.log(JSON.stringify(await listEntities(project), null, 2));
  });

program
  .command("get")
  .description("Print one entity by id")
  .argument("<id>")
  .action(async (id: string, _opts, cmd) => {
    const project = resolveProject(cmd.parent?.opts().project);
    const e = await getEntityCmd(project, id);
    if (!e) {
      console.error(`Entity "${id}" not found`);
      process.exitCode = 1;
      return;
    }
    console.log(JSON.stringify(e, null, 2));
  });

program
  .command("add")
  .description("Add an entity from a JSON literal")
  .argument("<json>", 'e.g. \'{"id":"cube","components":{"mesh":{"geometry":"box"}}}\'')
  .action(async (json: string, _opts, cmd) => {
    const project = resolveProject(cmd.parent?.opts().project);
    const entity = parseJson<EntityDef>(json, "entity");
    await addEntityCmd(project, entity);
    console.log(JSON.stringify({ ok: true, added: entity.id }));
  });

program
  .command("remove")
  .description("Remove an entity by id")
  .argument("<id>")
  .action(async (id: string, _opts, cmd) => {
    const project = resolveProject(cmd.parent?.opts().project);
    await removeEntityCmd(project, id);
    console.log(JSON.stringify({ ok: true, removed: id }));
  });

program
  .command("patch")
  .description("Patch entity fields (name/parent/tags)")
  .argument("<id>")
  .argument("<json>", 'e.g. \'{"name":"Hero"}\'')
  .action(async (id: string, json: string, _opts, cmd) => {
    const project = resolveProject(cmd.parent?.opts().project);
    const patch = parseJson<Partial<EntityDef>>(json, "patch");
    await patchEntityCmd(project, id, patch);
    console.log(JSON.stringify({ ok: true, patched: id }));
  });

program
  .command("set")
  .description("Set/merge a component on an entity")
  .argument("<id>")
  .argument("<component>", "transform | mesh | light | camera | rigidBody | script")
  .argument("<json>", 'component JSON, or "null" to remove')
  .action(async (id: string, name: string, json: string, _opts, cmd) => {
    const project = resolveProject(cmd.parent?.opts().project);
    const patch = json === "null" ? null : parseJson<unknown>(json, "component");
    await setComponentCmd(project, id, name as keyof ComponentMap, patch as never);
    console.log(JSON.stringify({ ok: true, entity: id, component: name }));
  });

program
  .command("simulate")
  .description("Run the scene headlessly and print final entity transforms")
  .option("-s, --seconds <n>", "simulation duration", "1")
  .option("-d, --dt <n>", "timestep", String(1 / 60))
  .action(async (opts: { seconds: string; dt: string }, cmd) => {
    const project = resolveProject(cmd.parent?.opts().project);
    const result = await simulate(project, Number(opts.seconds), Number(opts.dt));
    console.log(JSON.stringify(result, null, 2));
  });

program
  .command("validate")
  .description("Validate scene.json — exits non-zero on error")
  .action(async (_opts, cmd) => {
    const project = resolveProject(cmd.parent?.opts().project);
    await readScene(project);
    console.log(JSON.stringify({ ok: true }));
  });

program
  .command("serve")
  .description("Start the REST server for live agent editing")
  .option("-P, --port <n>", "port", "7777")
  .action(async (opts: { port: string }, cmd) => {
    const project = resolveProject(cmd.parent?.opts().project);
    await startServer({ projectRoot: project.root, port: Number(opts.port) });
  });

async function main() {
  try {
    await program.parseAsync(process.argv);
  } catch (err) {
    console.error((err as Error).message);
    process.exit(1);
  }
}

const isMain = (() => {
  try {
    return import.meta.url === `file://${process.argv[1]}`;
  } catch {
    return false;
  }
})();
if (isMain) void main();
