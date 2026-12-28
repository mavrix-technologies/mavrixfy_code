import { logEvent } from "@/lib/analytics";

export type AdErrorCategory = "no_fill" | "config_error" | "network" | "other";

export interface ParsedAdError {
  code: string;
  reason: string;
  phase: string;
  message: string;
  responseId?: string;
  category: AdErrorCategory;
  isNoFill: boolean;
  isConfigError: boolean;
}

const CONFIG_ERROR_REASONS = new Set([
  "invalid-request",
  "invalid-argument",
  "invalid-ad-string",
  "app-id-missing",
  "request-id-mismatch",
]);

const NO_FILL_REASONS = new Set(["no-fill", "mediation-no-fill"]);
const NETWORK_REASONS = new Set(["network-error", "timeout"]);

export function parseAdError(error: unknown): ParsedAdError {
  const err = (error && typeof error === "object" ? error : {}) as {
    code?: unknown;
    reason?: unknown;
    phase?: unknown;
    message?: unknown;
    responseInfo?: { responseId?: unknown } | null;
  };
  const code = typeof err.code === "string" && err.code.trim() ? err.code.trim() : "unknown";
  const reason =
    typeof err.reason === "string" && err.reason.trim()
      ? err.reason.trim()
      : code.startsWith("error-code-")
        ? code.slice("error-code-".length)
        : code;
  const phase = typeof err.phase === "string" && err.phase.trim() ? err.phase.trim() : "load";
  const message =
    typeof err.message === "string" && err.message.trim()
      ? err.message.trim()
      : error instanceof Error
        ? error.message
        : String(error ?? "Unknown ad error");
  const responseId =
    typeof err.responseInfo?.responseId === "string" && err.responseInfo.responseId.trim()
      ? err.responseInfo.responseId.trim()
      : undefined;

  const isNoFill = NO_FILL_REASONS.has(reason);
  const isConfigError = CONFIG_ERROR_REASONS.has(reason);
  const category: AdErrorCategory = isNoFill
    ? "no_fill"
    : isConfigError
      ? "config_error"
      : NETWORK_REASONS.has(reason)
        ? "network"
        : "other";

  return { code, reason, phase, message, responseId, category, isNoFill, isConfigError };
}

export function logAdEvent(format: string, message: string, details?: Record<string, unknown>): void {
  if (typeof __DEV__ === "undefined" || !__DEV__) return;
  if (details) {
    console.log(`[Ads][${format}] ${message}`, details);
  } else {
    console.log(`[Ads][${format}] ${message}`);
  }
}

export function reportAdLoadFailure(format: string, unitId: string, error: unknown): ParsedAdError {
  const parsed = parseAdError(error);
  if (typeof __DEV__ !== "undefined" && __DEV__) {
    console.warn(
      `[Ads][${format}] error unit=${unitId} category=${parsed.category} code=${parsed.code} reason=${parsed.reason} phase=${parsed.phase} message=${parsed.message}` +
        (parsed.responseId ? ` responseId=${parsed.responseId}` : ""),
    );
  }
  logEvent("ad_load_failed", {
    ad_format: format.slice(0, 40),
    ad_unit_id: unitId.slice(0, 100),
    error_code: parsed.code.slice(0, 60),
    error_reason: parsed.reason.slice(0, 60),
    error_phase: parsed.phase.slice(0, 20),
    error_category: parsed.category,
  });
  return parsed;
}
