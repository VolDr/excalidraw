import { createStore, get, update } from "idb-keyval";

import type { LibraryItems } from "@excalidraw/excalidraw/types";
import { parseScene, type SceneFile } from "./scene";

export type Workspace = {
  scene: SceneFile;
  theme: "light" | "dark";
  library: LibraryItems;
};

type StoredWorkspace = Workspace & { schema: 1; revision: number };

// Use the same IndexedDB technology as the original app, but isolate this
// migration workspace from the production React user's existing databases.
const key = "workspace";
export class WorkspaceStorage {
  private store = createStore("excalidraw-svelte-workspace", "workspace");
  private revision: number | null = null;
  private pending: Promise<void> = Promise.resolve();
  private conflicted = false;

  async load(): Promise<Workspace | null> {
    const record = await get<StoredWorkspace>(key, this.store);
    if (!record) {
      this.revision = 0;
      return null;
    }
    if (record.schema !== 1 || !Number.isSafeInteger(record.revision) ||
        record.revision < 1 || !Array.isArray(record.library) ||
        (record.theme !== "light" && record.theme !== "dark")) {
      throw new Error("Сохранённая рабочая область имеет неизвестный формат.");
    }
    const scene = parseScene(JSON.stringify(record.scene));
    this.revision = record.revision;
    return { scene, theme: record.theme, library: record.library };
  }

  save(workspace: Workspace): Promise<void> {
    // All callers provide committed immutable document snapshots. The DB's
    // structured clone preserves embedded binary records and extension fields.
    const save = this.pending.catch(() => undefined).then(async () => {
      if (this.conflicted || this.revision === null) {
        throw new Error("Автосохранение недоступно. Сохраните файл вручную.");
      }
      const expected = this.revision;
      const next = expected + 1;
      await update<StoredWorkspace | undefined>(key, (previous) => {
        if ((previous?.revision ?? 0) !== expected) {
          this.conflicted = true;
          throw new Error("Рабочая область изменена в другой вкладке. Сохраните файл вручную.");
        }
        return { ...workspace, schema: 1, revision: next };
      }, this.store);
      this.revision = next;
    });
    this.pending = save;
    return save;
  }
}
