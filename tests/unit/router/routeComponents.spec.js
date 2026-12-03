import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const componentPaths = {
  Documentation: "@/views/Static/Documentation/Documentation.vue",
  Home: "@/views/Home/Home.vue",
  NotFound: "@/views/Errors/404",
  ServerError: "@/views/Errors/500",
  Record: "@/views/Records/Record",
  Records: "@/views/Records/Records",
  NewRecord: "@/views/CreateRecord/NewRecord",
  Editor: "@/views/CreateRecord/Editor",
  Login: "@/views/Users/Login/Login.vue",
  Signup: "@/views/Users/Signup",
  ConfirmAccount: "@/views/Users/ConfirmAccount.vue",
  ResendConfirmation: "@/views/Users/ResendConfirmation.vue",
  User: "@/views/Users/User.vue",
  PublicProfile: "@/views/Users/PublicProfile",
  Curator: "@/views/Curators/Curator.vue",
  RequestNewPassword: "@/views/Users/RequestNewPassword",
  ResetPassword: "@/views/Users/ResetPassword",
  EditProfile: "@/views/Users/EditProfile",
  EditPublicProfile: "@/views/Users/EditPublicProfile",
  UsersList: "@/views/Users/UsersList",
  OauthLogin: "@/views/Users/Login/OauthLogin.vue",
  Organisation: "@/views/Organisations/Organisation",
  LoginFailure: "@/views/Users/Login/LoginFailure",
  Stat: "@/views/Static/Stats/Statistics.vue",
  Community: "@/views/Static/Community/Community",
  CommunityCuration: "@/views/Static/CommunityCuration/CommunityCuration",
  CuratorCohorts: "@/views/Static/CommunityCuration/CuratorCohorts",
  Stakeholders: "@/views/Static/Stakeholders/Stakeholders",
  Timeline: "@/views/Static/Timeline/Timeline",
  Licence: "@/views/Static/Licence/Licence",
  Terms: "@/views/Static/TermOfUse/TermsOfUse",
  Educational: "@/views/Static/Educational/Educational",
  Privacy: "@/views/Static/Privacy/Privacy",
  New: "@/views/Static/New/New",
  Graph: "@/views/Records/NetworkGraph",
  Maintenance: "@/views/Errors/Maintenance",
  APIDoc: "@/views/Static/APIDoc/APIDoc",
  OntologyBrowser: "@/views/Browsers/OntologyBrowser",
  OrganisationsList: "@/views/Organisations/OrganisationsList",
  SustainabilityAndPreservation:
    "@/views/Static/SustainabilityAndPreservation/SustainabilityAndPreservation.vue",
  AdvancedSearchRecords: "@/views/AdvancedSearch/AdvancedSearchRecordsView.vue",
  SendOrcidLoginEmail: "@/views/Users/SendOrcidLoginEmail",
};

describe("Router component exports (routes.js)", () => {
  const modules = new Map();
  const factories = new Map();
  const lazyNames = Object.keys(componentPaths).filter(
    (name) => name !== "Login",
  );
  let routes;
  let eagerlyLoaded;

  beforeAll(async () => {
    vi.resetModules();
    for (const [name, path] of Object.entries(componentPaths)) {
      // Distinct component identities catch imports pointing at the wrong page.
      const module = { default: { name: `${name}Page`, render: () => null } };
      const factory = vi.fn(() => module);
      modules.set(name, module);
      factories.set(name, factory);
      vi.doMock(path, factory);
    }
    routes = await import("@/router/routes.js");
    eagerlyLoaded = [...factories]
      .filter(([, factory]) => factory.mock.calls.length > 0)
      .map(([name]) => name);
  });

  afterAll(() => {
    for (const path of Object.values(componentPaths)) vi.doUnmock(path);
    vi.resetModules();
  });

  it("exports the expected set of route components", () => {
    expect(Object.keys(routes).sort()).toEqual(
      Object.keys(componentPaths).sort(),
    );
  });

  it("exports Login eagerly while deferring the other page imports", () => {
    expect(routes.Login).toBe(modules.get("Login").default);
    expect(factories.get("Login")).toHaveBeenCalledTimes(1);
    expect(eagerlyLoaded).toEqual(["Login"]);
  });

  it.each(lazyNames)(
    "loads the correct component module for %s",
    async (name) => {
      expect(routes[name]).toBeTypeOf("function");
      const loaded = await routes[name]();
      expect(loaded.default).toBe(modules.get(name).default);
      expect(factories.get(name)).toHaveBeenCalledTimes(1);
    },
  );

  it("reuses the loaded component module on subsequent loader calls", async () => {
    const first = await routes.Home();
    const second = await routes.Home();
    expect(first).toBe(second);
    expect(first.default).toBe(modules.get("Home").default);
    expect(factories.get("Home")).toHaveBeenCalledTimes(1);
  });
});
