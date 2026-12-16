import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const pages = ['/', '/roadmap', '/roadmap/linux', '/roadmap/incidents', '/levels/beginner', '/levels/intermediate', '/levels/advanced', '/linux', '/linux/broken-service', '/linux/night-incident', '/linux/git-first-change', '/commands', '/commands/chmod', '/commands/lsof', '/commands/git-revert', '/azure', '/azure/account-safety', '/azure/private-storage', '/azure/linux-web-server', '/aws', '/skills', '/start', '/status'];
const type = async (page: Page, line: string) => {
  const box = page.locator('.term__line input');
  await box.fill(line);
  await box.press('Enter');
};

test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => {
    throw e;
  });
});

for (const path of pages)
  for (const mode of ['dark', 'light'] as const)
    for (const width of [375, 1280])
      test(`${path} is accessible and fits, ${mode} ${width}px`, async ({ page }) => {
        await page.addInitScript((m) => localStorage.setItem('runbook:mode:2', m), mode);
        await page.setViewportSize({ width, height: 800 });
        await page.goto(path);
        await expect(page.locator('html')).toHaveAttribute('data-mode', mode);
        for (const tab of ['Portal', 'CLI', 'Terraform']) {
          const t = page.getByRole('tab', { name: tab });
          if (await t.count()) await t.click();
        }
        await page.evaluate(() => document.querySelectorAll('details').forEach((d) => (d.open = true)));
        const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
        expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target + ' ' + (n.any[0]?.message ?? '')).slice(0, 3).join(' | ')}`)).toEqual([]);
        // overflow-x: clip hides a spill, so measure the elements themselves.
        const spill = await page.evaluate(() =>
          [...document.querySelectorAll<HTMLElement>('body *')]
            .filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && !e.closest('pre, .scroll, .visually-hidden, .skip, [hidden], dialog, textarea'))
            .map((e) => e.className || e.tagName),
        );
        expect(spill).toEqual([]);
      });

test('a learner can solve a mission, edit a file and keep it after a reload', async ({ page }) => {
  await page.goto('/linux/broken-service');
  await type(page, 'sudo nano /etc/checkout/checkout.env');
  const editor = page.locator('.term__edit textarea');
  await expect(editor).toBeFocused();
  await editor.fill((await editor.inputValue()).replace('DB_URL', 'DATABASE_URL'));
  await page.getByRole('button', { name: 'Save file' }).click();
  await type(page, 'sudo systemctl restart checkout-api');
  await expect(page.locator('.goal[data-ok="true"]')).toHaveCount(2);
  await page.reload();
  await expect(page.locator('.goal[data-ok="true"]')).toHaveCount(2);
  await expect(page.locator('[data-solved]')).toBeHidden();
  await type(page, 'sudo systemctl enable checkout-api');
  await expect(page.locator('[data-solved]')).toBeVisible();
  await page.goto('/');
  await expect(page.locator('.track').first()).toContainText('1 of 11');
  await page.getByRole('link', { name: 'Open Beginner' }).click();
  await page.getByRole('link', { name: 'Open Beginner practice' }).click();
  await expect(page.locator('[data-state-of="linux/broken-service"]')).toHaveText('Done');
  await expect(page.getByRole('link', { name: 'Continue Beginner' })).toHaveAttribute('href', '/linux/first-login');
});

test('a topic opens on the roadmap, can be marked as learned, and moves on', async ({ page }) => {
  await page.goto('/roadmap');
  const link = page.locator('.topic', { hasText: 'Load balancers' });
  await link.click();
  const sheet = page.getByRole('dialog', { name: 'Load balancers' });
  await expect(sheet.locator('.map')).toBeVisible();
  await expect(sheet.getByRole('link', { name: 'Azure Load Balancer' })).toBeVisible();
  await sheet.getByText('Show the answer').click();
  await expect(sheet.locator('.answer p')).toBeVisible();
  await sheet.getByRole('button', { name: 'I can explain this' }).click();
  await expect(sheet.getByRole('button', { name: 'Learned. Undo' })).toBeVisible();
  await sheet.getByRole('link', { name: 'Next: VPN and private lines' }).click();
  await expect(page.getByRole('dialog', { name: 'VPN and private lines' })).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).first().click();
  await expect(link).toHaveClass(/is-done/);
  await page.reload();
  await expect(link).toHaveClass(/is-done/);
  await expect(page.getByRole('link', { name: 'Continue the roadmap' })).toBeVisible();
});

test('a topic page works without JavaScript', async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto('/roadmap');
  await page.locator('.topic', { hasText: 'Regions and zones' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Regions and zones' })).toBeVisible();
});

test('an explanation opens beside the server, replays, and keeps the work', async ({ page }) => {
  await page.goto('/linux/broken-service');
  await type(page, 'echo keep me');
  const link = page.getByRole('link', { name: 'See how it works: journalctl' });
  await link.click();
  const sheet = page.getByRole('dialog', { name: 'journalctl' });
  await expect(sheet.locator('.pic')).toBeVisible();
  await expect(sheet.locator('[data-replay] li')).toHaveCount(2);
  await sheet.getByRole('button', { name: 'Play' }).click();
  await expect(sheet.locator('[data-at]')).toHaveText('Step 1 of 2');
  await expect(sheet.locator('li.later')).toHaveCount(1);
  await sheet.getByRole('button', { name: 'Pause' }).click();
  await expect(sheet.locator('[data-line]').first()).toHaveText('journalctl -u shop-api -n 3');
  await sheet.getByRole('button', { name: 'Next step' }).click();
  await expect(sheet.getByRole('button', { name: 'Play again' })).toBeVisible();
  await expect(sheet.locator('.later')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(link).toBeFocused();
  await expect(page.locator('.term__log')).toContainText('keep me');
});

test('a replay plays to the end by itself', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/commands/df');
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.getByRole('button', { name: 'Play again' })).toBeVisible({ timeout: 15000 });
});

test('a Git mission can be solved in the browser', async ({ page }) => {
  await page.goto('/linux/git-first-change');
  for (const l of ['cd ~/status-page', 'git switch -c fix-support-email', "sed -i 's/support@old-company.example/help@company.example/' contact.txt", 'git add .', 'git commit -m "Correct the support address"']) await type(page, l);
  await expect(page.locator('[data-solved]')).toBeVisible();
});

test('the editor refuses to save without permission', async ({ page }) => {
  await page.goto('/linux/broken-service');
  await type(page, 'nano /etc/checkout/checkout.env');
  await page.getByRole('button', { name: 'Save file' }).click();
  await expect(page.locator('[data-edit-note]')).toContainText('Permission denied');
});

test('the terminal completes, recalls, cancels and lets the keyboard leave', async ({ page }) => {
  await page.goto('/linux/broken-service');
  const box = page.locator('.term__line input');
  await box.fill('cat /etc/chec');
  await box.press('Tab');
  await expect(box).toHaveValue('cat /etc/checkout/');
  await box.press('Control+c');
  await expect(box).toHaveValue('');
  await type(page, 'echo "<img src=x onerror=alert(1)>"');
  await expect(page.locator('.term__log img')).toHaveCount(0);
  await box.press('ArrowUp');
  await expect(box).toHaveValue(/^echo/);
  await box.fill('');
  await box.press('Tab');
  await expect(box).not.toBeFocused();
});

test('a pasted script runs line by line', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto('/linux/broken-service');
  await page.evaluate(() => navigator.clipboard.writeText("cat > a.sh <<'EOF'\necho one\necho two\nEOF\nbash a.sh\n"));
  await page.locator('.term__line input').press('Control+v');
  await expect(page.locator('.term__log')).toContainText('one\ntwo');
});

test('lab progress is kept, and all parts finish the lab', async ({ page }) => {
  await page.goto('/azure/private-storage?with=cli');
  await expect(page.getByRole('tab', { name: 'CLI' })).toHaveAttribute('aria-selected', 'true');
  for (const tab of ['Portal', 'CLI', 'Terraform']) {
    await page.getByRole('tab', { name: tab }).click();
    await page.getByRole('tabpanel').getByRole('checkbox').check();
  }
  for (const box of await page.locator('input[data-step]:visible').all()) await box.check();
  await page.goto('/azure');
  await expect(page.locator('[data-state-of="azure/private-storage"]')).toHaveText('Done');
});

test('search finds a lab', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Control+k');
  await page.getByRole('searchbox').fill('soft delete');
  await expect(page.locator('.search li a').first()).toContainText('contracts');
  await page.getByRole('searchbox').press('Enter');
  await expect(page).toHaveURL(/private-storage/);
});

test('progress downloads, merges and rejects junk', async ({ page }) => {
  await page.goto('/skills');
  const pick = (text: string) => page.locator('[data-file]').setInputFiles({ name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await pick('{"done":{"linux/disk-full":"not a date"},"steps":[]');
  await expect(page.locator('[data-progress-note]')).toContainText('Nothing was changed');
  await pick('{"done":{"linux/disk-full":"2026-12-16T00:00:00Z","<b>":"2026-12-16"},"steps":{}}');
  await expect(page.locator('[data-progress-note]')).toContainText('Loaded');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download progress' }).click();
  expect((await download).suggestedFilename()).toBe('runbook-progress.json');
  expect(await page.evaluate(() => localStorage.getItem('runbook:progress:1'))).not.toContain('<b>');
});

test('the start check sends a beginner to the first mission', async ({ page }) => {
  await page.goto('/start');
  for (const q of await page.locator('[data-right]').all()) await q.getByLabel('I do not know yet').check();
  await page.getByRole('button', { name: 'Show my start' }).click();
  await expect(page.getByRole('link', { name: 'Open the first mission' })).toBeFocused();
});

test('the start check sends somebody who knows the basics to Intermediate', async ({ page }) => {
  await page.goto('/start');
  for (const q of await page.locator('[data-right]').all()) await q.locator(`input[value="${await q.getAttribute('data-right')}"]`).check();
  await page.getByRole('button', { name: 'Show my start' }).click();
  await expect(page.locator('[data-result]')).toContainText('Your level is Intermediate');
});

test('content is readable without JavaScript', async ({ browser }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto('/azure/private-storage');
  for (const id of ['#pass-0', '#pass-1', '#pass-2']) await expect(page.locator(id)).toBeVisible();
  await page.goto('/');
  await expect(page.locator('.term__log')).toContainText('DATABASE_URL is missing');
});

test('no internal link is broken', async ({ page, request }) => {
  const links = new Set<string>();
  for (const path of pages) {
    await page.goto(path);
    for (const h of await page.locator('a[href^="/"]').evaluateAll((a) => a.map((x) => x.getAttribute('href')!))) links.add(h);
  }
  for (const l of links) expect((await request.get(l)).status(), l).toBe(200);
});

test('pages load fast and do not jump', async ({ page }) => {
  for (const path of ['/', '/linux/broken-service', '/azure/linux-web-server']) {
    await page.goto(path, { waitUntil: 'networkidle' });
    const v = await page.evaluate(
      () =>
        new Promise<{ lcp: number; cls: number }>((done) => {
          let lcp = 0;
          let cls = 0;
          new PerformanceObserver((l) => l.getEntries().forEach((e) => (lcp = e.startTime))).observe({ type: 'largest-contentful-paint', buffered: true });
          new PerformanceObserver((l) => l.getEntries().forEach((e) => (cls += (e as unknown as { value: number }).value))).observe({ type: 'layout-shift', buffered: true });
          setTimeout(() => done({ lcp, cls }), 500);
        }),
    );
    console.log(path, `LCP ${Math.round(v.lcp)} ms, CLS ${v.cls.toFixed(3)}`);
    expect(v.lcp).toBeLessThan(2500);
    expect(v.cls).toBeLessThan(0.1);
  }
});
