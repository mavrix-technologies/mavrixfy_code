/**
 * NetworkContext — app-wide online/offline state.
 *
 * Uses expo-network's addNetworkStateListener for push-based network change events. Provides:
 * - `isOnline`  — true when the device has validated internet access
 * - `isChecking` — true during the initial check
 *
 * Components can call `useNetwork()` to read state, or use the
 * `OfflineBanner` component for a standard "no internet" UI.
 */

import * as Network from "expo-network";
import { onlineManager } from "@tanstack/react-query";
import {
createContext,
use,
useCallback,
useEffect,
useMemo,
useRef,
useState,
type ReactNode,
} from "react";
import { Platform } from "react-native";

interface NetworkContextValue {
  isOnline: boolean;
  isChecking: boolean;
  recheck: () => Promise<void>;
}

const NetworkContext = createContext<NetworkContextValue>({
  isOnline: true,
  isChecking: false,
  recheck: async () => {},
});

export function NetworkProvider({ children }: { children: ReactNode }) {
  const [isOnline, setIsOnline] = useState(true);
  const [isChecking, setIsChecking] = useState(true);
  const mounted = useRef(false);
  const revision = useRef(0);

  const check = useCallback(async () => {
    const requestRevision = ++revision.current;
    const isCurrent = () => mounted.current && revision.current === requestRevision;
    try {
      const state = await Network.getNetworkStateAsync();
      // On Android cold boot, isConnected is true while isInternetReachable may take
      // 500-1500ms to resolve (captive portal probe). If connected, treat as online
      // on initial check to prevent false offline screens during fresh install/launch.
      const online =
        state.isConnected === true &&
        (state.isInternetReachable !== false || Platform.OS === "android");
      if (isCurrent()) {
        setIsOnline(online);
        onlineManager.setOnline(online);
      }
    } catch {
      if (isCurrent()) {
        setIsOnline(true);
        onlineManager.setOnline(true);
      }
    } finally {
      if (isCurrent()) setIsChecking(false);
    }
  }, []);

  useEffect(() => {
    mounted.current = true;
    // Initial check
    // check waits for the native network result before changing state.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void check();

    // Push-based subscription for network state transitions
    const subscription = Network.addNetworkStateListener((state) => {
      if (!mounted.current) return;
      // A push event supersedes any older async check still in flight.
      revision.current += 1;
      const online = state.isConnected === true && state.isInternetReachable !== false;
      setIsOnline(online);
      onlineManager.setOnline(online);
      setIsChecking(false);
    });

    return () => {
      mounted.current = false;
      revision.current += 1;
      subscription.remove();
    };
  }, [check]);

  const value = useMemo(
    () => ({ isOnline, isChecking, recheck: check }),
    [isOnline, isChecking, check]
  );

  return (
    <NetworkContext.Provider value={value}>
      {children}
    </NetworkContext.Provider>
  );
}

export function useNetwork(): NetworkContextValue {
  return use(NetworkContext);
}

/**
 * useOnReconnect — fires `callback` exactly once each time the network
 * transitions from offline → online. Safe to call from any screen.
 */
export function useOnReconnect(callback: () => void): void {
  const { isOnline, isChecking } = useNetwork();
  const callbackRef = useRef(callback);

  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  // Track whether we've gone offline at least once this session
  const wasOfflineRef = useRef(false);
  const isFirstRenderRef = useRef(true);

  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      if (!isOnline && !isChecking) {
        wasOfflineRef.current = true;
      }
      return;
    }

    if (!isOnline) {
      wasOfflineRef.current = true;
      return;
    }

    // isOnline transitioned to true from offline
    if (wasOfflineRef.current) {
      wasOfflineRef.current = false;
      callbackRef.current();
    }
  }, [isOnline, isChecking]);
}
