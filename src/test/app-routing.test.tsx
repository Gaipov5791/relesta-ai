import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import { workspaceNav } from "@/lib/workspace-nav";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });
  it("matches public direction pages outside the team shell", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    for (const path of ["/georgia", "/zanzibar", "/privacy"] as const) {
      const matches = router.matchRoutes(path);
      expect(matches.at(-1)?.routeId).toBe(path);
      expect(matches.some((match) => match.routeId === "/_authenticated")).toBe(false);
    }
  });
  for (const item of workspaceNav.flatMap((group) => [...group.items])) {
    it(`matches an authenticated content page for ${item.to}`, () => {
      const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
      const matches = router.matchRoutes(item.to);
      expect(matches.at(-1)?.routeId).toBe(`/_authenticated${item.to}`);
      expect(matches.some((match) => match.routeId === "/_authenticated")).toBe(true);
    });
  }
});
