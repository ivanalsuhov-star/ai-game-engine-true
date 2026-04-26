import type { AssetDef } from "../scene/types.js";

/**
 * Minimal asset registry. Maps asset ids to their declarations so the editor
 * and runtime can resolve textures / models / audio by id. Loading is
 * deferred to the renderer / audio system on-demand.
 */
export class AssetManager {
  private readonly assets = new Map<string, AssetDef>();

  register(def: AssetDef): void {
    this.assets.set(def.id, def);
  }

  get(id: string): AssetDef | undefined {
    return this.assets.get(id);
  }

  list(): AssetDef[] {
    return [...this.assets.values()];
  }

  remove(id: string): boolean {
    return this.assets.delete(id);
  }

  clear(): void {
    this.assets.clear();
  }
}
