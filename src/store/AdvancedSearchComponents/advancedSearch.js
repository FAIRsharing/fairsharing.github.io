import { jsonToGraphQLQuery } from "json-to-graphql-query";
import { isBoolean, isObject } from "lodash-es";
import GraphClient from "@/lib/GraphClient/GraphClient.js";
import advancedQuery from "@/lib/GraphClient/queries/getAdvancedSearch.json";
import { uniqueValues } from "@/utils/advancedSearchUtils";

const CLIENT = new GraphClient(),
  ADVANCED_TAGS = JSON.parse(JSON.stringify(advancedQuery));

const state = {
  advancedSearchText: "",
  advancedSearch: {},
  editAdvancedSearch: {},
  advancedSearchQuery: {
    operator: "",
    fields: [],
  },
  advancedSearchResponse: [],
  loadingStatus: false,
  errorStatus: false,
  errorDetails: null,
  editDialogStatus: false,
  advancedSearchDialogStatus: false,
};

const actions = {
  async fetchAdvancedSearchResults({ commit, state }, advancedSearchTerm) {
    state.advancedSearchQuery["fields"] = [];
    commit("setLoadingStatus", true);
    commit("setError", false);
    commit("setErrorDetails", null);
    state.advancedSearchQuery["operator"] =
      state.advancedSearch["operatorIdentifier"];
    /* istanbul ignore next */
    if (
      state.advancedSearch["children"] &&
      state.advancedSearch["children"].length
    ) {
      state.advancedSearch["children"].forEach((item) => {
        if (item["children"] && item["children"].length) {
          let fieldsObj = {};
          let fieldValue = [] || Boolean;
          let fieldTypeValue = [];
          fieldsObj["operator"] = item["operatorIdentifier"];
          const mergedValues = uniqueValues(item["children"]);

          mergedValues.forEach((params) => {
            let fieldKey = params["identifier"];
            //Changing databasetype/standardtype/policytype keyname to 'type'
            //to pass as a required key for advancedSearch query
            if (
              fieldKey === "databasetype" ||
              fieldKey === "standardtype" ||
              fieldKey === "policytype" ||
              fieldKey === "fairassisttype"
            ) {
              fieldKey = "type";
              let valuesArr = [];
              params["value"].forEach((item) => {
                if (isObject(item)) {
                  valuesArr.push(item.value);
                }
                else {
                  valuesArr.push(item);
                }
              });
              fieldTypeValue.push(valuesArr);
              fieldTypeValue = fieldTypeValue.flatMap((value) => value);
              fieldValue = fieldTypeValue;
            }
            else {
              if (Array.isArray(params["value"])) {
                let valuesArr = [];
                params["value"].forEach((item) => {
                  if (isObject(item)) {
                    valuesArr.push(item.value);
                  }
                  else {
                    valuesArr.push(item);
                  }
                });
                fieldValue = valuesArr;
              }
              else if (isBoolean(params["value"])) {
                fieldValue = params["value"];
              }
              else if (params["value"]) {
                //When string is boolean value, convert to boolean format
                if (params["value"] === "true" || params["value"] === "false") {
                  fieldValue = JSON.parse(params["value"]);
                }
                else {
                  fieldValue = [params["value"]];
                }
              }
            }
            if (fieldValue && fieldValue.length) {
              fieldValue = fieldValue.map((e) => e.toLowerCase());
              fieldsObj[fieldKey] = fieldValue;
            }
            else if (isBoolean(fieldValue)) {
              fieldsObj[fieldKey] = fieldValue;
            }
          });

          state.advancedSearchQuery["fields"].push(fieldsObj);
        }
      });
    }

    commit("setAdvancedSearchQuery", state.advancedSearchQuery);

    //Below is the format required for jsonToGraphQlQuery
    let parentQuery = {};
    parentQuery["query"] = {};
    parentQuery["__args"] = state.advancedSearchQuery;
    parentQuery.query["__args"] = {
      where: state.advancedSearchQuery,
    };
    let graphqlQuery = jsonToGraphQLQuery(parentQuery, {
      pretty: true,
    });
    graphqlQuery = graphqlQuery.replace("query", "").trim();
    graphqlQuery = graphqlQuery.match(/^\((.*)\)$/)[1];
    let whereObj = graphqlQuery.replace("where:", "");

    if (advancedSearchTerm) {
      commit("setAdvancedSearchText", advancedSearchTerm);
      ADVANCED_TAGS.queryParam = {
        q: state.advancedSearchText,
        where: whereObj,
      };
    }
    else {
      commit("setAdvancedSearchText", "");
      ADVANCED_TAGS.queryParam = {
        where: whereObj,
      };
    }

    try {
      const response = await CLIENT.executeQuery(ADVANCED_TAGS);
      if (
        response?.error ||
        response?.errors?.length ||
        !Array.isArray(response?.advancedSearch)
      ) {
        commit("setAdvancedSearchResponse", []);
        commit("setError", true);
      }
      else {
        commit("setAdvancedSearchResponse", response.advancedSearch);
      }
    }
    catch (error) {
      commit("setErrorDetails", {
        status: error.response?.status ?? null,
        code: error.code ?? null,
      });
      console.error("Advanced search failed:", {
        status: error.response?.status ?? null,
        code: error.code ?? null,
        message: error.message,
      });
      commit("setAdvancedSearchResponse", []);
      commit("setError", true);
    }
    finally {
      commit("setLoadingStatus", false);
    }
  },

  resetAdvancedSearchResponse({ commit }) {
    commit("resetAdvancedSearch");
  },
};

const mutations = {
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
    state.advancedSearch = {};
    state.editAdvancedSearch = {};
    state.advancedSearchQuery = {
      operator: "",
      fields: [],
    };
    state.advancedSearchResponse = [];
    state.errorStatus = false;
    state.errorDetails = null;
    state.loadingStatus = false;
  },
  setError(state, errorStatus) {
    state.errorStatus = errorStatus;
  },
  setErrorDetails(state, errorDetails) {
    state.errorDetails = errorDetails;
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
  getErrorDetails(state) {
    return state.errorDetails;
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
