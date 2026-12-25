import { auth, db } from "@/lib/firebase";
import { notifyHomeCacheInvalidated } from "@/lib/homeCache";
import { getSettings, saveSettings, subscribeSettings } from "@/lib/storage";
import { getLocales } from "expo-localization";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { useEffect, useState } from "react";

export const FALLBACK_CONTENT_COUNTRY = "US";

export interface ContentCountryOption {
  /** ISO 3166-1 alpha-2 country code, or "" for Auto (device region). */
  code: string;
  label: string;
  flag: string;
}

function flagFromIso(code: string): string {
  if (!/^[A-Z]{2}$/.test(code) || code === "ZZ") return "🌍";
  return String.fromCodePoint(
    0x1f1e6 + code.charCodeAt(0) - 65,
    0x1f1e6 + code.charCodeAt(1) - 65
  );
}

const REGION_ENTRIES: readonly (readonly [string, string])[] = [
  ["AL", "Albania"],
  ["DZ", "Algeria"],
  ["AO", "Angola"],
  ["AG", "Antigua & Barbuda"],
  ["AR", "Argentina"],
  ["AM", "Armenia"],
  ["AW", "Aruba"],
  ["AU", "Australia"],
  ["AT", "Austria"],
  ["AZ", "Azerbaijan"],
  ["BS", "Bahamas"],
  ["BH", "Bahrain"],
  ["BD", "Bangladesh"],
  ["BY", "Belarus"],
  ["BE", "Belgium"],
  ["BZ", "Belize"],
  ["BJ", "Benin"],
  ["BM", "Bermuda"],
  ["BO", "Bolivia"],
  ["BA", "Bosnia & Herzegovina"],
  ["BW", "Botswana"],
  ["BR", "Brazil"],
  ["VG", "British Virgin Islands"],
  ["BG", "Bulgaria"],
  ["BF", "Burkina Faso"],
  ["KH", "Cambodia"],
  ["CM", "Cameroon"],
  ["CA", "Canada"],
  ["CV", "Cape Verde"],
  ["KY", "Cayman Islands"],
  ["TD", "Chad"],
  ["CL", "Chile"],
  ["CN", "China"],
  ["CO", "Colombia"],
  ["KM", "Comoros"],
  ["CG", "Congo - Brazzaville"],
  ["CD", "Congo - Kinshasa"],
  ["CR", "Costa Rica"],
  ["HR", "Croatia"],
  ["CU", "Cuba"],
  ["CY", "Cyprus"],
  ["CZ", "Czechia"],
  ["CI", "Côte d’Ivoire"],
  ["DK", "Denmark"],
  ["DJ", "Djibouti"],
  ["DM", "Dominica"],
  ["DO", "Dominican Republic"],
  ["EC", "Ecuador"],
  ["EG", "Egypt"],
  ["SV", "El Salvador"],
  ["ER", "Eritrea"],
  ["EE", "Estonia"],
  ["ET", "Ethiopia"],
  ["FJ", "Fiji"],
  ["FI", "Finland"],
  ["FR", "France"],
  ["GA", "Gabon"],
  ["GM", "Gambia"],
  ["GE", "Georgia"],
  ["DE", "Germany"],
  ["GH", "Ghana"],
  ["GI", "Gibraltar"],
  ["GR", "Greece"],
  ["GD", "Grenada"],
  ["GT", "Guatemala"],
  ["GN", "Guinea"],
  ["GW", "Guinea-Bissau"],
  ["HT", "Haiti"],
  ["HN", "Honduras"],
  ["HK", "Hong Kong"],
  ["HU", "Hungary"],
  ["IS", "Iceland"],
  ["IN", "India"],
  ["ID", "Indonesia"],
  ["IR", "Iran"],
  ["IQ", "Iraq"],
  ["IE", "Ireland"],
  ["IL", "Israel"],
  ["IT", "Italy"],
  ["JM", "Jamaica"],
  ["JP", "Japan"],
  ["JO", "Jordan"],
  ["KZ", "Kazakhstan"],
  ["KE", "Kenya"],
  ["KW", "Kuwait"],
  ["KG", "Kyrgyzstan"],
  ["LA", "Laos"],
  ["LV", "Latvia"],
  ["LB", "Lebanon"],
  ["LR", "Liberia"],
  ["LY", "Libya"],
  ["LI", "Liechtenstein"],
  ["LT", "Lithuania"],
  ["LU", "Luxembourg"],
  ["MO", "Macao"],
  ["MY", "Malaysia"],
  ["MV", "Maldives"],
  ["ML", "Mali"],
  ["MT", "Malta"],
  ["MU", "Mauritius"],
  ["MX", "Mexico"],
  ["FM", "Micronesia"],
  ["MD", "Moldova"],
  ["MC", "Monaco"],
  ["MN", "Mongolia"],
  ["MA", "Morocco"],
  ["MZ", "Mozambique"],
  ["MM", "Myanmar (Burma)"],
  ["NA", "Namibia"],
  ["NP", "Nepal"],
  ["NL", "Netherlands"],
  ["NZ", "New Zealand"],
  ["NI", "Nicaragua"],
  ["NE", "Niger"],
  ["NG", "Nigeria"],
  ["MK", "North Macedonia"],
  ["NO", "Norway"],
  ["OM", "Oman"],
  ["PK", "Pakistan"],
  ["PA", "Panama"],
  ["PG", "Papua New Guinea"],
  ["PY", "Paraguay"],
  ["PE", "Peru"],
  ["PH", "Philippines"],
  ["PL", "Poland"],
  ["PT", "Portugal"],
  ["QA", "Qatar"],
  ["RO", "Romania"],
  ["RU", "Russia"],
  ["RW", "Rwanda"],
  ["WS", "Samoa"],
  ["SM", "San Marino"],
  ["SA", "Saudi Arabia"],
  ["SN", "Senegal"],
  ["RS", "Serbia"],
  ["SC", "Seychelles"],
  ["SL", "Sierra Leone"],
  ["SG", "Singapore"],
  ["SK", "Slovakia"],
  ["SI", "Slovenia"],
  ["SB", "Solomon Islands"],
  ["SO", "Somalia"],
  ["ZA", "South Africa"],
  ["KR", "South Korea"],
  ["ES", "Spain"],
  ["LK", "Sri Lanka"],
  ["KN", "St Kitts & Nevis"],
  ["LC", "St Lucia"],
  ["SD", "Sudan"],
  ["SR", "Suriname"],
  ["SE", "Sweden"],
  ["CH", "Switzerland"],
  ["TW", "Taiwan"],
  ["TJ", "Tajikistan"],
  ["TZ", "Tanzania"],
  ["TH", "Thailand"],
  ["TG", "Togo"],
  ["TO", "Tonga"],
  ["TT", "Trinidad & Tobago"],
  ["TN", "Tunisia"],
  ["TM", "Turkmenistan"],
  ["TC", "Turks & Caicos Islands"],
  ["TR", "Türkiye"],
  ["UG", "Uganda"],
  ["UA", "Ukraine"],
  ["AE", "United Arab Emirates"],
  ["GB", "United Kingdom"],
  ["US", "United States"],
  ["UY", "Uruguay"],
  ["UZ", "Uzbekistan"],
  ["VU", "Vanuatu"],
  ["VA", "Vatican City"],
  ["VE", "Venezuela"],
  ["VN", "Vietnam"],
  ["YE", "Yemen"],
  ["ZM", "Zambia"],
  ["ZW", "Zimbabwe"],
];

