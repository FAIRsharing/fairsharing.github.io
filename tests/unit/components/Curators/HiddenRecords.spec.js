import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, shallowMount } from "@vue/test-utils";
import sinon from "sinon";
import Vuex from "vuex";

import HiddenRecords from "@/components/Curators/HiddenRecords.vue";
import Client from "@/lib/Client/RESTClient.js";
import GraphClient from "@/lib/GraphClient/GraphClient";
import usersStore from "@/store/users";
import recordStore from "@/store/recordData.js";
import hiddenRecordsQuery from "@/lib/GraphClient/queries/curators/getHiddenRecords.json";
import curatorListQuery from "@/lib/GraphClient/queries/curators/getCuratorList.json";

import dataDashboard from "../../../fixtures/curationDashboardData.json";
import {
  VDataTableStub,
  VTextFieldStub,
  VMenuStub,
  VTooltipStub,
  VListItemSlotsStub,
} from "../../../stubs/index.js";

let curationDataSummary = dataDashboard.curationSummary;

let header = [
  {
    text: "Record name (id)",
    value: "recordNameID",
  },
  {
    text: "Date created",
    value: "createdAt",
  },
  {
    text: "Under curation by",
    value: "curator",
  },
  {
    text: "Created by",
    value: "creator",
  },
  {
    text: "Processing Notes",
    value: "processingNotes",
    sortable: false,
  },
  {
    title: "Is Approved",
    value: "isApproved",
  },
  {
    title: "Is Complete",
    value: "isComplete",
  },
];
usersStore.state.user = function () {
  return {
    isLoggedIn: true,
    credentials: { token: 123, username: 123 },
  };
};

const $store = new Vuex.Store({
  modules: {
    users: usersStore,
    record: recordStore,
  },
});

const $router = { push: vi.fn() };

