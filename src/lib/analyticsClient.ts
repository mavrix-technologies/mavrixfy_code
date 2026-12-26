type AnalyticsWriter = (name: string, params?: Record<string, unknown>) => void;
type AnalyticsPropsWriter = (properties: Record<string, string | null>) => void;
type AnalyticsUserIdWriter = (userId: string | null) => void;

let analyticsClientsPromise: Promise<{
  write: AnalyticsWriter;
  setProps: AnalyticsPropsWriter;
  setId: AnalyticsUserIdWriter;
} | null> | undefined;

async function getWebAnalyticsClients() {
  analyticsClientsPromise ??= (async () => {
    try {
      const [{ getAnalytics, isSupported, logEvent, setUserId, setUserProperties }, { default: app }] =
        await Promise.all([import("firebase/analytics"), import("./firebase")]);
      if (!(await isSupported())) return null;

      const analytics = getAnalytics(app);
      return {
        write: (eventName: string, eventParams?: Record<string, unknown>) =>
          logEvent(analytics, eventName, eventParams),
        setProps: (properties: Record<string, string | null>) =>
          setUserProperties(analytics, properties),
        setId: (userId: string | null) => setUserId(analytics, userId),
      };
    } catch {
      return null;
    }
  })();

  return analyticsClientsPromise;
}

export async function sendAnalyticsEvent(name: string, params?: Record<string, unknown>) {
  const client = await getWebAnalyticsClients();
  client?.write(name, params);
}

export async function setAnalyticsUserProperties(properties: Record<string, string | null>) {
  const client = await getWebAnalyticsClients();
  client?.setProps(properties);
}

export async function setAnalyticsUserId(userId: string | null) {
  const client = await getWebAnalyticsClients();
  client?.setId(userId);
}
