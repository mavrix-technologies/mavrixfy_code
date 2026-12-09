import { useQuery } from "@tanstack/react-query";
import { useIsFocused } from "expo-router";
import { useEffect, useState } from "react";

const HOME_CURATION_TTL = 6 * 60 * 60 * 1000;

function curationEndpoint(): string | null {
  const configured = process.env.EXPO_PUBLIC_AI_API_URL?.trim();
  if (!configured) return null;
  try {
    const url = new URL(configured);
    if (url.protocol !== "https:" || url.hostname.endsWith(".hf.space")) return null;
    url.pathname = "/api/home/curate";
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

async function fetchHomeCuration(endpoint: string, body: string, signal: AbortSignal) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    signal,
  });
  if (!response.ok) throw new Error("Home curation unavailable");
  const result: { ranks?: unknown } = await response.json();
  return Array.isArray(result.ranks) ? result.ranks : [];
}

export function useHomeCuration(body: string | null, canFetch: boolean) {
  const focused = useIsFocused();
  const endpoint = curationEndpoint();
  const [settledBody, setSettledBody] = useState<string | null>(null);
  useEffect(() => {
    if (!focused || !canFetch || !body || !endpoint) return;
    const timer = setTimeout(() => setSettledBody(body), 750);
    return () => clearTimeout(timer);
  }, [body, canFetch, endpoint, focused]);

  return useQuery({
    queryKey: ["home-curation", endpoint, body],
    queryFn: ({ signal }) => fetchHomeCuration(endpoint!, body!, signal),
    enabled: Boolean(focused && canFetch && endpoint && body && body === settledBody),
    staleTime: query => query.state.data?.length ? HOME_CURATION_TTL : 5 * 60 * 1000,
    gcTime: HOME_CURATION_TTL,
    retry: false,
    retryOnMount: false,
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
  }).data;
}
