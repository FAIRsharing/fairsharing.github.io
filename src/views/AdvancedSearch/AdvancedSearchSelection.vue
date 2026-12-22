<template>
  <v-card
    :class="[
      'mx-2 full-width d-flex flex-column',
      $vuetify.display.mdAndUp ? responsiveClassObject : 'fullHeight',
    ]"
    elevation="3"
  >
    <AdvancedSearchButtons />
    <div v-if="getAdvancedSearchText" class="searchText chips-holder ma-2">
      <v-chip
        class="ma-2 mt-2 text-capitalize"
        color="accent3"
        label
        variant="flat"
      >
        Search Text : {{ getAdvancedSearchText }}
      </v-chip>
    </div>
    <div class="ma-2">
      <div
        class="d-flex flex-column align-center bg-accent2 px-3 py-1 text-white rounded d-flex"
      >
        <span class="text-uppercase font-weight-bold">
          {{ printOperator(getAdvancedSearchQuery["operator"]) }}
        </span>
        <span class="text-caption">
          {{ topLevelOperatorText(getAdvancedSearchQuery["operator"]) }}
        </span>
      </div>
    </div>
    <div
      v-for="(item, index) in getAdvancedSearchQuery['fields']"
      :key="index"
      class="ma-2 selectionWrapper d-flex flex-column"
    >
      <div class="chips-holder mb-2">
        <div class="mt-2 text-center text-body-2">
          <strong class="text-uppercase">{{
            printSelectedOperator(item)
          }}</strong>
          group
          <p class="text-center text-caption mb-0">
            {{ groupLevelOperatorText(item.operator) }}
          </p>
        </div>

        <div
          v-for="([key, value], idx) in Object.entries(item)"
          id="individualChips"
          :key="idx"
          class="individualChips d-flex flex-column align-center"
        >
          <div
            class="my-2 mx-1 text-capitalize bg-primary px-3 py-1 text-white rounded d-flex"
            style="font-size: 14px"
          >
            <span>{{ printSelectionKeys(key) }} </span>
            <span><strong>&nbsp;:&nbsp;</strong></span>

            <span v-safe-html="printSelectionValues(key, value)" />
          </div>

          <v-chip
            class="operatorChip"
            color="accent"
            size="small"
            variant="outlined"
          >
            {{ printSelectedOperator(item) }}
          </v-chip>
        </div>
      </div>
    </div>
  </v-card>
</template>
<script>
import { mapGetters, mapState } from "vuex";
import extraFilterChips from "@/data/extraFilterChips.json";
import stringUtils from "@/utils/stringUtils";
import AdvancedSearchButtons from "@/views/AdvancedSearch/AdvancedSearchButtons.vue";

export default {
  name: "AdvancedSearchSelection",
  components: { AdvancedSearchButtons },
  mixins: [stringUtils],
  data() {
    return {
      operatorArr: [],
    };
  },
  computed: {
    ...mapState("uiController", ["UIGeneralStatus"]),
    ...mapGetters("advancedSearch", [
      "getAdvancedSearchQuery",
      "getAdvancedSearch",
      "getAdvancedSearchText",
    ]),
    responsiveClassObject() {
      return {
        "filters-holder-default": this.UIGeneralStatus.headerVisibilityState,
        "filters-holder-after-scroll":
          !this.UIGeneralStatus.headerVisibilityState,
      };
    },
  },

  methods: {
    /**
     * Print the within selection operator (_and/_or/_not)
     * @param {Object} item - Selection object
     * @returns {String} operator - Operator _and/_or/_not formatted as and/or/not
     */
    printSelectedOperator(item) {
      let operatorValue;
      for (let i = 0; i < Object.entries(item).length; i++) {
        operatorValue = Object.entries(item)[0][1];
      }
      return this.printOperator(operatorValue);
    },

    /**
     * Print the values with OR operator if multiple selection is done
     * @param {Object} key,value - Selection key value pair
     * @returns {String} value - Selection
     */
    printSelectionValues(key, value) {
      let refinedValues = "";
      if (key !== "operator") {
        if (value === true || value[0] === "true") {
          return "true";
        }
        if (value === false || value[0] === "false") {
          return "false";
        } else {
          refinedValues = value
            .map((item) => this.cleanString(item))
            .join(" OR ");

          if (refinedValues !== " ") {
            refinedValues = this.boldString(refinedValues, "OR");
            return refinedValues;
          }
        }
      }
    },
    /**
     * Print the keys and update the text transform if the key within the
     * extraFilterChips
     * @param {string } key - Selected key
     * @returns {string} key - Updated key
     */
    printSelectionKeys(key) {
      let refinedKeys = key;
      extraFilterChips.forEach((item) => {
        let itemKey = Object.keys(item)[0];
        let itemValue = Object.values(item)[0];
        if (itemKey === key) refinedKeys = itemValue;
      });
      return refinedKeys;
    },

    printOperator(value) {
      if (value === "_and") return "And";
      else if (value === "_or") return "Or";
      else if (value === "_not") return "Not";
    },

    /**
     * @param {String} str - String
     * @param {String} find - Find text to make it bold
     * @returns {String} - String with bold text
     */
    boldString(str, find) {
      const re = new RegExp(find, "g");
      return str.replace(
        re,
        "<span class='font-weight-medium'>" + find + "</span>",
      );
    },

    /**
     * @param {String} operator - Top level operator
     * @returns {String} - Top level operator text
     */
    topLevelOperatorText(operator) {
      if (operator === "_and") {
        return "Records must match all of the groups below.";
      } else if (operator === "_or") {
        return "Records can match any of the groups below.";
      } else if (operator === "_not") {
        return "Records must not match any of the groups below.";
      }
    },

    /**
     * @param {String} operator - Group level operator
     * @returns {String} - Group level operator text
     */
    groupLevelOperatorText(operator) {
      if (operator === "_and") {
        return "Includes records matching all of the sets in this group.";
      } else if (operator === "_or") {
        return "Includes records matching any of the sets in this group.";
      } else if (operator === "_not") {
        return "Excludes records matching any of the sets in this group.";
      }
    },
  },
};
</script>

<style lang="scss" scoped>
.fullHeight {
  height: 90vh;
  overflow: scroll;
}
.filters-holder-default {
  overflow-x: hidden;
  height: calc(100vh - 355px);
  position: sticky;
  top: 0;
  transition: height ease-in 500ms;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  overflow-y: scroll;
}
.filters-holder-after-scroll {
  overflow-x: hidden;
  height: 100vh;
  position: sticky;
  top: 0;
  transition: height ease-in 500ms;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  margin-bottom: 94px;
}
.chips-holder {
  background: #f5f5f5;
  border: 2px dotted #dbdbdb;
  border-radius: 10px !important;
}
.selectionWrapper {
  .parentOperatorChip {
    //width: 50%;
    //display: block;
    padding: 0 22%;
    margin: 0 auto;
    text-align: center;
    //font-weight: 500;
  }

  .chips-holder {
    .individualChips {
      width: 98%;
      margin: 0 auto;
      .chipText {
        overflow: hidden;
        text-overflow: ellipsis;
        width: 100%;
      }
      &:nth-child(2) {
        display: none !important;
      }

      &:last-child {
        .operatorChip {
          display: none !important;
        }
      }
    }
  }
}
</style>
