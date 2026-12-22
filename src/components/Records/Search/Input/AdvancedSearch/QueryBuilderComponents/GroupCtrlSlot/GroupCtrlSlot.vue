<template>
  <div
    class="query-builder-group-slot__group-control pa-4 d-flex"
    :class="{ 'flex-column': $vuetify.display.smAndDown }"
  >
    <!-- General Component -->
    <GeneralRule :group-ctrl="groupControls" />
    <div class="slotSpacer" />
    <!-- Database Component -->
    <DatabaseRule :group-ctrl="groupControls" />
    <div class="slotSpacer" />
    <!-- Policy Component -->
    <PolicyRule :group-ctrl="groupControls" />
    <div class="slotSpacer" />
    <!-- Other Boolean/Standard Component -->
    <StandardRule :group-ctrl="groupControls" />
    <div class="slotSpacer" />
    <FairassistRule :group-ctrl="groupControls" />
    <div class="query-builder-group-slot__spacer" />
    <button
      class="query-builder-group-slot__group-adding-button"
      @click="addNewGroup(groupCtrl)"
    >
      Add Group
    </button>
  </div>
</template>

<script>
import {
  DatabaseRule,
  FairassistRule,
  GeneralRule,
  PolicyRule,
  StandardRule,
} from "./index";
export default {
  name: "GroupCtrlSlot",
  components: {
    GeneralRule,
    StandardRule,
    DatabaseRule,
    PolicyRule,
    FairassistRule,
  },
  props: {
    groupCtrl: {
      type: Object,
      default: null,
    },
  },

  computed: {
    groupControls() {
      return { ...this.groupCtrl, group: this.$parent.$props.query };
    },
  },
  methods: {
    /**
     * Add group to query builder
     * @param item - Object
     */
    addNewGroup(item) {
      item.newGroup();
    },
  },
};
</script>
