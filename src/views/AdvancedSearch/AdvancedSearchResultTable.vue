<template>
  <div v-if="getErrorStatus" class="pa-5" fluid>
    <v-alert role="alert" type="error" variant="tonal">
      {{ searchErrorMessage }}
      <div class="mt-3">
        <v-btn
          :disabled="getLoadingStatus"
          :loading="getLoadingStatus"
          color="primary"
          @click="retrySearch"
        >
          Retry
        </v-btn>
      </div>
    </v-alert>
  </div>
  <div v-else class="pa-5 mb-15">
    <div
      :class="$vuetify.display.mdAndUp ? 'buttonWrapper' : 'd-flex flex-column'"
      data-test="action-wrapper"
    >
      <v-btn
        class="mb-2 font-12"
        color="primary"
        size="small"
        @click="downloadResults()"
      >
        Download Results
      </v-btn>
      <SaveSearchButton />
    </div>
    <p class="text-body-2 mb-0 mt-4">
      <v-icon class="mr-1" size="small"> fas fa-info-circle</v-icon>
      Find out more about our Advanced Search in our
      <a
        class="text-decoration-underline"
        href="https://fairsharing.gitbook.io/fairsharing/how-to/advanced-search"
        target="_blank"
        >gitbook documentation</a
      >
      <v-icon size="x-small"> fas fa-link</v-icon>
    </p>
    <v-data-iterator
      :items="getAdvancedSearchResponse"
      :items-per-page="itemsPerPage"
      :loading="getLoadingStatus"
      :page="page"
      :search="search"
      :sort-by="sortData"
      multi-sort
    >
      <!-- headers start -->
      <template #header="{ pagination, options, updateOptions }">
        <v-data-table-footer
          v-if="!noPagination"
          :options="options"
          :pagination="pagination"
          items-per-page-text="Records per page:"
          @update:options="updateOptions"
        />
        <v-toolbar class="mb-5 px-4 py-1" color="blue-lighten-1" dark>
          <v-text-field
            :model-value="search"
            clearable
            flat
            hide-details
            label="Filter these results"
            prepend-inner-icon="fas fa-solid fa-filter"
            variant="solo"
            width="125"
            @update:model-value="search = $event"
          />
          <template v-if="$vuetify.display.mdAndUp">
            <v-spacer />
            <v-select
              v-model="sortBy"
              :items="keys"
              flat
              hide-details
              label="Sort by"
              prepend-inner-icon="fas fa-solid fa-arrow-up-short-wide"
              variant="solo"
              width="125"
            />
            <v-spacer />
            <v-btn-toggle
              :model-value="sortDesc"
              mandatory
              @update:model-value="sortDesc = $event"
            >
              <v-btn :value="false" color="blue" size="large" variant="flat">
                <v-icon icon="fas fa-solid fa-arrow-up" />
              </v-btn>
              <v-btn :value="true" color="blue" size="large" variant="flat">
                <v-icon icon="fas fa-solid fa-arrow-down" />
              </v-btn>
            </v-btn-toggle>
          </template>
        </v-toolbar>
      </template>
      <!-- headers stop -->
      <!-- data section begins -->
      <template #default="{ items }">
        <v-row>
          <v-col v-for="item in items" :key="item.raw.name" cols="12">
            <v-card>
              <v-card-title
                class="text-title-1 font-weight-bold d-flex align-center"
              >
                <RecordStatus :record="item.raw" />
                <a
                  :href="fairSharingURL + getRecordLink(item.raw)"
                  class="ml-10"
                  style="white-space: normal"
                  target="_blank"
                >
                  {{ item.raw.name }}
                </a>
              </v-card-title>

              <p
                class="mt-2 ml-10 pr-2 text-sm-body-2 text-md-body-1 text-justify text-ellipses-height-2lines"
              >
                {{ item.raw.description }}
              </p>

              <TagChips :record="item.raw" class="ml-10" />
              <p class="pb-5" />
            </v-card>
          </v-col>
        </v-row>
      </template>
      <!-- data section ends -->
      <!-- footer start -->
      <template
        v-if="!noPagination"
        #footer="{ pagination, options, updateOptions }"
      >
        <v-data-table-footer
          :options="options"
          :pagination="pagination"
          items-per-page-text="Records per page:"
          @update:options="updateOptions"
        />
      </template>
      <!-- footer ends -->
      <template #no-data> No results found.</template>
    </v-data-iterator>
  </div>