export const CONTENT_COUNTRY_OPTIONS: readonly ContentCountryOption[] = [
  { code: "ZZ", label: "Worldwide", flag: "🌍" },
  ...REGION_ENTRIES.map(([code, label]) => ({
    code,
    label,
    flag: flagFromIso(code),
  })),
];

/** Pin the currently selected country to the top of the list so it is visible immediately. */
export function sortCountriesWithSelectedFirst(
  options: readonly ContentCountryOption[],
  selectedCode?: string | null
): readonly ContentCountryOption[] {
  const code = normalizeIsoCountryCode(selectedCode);
  if (!code) return options;
  const idx = options.findIndex((item) => item.code === code);
  if (idx <= 0) return options;
  return [options[idx], ...options.slice(0, idx), ...options.slice(idx + 1)];
}

export function normalizeContentCountryPreference(value?: string | null): string {
  const cleaned = String(value ?? "").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(cleaned) ? cleaned : "";
}

export function normalizeIsoCountryCode(value?: string | null): string | undefined {
  const cleaned = String(value ?? "").trim().toUpperCase();
  return /^[A-Z]{2}$/.test(cleaned) ? cleaned : undefined;
}

export function getDeviceCountryCode(): string {
  try {
    const region = getLocales()[0]?.regionCode;
    return normalizeIsoCountryCode(region) ?? FALLBACK_CONTENT_COUNTRY;
  } catch {
    return FALLBACK_CONTENT_COUNTRY;
  }
}

