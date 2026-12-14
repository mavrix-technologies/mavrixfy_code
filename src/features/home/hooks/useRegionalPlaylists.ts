import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getLocales } from "expo-localization";
import { Location, LocationProfile, RequestPermissionsAccuracyOption, type LocationPermissionResponse } from "expo-location/next";
import { loadYouTubePlaylistSuggestions } from "@/services/youtube/YouTubeMusic";

const fallbackCountry = "IN";
const maxLocationAge = 5 * 60;

function countryCode(value?: string | null) {
  return value && /^[a-z]{2}$/i.test(value) ? value.toUpperCase() : undefined;
}

export function useRegionalPlaylists(enabled: boolean, online: boolean, needDefaultFeed = false) {
  const [locationCountry, setLocationCountry] = useState<string>();
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState<string>();
  const operation = useRef<AbortController | null>(null);
  const deviceCountry = countryCode(getLocales()[0]?.regionCode);
  const country = locationCountry ?? deviceCountry ?? fallbackCountry;

  const detectCountry = useCallback(async (prompt: boolean, existingPermission?: LocationPermissionResponse) => {
    if (operation.current) return;
    const controller = new AbortController();
    operation.current = controller;
    try {
      let permission = existingPermission ?? await Location.getForegroundPermissions();
      if (controller.signal.aborted) return;
      if (prompt || permission.granted) setLocating(true);
      if (prompt) setLocationMessage(undefined);
      if (prompt && !permission.granted && permission.canAskAgain) {
        permission = await Location.requestForegroundPermissions({ accuracy: RequestPermissionsAccuracyOption.REDUCED });
      }
      if (controller.signal.aborted) return;
      if (!permission.granted) {
        setLocationCountry(undefined);
        if (prompt) setLocationMessage("Location is off. Using your device region.");
        return;
      }
      const fix = await Location.getPosition({
        maxCachedAge: maxLocationAge, timeout: 8, profile: LocationProfile.LOW_POWER,
      });
      if (controller.signal.aborted) return;
      const address = fix && Date.now() - fix.timestamp <= maxLocationAge * 1000
        ? (await Location.reverseGeocode(fix.coordinates))[0]
        : undefined;
      const detected = countryCode(address?.isoCountryCode);
      if (controller.signal.aborted) return;
      setLocationCountry(detected);
      if (prompt && !detected) setLocationMessage("Country could not be detected. Using your device region.");
    } catch {
      if (!controller.signal.aborted) {
        setLocationCountry(undefined);
        if (prompt) setLocationMessage("Country could not be detected. Using your device region.");
      }
    } finally {
      if (operation.current === controller) {
        operation.current = null;
        setLocating(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!enabled || !online) return;
    const controller = new AbortController();
    void Location.getForegroundPermissions().then(permission => {
      if (!controller.signal.aborted) return detectCountry(false, permission);
    }).catch(() => {});
    return () => {
      controller.abort();
      operation.current?.abort();
      operation.current = null;
    };
  }, [detectCountry, enabled, online]);

  const regional = country !== fallbackCountry;
  const loadSuggestions = enabled && (regional || needDefaultFeed);
  const suggestions = useQuery({
    queryKey: ["youtube-playlist-suggestions", country],
    queryFn: ({ signal }) => loadYouTubePlaylistSuggestions(country, signal, !regional),
    enabled: loadSuggestions && online,
    staleTime: 20 * 60 * 1000,
    retry: 1,
  });

  const requestLocation = useCallback(() => void detectCountry(true), [detectCountry]);
  const loading = loadSuggestions && online && suggestions.isFetching;
  return {
    country,
    message: locationMessage,
    locating: online && locating,
    loading,
    sections: loadSuggestions && suggestions.data?.length ? suggestions.data : undefined,
    requestLocation,
    refetch: loadSuggestions ? suggestions.refetch : undefined,
  };
}
