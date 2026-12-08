import GraphClient from "@/lib/GraphClient/GraphClient.js";
import advancedQuery from "@/lib/GraphClient/queries/getAdvancedSearch.json";
import {
  decodeAdvancedSearchQuery,
  encodeAdvancedSearchQuery,
} from "@/utils/advancedSearchUrl";
import { buildAdvancedSearchWhere } from "@/utils/advancedSearchUtils";

const CLIENT = new GraphClient();

const state = {
  advancedSearchText: "",
  advancedSearch: {},
  editAdvancedSearch: {},
  advancedSearchQuery: {
    operator: "",
    fields: [],
  },
  advancedSearchResponse: [],
  completedSearch: null,
  requestId: 0,
  loadingStatus: false,
  errorStatus: false,
  editDialogStatus: false,
  advancedSearchDialogStatus: false,
};

const actions = {
  loadAdvancedSearchQuery({ commit, dispatch }, query) {
    const decoded = decodeAdvancedSearchQuery(query);
    commit("setEditDialogStatus", false);
    if (Object.keys(query).length)
      commit("setAdvancedSearchDialogStatus", false);
    if (!decoded) {
      commit("resetAdvancedSearch");
      if (Object.keys(query).length) commit("setError", true);
      return;
    }

    commit("setAdvancedSearch", decoded.search);
    commit("setEditAdvancedSearch", decoded.search);
    return dispatch("fetchAdvancedSearchResults", decoded.searchText);
  },

  async fetchAdvancedSearchResults({ commit, state }, advancedSearchTerm) {
    commit("startAdvancedSearchRequest");
    const requestId = state.requestId;

    try {
      const search = state.advancedSearch;
      const where = buildAdvancedSearchWhere(search);
      const urlQuery = encodeAdvancedSearchQuery(search, advancedSearchTerm);
      const queryArguments = advancedSearchTerm
        ? { q: advancedSearchTerm, where }
        : { where };

      commit("setAdvancedSearchQuery", where);
      commit("setAdvancedSearchText", advancedSearchTerm || "");

      const response = await CLIENT.executeQuery({
        ...advancedQuery,
        queryArguments,
      });
      if (state.requestId !== requestId) return;
      if (!Array.isArray(response?.advancedSearch) || response.error) {
        commit("setError", true);
        return;
      }

      commit("setAdvancedSearchResponse", response.advancedSearch);
      if (urlQuery)
        commit("setCompletedAdvancedSearch", { urlQuery, params: where });
    } catch {
      if (state.requestId === requestId) commit("setError", true);
    } finally {
      if (state.requestId === requestId) commit("setLoadingStatus", false);
    }
  },

  resetAdvancedSearchResponse({ commit }) {
    commit("resetAdvancedSearch");
  },
};

const mutations = {
  startAdvancedSearchRequest(state) {
    state.requestId++;
    state.loadingStatus = true;
    state.errorStatus = false;
    state.advancedSearchResponse = [];
    state.completedSearch = null;
  },
  setCompletedAdvancedSearch(state, completedSearch) {
    state.completedSearch = completedSearch;
  },
  setAdvancedSearchText(state, advancedSearchText) {
    state.advancedSearchText = advancedSearchText;
  },
  setAdvancedSearch(state, advancedSearch) {
    state.advancedSearch = advancedSearch;
  },
  setEditAdvancedSearch(state, editAdvancedSearch) {
    state.editAdvancedSearch = editAdvancedSearch;
  },
  setAdvancedSearchResponse(state, advancedSearchResponse) {
    state.advancedSearchResponse = advancedSearchResponse;
  },
  setLoadingStatus(state, loadingStatus) {
    state.loadingStatus = loadingStatus;
  },
  resetAdvancedSearch(state) {
    state.requestId++;
    state.loadingStatus = false;
    state.errorStatus = false;
    state.completedSearch = null;
    state.advancedSearchText = "";
    state.advancedSearch = {};
    state.editAdvancedSearch = {};
    state.advancedSearchQuery = {
      operator: "",
      fields: [],
    };
    state.advancedSearchResponse = [];
  },
  setError(state, errorStatus) {
    state.errorStatus = errorStatus;
  },
  setAdvancedSearchQuery(state, advancedSearchQuery) {
    state.advancedSearchQuery = {
      operator: advancedSearchQuery["operator"],
      fields: advancedSearchQuery["fields"],
    };
  },

  setEditDialogStatus(state, editDialogStatus) {
    state.editDialogStatus = editDialogStatus;
  },
  setAdvancedSearchDialogStatus(state, advancedSearchDialogStatus) {
    state.advancedSearchDialogStatus = advancedSearchDialogStatus;
  },
};

const getters = {
  getCompletedAdvancedSearch(state) {
    return state.completedSearch;
  },
  getAdvancedSearchText(state) {
    return state.advancedSearchText;
  },
  getAdvancedSearch(state) {
    return state.advancedSearch;
  },
  getEditAdvancedSearch(state) {
    return state.editAdvancedSearch;
  },

  getAdvancedSearchResponse(state) {
    return state.advancedSearchResponse;
  },
  getLoadingStatus(state) {
    return state.loadingStatus;
  },
  getErrorStatus(state) {
    return state.errorStatus;
  },
  getAdvancedSearchQuery(state) {
    return state.advancedSearchQuery;
  },
  getEditDialogStatus(state) {
    return state.editDialogStatus;
  },
  getAdvancedSearchDialogStatus(state) {
    return state.advancedSearchDialogStatus;
  },
};
const advancedSearch = {
  namespaced: true,
  state,
  actions,
  mutations,
  getters,
};

export default advancedSearch;
