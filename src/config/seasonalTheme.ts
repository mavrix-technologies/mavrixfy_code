import type { FestivalDecorationKind, FestivalPresetId } from "@/services/festivalPresets";

export interface LocalSeasonalThemeConfig {
  enabled: boolean;
  preset: FestivalPresetId;
  decoration?: FestivalDecorationKind;
  countdownTarget?: string;
  startAt?: string;
  endAt?: string;
  mainTitle?: string;
  subTitle?: string;
  badgeText?: string;
  targetQuery?: string;
  backgroundImageUrl?: string | null;
}

export const ACTIVE_SEASONAL_THEME: LocalSeasonalThemeConfig | null = {
  enabled: true,
  preset: "winter_newyear",
  decoration: "winter_newyear",
  countdownTarget: "2027-01-01T00:00:00+05:30",
  startAt: "2026-12-20T00:00:00Z",
  endAt: "2027-01-08T00:00:00Z",
  backgroundImageUrl: null,
};
