type AnalyticsWriter = (name: string, params?: Record<string, unknown>) => void;

let writerPromise: Promise<AnalyticsWriter | null> | undefined;

export async function sendAnalyticsEvent(name: string, params?: Record<string, unknown>) {
  writerPromise ??= (async (): Promise<AnalyticsWriter | null> => {
    const [{ getAnalytics, isSupported, logEvent }, { default: app }] = await Promise.all([
      import("firebase/analytics"),
      import("./firebase"),
    ]);
    if (!(await isSupported())) return null;

    const analytics = getAnalytics(app);
    return (eventName, eventParams) => logEvent(analytics, eventName, eventParams);
  })();

  const write = await writerPromise;
  write?.(name, params);
}
