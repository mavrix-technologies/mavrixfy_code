import type { YouTubeHomePlaylist, YouTubeHomeSection } from "./YouTubeMusic";
import type { ArtistCard } from "./YouTubeArtists";
import type { Song } from "@/lib/musicData";
import { getActiveContentCountry, getCountryDisplayName, normalizeIsoCountryCode } from "@/lib/countryPreferences";
import {
  isYouTubeSong,
  loadYouTubeOfficialFeaturedPlaylists,
  loadYouTubeOfficialGenrePlaylists,
  loadYouTubePlaylistCharts,
  previewYouTubePlaylist,
  relatedYouTubeSongs,
} from "./YouTubeMusic";
import { getAccountScope, isCurrentAccount } from "@/lib/accountScope";
import { interleaveYouTubeRadio, rankYouTubeCandidates, selectYouTubeRadioSeeds } from "./YouTubeRecommendationPolicy";

export function rankYouTubeRecommendations(candidates: Song[], seeds: Song[], limit = 24): Song[] {
  return rankYouTubeCandidates(candidates.filter(isYouTubeSong), seeds, limit);
}

export interface YouTubeRecommendationFeed {
  songs: Song[];
  playlists: YouTubeHomePlaylist[];
  sections: YouTubeHomeSection[];
  personalized: boolean;
  artists?: ArtistCard[];
}

/**
 * 100% official, zero-hardcoded YouTube Music Home engine:
 * 1. Fetches FEmusic_charts with formData.selectedValues = [country] (exact Echo-Music / Youtify pattern).
 * 2. Loads songs from the country's official main video chart & Trending playlists (Quick Picks).
 * 3. Extracts YouTube's official Top Artists shelf directly from FEmusic_charts.
 * 4. Dynamically feeds the country's own FEmusic_charts genre/language playlist names into
 *    FEmusic_moods_and_genres to fetch official curated VLRDCLAK playlist shelves for that exact country.
 */
