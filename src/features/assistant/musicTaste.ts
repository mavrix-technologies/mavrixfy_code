import type { AiUserTasteProfile } from "@/services/ai/musicAssistantClient";

export const fields = ["languages", "genres", "artists", "songs", "moods", "moments", "times", "eras", "avoid", "discovery"] as const;
export type Field = typeof fields[number];
export type Answers = Record<Field, string[]>;
export type MusicTaste = Answers & { version: 1; enabled: boolean };

export function cleanChoice(value: string) {
  const name = value.normalize("NFKC").replace(/\s+/gu, " ").trim();
  if (name.length > 70 || /[\u0000-\u001f@]|https?:|AIza[\w-]{16,}|Bearer\s|\d{9,}/i.test(name)) return "";
  return name;
}

export function choices(values: readonly unknown[], limit = 6): string[] {
  const names = new Map<string, string>();
  for (const item of values) {
    const name = typeof item === "string" ? cleanChoice(item) : "";
    if (name && !names.has(name.toLowerCase())) names.set(name.toLowerCase(), name);
    if (names.size >= limit) break;
  }
  return [...names.values()];
}

export function parseTaste(raw: unknown): MusicTaste | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Record<string, unknown>;
  if (data.version !== 1 || typeof data.enabled !== "boolean") return null;
  const answers = {} as Answers;
  for (const key of fields) {
    const list = data[key];
    if (!Array.isArray(list)) return null;
    answers[key] = choices(list, key === "discovery" ? 1 : 6);
  }
  return { ...answers, version: 1, enabled: data.enabled };
}

export function blankTaste(): MusicTaste {
  return { version: 1, enabled: true, languages: [], genres: [], artists: [], songs: [],
    moods: [], moments: [], times: [], eras: [], avoid: [], discovery: [] };
}

export function withTaste(profile: MusicTaste | null, history: AiUserTasteProfile): AiUserTasteProfile {
  if (!profile?.enabled) return history;
  const exclude = new Set(profile.avoid.map(v => v.toLowerCase()));
  const unique = (values: readonly string[], limit: number) =>
    choices(values.filter(v => !exclude.has(v.toLowerCase())), limit);
  return {
    topArtists: unique([...profile.artists, ...(history.topArtists ?? [])], 8),
    dominantLanguages: unique(profile.languages.length ? profile.languages : history.dominantLanguages ?? [], 5),
    genres: unique(profile.genres, 6), favorites: unique(profile.songs, 6),
    moods: unique(profile.moods, 6), moments: profile.moments, times: profile.times,
    eras: profile.eras, avoid: profile.avoid, discovery: profile.discovery,
  };
}

export function tastePrompts(profile: MusicTaste | null, hour: number) {
  if (!profile?.enabled) return [];
  const taste = withTaste(profile, {});
  const time = hour < 5 || hour >= 22 ? "Late night" : hour < 12 ? "Morning" : hour < 17 ? "Afternoon" : "Evening";
  const moment = profile.times.includes(time) ? time : profile.times[0];
  const style = [moment, taste.moods?.[0], taste.dominantLanguages?.[0], taste.genres?.[0]].filter(Boolean).join(" ");
  return [
    style && style + " mix for me",
    taste.topArtists?.[0] && (profile.discovery[0] === "New artists" ? "Discover artists like " : "Songs by ") + taste.topArtists[0],
    taste.favorites?.[0] && "Songs like " + taste.favorites[0],
    profile.moments[0] && "Make a mix for " + profile.moments[0].toLowerCase(),
    profile.eras[0] && "My " + profile.eras[0] + " mix",
  ].filter((v): v is string => Boolean(v)).slice(0, 4);
}
