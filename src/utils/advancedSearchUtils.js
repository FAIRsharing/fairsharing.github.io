import { cloneDeep, uniqBy } from "lodash-es";
import { mapGetters } from "vuex";

const recordTypeAliases = new Set([
  "databasetype",
  "standardtype",
  "policytype",
  "fairassisttype",
]);

const optionValue = (value) => value?.value ?? value;
const isBooleanValue = (value) =>
  typeof value === "boolean" || value === "true" || value === "false";

/**
 * Merge repeated list rules without modifying the editable rules or option objects.
 * Keep scalar boolean rules separate so conflicting values can be detected.
 */
const uniqueValues = (rules) => {
  const mergedRules = [];
  const listRules = new Map();

  for (const rule of cloneDeep(rules)) {
    const { identifier, value } = rule;
    const previous = listRules.get(identifier);
    if (isBooleanValue(value) || !previous) {
      mergedRules.push(rule);
      if (!isBooleanValue(value)) listRules.set(identifier, rule);
    } else {
      previous.value = uniqBy([].concat(previous.value, value), optionValue);
    }
  }

  return mergedRules;
};

const hasUnsupportedFilterNesting = ({ children = [] }) =>
  children.some(
    (group) =>
      Object.hasOwn(group, "identifier") ||
      group.children?.some((rule) => Array.isArray(rule.children)),
  );

/**
 * Translate the builder's flat groups to GraphQL filter fields.
 */
const buildAdvancedSearchWhere = (query) => {
  if (hasUnsupportedFilterNesting(query)) {
    throw new Error("Advanced Search requires one level of filter groups.");
  }

  const fields = [];
  for (const group of query.children ?? []) {
    const filters = new Map();
    for (const { identifier, value } of group.children ?? []) {
      if (
        value == null ||
        value === "" ||
        (Array.isArray(value) && !value.length)
      ) {
        continue;
      }

      const key = recordTypeAliases.has(identifier) ? "type" : identifier;
      const previous = filters.get(key);
      const normalized = isBooleanValue(value)
        ? value === true || value === "true"
        : [].concat(value).map((item) => optionValue(item).toLowerCase());

      if (previous === undefined) {
        filters.set(
          key,
          Array.isArray(normalized) ? [...new Set(normalized)] : normalized,
        );
      } else if (Array.isArray(previous) && Array.isArray(normalized)) {
        filters.set(key, [...new Set([...previous, ...normalized])]);
      } else if (previous !== normalized) {
        throw new Error(
          `Conflicting values for Advanced Search filter "${key}".`,
        );
      }
    }

    if (filters.size) {
      fields.push({
        operator: group.operatorIdentifier,
        ...Object.fromEntries(filters),
      });
    }
  }

  return { operator: query.operatorIdentifier, fields };
};

/**
 * Removes an item from the array
 * @param item
 * @param arrayList
 * @returns {Array} - updated array without the item
 */
const removeItem = (item, arrayList) => {
  const index = arrayList.indexOf(item);
  if (index > -1) arrayList.splice(index, 1);
};

/**
 * Mixin to filter the records types based on the registry
 * {{computed: {getRecordTypes: Computed}, methods: {filteredRecordTypes(*): *[]}}}
 * @param {String} registryname
 * @return {Array} - recordTypes filtered by registryname
 */
const recordTypes = {
  computed: {
    ...mapGetters("recordTypes", ["getRecordTypes"]),
  },
  methods: {
    filteredRecordTypes(registry) {
      let filteredRecordTypes = [];
      this.getRecordTypes.filter(({ name, fairsharingRegistry }) => {
        if (fairsharingRegistry["name"] === registry) {
          filteredRecordTypes.push(name);
        }
      });
      return filteredRecordTypes;
    },
  },
};

export {
  buildAdvancedSearchWhere,
  hasUnsupportedFilterNesting,
  recordTypes,
  removeItem,
  uniqueValues,
};