export function resolveEffectiveCountry(preference?: string | null): string {
  return normalizeIsoCountryCode(preference) ?? getDeviceCountryCode();
}

let regionDisplayNames: Intl.DisplayNames | null = null;
try {
  if (typeof Intl !== "undefined" && Intl.DisplayNames) {
    regionDisplayNames = new Intl.DisplayNames(["en"], { type: "region" });
  }
} catch {
  regionDisplayNames = null;
}

export function getCountryDisplayName(code: string): string {
  const normalized = normalizeIsoCountryCode(code) ?? getDeviceCountryCode();
  const known = CONTENT_COUNTRY_OPTIONS.find((item) => item.code === normalized);
  if (known) return known.label;
  try {
    return regionDisplayNames?.of(normalized) ?? normalized;
  } catch {}
  return normalized;
}

// Synchronous active state so non-React transport/API layers always read the latest country.
let activeCountryPreference = "";
let hydratedFromSettings = false;
const listeners = new Set<(effectiveCountry: string, preference: string) => void>();

function emitCountryChange() {
  const effective = resolveEffectiveCountry(activeCountryPreference);
  listeners.forEach((listener) => listener(effective, activeCountryPreference));
}

function hydrateIfNeeded() {
  if (hydratedFromSettings) return;
  hydratedFromSettings = true;
  void getSettings()
    .then((settings) => {
      const nextPref = normalizeContentCountryPreference(settings.contentCountry);
      if (nextPref !== activeCountryPreference) {
        activeCountryPreference = nextPref;
        emitCountryChange();
      }
    })
    .catch(() => {});
}

// Keep in sync whenever settings are updated anywhere in the app.
subscribeSettings((settings) => {
  const nextPref = normalizeContentCountryPreference(settings.contentCountry);
  if (nextPref !== activeCountryPreference) {
    const previousEffective = resolveEffectiveCountry(activeCountryPreference);
    const nextEffective = resolveEffectiveCountry(nextPref);
    activeCountryPreference = nextPref;
    if (previousEffective !== nextEffective) {
      invalidateRegionCaches();
    }
    emitCountryChange();
  }
});

/** Returns the active preference ("" for Auto, or 2-letter ISO code). */
export function getContentCountryPreference(): string {
  hydrateIfNeeded();
  return activeCountryPreference;
}

/** Returns the resolved 2-letter ISO country code used for all API requests. */
export function getActiveContentCountry(): string {
  hydrateIfNeeded();
  return resolveEffectiveCountry(activeCountryPreference);
}

