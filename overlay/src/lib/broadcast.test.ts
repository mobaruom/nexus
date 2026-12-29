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

  it("stops notifying a listener after unsubscribe", async () => {
    const peer = new FakeBroadcastChannel("nexus-sync");
    const callback = vi.fn();
    const unsubscribe = subscribeChanges(callback);
    unsubscribe();

    peer.postMessage({ table: "tasks", id: "after-unsubscribe", at: 456 });

    expect(callback).not.toHaveBeenCalled();
    peer.close();
  });

  it("ignores malformed messages instead of forwarding them", async () => {
    const peer = new FakeBroadcastChannel("nexus-sync");
    const callback = vi.fn();
    const unsubscribe = subscribeChanges(callback);

    peer.postMessage(null);
    peer.postMessage({ table: "tasks", id: "missing-time" });
    peer.postMessage({ table: 42, id: "invalid-table", at: 1 });
    peer.postMessage({ table: "tasks", id: 42, at: 1 });
    peer.postMessage({ table: "tasks", id: "invalid-time", at: "now" });

    expect(callback).not.toHaveBeenCalled();
    unsubscribe();
    peer.close();
  });

  it("does not deliver messages from unrelated BroadcastChannel topics", async () => {
    const peer = new FakeBroadcastChannel("another-app");
    const callback = vi.fn();
    const unsubscribe = subscribeChanges(callback);

    peer.postMessage({ table: "tasks", id: "isolated", at: 789 });

    expect(callback).not.toHaveBeenCalled();
    unsubscribe();
    peer.close();
  });

  it("broadcasts updates and deletions with the affected record id", async () => {
    const peer = new FakeBroadcastChannel("nexus-sync");
    const messages: unknown[] = [];
    peer.addEventListener("message", (event) => messages.push(event.data));

    await db.tasks.add({ id: "task-lifecycle", title: "Initial title" });
    await db.tasks.update("task-lifecycle", { title: "Updated title" });
    await db.tasks.delete("task-lifecycle");

    expect(messages).toEqual(expect.arrayContaining([
      expect.objectContaining({ table: "tasks", id: "task-lifecycle" }),
    ]));
    expect(messages.filter((message) =>
      (message as { id?: string }).id === "task-lifecycle",
    )).toHaveLength(3);
    peer.close();
  });

});
