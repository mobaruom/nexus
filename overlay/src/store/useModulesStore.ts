import { create } from "zustand";
import { db, type ModuleRecord } from "../lib/db";
import { subscribeChanges } from "../lib/broadcast";

interface ModulesState {
  modules: ModuleRecord[];
  loaded: boolean;
  load: () => Promise<void>;
  update: (id: string, patch: Partial<ModuleRecord>) => Promise<void>;
}

let unsubscribeSync: (() => void) | null = null;

export const useModulesStore = create<ModulesState>((set, get) => ({
  modules: [],
  loaded: false,
  load: async () => {
    const modules = await db.modules.orderBy("order").toArray();
    set({ modules, loaded: true });
    if (!unsubscribeSync) {
      unsubscribeSync = subscribeChanges((change) => {
        if (change.table === "modules") void get().load();
      });
    }
  },
  update: async (id, patch) => {
    await db.modules.update(id, patch);
    set((state) => ({
      modules: state.modules.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    }));
  },
}));