export function subscribeContentCountry(
  listener: (effectiveCountry: string, preference: string) => void
): () => void {
  hydrateIfNeeded();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function invalidateRegionCaches(): void {
  void import("@/services/youtube/YouTubeMusic")
    .then(({ clearYouTubeHomeCache, clearYouTubeSearchCache }) => {
      clearYouTubeHomeCache("all");
      clearYouTubeSearchCache();
    })
    .catch(() => {});
  void import("@/lib/searchRepository")
    .then(({ clearSearchRepositoryCache }) => clearSearchRepositoryCache())
    .catch(() => {});
  void import("@/lib/query-client")
    .then(({ queryClient }) => {
      const regionPredicate = ({ queryKey }: { queryKey: readonly unknown[] }) =>
        queryKey[0] === "youtube-home" ||
        queryKey[0] === "youtube-explore" ||
        queryKey[0] === "youtube-playlist-suggestions" ||
        (queryKey[0] === "home" && queryKey[1] === "youtube-artists-v1");
      void queryClient.cancelQueries({ predicate: regionPredicate });
      void queryClient.invalidateQueries({ predicate: regionPredicate, refetchType: "active" });
    })
    .catch(() => {});
  void Promise.allSettled([
    import("@/data/providers/MusicCatalogCategoryService").then((m) => m.clearCatalogPlaylistCache()),
    import("@/data/providers/NewReleaseProvider").then((m) => m.clearDailyNewReleaseSongCache()),
    import("@/data/providers/ArtistProvider").then((m) => m.clearFeaturedArtistsCache()),
  ]);
  notifyHomeCacheInvalidated();
}

export async function saveContentCountry(
  countryPreference: string,
  userId?: string | null
): Promise<string> {
  const normalizedPref = normalizeContentCountryPreference(countryPreference);
  const previousEffective = resolveEffectiveCountry(activeCountryPreference);
  const nextEffective = resolveEffectiveCountry(normalizedPref);
  const changed = previousEffective !== nextEffective;

  activeCountryPreference = normalizedPref;
  hydratedFromSettings = true;

  if (changed) {
    invalidateRegionCaches();
  }
  await saveSettings({ contentCountry: normalizedPref });
  emitCountryChange();

  const uid = userId || auth.currentUser?.uid;
  if (uid) {
    void setDoc(
      doc(db, "users", uid),
      {
        country: nextEffective,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    ).catch(() => {});
  }

  return normalizedPref;
}

/**
 * Restore an existing user's saved Firestore country into local settings when
 * this install does not yet have an explicit local selection (e.g. after an
 * APK update, reinstall, or login on a new device). Prevents falling back to
 * en-US / "United States".
 */
export async function syncProfileCountryToLocal(
  profileCountry?: string | null
): Promise<string | null> {
  const normalized = normalizeIsoCountryCode(profileCountry);
  if (!normalized) return null;

  const current = await getSettings().catch(() => null);
  const localPref = normalizeContentCountryPreference(current?.contentCountry);
  if (localPref) {
    if (localPref !== activeCountryPreference) {
      activeCountryPreference = localPref;
      hydratedFromSettings = true;
      emitCountryChange();
    }
    return localPref;
  }

  const previousEffective = resolveEffectiveCountry(activeCountryPreference);
  activeCountryPreference = normalized;
  hydratedFromSettings = true;
  await saveSettings({ contentCountry: normalized });
  if (previousEffective !== normalized) {
    invalidateRegionCaches();
  }
  emitCountryChange();
  return normalized;
}

/** React hook providing the resolved active country and raw preference. */
export function useContentCountry(): { country: string; preference: string } {
  const [state, setState] = useState(() => ({
    country: getActiveContentCountry(),
    preference: getContentCountryPreference(),
  }));

  useEffect(() => {
    return subscribeContentCountry((country, preference) => {
      setState((prev) =>
        prev.country === country && prev.preference === preference ? prev : { country, preference }
      );
    });
  }, []);

  return state;
}
