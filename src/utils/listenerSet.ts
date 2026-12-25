import { logger } from "@/lib/logger";

export interface ListenerSet<T> {
  subscribe(listener: (value: T) => void): () => void;
  notify(value: T): void;
  readonly size: number;
}

/** Shared pub/sub listener registry with isolated per-listener error handling. */
export function createListenerSet<T>(tag: string): ListenerSet<T> {
  const listeners = new Set<(value: T) => void>();
  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    notify(value) {
      listeners.forEach((listener) => {
        try {
          listener(value);
        } catch (error) {
          logger.warn(`[${tag}] Listener error:`, error);
        }
      });
    },
    get size() {
      return listeners.size;
    },
  };
}
