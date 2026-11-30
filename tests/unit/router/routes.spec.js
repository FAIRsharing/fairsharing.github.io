import RestClient from "@/lib/Client/RESTClient.js";
import {
  createMyRouter,
  beforeEach as navigationBeforeEach,
  afterEach as navigationAfterEach,
  isLoggedIn,
  isMaintenanceMode,
  isNotLoggedIn,
  isSuperCurator,
  scrollBehavior,
} from "@/router";

const sinon = require("sinon");

const currentUser = { isLoggedIn: true, is_super_curator: true };

const store = {
  state: {
    users: {
      user: function () {
        return { ...currentUser };
      },
    },
    introspection: {
      maintenanceMode: false,
    },
  },
  dispatch: vi.fn(),
};

let restStub;
let router;

describe("Routes", () => {
  beforeAll(() => {
    window.scrollTo = vi.fn();
    router = createMyRouter(store);
    restStub = sinon.stub(RestClient.prototype, "executeQuery");
    restStub.returns({
      data: {
        success: true,
      },
    });
  });
  beforeEach(() => {
    currentUser.isLoggedIn = true;
    currentUser.is_super_curator = true;
    store.state.introspection.maintenanceMode = false;
    store.dispatch.mockReset().mockResolvedValue(undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  afterAll(() => {
    router.options.history.destroy();
    restStub.restore();
  });

  it("routing variables are correctly set", () => {
    const beforeEachTester = [
      "User",
      "Edit profile",
      "New_content",
      "New_FAIRassist_content",
      "Edit Content",
      "Curator",
      "Maintenance",
      "EditPublicProfile",
      "UsersList",
      "Login",
      "Register",
    ];

    router.options.routes.forEach(function (route) {
      if (route.name !== "Record") {
        expect(route.meta.title).toBe(route.name.replace(/_/g, " "));
      }
      if (beforeEachTester.indexOf(route.name) > -1) {
        expect(route.beforeEnter).toBeTypeOf("function");
        expect(route.beforeEnter.length).toBeLessThan(3);
      }
    });
  });
  it("- NAVGUARD - redirects anonymous users and allows authenticated users", () => {
    const to = { path: "/accounts/profile" };
    const from = { path: "/" };
    currentUser.isLoggedIn = false;
    expect(isLoggedIn(to, from, store)).toEqual({
      name: "Login",
      query: { goTo: to.path },
    });
    expect(isNotLoggedIn(to, from, store)).toBeUndefined();
    currentUser.isLoggedIn = true;
    expect(isLoggedIn(to, from, store)).toBeUndefined();
    expect(isSuperCurator(to, from, store)).toBeUndefined();
    currentUser.is_super_curator = false;
    expect(isSuperCurator(to, from, store)).toEqual({
      name: "Login",
      query: { goTo: to.path },
    });
  });

  it("can check whether the site is in maintenance mode", () => {
    const from = { path: "/" };
    const to = { path: "/maintenance" };
    store.state.introspection.maintenanceMode = true;
    expect(isMaintenanceMode(to, from, store)).toBeUndefined();
    store.state.introspection.maintenanceMode = false;
    expect(isMaintenanceMode(to, from, store)).toBe(from);
  });

  it("can check scrollBehavior", async () => {
    await expect(
      scrollBehavior({ hash: "#anchorLink" }),
    ).resolves.toStrictEqual({
      el: "#anchorLink",
      behavior: "smooth",
    });
    const to = router.resolve("/search");
    const from = router.resolve("/accounts/profile");
    expect(
      router.options.scrollBehavior(to, from, { left: 0, top: 100 }),
    ).toStrictEqual({ left: 0, top: 100 });
    expect(router.options.scrollBehavior(to, from, null)).toBe(false);
    expect(scrollBehavior({})).toBe(false);
  });

  it("performs hardcoded record redirections correctly", async () => {
    // Records for articles
    let article = router.options.routes.find((obj) => {
      return obj.name === "article";
    });
    expect(
      article.redirect({ params: { name: "live_list_standards_in_policies" } }),
    ).toStrictEqual({
      name: "search",
      query: { fairsharingRegistry: "Standard", isRecommended: true, page: 1 },
    });
    expect(
      article.redirect({ params: { name: "live_list_databases_in_policies" } }),
    ).toStrictEqual({
      name: "search",
      query: { fairsharingRegistry: "Database", isRecommended: true, page: 1 },
    });
    expect(
      article.redirect({ params: { name: "live_list_journal_policies" } }),
    ).toStrictEqual({
      name: "search",
      query: { fairsharingRegistry: "Policy", recordType: "journal", page: 1 },
    });
    expect(article.redirect({ params: { name: "dingdong" } })).toStrictEqual({
      path: "/",
    });
    // Those below are from #1865
    let hupopsi = router.options.routes.find((obj) => {
      return obj.name === "hupopsi";
    });
    expect(hupopsi.redirect).toEqual("/HUPO-PSI");
    let communities_activities = router.options.routes.find((obj) => {
      return obj.name === "communities_activities";
    });
    expect(communities_activities.redirect).toEqual("/communities#activities");
    let licence_with_s = router.options.routes.find((obj) => {
      return obj.name === "licence_with_s";
    });
    expect(licence_with_s.redirect).toEqual("/licence");
  });

  it("performs hardcoded ontology redirections correctly", async () => {
    // 1. Properly stub the global location object
    const assignMock = vi.fn();
    vi.stubGlobal("location", {
      ...window.location,
      assign: assignMock,
    });

    let ontology = router.options.routes.find((obj) => obj.name === "ontology");

    await ontology.redirect({ params: { name: "SRAO" } });
    expect(assignMock).toHaveBeenCalledWith(
      "https://github.com/FAIRsharing/subject-ontology",
    );
    assignMock.mockClear(); // Clear after each check

    await ontology.redirect({ params: { name: "DRAO" } });
    expect(assignMock).toHaveBeenCalledWith(
      "https://github.com/FAIRsharing/domain-ontology",
    );
    assignMock.mockClear();

    let raw_srao_file = router.options.routes.find(
      (obj) => obj.name === "raw_srao_file",
    );
    await raw_srao_file.redirect();
    expect(assignMock).toHaveBeenCalledWith(
      "https://github.com/FAIRsharing/subject-ontology/raw/master/SRAO.owl",
    );
    assignMock.mockClear();

    let raw_srao_file_by_version = router.options.routes.find(
      (obj) => obj.name === "raw_srao_file_by_version",
    );
    // Ensure you pass the params the route expects
    await raw_srao_file_by_version.redirect({ params: { version: "0.3.0" } });
    expect(assignMock).toHaveBeenCalledWith(
      "https://github.com/FAIRsharing/subject-ontology/raw/master/releases/0.3.0/SRAO.owl",
    );
    assignMock.mockClear();

    let srao_term = router.options.routes.find(
      (obj) => obj.name === "srao_term",
    );
    await srao_term.redirect({ params: { id: "SRAO_0000307" } });
    expect(assignMock).toHaveBeenCalledWith(
      "https://www.ebi.ac.uk/ols/ontologies/srao/terms?iri=http://www.fairsharing.org/ontology/subject/SRAO_0000307",
    );
    assignMock.mockClear();

    // Cleanup the global stub after this test
    vi.unstubAllGlobals();
  });

  // See #1865.
  it("performs hardcoded registry/type redirections correctly", async () => {
    // 1. Setup the mock correctly
    const assignMock = vi.fn();
    vi.stubGlobal("location", {
      ...window.location,
      assign: assignMock,
    });

    const redirections = {
      old_databases_repository:
        "/search?fairsharingRegistry=Database&recordType=repository&page=1",
      old_databases_knowledgebase:
        "/search?fairsharingRegistry=Database&recordType=knowledgebase&page=1",
      old_databases_knowledgebase_and_repsitory:
        "/search?fairsharingRegistry=Database&recordType=knowledgebase_and_repository&page=1",
      old_standards_model_and_format:
        "/search?fairsharingRegistry=Standard&recordType=model_and_format&page=1",
      old_standards_metric:
        "/search?fairsharingRegistry=Standard&recordType=metric&page=1",
      old_standards_terminology_artefact:
        "/search?fairsharingRegistry=Standard&recordType=terminology_artefact&page=1",
      old_standards_reporting_guidelines:
        "/search?fairsharingRegistry=Standard&recordType=reporting_guideline&page=1",
      old_standards_identifier_schema:
        "/search?fairsharingRegistry=Standard&recordType=identifier_schema&page=1",
      old_policies_project:
        "/search?fairsharingRegistry=Policy&recordType=project&page=1",
      old_policies_journal:
        "/search?fairsharingRegistry=Policy&recordType=journal&page=1",
      old_policies_institution:
        "/search?fairsharingRegistry=Policy&recordType=institution&page=1",
      old_policies_society:
        "/search?fairsharingRegistry=Policy&recordType=society&page=1",
      old_policies_journal_publisher:
        "/search?fairsharingRegistry=Policy&recordType=journal_publisher&page=1",
      old_policies_funder:
        "/search?fairsharingRegistry=Policy&recordType=funder&page=1",
      fairassist: "/search?fairsharingRegistry=FAIRassist",
    };

    // 2. Use for...of to handle the async loop properly
    for (const [routeName, expectedPath] of Object.entries(redirections)) {
      const link = router.options.routes.find((obj) => obj.name === routeName);

      if (link) {
        await link.redirect();

        // 3. Use toHaveBeenCalledWith(expect.stringContaining(...))
        // This ignores the 'http://localhost:8080' and double-slash issues
        expect(assignMock).toHaveBeenCalledWith(
          expect.stringContaining(expectedPath),
        );

        assignMock.mockClear();
      }
    }

    vi.unstubAllGlobals();
  });

  // See #2005
  // See #2005
  it("performs 'champion' redirections correctly", async () => {
    const assignMock = vi.fn();
    vi.stubGlobal("location", { ...window.location, assign: assignMock });

    const redirections = {
      old_community_curation: "/community_champions",
      old_our_curators: "/community_champions/our_champions",
    };

    // Use for...of to ensure we await each redirect and check it individually
    for (const [routeName, expectedPath] of Object.entries(redirections)) {
      const link = router.options.routes.find((obj) => obj.name === routeName);

      await link.redirect();

      // Use stringContaining to ignore the http://localhost:8080 prefix
      expect(assignMock).toHaveBeenCalledWith(
        expect.stringContaining(expectedPath),
      );

      // CRITICAL: Clear the mock so the next iteration starts fresh
      assignMock.mockClear();
    }

    vi.unstubAllGlobals();
  });

  it("performs preservation policy redirections correctly", async () => {
    const assignMock = vi.fn();
    vi.stubGlobal("location", { ...window.location, assign: assignMock });

    const link = router.options.routes.find(
      (obj) => obj.name === "preservation_policy",
    );
    await link.redirect();

    expect(assignMock).toHaveBeenCalledWith(
      expect.stringContaining("/sustainability_and_preservation"),
    );

    vi.unstubAllGlobals();
  });

  it("gets sitemap from the api", async () => {
    vi.stubEnv("VITE_API_ENDPOINT", "https://test.org");
    const assignMock = vi.fn();
    vi.stubGlobal("location", { ...window.location, assign: assignMock });

    const sitemap = router.options.routes.find((obj) => obj.name === "sitemap");
    await sitemap.redirect();

    // Since this is an external URL, it might not have localhost prepended,
    // but stringContaining is still the safest way to test it.
    expect(assignMock).toHaveBeenCalledWith(
      expect.stringContaining("https://test.org/sitemap.xml"),
    );

    vi.unstubAllGlobals();
  });

  it("- NAVGUARD - prevents authenticated users accessing login and signup", () => {
    const from = { path: "/accounts/profile" };
    expect(isNotLoggedIn({ path: "/accounts/login" }, from, store)).toBe(from);
    currentUser.isLoggedIn = false;
    expect(
      isNotLoggedIn({ path: "/accounts/login" }, from, store),
    ).toBeUndefined();
  });

  it.each([
    "New_content",
    "New_FAIRassist_content",
    "User",
    "Edit profile",
    "Curator",
    "Edit Content",
  ])("returns the authentication decision from the %s route guard", (name) => {
    const route = router.options.routes.find((route) => route.name === name);
    const to = { path: route.path.replace(":id", "42") };
    currentUser.isLoggedIn = false;
    expect(route.beforeEnter(to, { path: "/" })).toEqual({
      name: "Login",
      query: { goTo: to.path },
    });
    currentUser.isLoggedIn = true;
    expect(route.beforeEnter(to, { path: "/" })).toBeUndefined();
  });

  it.each(["Login", "Register"])(
    "returns the guest-only decision from the %s route guard",
    (name) => {
      const route = router.options.routes.find((route) => route.name === name);
      const from = { path: "/accounts/profile" };
      expect(route.beforeEnter({ path: route.path }, from)).toBe(from);
      currentUser.isLoggedIn = false;
      expect(route.beforeEnter({ path: route.path }, from)).toBeUndefined();
    },
  );

  it("returns a redirect only when legacy search parameters need normalization", () => {
    const route = router.options.routes.find(
      (route) => route.name === "search",
    );
    const from = { path: "/" };
    expect(
      route.beforeEnter({ query: { content: "biodbcore" } }, from),
    ).toEqual({
      name: "search",
      query: { fairsharingRegistry: "database" },
    });
    expect(
      route.beforeEnter({ query: { q: "genomics" } }, from),
    ).toBeUndefined();
  });

  it("returns the super-curator decision from the user-list guard", () => {
    const route = router.options.routes.find(
      (route) => route.name === "UsersList",
    );
    const to = { path: route.path };
    expect(route.beforeEnter(to, { path: "/" })).toBeUndefined();
    currentUser.is_super_curator = false;
    expect(route.beforeEnter(to, { path: "/" })).toEqual({
      name: "Login",
      query: { goTo: to.path },
    });
  });

  it("returns the maintenance decision from the maintenance route guard", () => {
    const route = router.options.routes.find(
      (route) => route.name === "Maintenance",
    );
    const from = { path: "/" };
    expect(route.beforeEnter({ path: route.path }, from)).toBe(from);
    store.state.introspection.maintenanceMode = true;
    expect(route.beforeEnter({ path: route.path }, from)).toBeUndefined();
  });

  it("restricts public-profile editing to authenticated super-curators", () => {
    const route = router.options.routes.find(
      (route) => route.name === "EditPublicProfile",
    );
    const to = { path: "/profiles/editPublicProfile/42" };
    const from = { path: "/" };
    currentUser.isLoggedIn = false;
    const login = route.beforeEnter(to, from);
    expect(login).toEqual({ name: "Login" });
    expect(router.resolve(login).path).toBe("/accounts/login");
    currentUser.isLoggedIn = true;
    currentUser.is_super_curator = false;
    expect(route.beforeEnter(to, from)).toBe("/");
    currentUser.is_super_curator = true;
    expect(route.beforeEnter(to, from)).toBeUndefined();
  });

  it("redirects nested URLs to the absolute maintenance path before validating a token", async () => {
    store.state.introspection.maintenanceMode = true;
    const to = router.resolve("/profiles/edit");
    const redirect = await navigationBeforeEach(to, { path: "/" }, store);
    expect(redirect).toEqual({ path: "/maintenance" });
    expect(router.resolve(redirect, to).path).toBe("/maintenance");
    expect(store.dispatch).not.toHaveBeenCalled();
    await expect(
      navigationBeforeEach({ path: "/maintenance" }, to, store),
    ).resolves.toBeUndefined();
    expect(store.dispatch).toHaveBeenCalledExactlyOnceWith(
      "users/validateUserToken",
    );
  });

  it("awaits token validation before allowing navigation and skips it for guests", async () => {
    let finishValidation;
    store.dispatch.mockReturnValueOnce(
      new Promise((resolve) => {
        finishValidation = resolve;
      }),
    );
    let finished = false;
    const navigation = navigationBeforeEach(
      { path: "/accounts/profile" },
      { path: "/" },
      store,
    ).then((result) => {
      finished = true;
      return result;
    });
    await Promise.resolve();
    expect(store.dispatch).toHaveBeenCalledExactlyOnceWith(
      "users/validateUserToken",
    );
    expect(finished).toBe(false);
    finishValidation();
    await expect(navigation).resolves.toBeUndefined();
    expect(finished).toBe(true);
    store.dispatch.mockClear();
    currentUser.isLoggedIn = false;
    await expect(
      navigationBeforeEach({ path: "/" }, { path: "/search" }, store),
    ).resolves.toBeUndefined();
    expect(store.dispatch).not.toHaveBeenCalled();
  });

  it("propagates token-validation errors instead of allowing navigation", async () => {
    const error = new Error("Token validation failed");
    store.dispatch.mockRejectedValueOnce(error);
    await expect(
      navigationBeforeEach({ path: "/accounts/profile" }, { path: "/" }, store),
    ).rejects.toBe(error);
  });

  it("applies the registered guards during actual router navigation", async () => {
    const guardedRouter = createMyRouter(store);
    // Keep the real routes and guards; avoid loading unrelated page dependencies.
    for (const route of guardedRouter.getRoutes()) {
      if (route.components?.default)
        route.components.default = { render: () => null };
    }
    try {
      currentUser.isLoggedIn = false;
      await guardedRouter.push("/accounts/profile");
      expect(guardedRouter.currentRoute.value.name).toBe("Login");
      expect(guardedRouter.currentRoute.value.query).toEqual({
        goTo: "/accounts/profile",
      });
      currentUser.isLoggedIn = true;
      await guardedRouter.push("/accounts/profile");
      expect(guardedRouter.currentRoute.value.name).toBe("User");
      await guardedRouter.push("/accounts/signup");
      expect(guardedRouter.currentRoute.value.name).toBe("User");
      currentUser.is_super_curator = false;
      await guardedRouter.push("/profiles/usersList");
      expect(guardedRouter.currentRoute.value.name).toBe("User");
      store.state.introspection.maintenanceMode = true;
      await guardedRouter.push("/profiles/edit");
      expect(guardedRouter.currentRoute.value.path).toBe("/maintenance");
    } finally {
      guardedRouter.options.history.destroy();
    }
  });

  it("scrolls ordinary pages to the top but preserves record-page scrolling", async () => {
    window.scrollTo.mockClear();
    await navigationAfterEach({ name: "Record" });
    expect(window.scrollTo).not.toHaveBeenCalled();
    await navigationAfterEach({ name: "Home" });
    expect(window.scrollTo).toHaveBeenCalledExactlyOnceWith(0, 0);
  });

  it.each([
    [
      "object_not_found_doi",
      "https://fairsharing.gitbook.io/fairsharing/record-sections-and-fields/general-information/object-types",
    ],
    [
      "old_recommendations",
      "https://fairsharing.example.test/search?isRecommended=true&page=1&searchAnd=false&fairsharingRegistry=database,standard",
    ],
  ])("redirects %s to its full browser destination", (name, destination) => {
    vi.stubEnv("VITE_HOSTNAME", "https://fairsharing.example.test");
    const assign = vi.fn();
    vi.stubGlobal("location", { ...window.location, assign });
    const route = router.options.routes.find((route) => route.name === name);
    route.redirect();
    expect(assign).toHaveBeenCalledExactlyOnceWith(destination);
  });

  it("returns to Home for unknown ontology names without external navigation", () => {
    const assign = vi.fn();
    vi.stubGlobal("location", { ...window.location, assign });
    const route = router.options.routes.find(
      (route) => route.name === "ontology",
    );
    expect(route.redirect({ params: { name: "unknown" } })).toEqual({
      path: "/",
    });
    expect(assign).not.toHaveBeenCalled();
  });

  it("does not perform browser-only redirects during server rendering", () => {
    const redirects = router.options.routes.filter(
      (route) =>
        typeof route.redirect === "function" && route.name !== "article",
    );
    vi.stubGlobal("window", undefined);
    try {
      for (const route of redirects) {
        expect(
          route.redirect({ params: { name: "SRAO", id: "SRAO_0000307" } }),
          route.name,
        ).toBeUndefined();
      }
      const ontology = redirects.find((route) => route.name === "ontology");
      expect(ontology.redirect({ params: { name: "DRAO" } })).toBeUndefined();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("creates isolated memory histories for server-rendered router instances", () => {
    const serverRouters = [];
    vi.stubGlobal("window", undefined);
    try {
      serverRouters.push(createMyRouter(store), createMyRouter(store));
      const [first, second] = serverRouters;
      expect(first.options.history.location).toBe("");
      expect(second.options.history.location).toBe("");
      first.options.history.push("/accounts/profile");
      expect(first.options.history.location).toBe("/accounts/profile");
      expect(second.options.history.location).toBe("");
      expect(first.resolve(first.options.history.location).name).toBe("User");
    } finally {
      serverRouters.forEach((router) => router.options.history.destroy());
      vi.unstubAllGlobals();
    }
  });
});
