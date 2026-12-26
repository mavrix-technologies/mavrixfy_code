import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type PropsWithChildren,
  type ReactNode,
} from "react";
import type { VisibleRoute } from "./navTabConstants";

export type SharedTabHeaderTabConfig = {
  title?: string;
  titleColor?: string;
  titleFontSize?: number;
  titleLetterSpacing?: number;
  iconColor?: string;
  elevated?: boolean;
  showHairline?: boolean;
  backgroundColor?: string;
  /** Replaces the default right slot for the route (e.g. Library actions, Liked sticky play). */
  right?: ReactNode;
  /** Hides the shared bar while a screen-owned search overlay occupies the top. */
  hidden?: boolean;
  onTitleRefresh?: () => void;
};

type HeaderStore = {
  getRoute: (route: VisibleRoute) => SharedTabHeaderTabConfig | undefined;
  setRoute: (route: VisibleRoute, config: SharedTabHeaderTabConfig | undefined) => void;
  subscribe: (route: VisibleRoute, listener: () => void) => () => void;
};

function shallowEqualConfig(
  a: SharedTabHeaderTabConfig | undefined,
  b: SharedTabHeaderTabConfig | undefined
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.title === b.title &&
    a.titleColor === b.titleColor &&
    a.titleFontSize === b.titleFontSize &&
    a.titleLetterSpacing === b.titleLetterSpacing &&
    a.iconColor === b.iconColor &&
    a.elevated === b.elevated &&
    a.showHairline === b.showHairline &&
    a.backgroundColor === b.backgroundColor &&
    a.right === b.right &&
    a.hidden === b.hidden &&
    a.onTitleRefresh === b.onTitleRefresh
  );
}

function createHeaderStore(): HeaderStore {
  const configs: Partial<Record<VisibleRoute, SharedTabHeaderTabConfig>> = {};
  const listeners: Partial<Record<VisibleRoute, Set<() => void>>> = {};

  return {
    getRoute: (route) => configs[route],
    setRoute: (route, next) => {
      if (shallowEqualConfig(configs[route], next)) return;
      if (next === undefined) delete configs[route];
      else configs[route] = next;
      const routeListeners = listeners[route];
      if (!routeListeners) return;
      routeListeners.forEach((listener) => listener());
    },
    subscribe: (route, listener) => {
      let routeListeners = listeners[route];
      if (!routeListeners) {
        routeListeners = new Set();
        listeners[route] = routeListeners;
      }
      routeListeners.add(listener);
      return () => {
        routeListeners?.delete(listener);
      };
    },
  };
}

const SharedTabHeaderContext = createContext<HeaderStore | null>(null);

export function SharedTabHeaderProvider({ children }: PropsWithChildren) {
  const [store] = useState(createHeaderStore);
  return (
    <SharedTabHeaderContext.Provider value={store}>
      {children}
    </SharedTabHeaderContext.Provider>
  );
}

export function useOptionalSharedTabHeaderStore(): HeaderStore | null {
  return useContext(SharedTabHeaderContext);
}

export function useSharedTabHeaderState(route: VisibleRoute): SharedTabHeaderTabConfig | undefined {
  const store = useContext(SharedTabHeaderContext);
  return useSyncExternalStore(
    (listener) => (store ? store.subscribe(route, listener) : () => {}),
    () => (store ? store.getRoute(route) : undefined),
    () => undefined
  );
}

/** Syncs a tab screen's top-bar options into the persistent header without re-rendering sibling tabs. */
export function useSyncSharedTabHeader(
  route: VisibleRoute,
  config: SharedTabHeaderTabConfig | undefined
): boolean {
  const store = useContext(SharedTabHeaderContext);
  useEffect(() => {
    if (!store) return;
    store.setRoute(route, config);
  }, [route, store, config]);

  useEffect(() => {
    if (!store) return;
    return () => {
      store.setRoute(route, undefined);
    };
  }, [route, store]);

  return Boolean(store);
}
