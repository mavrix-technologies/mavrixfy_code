import { sendAnalyticsEvent } from "./analyticsClient";

export function logEvent(eventName: string, params?: Record<string, unknown>) {
  // Analytics is optional in browsers and development clients.
  void sendAnalyticsEvent(eventName, params).catch(() => {});
}

export function logAppOpen() {
  logEvent("app_open");
}

export function logScreenView(screenName: string, screenClass?: string) {
  logEvent("screen_view", {
    screen_name: screenName,
    screen_class: screenClass || screenName,
  });
}

export function logLogin(method: string) {
  logEvent("login", { method });
}

export function logSignUp(method: string) {
  logEvent("sign_up", { method });
}
