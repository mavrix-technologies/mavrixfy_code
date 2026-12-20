import { useCallback, useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { accountStorageKey } from "@/lib/accountScope";
import { showGlobalToast } from "@/utils/globalToast";
import { parseTaste, type MusicTaste } from "../musicTaste";

type Status = "loading" | "guest" | "synced" | "pending" | "offline" | "failed";

export function useMusicTaste(uid?: string) {
  const [profile, setProfile] = useState<MusicTaste | null>(null);
  const [status, setStatus] = useState<Status>("loading");
  const [open, setOpen] = useState(false);
  const key = accountStorageKey("mavTaste.v1", uid ?? null);
  const pending = useRef<MusicTaste | null>(null);
  const alive = useRef(false);
  const dismissed = useRef(false);
  const saving = useRef(false);

  const sync = useCallback(async (value: MusicTaste) => {
    if (!uid || auth.currentUser?.uid !== uid) { setStatus("failed"); return; }
    setStatus("pending");
    try {
      await setDoc(doc(db, "users", uid), { mavTaste: { ...value, updatedAt: serverTimestamp() } },
        { mergeFields: ["mavTaste"] });
      if (pending.current !== value) return;
      pending.current = null;
      if (alive.current) setStatus("synced");
      // Acknowledgements can arrive after the user leaves Ask AI or edits again.
      const stored = await AsyncStorage.getItem(key);
      if (stored === JSON.stringify({ value, pending: true })) {
        await AsyncStorage.setItem(key, JSON.stringify({ value, pending: false }));
      }
    } catch {
      if (alive.current && pending.current === value) setStatus("failed");
    }
  }, [key, uid]);

  useEffect(() => {
    alive.current = true;
    let cancelled = false;
    let unsubscribe: (() => void) | undefined;
    const load = async () => {
      let cache;
      try { cache = JSON.parse(await AsyncStorage.getItem(key) ?? "null"); } catch { /* Read Firestore below. */ }
      if (cancelled) return;
      const value = parseTaste(cache?.value);
      setProfile(value);
      if (!uid) {
        setStatus("guest");
        if (!value && !dismissed.current) setOpen(true);
        return;
      }
      if (value && cache?.pending) {
        pending.current = value;
        void sync(value);
      } else if (value) setStatus("offline");

      unsubscribe = onSnapshot(doc(db, "users", uid), { includeMetadataChanges: true }, snap => {
        if (cancelled || pending.current || saving.current || snap.metadata.hasPendingWrites) return;
        if (snap.metadata.fromCache) return;
        const saved = parseTaste(snap.data()?.mavTaste);
        setStatus("synced");
        setProfile(saved);
        if (saved) {
          void AsyncStorage.setItem(key, JSON.stringify({ value: saved, pending: false })).catch(() => {});
        } else {
          void AsyncStorage.removeItem(key).catch(() => {});
          if (!dismissed.current) setOpen(true);
        }
      }, () => { if (!cancelled && !pending.current) setStatus("offline"); });
    };
    void load();
    const timer = setTimeout(() => {
      if (!cancelled) setStatus(current => current === "loading" ? "offline" : current);
    }, 5000);
    return () => { cancelled = true; alive.current = false; clearTimeout(timer); unsubscribe?.(); };
  }, [key, uid, sync]);

  const close = () => { dismissed.current = true; setOpen(false); };
  const save = async (value: MusicTaste) => {
    if (saving.current) return false;
    saving.current = true;
    try {
      if (uid && auth.currentUser?.uid !== uid) throw new Error("Account changed");
      await AsyncStorage.setItem(key, JSON.stringify({ value, pending: !!uid }));
      if (!alive.current) return false;
      pending.current = uid ? value : null;
      setProfile(value);
      dismissed.current = true;
      if (uid) void sync(value);
      return true;
    } catch {
      showGlobalToast("Could not save your preferences. Please try again.");
      return false;
    } finally { saving.current = false; }
  };
  return { profile, status, open, edit: () => setOpen(true), close, save,
    retry: () => { if (pending.current) void sync(pending.current); } };
}
