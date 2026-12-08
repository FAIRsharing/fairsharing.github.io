import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, shallowMount } from "@vue/test-utils";
import AdvancedSearchDialogBox from "@/components/Records/Search/Input/AdvancedSearch/AdvancedSearchDialogBox.vue";
import { createStore } from "vuex";
import { createMemoryHistory, createRouter } from "vue-router";
import { reactive } from "vue";
import {
  VSlotStub,
  VDialogStub,
  VBtnStub,
  VIconStub,
  VTextFieldStub,
  VRouterLinkStub,
} from "../../../../../../stubs/index.js";

// 1. Hoist our spies so they safely bypass the ES module rules
const { mockCommit, mockRouterPush, mockLoadSearch } = vi.hoisted(() => {
  return {
    mockCommit: vi.fn(),
    mockRouterPush: vi.fn(),
    mockLoadSearch: vi.fn(), // For mapActions
  };
});

// 2. Mock direct store imports (fallback safety)
vi.mock("@/store", () => ({
  default: {
    commit: mockCommit,
  },
}));

const search = {
  operatorIdentifier: "_and",
  children: [
    {
      operatorIdentifier: "_or",
      children: [{ identifier: "status", value: ["ready", "in_development"] }],
    },
    {
      operatorIdentifier: "_not",
      children: [{ identifier: "subjects", value: ["Life Science"] }],
    },
  ],
};

