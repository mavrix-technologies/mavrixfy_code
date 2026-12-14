import { EMPTY_RESULTS, type ResultFilter, type SearchResults } from "@/lib/searchResults";

export interface SearchScreenState {
  query: string;
  submittedQuery: string;
  results: SearchResults;
  searchDisplayQuery: string;
  resultFilter: ResultFilter;
  searchLoading: boolean;
  searchError: boolean;
  isSearchMode: boolean;
}

export type SearchScreenAction =
  | { type: "SET_QUERY"; query: string }
  | { type: "SET_SEARCH_LOADING"; loading: boolean }
  | { type: "SEARCH_SUCCESS"; results: SearchResults; displayQuery: string }
  | { type: "SEARCH_FAILED"; displayQuery: string }
  | { type: "SELECT_QUERY"; query: string; resetFilter?: boolean }
  | { type: "SET_RESULT_FILTER"; filter: ResultFilter }
  | { type: "ACTIVATE_SEARCH_MODE" }
  | { type: "CLEAR_SEARCH" }
  | { type: "CANCEL_SEARCH_MODE" };

const emptySearch = {
  submittedQuery: "",
  results: EMPTY_RESULTS,
  searchDisplayQuery: "",
  searchLoading: false,
  searchError: false,
};

export function searchScreenReducer(state: SearchScreenState, action: SearchScreenAction): SearchScreenState {
  switch (action.type) {
    case "SET_QUERY":
      return { ...state, ...emptySearch, query: action.query };
    case "SET_SEARCH_LOADING":
      return { ...state, searchLoading: action.loading, searchError: false };
    case "SEARCH_SUCCESS":
      return { ...state, results: action.results, searchDisplayQuery: action.displayQuery, searchLoading: false, searchError: false };
    case "SEARCH_FAILED":
      return { ...state, results: EMPTY_RESULTS, searchDisplayQuery: action.displayQuery, searchLoading: false, searchError: true };
    case "SELECT_QUERY":
      return {
        ...state,
        ...emptySearch,
        query: action.query,
        submittedQuery: action.query,
        isSearchMode: true,
        searchLoading: true,
        resultFilter: action.resetFilter ? "songs" : state.resultFilter,
      };
    case "SET_RESULT_FILTER":
      return { ...state, resultFilter: action.filter, results: EMPTY_RESULTS, searchLoading: Boolean(state.submittedQuery), searchError: false };
    case "ACTIVATE_SEARCH_MODE":
      return { ...state, isSearchMode: true };
    case "CLEAR_SEARCH":
      return { ...state, ...emptySearch, query: "" };
    case "CANCEL_SEARCH_MODE":
      return { ...state, ...emptySearch, query: "", isSearchMode: false };
  }
}

export const createInitialSearchState = (routeSearchQuery: string): SearchScreenState => ({
  ...emptySearch,
  query: routeSearchQuery,
  submittedQuery: routeSearchQuery,
  resultFilter: "songs",
  searchLoading: Boolean(routeSearchQuery),
  isSearchMode: Boolean(routeSearchQuery),
});