</template>
<script>
import { mapActions, mapGetters } from "vuex";
import SaveSearchButton from "@/components/Records/Search/SaveSearch/SaveSearchButton.vue";
import RecordStatus from "@/components/Records/Shared/RecordStatus.vue";
import TagChips from "@/components/Records/Shared/TagChips.vue";
import recordsCardUtils from "@/utils/recordsCardUtils";

const decodeFilterValue = (value) => {
  try {
    return decodeURIComponent(value);
  } catch {
    // Older saved searches can contain literal or malformed percent escapes.
    return value;
  }
};

export default {
  name: "AdvancedSearchResultTable",
  components: { RecordStatus, TagChips, SaveSearchButton },
  mixins: [recordsCardUtils],
  data() {
    return {
      itemsPerPageArray: [10, 20, 50, 100, 200],
      search: "",
      sortDesc: false,
      page: 1,
      itemsPerPage: 5,
      sortBy: "name",
      keys: ["Name", "Registry", "Type", "Status", "Description"],
      fairSharingURL: import.meta.env.VITE_FAIRSHARING_URL,
    };
  },
  computed: {
    ...mapGetters("advancedSearch", [
      "getAdvancedSearchResponse",
      "getLoadingStatus",
      "getErrorStatus",
      "getErrorDetails",
      "getAdvancedSearchQuery",
      "getAdvancedSearchText",
    ]),
    /**
     * Returns the error message based on the error status and code.
     * @returns {string} The error message.
     */
    searchErrorMessage() {
      const { status, code } = this.getErrorDetails || {};
      const messages = {
        400: "The search request could not be processed. Check your filters and try again.",
        401: "Your session has expired. Please sign in and try again.",
        403: "You do not have permission to perform this search.",
        404: "The search service could not be found. Please try again later.",
        408: "The search request timed out. Please try again.",
        429: "Too many search requests. Please wait a moment and try again.",
        503: "The search service is temporarily unavailable. Please try again later.",
        504: "The search request timed out. Please try again.",
      };
      if (messages[status]) return messages[status];
      if (status >= 500) {
        return "The search service encountered a server error. Please try again later.";
      }
      if (!status && code === "ERR_NETWORK") {
        return "Unable to connect to the search service. Check your connection and try again.";
      }
      if (!status && ["ECONNABORTED", "ETIMEDOUT"].includes(code)) {
        return "The search request timed out. Please try again.";
      }
      return "Unable to load search results. Please try again.";
    },

    // When there is no data in the table, hide pagination
    noPagination() {
      return (
        Array.isArray(this.getAdvancedSearchResponse) &&
        !this.getAdvancedSearchResponse.length
      );
    },

    /**
     * Returns the sorting configuration based on the selected sortBy option.
     * @returns {Array} An array containing the sorting configuration.
     */
    sortData() {
      switch (this.sortBy) {
        case "Name":
          return [{ key: "name", order: this.sortDesc ? "desc" : "asc" }];
        case "Registry":
          return [{ key: "registry", order: this.sortDesc ? "desc" : "asc" }];
        case "Type":
          return [{ key: "type", order: this.sortDesc ? "desc" : "asc" }];
        case "Status":
          return [{ key: "status", order: this.sortDesc ? "desc" : "asc" }];
        case "Description":
          return [
            { key: "description", order: this.sortDesc ? "desc" : "asc" },
          ];
        default:
          return [{ key: "name", order: this.sortDesc ? "desc" : "asc" }];
      }
    },
  },
  mounted() {
    this.fetchQueryParams();
  },
  methods: {
    ...mapActions("advancedSearch", ["fetchAdvancedSearchResults"]),
    retrySearch() {
      if (!this.getLoadingStatus) {
        return this.fetchAdvancedSearchResults(this.getAdvancedSearchText);
      }
    },
    /**
     * Fetch query from URL and display advancedSearch Result
     */
    fetchQueryParams() {
      if (
        Array.isArray(this.getAdvancedSearchResponse) &&
        !this.getAdvancedSearchResponse.length &&
        Array.isArray(this.getAdvancedSearchQuery["fields"]) &&
        !this.getAdvancedSearchQuery["fields"].length
      ) {
        // Checking if advancedsearch has query parameters
        if (Object.keys(this.$route.query).length) {
          const routeQuery = this.$route.query;
          //Query format is same as setAdvancedSearch mutation
          let searchQuery = {
            operatorIdentifier: "",
            children: [],
          };

          searchQuery["operatorIdentifier"] = routeQuery["operator"];

          //Destructuring the fields string into valid setAdvancedSearch format to execute the query
          const searchFieldsArr = routeQuery["fields"]
            .replace(/^\((.*)\)$/, "$1") //removes only first and last parenthesis and $1 means keep the captured content
            .split(/\),\s*\(/) //Splits wherever it finds ),(, allowing optional spaces after the comma.
            .filter((item) => item); //Filter is used to remove empty string
          searchFieldsArr.forEach((item) => {
            const itemArr = item.split("&");
            let searchObj = {
              operatorIdentifier: routeQuery["operator"],
              children: [],
            };
            itemArr.forEach((subItem) => {
              const separator = subItem.indexOf("=");
              const paramValues =
                separator === -1
                  ? [subItem, ""]
                  : [subItem.slice(0, separator), subItem.slice(separator + 1)];
              if (paramValues[0] === "operator") {
                searchObj["operatorIdentifier"] =
                  paramValues[1] || routeQuery["operator"];
              } else {
                let advancedSearchParams = {
                  identifier: "",
                  value: [] || Boolean,
                };
                advancedSearchParams["identifier"] = paramValues[0];
                // For boolean/string values
                if (paramValues[1] === "true" || paramValues[1] === "false") {
                  advancedSearchParams["value"] = paramValues[1];
                } else {
                  advancedSearchParams["value"] = paramValues[1]
                    .split("+")
                    .map(decodeFilterValue);
                }
                searchObj["children"].push(advancedSearchParams);
              }
            });

            searchQuery["children"].push(searchObj);
          });

          //Committing the URL query param to setAdvancedSearch mutation in appropriate format to execute the advancedSearchQuery
          this.$store.commit("advancedSearch/setAdvancedSearch", searchQuery);

          //Committing the URL query param to setEditAdvancedSearch mutation in appropriate format to execute the edit advanced search
          this.$store.commit(
            "advancedSearch/setEditAdvancedSearch",
            searchQuery,
          );

          //Calling the fetch method to get the result
          if (routeQuery["q"]) this.fetchAdvancedSearchResults(routeQuery["q"]);
          else this.fetchAdvancedSearchResults(routeQuery["q"]);
        }
      }
    },
    /**
     * Download Results on click of download result button
     */
    downloadResults() {
      const MIME_TYPE = "text/csv";
      let data = [
        "Name 5,Abbreviation,FAIRsharingURL,FAIRsharing DOI,Homepage,Number of Publications \n",
      ];
      this.getAdvancedSearchResponse.forEach((record) => {
        data.push(
          `${record.name.replace(/,/g, "")},${
            record.abbreviation || "n/a"
          },https://fairsharing.org/${record.id},${record.doi || "n/a"},${
            record.homepage || "n/a"
          },${this.recordPublicationsLength(record)}\n`,
        );
      });
      let blob = new Blob(data, { type: MIME_TYPE });
      window.location.href = window.URL.createObjectURL(blob);
    },
    /**
     * Calculate number of the publications for the record
     * @param record
     * @return {number}
     */
    recordPublicationsLength(record) {
      return record["publications"] && record["publications"].length
        ? record["publications"].length
        : 0;
    },
  },
};
</script>
<style lang="scss" scoped>
.buttonWrapper {
  position: relative;

  .saveSearchResults {
    position: absolute;
    left: 40%;
  }
}
</style>
