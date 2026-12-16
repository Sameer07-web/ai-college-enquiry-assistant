import { expect, test } from '@playwright/test';

const viewports = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
];

const routes = [
  { name: 'ExploreColleges', path: '/colleges', checkSearch: true },
  { name: 'CollegeDetail', path: '/colleges/iit-hyderabad', checkSearch: false },
  { name: 'CollegeCompare', path: '/colleges/compare', checkSearch: false },
  { name: 'SavedColleges', path: '/student/saved', checkSearch: false },
  { name: 'PlatformAdmin', path: '/platform', checkSearch: false },
];

for (const vp of viewports) {
  for (const r of routes) {
    test(`${r.name} @ ${String(vp.width)}x${String(vp.height)}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      const pageErrors: string[] = [];
      page.on('pageerror', (err) => pageErrors.push(err.message));

      await page.route('**/api/v1/public/colleges**', async (route) => {
        const url = route.request().url();
        if (url.includes('/compare')) {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              success: true,
              data: [{ slug: 'iit-hyderabad', name: 'IIT Hyderabad', courses: [], sources: [] }],
            }),
          });
        } else if (url.includes('/iit-hyderabad')) {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              success: true,
              data: { slug: 'iit-hyderabad', name: 'IIT Hyderabad', status: 'ACTIVE', courses: [], sources: [] },
            }),
          });
        } else {
          await route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
              success: true,
              data: [
                {
                  slug: 'iit-hyderabad',
                  name: 'IIT Hyderabad',
                  state: 'Telangana',
                  city: 'Sangareddy',
                  degrees: ['B.Tech'],
                },
              ],
            }),
          });
        }
      });

      await page.goto(r.path, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(300);

      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth
      );
      expect(hasOverflow).toBe(false);
      expect(pageErrors).toEqual([]);

      if (r.checkSearch) {
        const searchBox = page.locator('input[type="search"], input[placeholder*="Search" i]').first();
        if ((await searchBox.count()) > 0) {
          await searchBox.fill('Hyderabad');
          await expect(searchBox).toHaveValue('Hyderabad');
        }
      }
    });
  }
}
