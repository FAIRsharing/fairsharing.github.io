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
        <v-card-text v-if="error.general">
          <v-alert type="error">
            Problem saving/updating record with id: {{ error.recordID }}
            {{ error.general }}
          </v-alert>
        </v-card-text>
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
                <v-menu>
                  <template #activator="{ props: menuProps }">
                    <v-tooltip location="bottom">
                      <template #activator="{ props: tooltipProps }">
                        <span
                          class="clickable text-decoration-underline"
                          color="nordnetBlue"
                          size="small"
                          v-bind="mergeProps(menuProps, tooltipProps)"
                        >
                          {{ props.item.curator || "Assign Curator" }}
                        </span>
                      </template>
                      <span>Assign a new curator</span>
                    </v-tooltip>
                  </template>
                  <v-list>
                    <v-list-item
                      v-for="(curator, index) in curatorList"
                      :key="index"
                      class="thelistCurators"
                      @click="
                        assignCurator(
                          props.item.id,
                          curator.id,
                          curator.userName,
                        )
                      "
                    >
                      <v-list-item-title>
                        {{ curator.userName }}
                      </v-list-item-title>
                    </v-list-item>
                  </v-list>
                </v-menu>
              </td>
              <td>
                {{ props.item.processingNotes }}
              </td>
              <td class="text-capitalize">
                {{ props.item.isApproved }}
              </td>
              <td class="text-capitalize">
                {{ props.item.isComplete }}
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
import { mergeProps } from "vue";
import { mapState, mapActions } from "vuex";

import Icon from "@/components/Icon";
import GraphClient from "@/lib/GraphClient/GraphClient";
import getHiddenRecords from "@/lib/GraphClient/queries/curators/getHiddenRecords.json";
import getCuratorList from "@/lib/GraphClient/queries/curators/getCuratorList.json";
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
      curatorList: [],
      error: {
        recordID: null,
        general: null,
      },
    };
  },
  computed: {
    ...mapState("users", ["user"]),
    ...mapState("record", ["recordUpdate"]),
  },

  async mounted() {
    this.loading = true;
    const token = this.user().credentials.token;
    client.setHeader(token);
    //Fetching hidden records
    let hiddenRecords = await client.executeQuery(getHiddenRecords);
    let listOfCurators = await client.executeQuery(getCuratorList);
    this.prepareHiddenRecords(hiddenRecords, listOfCurators);
    this.loading = false;
  },
  methods: {
    mergeProps,
    ...mapActions("record", ["updateRecord"]),
    /**
     * Method to fetch hidden records
     * @param dataCuration
     */
    prepareHiddenRecords(dataCuration, listOfCurators) {
      let records = dataCuration.hiddenRecords;
      records.forEach((item) => {
        let object = {
          recordNameID: `${item.name} (${item.id})`,
          type: item.type,
          id: item.id,
          processingNotes: item.processingNotes
            ? item.processingNotes.note
            : "None",
          isApproved: item.isApproved,
          isComplete: item.isComplete,
        };
        object.createdAt = this.formatDate(item.createdAt);
        if (item.curator) {
          object.curator = item.curator.username;
        } else {
          object.curator = "None";
        }
        if (item.creator) {
          object.creator = item.creator.username;
          object.idCreator = item.creator.id;
        } else {
          object.creator = "Unknown";
        }
        this.hiddenRecords.push(object);
      });
      let curators = listOfCurators.curatorList;
      let listSuper = [];
      let listCurator = [];
      curators.forEach((item) => {
        let object = {
          id: item.id,
          userName: item.username,
        };
        let role = item.role.name;
        if (role === "super_curator") {
          listSuper.push(object);
        } else if (role === "curator") {
          listCurator.push(object);
        }
      });
      this.curatorList = listSuper.concat(listCurator);
      let object = {
        id: -1,
        userName: "none",
      };
      this.curatorList.push(object);
    },

    async assignCurator(idRecord, idUser, nameUser) {
      const _module = this;
      let preparedRecord = { skip_approval: true };
      if (nameUser === "none") {
        preparedRecord.curator_id = null;
      } else {
        preparedRecord.curator_id = idUser;
      }
      let data = {
        record: preparedRecord,
        id: idRecord,
        token: _module.user().credentials.token,
      };
      _module.error.general = null;
      _module.error.recordID = null;
      try {
        await _module.updateRecord(data);
        if (_module.recordUpdate.error) {
          _module.error.general = _module.recordUpdate.message;
          _module.error.recordID = idRecord;
          return;
        }
        const record = _module.hiddenRecords.find(
          (element) => element.id === idRecord,
        );
        if (record) {
          record.curator = nameUser === "none" ? "None" : nameUser;
        }
      } catch (error) {
        _module.error.general = error?.message || "Unable to assign curator.";
        _module.error.recordID = idRecord;
      }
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