describe("AdvancedSearchDialogBox.vue", () => {
  let wrapper;
  let wrappers;

  // 4. Helper function to mount with custom props, getters, and route state
  const createWrapper = (
    getters = {},
    routeData = { fullPath: "/", path: "/" },
    props = {},
  ) => {
    //Build a REAL Vuex store for the test!
    const mockStore = createStore({
      modules: {
        advancedSearch: {
          namespaced: true,
          state: () => ({
            query: getters["advancedSearch/getAdvancedSearch"] ?? {
              operatorIdentifier: "_and",
              children: [],
            },
            text: getters["advancedSearch/getAdvancedSearchText"] ?? "",
            editStatus: getters["advancedSearch/getEditDialogStatus"] ?? false,
            dialogStatus:
              getters["advancedSearch/getAdvancedSearchDialogStatus"] ?? false,
          }),
          getters: {
            getAdvancedSearch: (state) => state.query,
            getAdvancedSearchText: (state) => state.text,
            getEditDialogStatus: (state) => state.editStatus,
            getAdvancedSearchDialogStatus: (state) => state.dialogStatus,
          },
          // Add spy routing directly to mutations so this.$store.commit captures calls cleanly
          mutations: {
            setAdvancedSearchDialogStatus(state, payload) {
              state.dialogStatus = payload;
              mockCommit(
                "advancedSearch/setAdvancedSearchDialogStatus",
                payload,
              );
            },
            setEditDialogStatus(state, payload) {
              state.editStatus = payload;
              mockCommit("advancedSearch/setEditDialogStatus", payload);
            },
          },
          actions: {
            loadAdvancedSearchQuery: mockLoadSearch,
          },
        },
      },
    });

    const mountedWrapper = shallowMount(AdvancedSearchDialogBox, {
      props: {
        advancedSearchTerm: "default-term",
        ...props,
      },
      global: {
        plugins: [mockStore],
        mocks: {
          $route: routeData,
          $router: {
            push: mockRouterPush,
          },
          $vuetify: {
            display: reactive({ smAndDown: false }),
          },
        },
        stubs: {
          QueryBuilderView: true,
          TooltipComponent: true,
          "router-link": VRouterLinkStub,
          VRow: VSlotStub,
          VDialog: VDialogStub,
          VCard: VSlotStub,
          VBtn: VBtnStub,
          VIcon: VIconStub,
          VTextField: VTextFieldStub,
          VCardTitle: VSlotStub,
          VCardText: VSlotStub,
          VCardActions: VSlotStub,
        },
      },
    });
    wrappers.push(mountedWrapper);
    return mountedWrapper;
  };

  afterEach(async () => {
    await flushPromises();
    wrappers.forEach((w) => w.unmount());
  });

  beforeEach(() => {
    vi.clearAllMocks();
    wrappers = [];
    mockRouterPush.mockReset();
  });

  describe("Lifecycle Hooks (mounted)", () => {
    it("commits to open the dialog if the user navigates directly to /advancedsearch", () => {
      wrapper = createWrapper(
        {},
        { fullPath: "/advancedsearch", path: "/advancedsearch" },
      );

      expect(mockCommit).toHaveBeenCalledWith(
        "advancedSearch/setAdvancedSearchDialogStatus",
        true,
      );
    });

    it("does NOT commit to open the dialog on normal routes", () => {
      wrapper = createWrapper({}, { fullPath: "/", path: "/" });

      expect(mockCommit).not.toHaveBeenCalled();
    });
  });

  describe("Computed Properties", () => {
    it("isContinue disables the Proceed button (returns true) when fields are empty", () => {
      wrapper = createWrapper();
      expect(wrapper.vm.isContinue).toBe(true);
    });

    it("isContinue enables the Proceed button (returns false) when a valid field exists", () => {
      wrapper = createWrapper({
        "advancedSearch/getAdvancedSearch": search,
      });

      expect(wrapper.vm.isContinue).toBe(false);
    });
  });

  describe("Methods", () => {
    it("closeDialog() resets statuses and handles routing correctly", () => {
      wrapper = createWrapper(
        {},
        { fullPath: "/advancedsearch", path: "/advancedsearch" },
      );

      wrapper.vm.closeDialog();

      expect(mockCommit).toHaveBeenCalledWith(
        "advancedSearch/setEditDialogStatus",
        false,
      );
      expect(mockCommit).toHaveBeenCalledWith(
        "advancedSearch/setAdvancedSearchDialogStatus",
        false,
      );

      expect(mockRouterPush).toHaveBeenCalledWith("/");
      expect(wrapper.vm.dialog).toBe(false);
    });

    it("updateSearchText() successfully sets the updated text", () => {
      wrapper = createWrapper();
      wrapper.vm.updateSearchText("New search value");
      expect(wrapper.vm.updatedAdvancedSearchText).toBe("New search value");
    });

    it("navigates with every group and lets the destination load the search", async () => {
      wrapper = createWrapper(
        { "advancedSearch/getAdvancedSearch": search },
        { path: "/advancedsearch", fullPath: "/advancedsearch" },
      );
      wrapper.vm.updateSearchText("my-search");

      await wrapper.vm.goToAdvancedSearch();

      expect(mockRouterPush).toHaveBeenCalledExactlyOnceWith({
        name: "AdvancedSearchResult",
        query: {
          q: "my-search",
          operator: "_and",
          fields: JSON.stringify(search.children),
        },
      });
      expect(mockLoadSearch).not.toHaveBeenCalled();
      expect(wrapper.emitted("clearSearchField")).toEqual([[true]]);
      expect(wrapper.vm.dialog).toBe(false);
    });

    it("loads a repeated submission once when the router stays on the same URL", async () => {
      const router = createRouter({
        history: createMemoryHistory(),
        routes: [
          {
            name: "AdvancedSearchResult",
            path: "/advancedsearch",
            component: { template: "<div />" },
          },
        ],
      });
      const query = {
        operator: "_and",
        fields: JSON.stringify(search.children),
      };
      const location = { name: "AdvancedSearchResult", query };
      await router.push(location);
      mockRouterPush.mockResolvedValueOnce(await router.push(location));
      wrapper = createWrapper(
        { "advancedSearch/getAdvancedSearch": search },
        router.currentRoute.value,
        { advancedSearchTerm: "" },
      );

      await wrapper.vm.goToAdvancedSearch();

      expect(mockLoadSearch).toHaveBeenCalledExactlyOnceWith(
        expect.anything(),
        query,
      );
    });
  });

  it("reacts to Vuex edit status and binds the existing search text", async () => {
    wrapper = createWrapper({
      "advancedSearch/getAdvancedSearchText": "Existing text",
    });
    wrapper.vm.$store.commit("advancedSearch/setEditDialogStatus", true);
    await wrapper.vm.$nextTick();
    expect(wrapper.vm.dialog).toBe(true);
    expect(wrapper.findComponent(VTextFieldStub).props("modelValue")).toBe(
      "Existing text",
    );
    await wrapper
      .find('[aria-label="Add Search text"]')
      .setValue("Revised text");
    expect(wrapper.vm.updatedAdvancedSearchText).toBe("Revised text");
    wrapper.vm.$store.commit("advancedSearch/setEditDialogStatus", false);
    await wrapper.vm.$nextTick();
    expect(wrapper.vm.dialog).toBe(false);
  });

  it("resets an existing input when the Vuex dialog status opens", async () => {
    wrapper = createWrapper();
    await wrapper.setData({ dialog: true });
    await wrapper.find('[aria-label="Add Search text"]').setValue("Draft");
    wrapper.vm.$store.commit(
      "advancedSearch/setAdvancedSearchDialogStatus",
      true,
    );
    await wrapper.vm.$nextTick();
    expect(wrapper.vm.searchText).toBe("default-term");
    wrapper.vm.$store.commit(
      "advancedSearch/setAdvancedSearchDialogStatus",
      false,
    );
    await wrapper.vm.$nextTick();
    expect(wrapper.vm.dialog).toBe(false);
  });

  it.each(["Close", "escape", "logo"])(
    "closes the rendered dialog through %s",
    async (action) => {
      wrapper = createWrapper();
      wrapper.vm.$store.commit(
        "advancedSearch/setAdvancedSearchDialogStatus",
        true,
      );
      await wrapper.vm.$nextTick();
      if (action === "Close")
        await wrapper
          .findAll("button")
          .find((b) => b.text() === "Close")
          .trigger("click");
      else if (action === "escape")
        await wrapper
          .find('[data-test="v-dialog"]')
          .trigger("keydown", { key: "Escape" });
      else await wrapper.find('img[alt="FAIRsharing logo"]').trigger("click");
      expect(wrapper.vm.dialog).toBe(false);
      expect(mockCommit).toHaveBeenCalledWith(
        "advancedSearch/setEditDialogStatus",
        false,
      );
      expect(mockCommit).toHaveBeenCalledWith(
        "advancedSearch/setAdvancedSearchDialogStatus",
        false,
      );
      expect(mockRouterPush).not.toHaveBeenCalled();
    },
  );

  it("submits a valid query from Proceed using the fallback search term", async () => {
    wrapper = createWrapper(
      { "advancedSearch/getAdvancedSearch": search },
      { path: "/search", fullPath: "/search" },
      { advancedSearchTerm: "Fallback term" },
    );
    await wrapper.setData({ dialog: true });
    expect(
      wrapper
        .findAll("button")
        .find((b) => b.text() === "Proceed")
        .attributes("disabled"),
    ).toBeUndefined();
    await wrapper
      .findAll("button")
      .find((b) => b.text() === "Proceed")
      .trigger("click");
    await flushPromises();
    expect(mockLoadSearch).not.toHaveBeenCalled();
    expect(mockRouterPush).toHaveBeenCalledWith({
      name: "AdvancedSearchResult",
      query: {
        q: "Fallback term",
        operator: "_and",
        fields: JSON.stringify(search.children),
      },
    });
    expect(wrapper.emitted("clearSearchField")).toEqual([[true]]);
    expect(wrapper.vm.dialog).toBe(false);
  });

  it("removes the search term when the prefilled input is cleared", async () => {
    wrapper = createWrapper({
      "advancedSearch/getAdvancedSearch": search,
      "advancedSearch/getAdvancedSearchText": "Existing text",
    });
    wrapper.vm.$store.commit("advancedSearch/setEditDialogStatus", true);
    await wrapper.vm.$nextTick();
    wrapper.vm.updateSearchText(null);

    await wrapper.vm.goToAdvancedSearch();

    expect(mockRouterPush.mock.calls[0][0].query).not.toHaveProperty("q");
  });

  it("uses the mobile dialog layout and disables Proceed for an empty query", async () => {
    wrapper = createWrapper();
    wrapper.vm.$vuetify.display.smAndDown = true;
    await wrapper.setData({ dialog: true });
    const proceed = wrapper
      .findAll("button")
      .find((b) => b.text() === "Proceed");
    expect(proceed.attributes("disabled")).toBeDefined();
    expect(proceed.attributes("width")).toBe("100%");
    expect(proceed.classes()).toContain("mb-3");
    expect(wrapper.find('a[href="/"]').classes()).toContain("mx-auto");
  });
});
