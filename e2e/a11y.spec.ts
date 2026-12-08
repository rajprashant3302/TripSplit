import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const PUBLIC_ROUTES = ["/", "/new", "/join/RAJ402", "/changelog"] as const;

test.describe("WCAG 2.2 AA accessibility audit across themes & viewports", () => {
  for (const theme of ["light", "dark"] as const) {
    for (const routePath of PUBLIC_ROUTES) {
      test(`${routePath} (${theme} mode) has 0 serious/critical WCAG 2.2 AA violations & no 200% zoom overflow`, async ({
        page,
      }) => {
        await page.emulateMedia({ colorScheme: theme });
        await page.setViewportSize({ width: 640, height: 800 });
        await page.goto(routePath, { waitUntil: "domcontentloaded" });

        // Inject theme class explicitly so next-themes renders deterministic dark/light tokens
        await page.evaluate((t) => {
          document.documentElement.classList.toggle("dark", t === "dark");
          document.documentElement.classList.toggle("light", t === "light");
        }, theme);

        // Verify skip link + single h1 + no horizontal overflow at 200% mobile width equivalent
        await expect(page.locator('a[href="#main-content"]')).toHaveCount(1);
        const h1Count = await page.locator("h1").count();
        expect(h1Count).toBe(1);

        const hasHorizontalOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth
        );
        expect(hasHorizontalOverflow).toBe(false);

        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
          .analyze();

        const severe = results.violations.filter(
          (v) => v.impact === "critical" || v.impact === "serious"
        );
        expect(severe).toEqual([]);
      });
    }
  }
});
