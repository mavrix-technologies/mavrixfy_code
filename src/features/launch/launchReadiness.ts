export type LaunchReadySnapshot = { ready: boolean; allowLaunchAd: boolean };

let snapshot: LaunchReadySnapshot = { ready: false, allowLaunchAd: false };
const listeners = new Set<() => void>();

export function publishLaunchReady(allowLaunchAd: boolean): void {
  if (snapshot.ready && snapshot.allowLaunchAd === allowLaunchAd) return;
  snapshot = { ready: true, allowLaunchAd };
  listeners.forEach((listener) => listener());
}

export function subscribeLaunchReady(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getLaunchReadySnapshot(): LaunchReadySnapshot {
  return snapshot;
}
