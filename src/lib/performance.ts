import { Platform } from "react-native";
import { hasNativeFirebaseApp } from "./nativeFirebase";

type PerfModule = typeof import("@react-native-firebase/perf");

let perfPromise: Promise<PerfModule | null> | undefined;

export interface PerfTraceHandle {
  stop: (
    metrics?: Record<string, number>,
    attributes?: Record<string, string | number | boolean | undefined>
  ) => Promise<void>;
}

const NOOP_TRACE: PerfTraceHandle = {
  stop: async () => {},
};

function getPerfModule(): Promise<PerfModule | null> {
  if (Platform.OS === "web" || !hasNativeFirebaseApp()) {
    return Promise.resolve(null);
  }
  perfPromise ??= import("@react-native-firebase/perf").catch(() => null);
  return perfPromise;
}

function sanitizeTraceName(name: string): string {
  return name.trim().replace(/[^a-zA-Z0-9_]/g, "_").slice(0, 100);
}

/**
 * Starts a Firebase Performance custom trace and returns an idempotent stop handle.
 */
export async function startPerfTrace(
  name: string,
  attributes?: Record<string, string | number | boolean | undefined>
): Promise<PerfTraceHandle> {
  const mod = await getPerfModule();
  if (!mod) return NOOP_TRACE;

  try {
    const perf = mod.getPerformance();
    const customTrace = mod.trace(perf, sanitizeTraceName(name));
    await customTrace.start();
    if (attributes) {
      for (const [key, value] of Object.entries(attributes)) {
        if (value !== undefined) {
          customTrace.putAttribute(key.slice(0, 40), String(value).slice(0, 100));
        }
      }
    }

    let stopped = false;
    return {
      stop: async (metrics, extraAttributes) => {
        if (stopped) return;
        stopped = true;
        try {
          if (extraAttributes) {
            for (const [key, value] of Object.entries(extraAttributes)) {
              if (value !== undefined) {
                customTrace.putAttribute(key.slice(0, 40), String(value).slice(0, 100));
              }
            }
          }
          if (metrics) {
            for (const [key, value] of Object.entries(metrics)) {
              if (Number.isFinite(value)) {
                customTrace.putMetric(key.slice(0, 100), Math.round(value));
              }
            }
          }
          await customTrace.stop();
        } catch {
          // Ignore trace stop errors on teardown.
        }
      },
    };
  } catch {
    return NOOP_TRACE;
  }
}

let coldStartTracePromise: Promise<PerfTraceHandle> | null = null;
let coldStartCompleted = false;

/**
 * Begins the app_cold_start trace once at boot.
 */
export function startColdStartTrace(): void {
  if (coldStartCompleted || coldStartTracePromise) return;
  coldStartTracePromise = startPerfTrace("app_cold_start", {
    platform: Platform.OS,
  });
}

/**
 * Completes the app_cold_start trace once the app becomes interactive.
 */
export function stopColdStartTrace(attributes?: Record<string, string | number | boolean | undefined>): void {
  if (coldStartCompleted) return;
  coldStartCompleted = true;
  const pending = coldStartTracePromise;
  coldStartTracePromise = null;
  if (!pending) return;
  void pending.then((trace) => trace.stop(undefined, attributes)).catch(() => {});
}
