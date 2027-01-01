import { AsyncLocalStorage } from "node:async_hooks";
import type { BackupBundle } from "../types";
import type { DeskFile } from "./desk-store";

export type DeskBackend = {
  uid?: string;
  read: () => Promise<DeskFile>;
  write: (bundle: BackupBundle, revision?: number) => Promise<DeskFile>;
  update: (mutator: (bundle: BackupBundle) => void | Promise<void>) => Promise<DeskFile>;
};

const storage = new AsyncLocalStorage<DeskBackend>();

export function currentDeskBackend(): DeskBackend | undefined {
  return storage.getStore();
}

export function runWithDeskBackend<T>(backend: DeskBackend, fn: () => Promise<T>): Promise<T> {
  return storage.run(backend, fn);
}
