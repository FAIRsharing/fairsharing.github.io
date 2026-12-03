<template>
  <v-col cols12>
    <v-card class="mb-2">
      <v-card-text v-if="hiddenRecords">
        <v-card-title
          id="text-curator-search-2"
          class="bg-green text-white d-flex align-center"
        >
          <b> HIDDEN RECORDS </b>
          <v-spacer />
          <v-text-field
            v-model="searches"
            class="searchField"
            clearable
            color="white"
            hide-details
            label="Search"
            single-line
            variant="solo"
          />
        </v-card-title>
        <v-data-table
          :footer-props="{ 'items-per-page-options': [10, 20, 30, 40, 50] }"
          :headers="headerItems"
          :items="hiddenRecords"
          :loading="loading"
          :search="searches"
        >
          <template v-if="recordType" #item="props">
            <tr>
              <td>
                <div class="d-flex align-center">
                  <v-avatar v-if="props.item.type" class="mr-2" size="40">
                    <Icon
                      :height="40"
                      :item="props.item.type"
                      wrapper-class=""
                    />
                  </v-avatar>
                  <a
                    :href="'/' + props.item.id"
                    @click.prevent="navigateTo(props.item.id)"
                  >
                    {{ props.item.recordNameID }}
                  </a>
                </div>
              </td>
              <td>
                {{ props.item.createdAt }}
              </td>
              <td>
                {{ props.item.curator }}
              </td>
              <td>
                {{ props.item.processingNotes }}
              </td>
              <td>
                <div v-if="props.item.creator === 'unknown'">
                  {{ props.item.creator }}
                </div>
                <div v-else>
                  <a
                    :href="'/users/' + props.item.idCreator"
                    @click.prevent="
                      navigateTo('/users/' + props.item.idCreator)
                    "
                  >
                    {{ props.item.creator }}
                  </a>
                </div>
              </td>
            </tr>
          </template>
        </v-data-table>
      </v-card-text>
    </v-card>
  </v-col>
</template>

<script>
import { mapState } from "vuex";

import Icon from "@/components/Icon";
import GraphClient from "@/lib/GraphClient/GraphClient";
import getHiddenRecords from "@/lib/GraphClient/queries/curators/getHiddenRecords.json";
import formatDate from "@/utils/generalUtils";
import navigateTo from "@/utils/generalUtils";

const client = new GraphClient();

export default {
  name: "HiddenRecords",
  components: {
    Icon,
  },
  mixins: [formatDate, navigateTo],
  props: {
    headerItems: {
      type: Array,
      default: null,
    },
  },
  data: () => {
    return {
      hiddenRecords: [],
      searches: "",
      recordType: {},
      loading: false,
    };
  },
  computed: {
    ...mapState("users", ["user"]),
  },

  async mounted() {
    this.loading = true;
    client.setHeader(this.user().credentials.token);
    //Fetching hidden records
    let hiddenRecords = await client.executeQuery(getHiddenRecords);
    this.prepareHiddenRecords(hiddenRecords);
    this.loading = false;
  },
  methods: {
    /**
     * Method to fetch hidden records
     * @param dataCuration
     */
    prepareHiddenRecords(dataCuration) {
      let records = dataCuration.hiddenRecords;
      records.forEach((item) => {
        let object = {
          recordNameID: `${item.name} (${item.id})`,
          type: item.type,
          id: item.id,
          processingNotes: item.processingNotes
            ? item.processingNotes.note
            : "None",
        };
        object.createdAt = this.formatDate(item.createdAt);
        if (item.curator) {
          object.curator = item.curator.username;
        }
        else {
          object.curator = "None";
        }
        if (item.creator) {
          object.creator = item.creator.username;
          object.idCreator = item.creator.id;
        }
        else {
          object.creator = "Unknown";
        }
        this.hiddenRecords.push(object);
      });
    },
  },
};
</script>

<style scoped>
:deep(.v-data-table-header tr th) {
  white-space: nowrap;
}

.searchField {
  width: 100%;
  max-width: 400px;
}
</style>
