import type { World } from "./World.js";

/**
 * A System is a chunk of behavior that runs every tick. Systems read & write
 * entity components on the world. They are the only place mutation happens.
 */
export interface System {
  readonly name: string;
  /** Called once when the system is added to the engine. */
  init?(world: World): void;
  /** Called every tick with the elapsed seconds since the previous tick. */
  update(world: World, dt: number): void;
  /** Called when the engine is disposed. */
  dispose?(): void;
}
