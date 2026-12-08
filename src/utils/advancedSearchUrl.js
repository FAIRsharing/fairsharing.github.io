// These are query-builder identifiers, including the registry-specific type aliases.
const listFilters = new Set([
  "registry",
  "standardtype",
  "accessMethods",
  "policytype",
  "subjects",
  "domains",
  "userDefinedTags",
  "status",
  "taxonomies",
  "licences",
  "countries",
  "objectTypes",
  "organisations",
  "databasetype",
  "fairassisttype",
  "dataCuration",
  "dataDepositionCondition",
  "dataAccessCondition",
  "citationToRelatedPublications",
  "dataAccessForPrePublicationReview",
  "dataContactInformation",
  "dataVersioning",
  "mandatedDataSharing",
  "mandatedDmpCreation",
  "sharingResearchSoftware",
  "timingOfDmp",
]);

const booleanFilters = new Set([
  "associatedTools",
  "certificationsAndCommunityBadges",
  "dataProcessesAndConditions",
  "dataPreservationPolicy",
  "resourceSustainability",
  "dataAvailabilityStatement",
  "dataProtection",
  "dataCitation",
  "dataPreservation",
  "exceptionsToDataSharing",
  "licencesForOutputs",
  "supportedCosts",
  "isImplemented",
  "hasPublication",
  "usesPersistentIdentifier",
  "recommendsDatabase",
  "recommendsStandard",
  "updatingOfDmp",
  "guidanceToHelpEnableCompliance",
  "monitoringOfCompliance",
  "globallyUnique",
  "persistent",
  "resolvable",
  "associatedTests",
  "positiveExamples",
  "negativeExamples",
  "indeterminateExamples",
]);

const groupOperators = new Set(["_and", "_or", "_not"]);
const outerOperators = new Set(["_and", "_or"]);

const isRecord = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const isText = (value) => typeof value === "string" && value.trim().length > 0;
const isBooleanValue = (value) =>
  [true, false, "true", "false"].includes(value);

function copyListItem(item) {
  if (isText(item)) return item;
  if (
    isRecord(item) &&
    isText(item.value) &&
    (item.title === undefined || typeof item.title === "string")
  ) {
    const { value, title } = item;
    return title === undefined ? { value } : { value, title };
  }
  return null;
}

function copyGroups(groups, { skipEmptyGroups = false } = {}) {
  if (!Array.isArray(groups)) return null;

  const copiedGroups = [];
  for (const group of groups) {
    if (
      !isRecord(group) ||
      !groupOperators.has(group.operatorIdentifier) ||
      !Array.isArray(group.children)
    ) {
      return null;
    }
    if (skipEmptyGroups && group.children.length === 0) continue;
    if (group.children.length === 0) return null;

    const children = [];
    const booleanValues = new Map();
    for (const rule of group.children) {
      if (!isRecord(rule) || "children" in rule) return null;
      const { identifier, value } = rule;

      if (booleanFilters.has(identifier)) {
        if (!isBooleanValue(value)) return null;
        const previous = booleanValues.get(identifier);
        if (previous !== undefined && previous !== String(value)) return null;
        booleanValues.set(identifier, String(value));
        children.push({ identifier, value });
      } else if (listFilters.has(identifier)) {
        const items = Array.isArray(value) ? value.map(copyListItem) : [];
        if (items.length === 0 || items.includes(null)) return null;
        children.push({ identifier, value: items });
      } else {
        return null;
      }
    }
    copiedGroups.push({
      operatorIdentifier: group.operatorIdentifier,
      children,
    });
  }

  return copiedGroups.length ? copiedGroups : null;
}

const legacyOperator = (value) => "_" + value.toLowerCase().replace(/^_/, "");

function parseLegacyGroup(fields) {
  if (!fields.startsWith("(") || !fields.endsWith(")")) return null;
  let operatorIdentifier;
  const children = [];

  for (const pair of fields.slice(1, -1).split("&")) {
    const separator = pair.indexOf("=");
    if (separator < 1) return null;
    const identifier = pair.slice(0, separator);
    const value = pair.slice(separator + 1);

    if (identifier === "operator") {
      if (operatorIdentifier !== undefined) return null;
      operatorIdentifier = legacyOperator(value);
    } else {
      children.push({
        identifier,
        value: booleanFilters.has(identifier) ? value : value.split("+"),
      });
    }
  }

  return [{ operatorIdentifier, children }];
}

/**
 * Return query parameters for Vue Router to encode, or null for an invalid search.
 */
export function encodeAdvancedSearchQuery(search, searchText) {
  if (!outerOperators.has(search?.operatorIdentifier)) return null;
  if (searchText !== undefined && typeof searchText !== "string") return null;

  const groups = copyGroups(search.children, { skipEmptyGroups: true });
  if (!groups) return null;

  return {
    ...(searchText ? { q: searchText } : {}),
    operator: search.operatorIdentifier,
    fields: JSON.stringify(groups),
  };
}

/**
 * Read parameters already decoded by Vue Router. An invalid or absent search
 * returns null so callers can avoid executing a search with missing filters.
 */
export function decodeAdvancedSearchQuery(query) {
  if (
    typeof query?.operator !== "string" ||
    typeof query.fields !== "string" ||
    (query.q !== undefined && typeof query.q !== "string")
  ) {
    return null;
  }

  const { fields, q: searchText } = query;
  const legacy = fields.startsWith("(");
  const operatorIdentifier = legacy
    ? legacyOperator(query.operator)
    : query.operator;
  if (!outerOperators.has(operatorIdentifier)) return null;

  let groups;
  try {
    groups = legacy ? parseLegacyGroup(fields) : JSON.parse(fields);
  } catch {
    return null;
  }

  const children = copyGroups(groups);
  return children
    ? { search: { operatorIdentifier, children }, searchText }
    : null;
}
