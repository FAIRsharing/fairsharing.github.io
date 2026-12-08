<template>
  <v-row justify="center">
    <v-dialog
      :model-value="dialog"
      :retain-focus="false"
      fullscreen
      persistent
      @keydown.esc="closeDialog()"
    >
      <v-card>
        <div
          :class="{
            'flex-column align-end': $vuetify.display.smAndDown,
          }"
          class="d-flex pt-6 px-6 justify-space-between"
        >
          <!--Close Button -->
          <div class="order-md-3" style="padding-left: 14.4%">
            <v-btn icon @click="closeDialog()">
              <v-icon icon="fas fa-xmark fa-solid" size="40" />
            </v-btn>
          </div>
          <!--FAIRsharing Logo -->
          <router-link
            :class="{
              'mt-n15 mx-auto': $vuetify.display.smAndDown,
            }"
            class="mt-n5 order-md-1"
            to="/"
          >
            <img
              alt="FAIRsharing logo"
              src="/assets/fairsharing-logo.svg"
              @click="closeDialog()"
            />
          </router-link>
          <!--Advanced Search Header Text -->
          <div
            class="order-sm-2"
            style="text-align: center; margin: 0 auto 0 auto"
          >
            <h2 class="text-primary">
              Advanced filtering and searching for FAIRsharing records
            </h2>
            <p style="text-align: center">
              Find out more about our Advanced Search in our
              <a
                class="text-decoration-underline"
                href="https://fairsharing.gitbook.io/fairsharing/how-to/advanced-search"
                target="_blank"
                >gitbook documentation
                <v-icon size="x-small">
                  {{ "fas fa-link" }}
                </v-icon>
              </a>
            </p>
          </div>
        </div>
        <v-card-title>
          <div class="d-flex full-width align-center">
            <TooltipComponent
              :tool-tip-text="toolTipText"
              text-colour="text-black"
            />
            <v-text-field
              :model-value="searchText"
              class="text-h5 full-width"
              clearable
              hide-details
              label="Add Search text"
              variant="outlined"
              @update:model-value="updateSearchText($event)"
            />
          </div>
        </v-card-title>
        <v-card-text>
          <p v-if="hasUnsupportedNesting" class="text-error">
            Keep filters one level deep. Move filters out of nested groups to
            continue.
          </p>
          <QueryBuilderView :is-dialog="dialog" />
        </v-card-text>
        <v-card-actions
          :class="{
            'flex-column align-center': $vuetify.display.smAndDown,
          }"
          class="px-6 justify-space-between"
        >
          <v-btn
            :class="{
              'mb-3': $vuetify.display.smAndDown,
            }"
            :disabled="isContinue || submitting"
            :width="$vuetify.display.smAndDown ? '100%' : '250'"
            class="text-white order-md-2 bg-green"
            elevation="2"
            variant="text"
            @click="goToAdvancedSearch()"
          >
            Proceed
          </v-btn>
          <v-btn
            :width="$vuetify.display.smAndDown ? '100%' : '250'"
            class="order-md-1 ml-0 bg-accent3"
            elevation="2"
            variant="text"
            @click="closeDialog()"
          >
            Close
          </v-btn>
        </v-card-actions>
      </v-card>
    </v-dialog>
  </v-row>
</template>

<script>
import { isNavigationFailure, NavigationFailureType } from "vue-router";
import { mapActions, mapGetters } from "vuex";

import TooltipComponent from "@/components/Records/Search/Input/AdvancedSearch/QueryBuilderComponents/UtilComponents/TooltipComponent.vue";
import QueryBuilderView from "@/components/Records/Search/Input/AdvancedSearch/QueryBuilderView.vue";
import { encodeAdvancedSearchQuery } from "@/utils/advancedSearchUrl";
import { hasUnsupportedFilterNesting } from "@/utils/advancedSearchUtils";

export default {
  name: "AdvancedSearchDialogBox",
  components: { QueryBuilderView, TooltipComponent },
  props: {
    advancedSearchTerm: {
      default: "",
      type: String,
    },
  },
  emits: ["clearSearchField"],
  data: () => {
    return {
      dialog: false,
      updatedAdvancedSearchText: null,
      submitting: false,
      toolTipText:
        "Text will be searched against record fields such as name, abbreviation, description, tags, etc. Then, the results of that search will be filtered by the filters you have specified below.",
    };
  },
  computed: {
    ...mapGetters("advancedSearch", [
      "getAdvancedSearch",
      "getAdvancedSearchText",
      "getEditDialogStatus",
      "getAdvancedSearchDialogStatus",
    ]),
    hasUnsupportedNesting() {
      return hasUnsupportedFilterNesting(this.getAdvancedSearch);
    },
    searchText() {
      return (
        this.updatedAdvancedSearchText ??
        (this.getEditDialogStatus
          ? this.getAdvancedSearchText
          : (this.advancedSearchTerm ?? ""))
      );
    },
    routeQuery() {
      return encodeAdvancedSearchQuery(this.getAdvancedSearch, this.searchText);
    },
    isContinue() {
      return !this.routeQuery;
    },
    isBareAdvancedSearch() {
      return (
        this.$route.path.toLowerCase() === "/advancedsearch" &&
        !Object.keys(this.$route.query ?? {}).length
      );
    },
  },
  watch: {
    getEditDialogStatus(newValue) {
      this.dialog = newValue;
      this.updatedAdvancedSearchText = null;
    },
    getAdvancedSearchDialogStatus(newValue) {
      this.dialog = newValue;
      this.updatedAdvancedSearchText = null;
    },
    isBareAdvancedSearch(isBare) {
      if (isBare) this.openDialog();
    },
  },
  mounted() {
    if (this.isBareAdvancedSearch) this.openDialog();
  },
  methods: {
    openDialog() {
      this.$store.commit("advancedSearch/setAdvancedSearchDialogStatus", true);
    },

    ...mapActions("advancedSearch", ["loadAdvancedSearchQuery"]),

    dismissDialog() {
      this.$store.commit("advancedSearch/setEditDialogStatus", false);
      this.$store.commit("advancedSearch/setAdvancedSearchDialogStatus", false);
      this.dialog = false;
    },

    closeDialog() {
      this.dismissDialog();
      if (this.isBareAdvancedSearch) this.$router.push("/");
    },

    async goToAdvancedSearch() {
      const query = this.routeQuery;
      if (!query || this.submitting) return;

      this.submitting = true;
      try {
        const failure = await this.$router.push({
          name: "AdvancedSearchResult",
          query,
        });
        if (isNavigationFailure(failure, NavigationFailureType.duplicated)) {
          // Vue Router does not notify the results view for the same URL.
          this.loadAdvancedSearchQuery(query);
        } else if (failure) {
          return;
        }

        this.$emit("clearSearchField", true);
        this.dismissDialog();
      } finally {
        this.submitting = false;
      }
    },

    updateSearchText(value) {
      this.updatedAdvancedSearchText = value ?? "";
    },
  },
};
</script>
