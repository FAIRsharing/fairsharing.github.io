import { flushPromises, shallowMount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createVuetify } from "vuetify";
import { reactive } from "vue";
import { createStore } from "vuex";
import { parseQuery, stringifyQuery } from "vue-router";
import GraphClient from "@/lib/GraphClient/GraphClient.js";
import advancedSearch from "@/store/AdvancedSearchComponents/advancedSearch.js";
import { encodeAdvancedSearchQuery } from "@/utils/advancedSearchUrl.js";
import {
  VDataIteratorStub,
  VBtnToggleStub,
  VDataTableFooterStub,
  VSlotStub,
  VBtnStub,
  VIconStub,
  VTextFieldStub,
  VSelectStub,
} from "../../../stubs/index.js";
import AdvancedSearchResultTable from "@/views/AdvancedSearch/AdvancedSearchResultTable.vue";

vi.mock("@/utils/recordsCardUtils", () => ({
  default: {
    methods: {
      getRecordLink: vi.fn((record) => `/mock-link/${record.id}`),
    },
  },
}));

const updateOptions = VDataIteratorStub.methods.updateOptions;

describe("AdvancedSearchResultTable.vue", () => {
  let wrapper;
  let store;
  let vuetify;
  let mockLoadAction;
  let wrappers;

  let route;

  const createVuexStore = (getterOverrides = {}, executeSearch = false) => {
    mockLoadAction = vi.fn();
    return createStore({
      modules: {
        advancedSearch: executeSearch
          ? { ...advancedSearch, state: structuredClone(advancedSearch.state) }
          : {
              namespaced: true,
              getters: {
                getAdvancedSearchResponse: () => getterOverrides.response || [],
                getLoadingStatus: () => getterOverrides.loading || false,
                getErrorStatus: () => getterOverrides.error || false,
                getCompletedAdvancedSearch: () =>
                  getterOverrides.response?.length ? {} : null,
              },
              actions: { loadAdvancedSearchQuery: mockLoadAction },
            },
      },
    });
  };

  const mountComponent = (
    getters = {},
    routeQuery = {},
    executeSearch = false,
    path = "/advancedsearch",
  ) => {
    store = createVuexStore(getters, executeSearch);
    vi.spyOn(store, "commit");

    vuetify = createVuetify();
    route = reactive({ name: "AdvancedSearchResult", path, query: routeQuery });

    const mountedWrapper = shallowMount(AdvancedSearchResultTable, {
      global: {
        plugins: [store, vuetify],
        mocks: {
          $route: route,
        },
        stubs: {
          ErrorPage: true,
          SaveSearchButton: true,
          RecordStatus: true,
          TagChips: true,
          VDataIterator: VDataIteratorStub,
          VDataTableFooter: VDataTableFooterStub,
          VToolbar: VSlotStub,
          VTextField: VTextFieldStub,
          VSelect: VSelectStub,
          VBtnToggle: VBtnToggleStub,
          VBtn: VBtnStub,
          VIcon: VIconStub,
          VSpacer: true,
          VRow: VSlotStub,
          VCol: VSlotStub,
          VCard: VSlotStub,
          VCardTitle: VSlotStub,
        },
      },
    });
    wrappers.push(mountedWrapper);
    return mountedWrapper;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    wrappers = [];
    vi.stubEnv("VITE_FAIRSHARING_URL", "https://mock.fairsharing.org");
    vi.stubGlobal("innerWidth", 1280);
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:mock-url");

    vi.stubGlobal("location", {
      href: "",
    });
  });

  afterEach(() => {
    wrappers.forEach((w) => w.unmount());
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("renders ErrorPage when getErrorStatus is true", () => {
    wrapper = mountComponent({ error: true });
    expect(wrapper.find("error-page-stub").exists()).toBe(true);
    expect(wrapper.find('[data-test="iterator"]').exists()).toBe(false);
  });

  it("renders table content when getErrorStatus is false", () => {
    wrapper = mountComponent({ error: false });
    expect(wrapper.find("error-page-stub").exists()).toBe(false);
    expect(wrapper.find('[data-test="iterator"]').exists()).toBe(true);
  });

  // --- COMPUTED PROPERTY TESTS ---

  it("computes noPagination correctly", () => {
    wrapper = mountComponent({ response: [] });
    expect(wrapper.vm.noPagination).toBe(true);

    wrapper = mountComponent({ response: [{ id: 1 }] });
    expect(wrapper.vm.noPagination).toBe(false);
  });

  it("computes sortData correctly for Name", () => {
    wrapper = mountComponent();
    wrapper.vm.sortBy = "Name";
    wrapper.vm.sortDesc = true;
    expect(wrapper.vm.sortData).toEqual([{ key: "name", order: "desc" }]);
    wrapper.vm.sortDesc = false;
    expect(wrapper.vm.sortData).toEqual([{ key: "name", order: "asc" }]);
  });

  it("computes sortData correctly for Registry", () => {
    wrapper = mountComponent();
    wrapper.vm.sortBy = "Registry";
    wrapper.vm.sortDesc = true;
    expect(wrapper.vm.sortData).toEqual([{ key: "registry", order: "desc" }]);

    wrapper.vm.sortDesc = false;
    expect(wrapper.vm.sortData).toEqual([{ key: "registry", order: "asc" }]);
  });

  it("computes sortData correctly for Type", () => {
    wrapper = mountComponent();
    wrapper.vm.sortBy = "Type";
    wrapper.vm.sortDesc = true;
    expect(wrapper.vm.sortData).toEqual([{ key: "type", order: "desc" }]);

    wrapper.vm.sortDesc = false;
    expect(wrapper.vm.sortData).toEqual([{ key: "type", order: "asc" }]);
  });

  it("computes sortData correctly for Status", () => {
    wrapper = mountComponent();
    wrapper.vm.sortBy = "Status";
    wrapper.vm.sortDesc = true;
    expect(wrapper.vm.sortData).toEqual([{ key: "status", order: "desc" }]);

    wrapper.vm.sortDesc = false;
    expect(wrapper.vm.sortData).toEqual([{ key: "status", order: "asc" }]);
  });

  it("computes sortData correctly for Description", () => {
    wrapper = mountComponent();
    wrapper.vm.sortBy = "Description";
    wrapper.vm.sortDesc = true;
    expect(wrapper.vm.sortData).toEqual([
      { key: "description", order: "desc" },
    ]);
    wrapper.vm.sortDesc = false;
    expect(wrapper.vm.sortData).toEqual([{ key: "description", order: "asc" }]);
  });

  it("computes sortData correctly for any value/default", () => {
    wrapper = mountComponent();
    wrapper.vm.sortBy = "Test";
    wrapper.vm.sortDesc = true;
    expect(wrapper.vm.sortData).toEqual([{ key: "name", order: "desc" }]);
    wrapper.vm.sortDesc = false;
    expect(wrapper.vm.sortData).toEqual([{ key: "name", order: "asc" }]);
  });

  it("generates CSV and triggers download in downloadResults()", () => {
    const mockData = [
      {
        id: "1",
        name: "Test, Record",
        abbreviation: "TR",
        publications: [1, 2],
      },
    ];
    wrapper = mountComponent({ response: mockData });

    wrapper.vm.downloadResults();

    expect(global.URL.createObjectURL).toHaveBeenCalled();
    // Verify our stub location URL caught the payload assignment
    expect(window.location.href).toBe("blob:mock-url");
  });

  it("calculates recordPublicationsLength correctly", () => {
    wrapper = mountComponent();
    expect(
      wrapper.vm.recordPublicationsLength({ publications: [1, 2, 3] }),
    ).toBe(3);
    expect(wrapper.vm.recordPublicationsLength({ publications: [] })).toBe(0);
    expect(wrapper.vm.recordPublicationsLength({})).toBe(0);
  });

  it("loads the filters from an existing URL on arrival", async () => {
    const execute = vi
      .spyOn(GraphClient.prototype, "executeQuery")
      .mockResolvedValue({ advancedSearch: [] });
    mountComponent(
      {},
      {
        operator: "AND",
        fields: "(operator=OR&registry=database+standard)",
        q: "searchterm",
      },
      true,
    );
    await flushPromises();

    expect(execute).toHaveBeenCalledOnce();
    expect(execute.mock.calls[0][0].queryArguments).toEqual({
      q: "searchterm",
      where: {
        operator: "_and",
        fields: [{ operator: "_or", registry: ["database", "standard"] }],
      },
    });
  });

  it("renders record cards, descriptions and links alongside save and download controls", () => {
    const record = {
      id: 42,
      name: "Example resource",
      description: "Example description",
    };
    wrapper = mountComponent({ response: [record] });
    expect(
      wrapper
        .find('a[href="https://mock.fairsharing.org/mock-link/42"]')
        .text(),
    ).toBe("Example resource");
    expect(wrapper.text()).toContain("Example description");
    expect(
      wrapper.findComponent({ name: "RecordStatus" }).props("record"),
    ).toEqual(record);
    expect(wrapper.findComponent({ name: "TagChips" }).props("record")).toEqual(
      record,
    );
    expect(wrapper.find("save-search-button-stub").exists()).toBe(true);
    expect(wrapper.find('a[href*="gitbook"]').attributes("target")).toBe(
      "_blank",
    );
  });

  it("updates search and sorting through controls and forwards footer options", async () => {
    wrapper = mountComponent({
      response: [{ id: 42, name: "Example" }],
      loading: true,
    });
    await wrapper
      .find('[aria-label="Filter these results"]')
      .setValue("Example");
    await wrapper.find('[aria-label="Sort by"]').setValue("Status");
    wrapper.findComponent(VBtnToggleStub).vm.$emit("update:modelValue", true);
    await wrapper.setData({ page: 2, itemsPerPage: 20 });
    expect(wrapper.findComponent(VDataIteratorStub).props()).toMatchObject({
      loading: true,
      search: "Example",
      sortBy: [{ key: "status", order: "desc" }],
      page: 2,
      itemsPerPage: 20,
    });
    const footers = wrapper.findAllComponents(VDataTableFooterStub);
    expect(footers).toHaveLength(2);
    footers[0].vm.$emit("update:options", { page: 2 });
    footers[1].vm.$emit("update:options", { itemsPerPage: 20 });
    expect(updateOptions.mock.calls).toEqual([
      [{ page: 2 }],
      [{ itemsPerPage: 20 }],
    ]);
  });

  it("renders an empty state without pagination", () => {
    wrapper = mountComponent();
    expect(wrapper.text()).toContain("No results found.");
    expect(wrapper.findAllComponents(VDataTableFooterStub)).toHaveLength(0);
    expect(mockLoadAction).toHaveBeenCalledExactlyOnceWith(
      expect.anything(),
      {},
    );
    expect(store.commit).not.toHaveBeenCalled();
  });

  it("uses the mobile layout without desktop sorting controls", async () => {
    vi.stubGlobal("innerWidth", 500);
    wrapper = mountComponent();
    await wrapper.vm.$nextTick();
    expect(wrapper.find('[data-test="action-wrapper"]').classes()).toContain(
      "flex-column",
    );
    expect(wrapper.find('[aria-label="Sort by"]').exists()).toBe(false);
    expect(wrapper.find('[data-test="sort-toggle"]').exists()).toBe(false);
    expect(wrapper.find('[aria-label="Filter these results"]').exists()).toBe(
      true,
    );
  });

  it("downloads complete CSV fields and fallback values through the download button", async () => {
    wrapper = mountComponent({
      response: [
        {
          id: 1,
          name: "First, resource",
          abbreviation: "FR",
          doi: "10.1000/first",
          homepage: "https://example.org",
          publications: [1, 2],
        },
        { id: 2, name: "Second", publications: [] },
      ],
    });
    await wrapper
      .findAll("button")
      .find((b) => b.text() === "Download Results")
      .trigger("click");
    const blob = URL.createObjectURL.mock.calls[0][0];
    expect(blob.type).toBe("text/csv");
    expect(await blob.text()).toBe(
      "Name 5,Abbreviation,FAIRsharingURL,FAIRsharing DOI,Homepage,Number of Publications \nFirst resource,FR,https://fairsharing.org/1,10.1000/first,https://example.org,2\nSecond,n/a,https://fairsharing.org/2,n/a,n/a,0\n",
    );
    expect(window.location.href).toBe("blob:mock-url");
  });

  it("loads a changed URL despite existing results and keeps that search if a stale response arrives", async () => {
    let resolveOld;
    const execute = vi
      .spyOn(GraphClient.prototype, "executeQuery")
      .mockResolvedValueOnce({
        advancedSearch: [{ id: 1, name: "Existing records" }],
      })
      .mockReturnValueOnce(
        new Promise((resolve) => {
          resolveOld = resolve;
        }),
      )
      .mockResolvedValueOnce({
        advancedSearch: [{ id: 2, name: "Current records" }],
      });
    const oldQuery = {
      operator: "_and",
      fields: "(operator=_and&registry=Database)",
    };
    mountComponent({}, oldQuery, true);
    await flushPromises();

    route.query = { ...oldQuery, q: "older request" };
    await flushPromises();

    const currentSearch = {
      operatorIdentifier: "_and",
      children: [
        {
          operatorIdentifier: "_or",
          children: [
            { identifier: "status", value: ["ready", "in_development"] },
          ],
        },
        {
          operatorIdentifier: "_or",
          children: [
            {
              identifier: "databasetype",
              value: ["repository", "knowledgebase_and_repository"],
            },
          ],
        },
        {
          operatorIdentifier: "_not",
          children: [{ identifier: "subjects", value: ["Life Science"] }],
        },
      ],
    };
    const query = encodeAdvancedSearchQuery(
      currentSearch,
      'R&D + (open) "science"',
    );
    route.query = query;
    await flushPromises();
    resolveOld({ advancedSearch: [{ id: 3, name: "Older records" }] });
    await flushPromises();

    expect(execute).toHaveBeenCalledTimes(3);
    const expectedWhere = {
      operator: "_and",
      fields: [
        { operator: "_or", status: ["ready", "in_development"] },
        {
          operator: "_or",
          type: ["repository", "knowledgebase_and_repository"],
        },
        { operator: "_not", subjects: ["life science"] },
      ],
    };
    expect(execute.mock.calls[2][0].queryArguments).toEqual({
      q: query.q,
      where: expectedWhere,
    });
    expect(store.getters["advancedSearch/getEditAdvancedSearch"]).toEqual(
      currentSearch,
    );
    expect(store.getters["advancedSearch/getAdvancedSearchResponse"]).toEqual([
      { id: 2, name: "Current records" },
    ]);
    expect(store.getters["advancedSearch/getCompletedAdvancedSearch"]).toEqual({
      urlQuery: query,
      params: expectedWhere,
    });

    route.query = { ...query, unrelated: "changed" };
    await flushPromises();
    expect(execute).toHaveBeenCalledTimes(3);
  });

  it("reopens a completed search URL with a trailing slash and sends identical filters", async () => {
    const execute = vi
      .spyOn(GraphClient.prototype, "executeQuery")
      .mockResolvedValue({ advancedSearch: [] });
    const search = {
      operatorIdentifier: "_and",
      children: [
        {
          operatorIdentifier: "_or",
          children: [
            { identifier: "status", value: ["ready"] },
            { identifier: "status", value: ["in_development"] },
          ],
        },
        {
          operatorIdentifier: "_or",
          children: [
            {
              identifier: "databasetype",
              value: ["repository", "knowledgebase_and_repository"],
            },
          ],
        },
        {
          operatorIdentifier: "_not",
          children: [
            { identifier: "subjects", value: ["Life Science"] },
            { identifier: "hasPublication", value: false },
          ],
        },
      ],
    };
    const searchText = 'R&D + (open) "science"';
    const submittedUrl = stringifyQuery(
      encodeAdvancedSearchQuery(search, searchText),
    );
    wrapper = mountComponent({}, parseQuery(submittedUrl), true);
    await flushPromises();
    const saved = store.getters["advancedSearch/getCompletedAdvancedSearch"];
    expect(saved.params).toEqual({
      operator: "_and",
      fields: [
        { operator: "_or", status: ["ready", "in_development"] },
        {
          operator: "_or",
          type: ["repository", "knowledgebase_and_repository"],
        },
        { operator: "_not", subjects: ["life science"], hasPublication: false },
      ],
    });
    const originalStore = store;
    wrapper.unmount();

    const savedUrl = stringifyQuery(saved.urlQuery);
    wrapper = mountComponent({}, parseQuery(savedUrl), true, "/advancedsearch/");
    await flushPromises();

    expect(store).not.toBe(originalStore);
    expect(execute).toHaveBeenCalledTimes(2);
    expect(new GraphClient().buildQuery(execute.mock.calls[1][0])).toBe(
      new GraphClient().buildQuery(execute.mock.calls[0][0]),
    );
    expect(store.getters["advancedSearch/getEditAdvancedSearch"]).toEqual(
      search,
    );
    expect(store.getters["advancedSearch/getAdvancedSearchText"]).toBe(
      searchText,
    );
  });

  it("clears stale results for a malformed link without calling GraphQL", async () => {
    const execute = vi
      .spyOn(GraphClient.prototype, "executeQuery")
      .mockResolvedValue({
        advancedSearch: [{ id: 1, name: "Existing records" }],
      });
    wrapper = mountComponent(
      {},
      {
        operator: "_and",
        fields: "(operator=_and&registry=Database)",
      },
      true,
    );
    await flushPromises();

    route.query = { operator: "_and", fields: "[" };
    await flushPromises();

    expect(execute).toHaveBeenCalledOnce();
    expect(store.getters["advancedSearch/getAdvancedSearchResponse"]).toEqual(
      [],
    );
    expect(
      store.getters["advancedSearch/getCompletedAdvancedSearch"],
    ).toBeNull();
    expect(wrapper.find("error-page-stub").exists()).toBe(true);
  });
});
