import { describe, expect, it } from "vitest";
import { parseQuery, stringifyQuery } from "vue-router";

import {
  decodeAdvancedSearchQuery,
  encodeAdvancedSearchQuery,
} from "@/utils/advancedSearchUrl.js";

describe("Advanced Search URL parameters", () => {
  it("round-trips every group, option label, and boolean through Vue Router", () => {
    const search = {
      operatorIdentifier: "_and",
      children: [
        {
          operatorIdentifier: "_or",
          children: [
            { identifier: "status", value: ["Ready", "In_Development"] },
          ],
        },
        {
          operatorIdentifier: "_or",
          children: [
            {
              identifier: "databasetype",
              value: [
                { title: "Repository", value: "repository" },
                "knowledgebase_and_repository",
              ],
            },
          ],
        },
        {
          operatorIdentifier: "_not",
          children: [
            {
              identifier: "subjects",
              value: ["Life Science", "R&D + C++ (A=B) 100%"],
            },
            { identifier: "hasPublication", value: false },
          ],
        },
      ],
    };
    const searchText = "life science + conservation & biodiversity";
    const encoded = encodeAdvancedSearchQuery(search, searchText);

    expect(JSON.parse(encoded.fields)).toEqual(search.children);
    expect(
      decodeAdvancedSearchQuery(parseQuery(stringifyQuery(encoded))),
    ).toEqual({
      search,
      searchText,
    });
  });

  it("restores the single surviving group in an existing link and normalizes its operators", () => {
    const legacy =
      "?operator=AND&fields=%28operator%3DOR%26registry%3Ddatabase%2Bstandard%26hasPublication%3Dfalse%29";

    expect(decodeAdvancedSearchQuery(parseQuery(legacy))).toEqual({
      search: {
        operatorIdentifier: "_and",
        children: [
          {
            operatorIdentifier: "_or",
            children: [
              { identifier: "registry", value: ["database", "standard"] },
              { identifier: "hasPublication", value: "false" },
            ],
          },
        ],
      },
      searchText: undefined,
    });
  });

  it("omits an unused placeholder group and empty search text when encoding", () => {
    const appliedGroup = {
      operatorIdentifier: "_not",
      children: [{ identifier: "subjects", value: ["Life Science"] }],
    };
    const encoded = encodeAdvancedSearchQuery(
      {
        operatorIdentifier: "_and",
        children: [appliedGroup, { operatorIdentifier: "_and", children: [] }],
      },
      "",
    );

    expect(encoded).not.toHaveProperty("q");
    expect(JSON.parse(encoded.fields)).toEqual([appliedGroup]);
  });

  it.each([
    {},
    { operator: "_and", q: "filter text" },
    { operator: "_and", fields: ["[]", "[]"] },
    { operator: "_and", fields: "[]" },
    { operator: "_and", fields: "[" },
    { operator: "_and", fields: "(registry=Database)" },
    { operator: "_and", fields: "(operator=OR&registry=Database&broken)" },
    { operator: "_and", fields: "(operator=_not&subjects=)" },
    { operator: "_xor", fields: "(operator=_or&registry=Database)" },
    {
      operator: "_and",
      fields:
        '[{"operatorIdentifier":"_xor","children":[{"identifier":"subjects","value":["Life Science"]}]}]',
    },
    {
      operator: "_and",
      fields:
        '[{"operatorIdentifier":"_and","children":[{"identifier":"registry","value":["Database"]}]},{"operatorIdentifier":"_not","children":[{"identifier":"subjects","value":[]}]}]',
    },
    {
      operator: "_and",
      fields: "(operator=_and&registry=Database&unknownField=true)",
    },
    {
      operator: "_and",
      fields: "(operator=_and&hasPublication=true&hasPublication=false)",
    },
    {
      operator: "_and",
      q: ["one", "two"],
      fields: "(operator=_or&registry=Database)",
    },
  ])(
    "rejects a malformed or incomplete search without returning partial filters: %j",
    (query) => {
      expect(decodeAdvancedSearchQuery(query)).toBeNull();
    },
  );
});
