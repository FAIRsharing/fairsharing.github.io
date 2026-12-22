import sinon from "sinon";

import GraphClient from "@/lib/GraphClient/GraphClient.js";
import AdvancedSearchStore from "@/store/AdvancedSearchComponents/advancedSearch.js";

import AdvancedSearchData from "../../fixtures/getAdvancedSearch.json";

describe("AdvancedSearch store methods", () => {
  const { actions, mutations, getters } = AdvancedSearchStore;
  const returnedVal = AdvancedSearchData.data;
  let state;
  let stub;

  beforeAll(() => {
    stub = sinon.stub(GraphClient.prototype, "executeQuery");
    stub.returns(returnedVal);
  });

  afterAll(() => {
    stub.restore();
  });

  beforeEach(() => {
    state = structuredClone(AdvancedSearchStore.state);
    stub.reset();
    stub.resolves(returnedVal);
  });

  const createCommit = () =>
    vi.fn((name, payload) => mutations[name](state, payload));

  it("can check fetchAdvancedSearchResults actions", async () => {
    const commit = createCommit();
    await actions.fetchAdvancedSearchResults({ commit, state }, "searchTerm");
    expect(commit).toHaveBeenCalledTimes(7);
    expect(commit).toHaveBeenCalledWith(
      "setAdvancedSearchResponse",
      returnedVal.advancedSearch,
    );
    expect(state.advancedSearchText).toBe("searchTerm");
    expect(state.errorStatus).toBe(false);
    expect(state.loadingStatus).toBe(false);
  });

  it("can check fetchAdvancedSearchResults actions without advanceSearchTerm", async () => {
    const commit = createCommit();
    await actions.fetchAdvancedSearchResults({ commit, state });
    expect(commit).toHaveBeenCalledTimes(7);
    expect(commit).toHaveBeenCalledWith(
      "setAdvancedSearchResponse",
      returnedVal.advancedSearch,
    );
    expect(state.advancedSearchText).toBe("");
  });

  it("can check fetchAdvancedSearchResults actions with Error response", async () => {
    const commit = createCommit();
    stub.resolves({
      error: "error",
    });

    await actions.fetchAdvancedSearchResults({ commit, state });
    expect(commit).toHaveBeenCalledWith("setError", true);
    expect(state.advancedSearchResponse).toEqual([]);
    expect(state.loadingStatus).toBe(false);
  });

  it.each([
    { response: [{ message: "GraphQL query failed" }] },
    {
      response: {
        errors: [{ message: "Search unavailable" }],
        advancedSearch: [],
      },
    },
    { response: {} },
    { response: null },
    { response: undefined },
    { response: { advancedSearch: null } },
    { response: { advancedSearch: {} } },
  ])(
    "handles an unusable API response $response without leaving stale results or loading",
    async ({ response }) => {
      state.advancedSearchResponse = returnedVal.advancedSearch;
      stub.resolves(response);
      await actions.fetchAdvancedSearchResults({
        commit: createCommit(),
        state,
      });
      expect(state.errorStatus).toBe(true);
      expect(state.loadingStatus).toBe(false);
      expect(state.advancedSearchResponse).toEqual([]);
    },
  );

  it("handles a rejected API request and keeps the search text available for retry", async () => {
    stub.rejects(new Error("Request timed out"));
    state.advancedSearchResponse = returnedVal.advancedSearch;
    await actions.fetchAdvancedSearchResults(
      { commit: createCommit(), state },
      "Life Science",
    );
    expect(state.errorStatus).toBe(true);
    expect(state.loadingStatus).toBe(false);
    expect(state.advancedSearchResponse).toEqual([]);
    expect(state.advancedSearchText).toBe("Life Science");
  });

  it.each([
    { status: 500, code: "ERR_BAD_RESPONSE", message: "Request failed with status code 500" },
    { status: 403, code: "ERR_BAD_REQUEST", message: "Request failed with status code 403" },
    { status: null, code: "ERR_NETWORK", message: "Network Error" },
    { status: null, code: "ECONNABORTED", message: "timeout exceeded" },
    { status: null, code: null, message: "Unexpected request failure" },
  ])("logs status $status, code $code and message $message", async ({ status, code, message }) => {
    const error = new Error(message);
    if (code !== null) error.code = code;
    if (status !== null) error.response = { status };
    stub.rejects(error);
    state.advancedSearchResponse = returnedVal.advancedSearch;
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await actions.fetchAdvancedSearchResults({ commit: createCommit(), state });
      expect(log).toHaveBeenCalledExactlyOnceWith("Advanced search failed:", { status, code, message });
      expect(getters.getErrorDetails(state)).toEqual({ status, code });
      expect(state.advancedSearchResponse).toEqual([]);
      expect(state.errorStatus).toBe(true);
      expect(state.loadingStatus).toBe(false);
    }
    finally {
      log.mockRestore();
    }
  });

  it("accepts an empty result as a successful search", async () => {
    state.errorStatus = true;
    state.errorDetails = { status: 500, code: "ERR_BAD_RESPONSE" };
    stub.resolves({ advancedSearch: [] });
    await actions.fetchAdvancedSearchResults({ commit: createCommit(), state });
    expect(state.errorStatus).toBe(false);
    expect(state.errorDetails).toBeNull();
    expect(state.loadingStatus).toBe(false);
    expect(state.advancedSearchResponse).toEqual([]);
  });

  it("clears the previous error while retrying the same filters and restores results on success", async () => {
    state.advancedSearch = {
      operatorIdentifier: "_and",
      children: [
        {
          operatorIdentifier: "_not",
          children: [{ identifier: "subjects", value: ["Life Science"] }],
        },
      ],
    };
    const commit = createCommit();
    stub.onFirstCall().rejects(new Error("Network unavailable"));
    await actions.fetchAdvancedSearchResults({ commit, state }, "Saved search");
    expect(state.errorStatus).toBe(true);
    const request = structuredClone(stub.firstCall.args[0]);
    state.errorDetails = { status: null, code: "ERR_NETWORK" };
    let finishRetry;
    stub.onSecondCall().callsFake(
      () =>
        new Promise((resolve) => {
          finishRetry = resolve;
        }),
    );
    const retry = actions.fetchAdvancedSearchResults(
      { commit, state },
      state.advancedSearchText,
    );
    expect(state.errorStatus).toBe(false);
    expect(state.loadingStatus).toBe(true);
    expect(state.errorDetails).toBeNull();
    expect(stub.secondCall.args[0]).toEqual(request);
    finishRetry(returnedVal);
    await retry;
    expect(state.advancedSearchResponse).toEqual(returnedVal.advancedSearch);
    expect(state.errorStatus).toBe(false);
    expect(state.loadingStatus).toBe(false);
  });

  it("can check resetAdvancedSearchResponse actions", () => {
    const commit = vi.fn();
    actions.resetAdvancedSearchResponse({ commit });
    expect(commit).toHaveBeenCalledTimes(1);
  });

  it("can check setAdvancedSearchText mutations", () => {
    const searchText = "test";
    mutations.setAdvancedSearchText(state, searchText);
    expect(state.advancedSearchText).toBe(searchText);
  });

  it("can check setAdvancedSearch mutations", () => {
    const searchedObj = {
      operatorIdentifier: "_and",
      children: [
        {
          operatorIdentifier: "_and",
          children: [
            {
              identifier: "registry",
              value: ["database", "standard"],
            },
          ],
        },
      ],
    };
    mutations.setAdvancedSearch(state, searchedObj);
    expect(state.advancedSearch).toBe(searchedObj);
  });

  it("can check setEditAdvancedSearch mutations", () => {
    const editSearchedObj = {
      operatorIdentifier: "_and",
      children: [
        {
          operatorIdentifier: "_and",
          children: [
            {
              identifier: "registry",
              value: ["database", "standard"],
            },
          ],
        },
      ],
    };
    mutations.setEditAdvancedSearch(state, editSearchedObj);
    expect(state.editAdvancedSearch).toBe(editSearchedObj);
  });

  it("can check setAdvancedSearchResponse mutations", () => {
    const searchResponse = [
      {
        id: 1,
        name: "Abc",
        registry: "xyz",
        status: "active",
        type: "any",
      },
    ];
    mutations.setAdvancedSearchResponse(state, searchResponse);
    expect(state.advancedSearchResponse).toBe(searchResponse);
  });

  it("can check setLoadingStatus mutations", () => {
    const loadingStatus = true;
    mutations.setLoadingStatus(state, loadingStatus);
    expect(state.loadingStatus).toBe(true);
  });

  it("can check resetAdvancedSearch mutations", () => {
    state.errorStatus = true;
    state.errorDetails = { status: 503, code: "ERR_BAD_RESPONSE" };
    state.loadingStatus = true;
    mutations.resetAdvancedSearch(state);
    expect(state.advancedSearch).toStrictEqual({});
    expect(state.advancedSearchQuery["operator"]).toStrictEqual("");
    expect(state.advancedSearchQuery["fields"]).toStrictEqual([]);
    expect(state.advancedSearchResponse).toStrictEqual([]);
    expect(state.errorStatus).toBe(false);
    expect(state.errorDetails).toBeNull();
    expect(state.loadingStatus).toBe(false);
  });

  it("can check setError mutations", () => {
    const errorStatus = true;
    mutations.setError(state, errorStatus);
    expect(state.errorStatus).toBe(true);
  });

  it("can check setAdvancedSearchQuery mutations", () => {
    const advancedSearchQuery = {
      operator: "_and",
      fields: [
        {
          operator: "_and",
          registry: ["test", "abc"],
        },
      ],
    };
    mutations.setAdvancedSearchQuery(state, advancedSearchQuery);
    expect(state.advancedSearchQuery["operator"]).toBe(
      advancedSearchQuery["operator"],
    );
    expect(state.advancedSearchQuery["fields"]).toBe(
      advancedSearchQuery["fields"],
    );
  });

  it("can check setEditDialogStatus mutations", () => {
    const editDialogStatus = true;
    mutations.setEditDialogStatus(state, editDialogStatus);
    expect(state.editDialogStatus).toBe(true);
  });
  it("can check setAdvancedSearchDialogStatus mutations", () => {
    const advancedSearchDialogStatus = true;
    mutations.setAdvancedSearchDialogStatus(state, advancedSearchDialogStatus);
    expect(state.advancedSearchDialogStatus).toBe(true);
  });

  it("can check getAdvancedSearchText getters", () => {
    const getSearchResult = {
      advancedSearchText: "test",
    };
    const builtData = getters.getAdvancedSearchText(getSearchResult);
    expect(builtData).toStrictEqual(getSearchResult["advancedSearchText"]);
  });

  it("can check getAdvancedSearch getters", () => {
    const getSearchResult = {
      advancedSearch: {
        operatorIdentifier: "_and",
        children: [
          {
            operatorIdentifier: "_and",
            children: [
              {
                identifier: "registry",
                value: ["database", "standard"],
              },
            ],
          },
        ],
      },
    };
    const builtData = getters.getAdvancedSearch(getSearchResult);
    expect(builtData).toStrictEqual(getSearchResult["advancedSearch"]);
  });

  it("can check getAdvancedSearchResponse getters", () => {
    const getSearchResult = {
      advancedSearchResponse: {
        id: 1,
        name: "Abc",
        registry: "xyz",
        status: "active",
        type: "any",
      },
    };
    const builtData = getters.getAdvancedSearchResponse(getSearchResult);
    expect(builtData).toStrictEqual(getSearchResult["advancedSearchResponse"]);
  });

  it("can check getLoadingStatus getters", () => {
    const getSearchResult = {
      loadingStatus: true,
    };
    const builtData = getters.getLoadingStatus(getSearchResult);
    expect(builtData).toStrictEqual(getSearchResult["loadingStatus"]);
  });

  it("can check getErrorStatus getters", () => {
    const getSearchResult = {
      errorStatus: true,
    };
    const builtData = getters.getErrorStatus(getSearchResult);
    expect(builtData).toStrictEqual(getSearchResult["errorStatus"]);
  });

  it("can check getEditAdvancedSearch getters", () => {
    const getSearchResult = {
      editAdvancedSearch: {
        operatorIdentifier: "_and",
        children: [
          {
            operatorIdentifier: "_and",
            children: [
              {
                identifier: "registry",
                value: ["database", "standard"],
              },
            ],
          },
        ],
      },
    };
    const builtData = getters.getEditAdvancedSearch(getSearchResult);
    expect(builtData).toStrictEqual(getSearchResult["editAdvancedSearch"]);
  });

  it("can check getAdvancedSearchQuery getters", () => {
    const getSearchResult = {
      advancedSearchQuery: {
        operator: "_and",
        fields: [
          {
            operator: "_and",
            registry: ["test", "abc"],
          },
        ],
      },
    };
    const builtData = getters.getAdvancedSearchQuery(getSearchResult);
    expect(builtData).toStrictEqual(getSearchResult["advancedSearchQuery"]);
  });

  it("can check getEditDialogStatus getters", () => {
    const getSearchResult = {
      editDialogStatus: true,
    };
    const builtData = getters.getEditDialogStatus(getSearchResult);
    expect(builtData).toStrictEqual(getSearchResult["editDialogStatus"]);
  });

  it("can check getAdvancedSearchDialogStatus getters", () => {
    const getSearchResult = {
      advancedSearchDialogStatus: true,
    };
    const builtData = getters.getAdvancedSearchDialogStatus(getSearchResult);
    expect(builtData).toStrictEqual(
      getSearchResult["advancedSearchDialogStatus"],
    );
  });
});
