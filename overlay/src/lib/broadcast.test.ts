// @vitest-environment jsdom
import "fake-indexeddb/auto";
import Dexie from "dexie";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

let db: typeof import("./db").db;

type MessageHandler = (event: MessageEvent) => void;

class FakeBroadcastChannel {
  static instances: FakeBroadcastChannel[] = [];
  readonly name: string;
  private listeners = new Set<MessageHandler>();

  constructor(name: string) {
    this.name = name;
    FakeBroadcastChannel.instances.push(this);
  }

  addEventListener(type: string, listener: MessageHandler) {
    if (type === "message") this.listeners.add(listener);
  }

  removeEventListener(type: string, listener: MessageHandler) {
    if (type === "message") this.listeners.delete(listener);
  }

  postMessage(data: unknown) {
    for (const peer of FakeBroadcastChannel.instances) {
      if (peer === this || peer.name !== this.name) continue;
      for (const listener of peer.listeners) {
        listener({ data } as MessageEvent);
      }
    }
  }

  close() {
    FakeBroadcastChannel.instances = FakeBroadcastChannel.instances.filter(
      (instance) => instance !== this,
    );
    this.listeners.clear();
  }
}

let subscribeChanges: typeof import("./broadcast").subscribeChanges;

beforeAll(async () => {
  vi.stubGlobal("BroadcastChannel", FakeBroadcastChannel);
  Dexie.dependencies.indexedDB = globalThis.indexedDB;
  Dexie.dependencies.IDBKeyRange = globalThis.IDBKeyRange;
  ({ db } = await import("./db"));
  ({ subscribeChanges } = await import("./broadcast"));
});

afterAll(() => {
  vi.unstubAllGlobals();
});

beforeEach(async () => {
  await db.delete();
  await db.open();
});

describe("Nexus cross-tab synchronization", () => {
  it("receives changes published by another tab", async () => {
    const peer = new FakeBroadcastChannel("nexus-sync");
    const received = new Promise<{ table: string; id: string; at: number }>(
      (resolve) => {
        const unsubscribe = subscribeChanges((change) => {
          unsubscribe();
          resolve(change);
        });
      },
    );

    peer.postMessage({ table: "tasks", id: "task-42", at: 123 });

    await expect(received).resolves.toMatchObject({
      table: "tasks",
      id: "task-42",
      at: 123,
    });
    peer.close();
  });

  it("broadcasts IndexedDB writes to other tabs", async () => {
    const peer = new FakeBroadcastChannel("nexus-sync");
    const messages: unknown[] = [];
    peer.addEventListener("message", (event) => messages.push(event.data));

    await db.tasks.add({ id: "task-remote", title: "Test synchronisation" });

    expect(messages).toContainEqual(
      expect.objectContaining({
        table: "tasks",
        id: "task-remote",
      }),
    );
    peer.close();
  });
});