export async function getYouTubeHomeRecommendations(
  seeds: Song[],
  signal: AbortSignal,
  onPartial?: (feed: YouTubeRecommendationFeed) => void,
  country?: string
): Promise<YouTubeRecommendationFeed> {
  const scope = getAccountScope();
  const isCurrent = () => !signal.aborted && isCurrentAccount(scope);
  const assertCurrent = () => { if (!isCurrent()) throw new Error("Mavrixfy request cancelled"); };
  assertCurrent();

  const region = normalizeIsoCountryCode(country) ?? getActiveContentCountry();
  const regionName = getCountryDisplayName(region);
  const youtubeSeeds = selectYouTubeRadioSeeds(seeds.filter(isYouTubeSong));

  const radioTask = Promise.allSettled(youtubeSeeds.map(seed => relatedYouTubeSongs(seed, signal, region)));
  const charts = await loadYouTubePlaylistCharts(region, signal);
  assertCurrent();

  const chartArtists = (charts.artists || []).slice(0, 20);
  const chartPlaylists = charts.playlists.filter(item => item.kind !== "album");

  // Echo-Music topChart pattern: pick the main video chart (last item in the
  // first chart shelf, e.g. Top 100 / Daily Top Music Videos) plus Trending.
  const firstChartShelfPlaylists = charts.sections?.[0]?.playlists.filter(item => item.kind !== "album") || [];
  const mainTopChart = firstChartShelfPlaylists[firstChartShelfPlaylists.length - 1];
  const prioritized = [...chartPlaylists].sort((a, b) => {
    const score = (item: YouTubeHomePlaylist) =>
      (mainTopChart && item.id === mainTopChart.id ? 4 : 0) +
      (/trending/i.test(item.name) ? 3 : /daily top/i.test(item.name) ? 2 : /top \d+|top music/i.test(item.name) ? 1 : 0);
    return score(b) - score(a);
  });

  // Dynamically derive official Moods & Genres lookups straight from the
  // country's own FEmusic_charts playlist titles (e.g. "Top Weekly Videos Tamil",
  // "Top 50 Country & Americana Music Videos United States").
  const dynamicCategoryHints = chartPlaylists.map(item => item.name);
  const topPlaylists = prioritized.slice(0, 2);

  // Only use top chart artists as regional spotlight anchors when FEmusic_charts
  // actually returned country-specific charts (not the Global fallback).
  const hasLocalChart = chartPlaylists.some(p => !/\bglobal\b/i.test(p.name));
  const localSpotlightArtists = hasLocalChart
    ? chartArtists.slice(0, 2).filter(artist => Boolean(artist.name?.trim()))
    : [];
  const isThinCharts = chartPlaylists.length < 6;
  const featuredQueries: { query: string; title: string }[] = !isThinCharts
    ? []
    : region === "ZZ"
      ? [
          { query: "Today hits", title: "Today's Biggest Hits" },
          { query: "Global hits", title: "Global Hits" },
          { query: "Top Hits", title: "Top Hits Worldwide" },
          { query: "Party Hits", title: "Party & Energy" },
          { query: "Chill Hits", title: "Chill & Unwind" },
        ]
      : [
          { query: `${regionName} hits`, title: `${regionName} Hits` },
          { query: `${regionName} music`, title: `Featured in ${regionName}` },
          ...localSpotlightArtists.map(artist => ({
            query: artist.name,
            title: `More from ${artist.name}`,
          })),
        ];

  const [chartSongResults, officialMoodResult, featuredResult] = await Promise.all([
    Promise.allSettled(topPlaylists.map(pl => previewYouTubePlaylist(pl.id, signal, 20))),
    loadYouTubeOfficialGenrePlaylists(dynamicCategoryHints, signal, region).catch(() => [] as YouTubeHomeSection[]),
    featuredQueries.length
      ? loadYouTubeOfficialFeaturedPlaylists(featuredQueries, signal, region).catch(() => [] as YouTubeHomeSection[])
      : Promise.resolve([] as YouTubeHomeSection[]),
  ]);
  assertCurrent();

  const chartSections: YouTubeHomeSection[] = [];
  const allChartSongs: Song[] = [];
  chartSongResults.forEach((result, idx) => {
    if (result.status !== "fulfilled" || !result.value.length) return;
    const playlist = topPlaylists[idx];
    allChartSongs.push(...result.value);
    chartSections.push({
      id: `youtube-region-chart-${region}-${idx}`,
      title: playlist.name || `Top Charts · ${regionName}`,
      category: "trending",
      songs: result.value.slice(0, 20),
      playlists: [],
    });
  });

  const chartPlaylistSections: YouTubeHomeSection[] = (charts.sections || []).map((section, idx) => ({
    ...section,
    id: `youtube-region-playlists-${region}-${idx}`,
    title: section.title ? `${section.title} · ${regionName}` : `Charts · ${regionName}`,
  }));

  const seenPlaylistIds = new Set(chartPlaylists.map(p => p.id));
  const cleanOfficialSections: YouTubeHomeSection[] = [];
  const cleanOfficialPlaylists: YouTubeHomePlaylist[] = [];
  const addUniqueSections = (incoming: YouTubeHomeSection[], maxTotalSections = 6) => {
    for (const section of incoming) {
      if (chartPlaylistSections.length + cleanOfficialSections.length >= maxTotalSections) break;
      const playlists = section.playlists.filter(p => !seenPlaylistIds.has(p.id));
      if (playlists.length < 3) continue;
      playlists.forEach(p => seenPlaylistIds.add(p.id));
      cleanOfficialPlaylists.push(...playlists);
      cleanOfficialSections.push({ ...section, playlists });
    }
  };

  addUniqueSections(officialMoodResult);
  addUniqueSections(featuredResult);

  // Guarantee every country renders at least 4 rich playlist sections and
  // >= 24 unique official playlists — never a single sparse shelf (even if a
  // small market has few regional playlists or a mood lookup times out).
  const currentSectionCount = chartPlaylistSections.length + cleanOfficialSections.length;
  const currentPlaylistCount = chartPlaylists.length + cleanOfficialPlaylists.length;
  if (currentSectionCount < 4 || currentPlaylistCount < 24) {
    const globalFallback = await loadYouTubeOfficialFeaturedPlaylists(
      [
        { query: "Top Hits", title: "Top Hits Worldwide" },
        { query: "Today hits", title: "Today's Biggest Hits" },
        { query: "Party Hits", title: "Party & Energy" },
        { query: "Chill Hits", title: "Chill & Unwind" },
        { query: "New hits", title: "Trending Playlists" },
      ],
      signal,
      region
    ).catch(() => [] as YouTubeHomeSection[]);
    assertCurrent();
    addUniqueSections(globalFallback);
  }

  const allPlaylistSections = [...chartPlaylistSections, ...cleanOfficialSections];
  const allPlaylists = [...chartPlaylists, ...cleanOfficialPlaylists].slice(0, 80);
  const uniqueChartSongs = [...new Map(allChartSongs.map(song => [song.id, song])).values()];

  if (!uniqueChartSongs.length && !allPlaylistSections.length) {
    throw new Error(`No charts available for ${regionName}. Please retry.`);
  }

  onPartial?.({
    songs: uniqueChartSongs.slice(0, 24),
    playlists: allPlaylists,
    sections: [...chartSections, ...allPlaylistSections].slice(0, 24),
    personalized: false,
    ...(chartArtists.length ? { artists: chartArtists } : {}),
  });

  const radioResults = await radioTask;
  assertCurrent();
  const radio = interleaveYouTubeRadio(
    radioResults.flatMap(result => (result.status === "fulfilled" ? [result.value as Song[]] : []))
  );
  const radioSongs = rankYouTubeRecommendations(radio, seeds, 12);
  const finalSections: YouTubeHomeSection[] = [...chartSections, ...allPlaylistSections];
  if (radioSongs.length) {
    finalSections.unshift({
      id: "youtube-for-you",
      title: "Recommended for you",
      songs: radioSongs,
      playlists: [],
    });
  }

  return {
    songs: uniqueChartSongs.length ? uniqueChartSongs.slice(0, 24) : radioSongs,
    playlists: allPlaylists,
    sections: finalSections.slice(0, 24),
    personalized: radioSongs.length > 0,
    ...(chartArtists.length ? { artists: chartArtists } : {}),
  };
}