describe("Curator -> HiddenRecords.vue", () => {
  let restStub, wrapper, graphStub, updateRecordStub;
  const mountHiddenRecords = () =>
    shallowMount(HiddenRecords, {
      global: {
        plugins: [$store],
        mocks: { $router },
        stubs: {
          VDataTable: VDataTableStub,
          VTextField: VTextFieldStub,
          VMenu: VMenuStub,
          VTooltip: VTooltipStub,
          VListItem: VListItemSlotsStub,
        },
      },
      props: { headerItems: header },
    });
  beforeEach(async () => {
    $store.state.record.recordUpdate = {
      error: false,
      message: null,
      id: null,
    };
    $router.push.mockClear();
    graphStub = sinon.stub(GraphClient.prototype, "executeQuery");
    graphStub.withArgs(hiddenRecordsQuery).resolves({
      hiddenRecords: structuredClone(curationDataSummary.hiddenRecords),
    });
    graphStub.withArgs(curatorListQuery).resolves({
      curatorList: structuredClone(curationDataSummary.curatorList),
    });
    updateRecordStub = sinon
      .stub(Client.prototype, "updateRecord")
      .resolves({ id: "2669f95" });
    restStub = sinon.stub(Client.prototype, "executeQuery").returns({
      data: {
        error: false,
      },
    });
    wrapper = mountHiddenRecords();
    await flushPromises();
  });
  afterEach(() => {
    wrapper?.unmount();
    graphStub.restore();
    restStub.restore();
    updateRecordStub.restore();
    vi.restoreAllMocks();
  });

  it("can be mounted", () => {
    expect(wrapper.vm.$options.name).toMatch("HiddenRecords");
    expect(graphStub.calledWithExactly(hiddenRecordsQuery)).toBe(true);
    expect(graphStub.calledWithExactly(curatorListQuery)).toBe(true);
    expect(wrapper.vm.hiddenRecords.length).toBe(2);
    let date = new Date("1425,01,01");
    let auxString =
      date.toLocaleString("default", { month: "short" }) +
      " " +
      date.getDate() +
      ", " +
      date.getFullYear();
    expect(wrapper.vm.hiddenRecords[1].createdAt).toBe(auxString);
  });

  it("can check for hiddenRecords", () => {
    let output = {
      createdAt: "Oct 12, 2020",
      creator: "Juancho",
      curator: "Manolo",
      id: "2669f95",
      idCreator: "234",
      isApproved: false,
      isComplete: false,
      processingNotes: "None",
      recordNameID: "ShareSfhare (2669f95)",
      type: undefined,
    };
    expect(wrapper.vm.hiddenRecords[0]).toStrictEqual(output);
  });

  it("navigates to the record when record name is clicked", async () => {
    const record = wrapper.vm.hiddenRecords[0];
    const navigateSpy = vi.spyOn(wrapper.vm, "navigateTo");
    const recordLink = wrapper.find(`a[href="/${record.id}"]`);
    expect(recordLink.exists()).toBe(true);
    await recordLink.trigger("click");
    expect(navigateSpy).toHaveBeenCalledWith(record.id);
  });
  it("navigates to the creator profile when clicked", async () => {
    const record = wrapper.vm.hiddenRecords.find((item) => item.idCreator);
    expect(record).toBeDefined();
    const navigateSpy = vi.spyOn(wrapper.vm, "navigateTo");
    const creatorLink = wrapper.find(`a[href="/users/${record.idCreator}"]`);
    expect(creatorLink.exists()).toBe(true);
    await creatorLink.trigger("click");
    expect(navigateSpy).toHaveBeenCalledWith(`/users/${record.idCreator}`);
  });

  it("renders an avatar only when record type is available", async () => {
    await wrapper.setData({
      hiddenRecords: [
        {
          id: "123",
          recordNameID: "Record A (123)",
          type: "database",
          createdAt: "Oct 12, 2020",
          curator: "Manolo",
          creator: "Juancho",
          idCreator: "234",
        },
        {
          id: "456",
          recordNameID: "Record B (456)",
          type: null,
          createdAt: "Oct 13, 2020",
          curator: "none",
          creator: "unknown",
        },
      ],
    });

    await wrapper.vm.$nextTick();
    // Only the first record should have an avatar.
    expect(wrapper.findAll("v-avatar-stub")).toHaveLength(1);
    // Both records should still be displayed.
    expect(wrapper.text()).toContain("Record A (123)");
    expect(wrapper.text()).toContain("Record B (456)");
  });

  it("updates the search field using v-model", async () => {
    const searchField = wrapper.find('[data-test="v-text-field"]');
    expect(searchField.exists()).toBe(true);
    await searchField.setValue("ShareSfhare");
    expect(wrapper.vm.searches).toBe("ShareSfhare");
  });

  it("updates only the selected row after assigning a curator through the menu", async () => {
    let finishUpdate;
    updateRecordStub.callsFake(
      () =>
        new Promise((resolve) => {
          finishUpdate = resolve;
        }),
    );
    const rows = wrapper.findAll("tbody tr");
    expect(rows[0].get(".clickable").text()).toBe("Manolo");
    await rows[0]
      .findAll('[data-test="v-list-item"]')
      .find((item) => item.text() === "Luther")
      .trigger("click");
    expect(
      updateRecordStub.calledOnceWithExactly({
        id: "2669f95",
        token: 123,
        record: { curator_id: "33", skip_approval: true },
      }),
    ).toBe(true);
    expect(rows[0].get(".clickable").text()).toBe("Manolo");
    finishUpdate({ id: "2669f95" });
    await flushPromises();
    expect(wrapper.vm.hiddenRecords[0].curator).toBe("Luther");
    expect(rows[0].get(".clickable").text()).toBe("Luther");
    expect(rows[1].get(".clickable").text()).toBe("None");
  });

  it("clears the curator when none is selected", async () => {
    const row = wrapper.findAll("tbody tr")[0];
    await row
      .findAll('[data-test="v-list-item"]')
      .find((item) => item.text() === "none")
      .trigger("click");
    await flushPromises();
    expect(
      updateRecordStub.calledOnceWithExactly({
        id: "2669f95",
        token: 123,
        record: { curator_id: null, skip_approval: true },
      }),
    ).toBe(true);
    expect(row.get(".clickable").text()).toBe("None");
  });

  it.each([
    [false, "33", "Luther", "33"],
    [true, "33", "Luther", "33"],
    [false, -1, "none", null],
    [true, -1, "none", null],
  ])(
    "preserves approval=%s when assigning curator %s through the REST request",
    async (isApproved, idUser, userName, curatorId) => {
      wrapper.vm.hiddenRecords[0].isApproved = isApproved;
      updateRecordStub.resetBehavior();
      updateRecordStub.callThrough();
      restStub.resolves({ data: { id: "2669f95" } });

      await wrapper.vm.assignCurator("2669f95", idUser, userName);
      await flushPromises();

      expect(restStub.calledOnce).toBe(true);
      const request = restStub.firstCall.args[0];
      expect(request.method).toBe("put");
      expect(request.data).toEqual({
        fairsharing_record: { curator_id: curatorId, skip_approval: true },
      });
      expect(wrapper.vm.hiddenRecords[0].isApproved).toBe(isApproved);
      expect(wrapper.vm.hiddenRecords[0].curator).toBe(
        userName === "none" ? "None" : userName,
      );
    },
  );

  it.each([
    [{ id: "22", username: "H. Pepa" }, "H. Pepa"],
    [null, "None"],
  ])(
    "loads the API curator %j after remounting instead of keeping the local assignment",
    async (curator, expectedName) => {
      await wrapper.vm.assignCurator("2669f95", "33", "Luther");
      await flushPromises();
      expect(wrapper.findAll("tbody tr")[0].get(".clickable").text()).toBe(
        "Luther",
      );

      const records = structuredClone(curationDataSummary.hiddenRecords);
      records[0].curator = curator;
      graphStub
        .withArgs(hiddenRecordsQuery)
        .resolves({ hiddenRecords: records });
      wrapper.unmount();
      wrapper = mountHiddenRecords();
      await flushPromises();

      expect(graphStub.withArgs(hiddenRecordsQuery).callCount).toBe(2);
      expect(wrapper.vm.hiddenRecords).toHaveLength(records.length);
      expect(wrapper.findAll("tbody tr")[0].get(".clickable").text()).toBe(
        expectedName,
      );
    },
  );

  it("keeps the previous curator on a save error and clears the error after a successful retry", async () => {
    updateRecordStub.resolves({
      error: { response: "Unable to assign curator" },
    });
    await wrapper.vm.assignCurator("2669f95", "33", "Luther");
    await flushPromises();
    expect(wrapper.vm.hiddenRecords[0].curator).toBe("Manolo");
    const alert = wrapper.findComponent({ name: "VAlert" });
    expect(alert.props("type")).toBe("error");
    expect(alert.text()).toContain("Unable to assign curator");
    expect(alert.text()).toContain("2669f95");
    updateRecordStub.resolves({ id: "2669f95" });
    await wrapper.vm.assignCurator("2669f95", "33", "Luther");
    await flushPromises();
    expect(wrapper.vm.hiddenRecords[0].curator).toBe("Luther");
    expect(wrapper.findComponent({ name: "VAlert" }).exists()).toBe(false);
  });

  it("reports a rejected save without changing the displayed curator", async () => {
    updateRecordStub.rejects(new Error("Network unavailable"));
    await wrapper.vm.assignCurator("2669f95", "33", "Luther");
    await flushPromises();
    expect(wrapper.vm.hiddenRecords[0].curator).toBe("Manolo");
    expect(wrapper.findAll("tbody tr")[0].get(".clickable").text()).toBe(
      "Manolo",
    );
    expect(wrapper.findComponent({ name: "VAlert" }).text()).toContain(
      "Network unavailable",
    );
  });
});
