export const DEFAULT_API_URL = "https://mavrixfy-song-api.vercel.app";
export const DEFAULT_API_BASE_URL = `${DEFAULT_API_URL}/api`;
export const DEFAULT_API_HOST = new URL(DEFAULT_API_URL).hostname;

export function getApiCandidateBaseUrls(configuredUrl: string): string[] {
  const configured = configuredUrl.replace(/\/+$/, "");
  const urls: string[] = [];
  if (configured) {
    urls.push(`${configured}/api`);
  }
  if (!configured.includes(DEFAULT_API_HOST)) {
    urls.push(DEFAULT_API_BASE_URL);
  }
  return urls;
}

export function isPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$|\.$/g, "");
  return (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host === "::1" ||
    host === "::" ||
    host.startsWith("127.") ||
    host.startsWith("0.") ||
    host.startsWith("10.") ||
    host.startsWith("192.168.") ||
    host.startsWith("169.254.") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    /^(?:f[cd][0-9a-f]{2}|fe[89ab][0-9a-f]):/i.test(host) ||
    host.startsWith("::ffff:") ||
    host.endsWith(".local")
  );
}

export function normalizeApiUrl(value: string | undefined, development = __DEV__): string | null {
  if (!value?.trim()) return null;
  try {
    const input = value.trim();
    const url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
    if (!development && (isPrivateHost(url.hostname) || url.protocol !== 'https:')) return null;
    if (url.search || url.hash) return null;
    return url.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}
