import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { BackHandler, Platform } from "react-native";
import {
  CONTENT_COUNTRY_OPTIONS,
  getCountryDisplayName,
  getDeviceCountryCode,
  resolveEffectiveCountry,
  sortCountriesWithSelectedFirst,
} from "@/lib/countryPreferences";
import { artistPortraits } from "../artistPortraits";
import { blankTaste, choices, cleanChoice, type Field, type MusicTaste } from "../musicTaste";

const baseSteps: [string, Field[]][] = [
  ["Favorite artists", ["artists"]],
  ["Favorite songs", ["songs"]],
  ["Your sound", ["languages", "genres"]],
  ["Listening habits", ["times", "moments"]],
  ["Mood & era", ["moods", "eras"]],
  ["Discovery", ["discovery", "avoid"]],
  ["Music profile", []],
];

export function useMusicTasteSetupState({
  initial,
  initialCountry,
  includeCountry,
  asScreen,
  hideSkip,
  onSave,
  onClose,
}: {
  initial: MusicTaste | null;
  initialCountry?: string;
  includeCountry: boolean;
  asScreen: boolean;
  hideSkip: boolean;
  onSave: (v: MusicTaste, countryCode?: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const steps = useMemo<[string, Field[]][]>(
    () => (includeCountry ? [["Your country", []], ...baseSteps] : baseSteps),
    [includeCountry]
  );
  const mediaStartIndex = includeCountry ? 1 : 0;
  const [artwork, setArtwork] = useState<Record<string, string>>(() =>
    Object.fromEntries(artistPortraits.map((artist) => [artist.name, artist.image[0].url]))
  );
  const [draft, setDraft] = useState(initial ?? blankTaste);
  const [selectedCountry, setSelectedCountry] = useState<string>(() =>
    initialCountry !== undefined ? initialCountry : getDeviceCountryCode()
  );
  const [countryQuery, setCountryQuery] = useState("");
  const [firstSetup] = useState(() => !initial);
  const [complete, setComplete] = useState(false);
  const [index, setIndex] = useState(() => (initial ? steps.length - 1 : 0));
  const [editing, setEditing] = useState(false);
  const editSnapshotRef = useRef<{ draft: MusicTaste; country: string } | null>(null);
  const [inputs, setInputs] = useState<Partial<Record<Field, string>>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const [title, keys] = steps[index];
  const isCountryStep = includeCountry && index === 0;
  const media = index >= mediaStartIndex && index < mediaStartIndex + 2;
  const review = index === steps.length - 1;
  const selected = index === mediaStartIndex ? draft.artists : draft.songs;
  const ready = isCountryStep || review || editing || keys.some((k) => draft[k].length || inputs[k]?.trim());

  const [pinnedCountry] = useState<string>(() =>
    initialCountry !== undefined ? initialCountry : getDeviceCountryCode()
  );

  const filteredCountries = useMemo(() => {
    const q = countryQuery.trim().toLowerCase();
    if (!q) return sortCountriesWithSelectedFirst(CONTENT_COUNTRY_OPTIONS, pinnedCountry);
    const matches = CONTENT_COUNTRY_OPTIONS.filter(
      (item) => item.label.toLowerCase().includes(q) || item.code.toLowerCase().includes(q)
    );
    return sortCountriesWithSelectedFirst(matches, pinnedCountry);
  }, [countryQuery, pinnedCountry]);

  const selectedCountryLabel = getCountryDisplayName(resolveEffectiveCountry(selectedCountry));
  const go = useCallback((i: number) => { setError(""); setIndex(i); }, []);

  const openStepForEdit = useCallback((stepIndex: number) => {
    editSnapshotRef.current = { draft, country: selectedCountry };
    setEditing(true);
    go(stepIndex);
  }, [draft, go, selectedCountry]);

  const toggle = useCallback((key: Field, item: string) => {
    const current = draft[key];
    if (current.includes(item)) {
      setError("");
      setDraft((prev) => ({ ...prev, [key]: prev[key].filter((v) => v !== item) }));
    } else if (key === "discovery") {
      setError("");
      setDraft((prev) => ({ ...prev, [key]: [item] }));
    } else if (current.length < 6) {
      setError("");
      setDraft((prev) => ({ ...prev, [key]: [...prev[key], item] }));
    } else {
      setError("Choose up to six per group. Remove one to add another.");
    }
  }, [draft]);

  const setFieldInput = useCallback((key: Field, value: string) => {
    setInputs((prev) => ({ ...prev, [key]: value }));
  }, []);

  const rememberArtwork = useCallback((item: string, uri?: string) => {
    if (uri) setArtwork((prev) => ({ ...prev, [item]: uri }));
  }, []);

  const setEnabled = useCallback((enabled: boolean) => {
    setDraft((prev) => ({ ...prev, enabled }));
  }, []);

  const commit = useCallback((targets: Field[]) => {
    const next = { ...draft };
    for (const key of targets) {
      const raw = inputs[key]?.trim();
      if (!raw) continue;
      const name = cleanChoice(raw);
      if (!name) { setError("Use a music name without links or contact information."); return false; }
      const list = choices([...next[key], name], 7);
      if (list.length > 6) { setError("Remove a selection before adding another."); return false; }
      next[key] = list;
    }
    setDraft(next);
    setInputs((prev) => ({ ...prev, ...Object.fromEntries(targets.map((k) => [k, ""])) }));
    setError("");
    return true;
  }, [draft, inputs]);

  const advance = useCallback(async () => {
    if (!review) {
      if (!commit(keys)) return;
      editSnapshotRef.current = null;
      go(editing ? steps.length - 1 : index + 1);
      setEditing(false);
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      if (await onSave(draft, includeCountry ? selectedCountry : undefined)) {
        if (firstSetup) setComplete(true);
        else onClose();
      }
    } finally {
      setBusy(false);
    }
  }, [busy, commit, draft, editing, firstSetup, go, includeCountry, index, keys, onClose, onSave, review, selectedCountry, steps.length]);

  const back = useCallback(() => {
    if (busy) return;
    if (complete) { onClose(); return; }
    if (editing) {
      if (editSnapshotRef.current) {
        setDraft(editSnapshotRef.current.draft);
        setSelectedCountry(editSnapshotRef.current.country);
        editSnapshotRef.current = null;
      }
      setEditing(false);
      go(steps.length - 1);
      return;
    }
    if (!firstSetup && review) { onClose(); return; }
    if (!index) {
      if (!hideSkip) onClose();
      return;
    }
    go(index - 1);
  }, [busy, complete, editing, firstSetup, go, hideSkip, index, onClose, review, steps.length]);

  const onHardwareBack = useEffectEvent(() => {
    back();
  });

  useEffect(() => {
    if (!asScreen || Platform.OS !== "android") return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      onHardwareBack();
      return true;
    });
    return () => subscription.remove();
  }, [asScreen]);

  return {
    steps,
    mediaStartIndex,
    artwork,
    draft,
    selectedCountry,
    setSelectedCountry,
    countryQuery,
    setCountryQuery,
    firstSetup,
    complete,
    index,
    editing,
    inputs,
    error,
    busy,
    title,
    keys,
    isCountryStep,
    media,
    review,
    selected,
    ready,
    filteredCountries,
    selectedCountryLabel,
    openStepForEdit,
    toggle,
    setFieldInput,
    rememberArtwork,
    setEnabled,
    commit,
    advance,
    back,
    showTopBack: editing || index > 0 || (!firstSetup && review),
    showTopDismiss: !hideSkip && !editing && !review,
  };
}
