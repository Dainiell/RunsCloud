import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { guides } from '../src/sim/guides';
import { modules } from '../src/data/courses';

const guideOrder = modules.flatMap((m) => m.missions);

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
        // Colours are measured at rest.
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.addInitScript((m) => localStorage.setItem('runscloud:mode', m), mode);
        await page.setViewportSize({ width, height: 800 });
        await page.goto(path);
        await expect(page.locator('html')).toHaveAttribute('data-mode', mode);
        for (const tab of ['Portal', 'CLI', 'Terraform']) {
          const t = page.getByRole('tab', { name: tab });
          if (await t.count()) await t.click();
        }
        await page.evaluate(() => {
          document.querySelectorAll('details').forEach((d) => (d.open = true));
          document.querySelectorAll('[data-stage]').forEach((d) => d.classList.add('is-on'));
          document.querySelectorAll('.quiz fieldset').forEach((d) => d.setAttribute('data-ok', 'true'));
          document.querySelectorAll('.coach__page').forEach((d) => d.classList.add('is-now', 'is-done'));
        });
        // Text moves when the fonts arrive, and axe then reads the colour behind the old place.
        await page.evaluate(() => document.fonts.ready.then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))));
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
  await page.goto('/linux/broken-service#practice');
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
  await expect(page.locator('.track').first()).toContainText('1 of 22');
  await page.getByRole('link', { name: 'Open Beginner' }).click();
  await page.getByRole('link', { name: 'Open Beginner practice' }).click();
  await expect(page.locator('[data-state-of="linux/broken-service"]')).toHaveText('Done');
  await expect(page.getByRole('link', { name: 'Continue Beginner' })).toHaveAttribute('href', '/linux/move-around');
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
  await page.goto('/linux/broken-service#practice');
  await type(page, 'echo keep me');
  await page.locator('[data-stage-link=learn]').click();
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
  await page.goto('/linux/git-first-change#practice');
  for (const l of ['cd ~/status-page', 'git switch -c fix-support-email', "sed -i 's/support@old-company.example/help@company.example/' contact.txt", 'git add .', 'git commit -m "Correct the support address"']) await type(page, l);
  await expect(page.locator('[data-solved]')).toBeVisible();
});

for (const [id, g] of Object.entries(guides))
  test(`the guide leads a beginner through ${id}`, async ({ page }) => {
    await page.goto(`/linux/${id}`);
    await page.getByRole('link', { name: 'Start the lesson' }).click();
    await page.getByRole('link', { name: 'Go to the quiz' }).click();
    await page.getByRole('link', { name: 'Skip to the practice' }).click();
    for (const [i, s] of g.steps.entries()) {
      const now = page.locator('.coach__page.is-now');
      await expect(now.getByRole('heading', { level: 3 })).toHaveText(s.do);
      await expect(now.locator('.found')).toBeHidden();
      await now.getByRole('button', { name: 'Type it for me' }).click();
      await page.getByRole('button', { name: 'Run', exact: true }).click();
      if (s.file) {
        await now.getByRole('button', { name: 'Write it for me' }).click();
        await page.getByRole('button', { name: 'Save file' }).click();
      }
      await expect(now.locator('.found')).toContainText(s.see);
      await page.getByRole('button', { name: 'Read what it means' }).click();
      await now.getByRole('button', { name: i + 1 === g.steps.length ? 'Go to the recap' : 'Next step' }).click();
    }
    await expect(page.locator('#h-recap')).toBeFocused();
    await expect(page.locator('[data-open]')).toBeHidden();
    await expect(page.locator('[data-can][data-ok="true"]')).toHaveCount(3);
    await page.getByRole('button', { name: 'Do it again on your own' }).click();
    await expect(page.getByRole('tab', { name: 'On my own' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('[data-solved]')).toBeHidden();
  });

test('the guide helps with a wrong command and remembers the step', async ({ page }) => {
  await page.goto('/linux/broken-service#practice');
  await type(page, 'systemctl staus checkout-api');
  await expect(page.locator('.is-now [data-say]')).toContainText('Close');
  await expect(page.locator('.term__log')).toContainText('Check the spelling of the second word');
  await type(page, 'cat FILE');
  await expect(page.locator('.term__log')).toContainText('placeholders');
  await type(page, 'systemctl status checkout-api');
  await page.locator('.is-now .found button').click();
  await page.reload();
  await expect(page.locator('[data-at]').first()).toHaveText('Step 2 of 7');
  await page.getByRole('tab', { name: 'On my own' }).click();
  await expect(page.locator('.ticket')).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);
});

test('every task leads from the overview to the recap, and remembers the finished parts', async ({ page }) => {
  await page.goto('/linux/broken-service');
  const on = page.locator('[data-stage].is-on');
  await expect(on).toHaveAttribute('id', 'overview');
  await expect(on).toContainText('What you must do');
  await expect(on.locator('.firsts li')).toHaveCount(3);
  await page.getByRole('link', { name: 'Start the lesson' }).click();
  await expect(on).toHaveAttribute('id', 'learn');
  await expect(page.locator('#h-learn')).toBeFocused();
  await page.getByRole('link', { name: 'Go to the quiz' }).click();
  const sets = page.locator('[data-answer]');
  for (const [i, s] of (await sets.all()).entries()) {
    const right = Number(await s.getAttribute('data-answer'));
    await s.locator(`input[value="${i ? right : (right + 1) % 3}"]`).check();
  }
  await page.getByRole('button', { name: 'Check my answers' }).click();
  await expect(page.locator('[data-score]')).toContainText('2 of 3 right');
  await expect(sets.first()).toContainText('The answer is: Read its status and messages');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(sets.first().locator('.why')).toBeHidden();
  for (const s of await sets.all()) await s.locator(`input[value="${await s.getAttribute('data-answer')}"]`).check();
  await page.getByRole('button', { name: 'Check my answers' }).click();
  await expect(page.locator('[data-score]')).toContainText('You are ready');
  await page.getByRole('link', { name: 'Go to the practice' }).last().click();
  await expect(page.locator('.term')).toBeVisible();
  await page.goBack();
  await expect(on).toHaveAttribute('id', 'quiz');
  await page.goto('/linux/broken-service');
  await expect(page.locator('.stages__go.is-done')).toHaveCount(3);
  await page.locator('[data-stage-link=recap]').click();
  await expect(page.locator('[data-open]')).toBeVisible();
  await expect(page.locator('[data-can][data-ok="true"]')).toHaveCount(0);
});

test('a link to one section of a lab opens the part that holds it', async ({ page }) => {
  await page.goto('/azure/private-storage#teardown');
  await expect(page.locator('#h-teardown')).toBeInViewport();
  await page.locator('[data-stage-link=overview]').click();
  await expect(page.locator('#h-ticket')).toBeInViewport();
  await expect(page.locator('.facts')).toBeInViewport();
});

test('finished work from before the new name is kept', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('runbook:progress:1', '{"done":{"linux/broken-service":"2026-12-16T00:00:00Z"},"steps":{},"path":null}'));
  await page.goto('/linux');
  await expect(page.locator('[data-state-of="linux/broken-service"]')).toHaveText('Done');
});

test('the steps of a lab open one by one and are remembered', async ({ page }) => {
  await page.goto('/azure/private-storage#practice');
  await page.getByRole('button', { name: 'Start the first step' }).click();
  const open = page.locator('#setup .lab-step[open]');
  for (const title of ['Open a Bash window', 'Check that the three tools', 'Make a folder', 'Put the lab files']) {
    await expect(open).toContainText(title);
    await open.locator('[data-sub-done]').click();
  }
  await page.locator('#pass-0 .lab-step[open] [data-sub-done]').click();
  await page.reload();
  await expect(page.locator('#pass-0 .lab-step[open]')).toContainText('Close the unsafe ways in');
  await page.getByRole('button', { name: 'Continue where you stopped' }).click();
  await expect(page.locator('#pass-0 .lab-step[open] summary')).toBeFocused();
  for (let i = 0; i < 3; i++) await page.locator('#pass-0 .lab-step[open] [data-sub-done]').click();
  await expect(page.locator('#pass-0 input[data-step]')).toBeChecked();
});

test('the editor refuses to save without permission', async ({ page }) => {
  await page.goto('/linux/broken-service#practice');
  await type(page, 'nano /etc/checkout/checkout.env');
  await page.getByRole('button', { name: 'Save file' }).click();
  await expect(page.locator('[data-edit-note]')).toContainText('Permission denied');
});

test('the terminal completes, recalls, cancels and lets the keyboard leave', async ({ page }) => {
  await page.goto('/linux/broken-service#practice');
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
  await page.goto('/linux/broken-service#practice');
  await page.evaluate(() => navigator.clipboard.writeText("cat > a.sh <<'EOF'\necho one\necho two\nEOF\nbash a.sh\n"));
  await page.locator('.term__line input').press('Control+v');
  await expect(page.locator('.term__log')).toContainText('one\ntwo');
});

test('lab progress is kept, and all parts finish the lab', async ({ page }) => {
  await page.goto('/azure/private-storage?with=cli#practice');
  await expect(page.getByRole('tab', { name: 'CLI' })).toHaveAttribute('aria-selected', 'true');
  for (const tab of ['Portal', 'CLI', 'Terraform']) {
    await page.getByRole('tab', { name: tab }).click();
    await page.getByRole('tabpanel').getByRole('checkbox', { name: 'I finished the' }).check();
  }
  for (const box of await page.locator('input[data-step]:visible').all()) await box.check();
  await page.getByRole('link', { name: 'Go to the recap' }).click();
  await expect(page.locator('[data-lab-left]')).toHaveText(/^[1-9]\d* of \d+ parts done\.$/);
  await page.locator('#evidence input').check();
  await expect(page.locator('[data-lab-left]')).toContainText('Every part is done');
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
  expect((await download).suggestedFilename()).toBe('runscloud-progress.json');
  expect(await page.evaluate(() => localStorage.getItem('runscloud:progress:1'))).not.toContain('<b>');
});

test('the start check sends a beginner to the first mission', async ({ page }) => {
  await page.goto('/start');
  for (const q of await page.locator('[data-right]').all()) await q.getByLabel('I do not know yet').check();
  await page.getByRole('button', { name: 'Show my start' }).click();
  await expect(page.getByRole('link', { name: 'Open the first task' })).toBeFocused();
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
  for (const id of ['#overview', '#learn', '#quiz', '#recap', '#pass-0', '#pass-1', '#pass-2']) await expect(page.locator(id)).toBeVisible();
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

test('the appearance picker offers light, auto and dark, and remembers the choice', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  const html = page.locator('html');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/linux');
  await expect(html).toHaveAttribute('data-mode', 'light');
  await page.getByRole('button', { name: 'Appearance' }).click();
  await page.getByRole('radio', { name: 'Dark' }).check();
  await expect(html).toHaveAttribute('data-mode', 'dark');
  await page.reload();
  await expect(html).toHaveAttribute('data-mode', 'dark');
  await page.getByRole('button', { name: 'Appearance' }).click();
  await page.getByRole('radio', { name: 'Light' }).check();
  await expect(html).toHaveAttribute('data-mode', 'light');
  // The arrow keys move between the choices, and Auto follows the device.
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: 'Auto' })).toBeChecked();
  await expect(html).toHaveAttribute('data-mode', 'dark');
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(html).toHaveAttribute('data-mode', 'light');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('radio', { name: 'Auto' })).toBeHidden();
  expect(errors).toEqual([]);
});

for (const width of [375, 1280])
  for (const mode of ['light', 'dark'] as const)
    test(`the open appearance picker is accessible, ${mode} ${width}px`, async ({ page }) => {
      await page.addInitScript((m) => localStorage.setItem('runscloud:mode', m), mode);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/skills');
      await page.getByRole('button', { name: 'Appearance' }).click();
      const box = (await page.locator('#look').boundingBox())!;
      expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= 800).toBe(true);
      await page.evaluate(() => document.fonts.ready);
      expect((await new AxeBuilder({ page }).include('#look').analyze()).violations.map((v) => v.id)).toEqual([]);
    });

test('a course opens at the level and module to continue with', async ({ page }) => {
  await page.goto('/linux');
  await expect(page.getByRole('tab', { name: 'Beginner' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.is-next .state')).toHaveText('Start here');
  await page.getByRole('tab', { name: 'Advanced' }).click();
  await expect(page.locator('#advanced')).toBeVisible();
  await expect(page.locator('#beginner')).toBeHidden();
  const beginner = guideOrder.slice(0, 19).map((id) => [`linux/${id}`, new Date().toISOString()]);
  await page.evaluate((done) => localStorage.setItem('runscloud:progress:1', JSON.stringify({ done: Object.fromEntries(done), steps: {}, path: null })), beginner);
  await page.goto('/linux');
  await expect(page.getByRole('tab', { name: 'Intermediate' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#intermediate .module[open]')).toHaveCount(1);
  await expect(page.locator('#intermediate .is-next')).toContainText('Next');
  await expect(page.locator('.hero__now')).toContainText('19 of 35');
  await expect(page.getByRole('link', { name: 'Continue', exact: true })).toHaveAttribute('href', `/linux/${guideOrder[19]}`);
  // A link to one module opens it, wherever the learner is.
  await page.goto('/linux#git');
  await expect(page.locator('#git')).toBeInViewport();
  await page.goto('/status');
  await page.goto('/linux#on-call');
  await expect(page.locator('#on-call')).toBeInViewport();
});

test('the AWS cards hide the name until they are turned', async ({ page }) => {
  await page.goto('/aws');
  const card = page.locator('[data-twin]').first();
  await expect(card).not.toContainText('Virtual Private Cloud');
  await card.click();
  await expect(card).toContainText('Virtual Private Cloud');
  await page.getByRole('button', { name: 'Show all AWS names' }).click();
  await expect(page.getByText('Amazon EC2')).toBeVisible();
  await page.getByRole('button', { name: 'Hide the AWS names' }).click();
  await expect(page.getByText('Amazon EC2')).toHaveCount(0);
});

test('the small ticks in a portal step are kept, and every lab step says where to work', async ({ page }) => {
  await page.goto('/azure/private-storage?with=portal#build');
  for (const step of await page.locator('.lab-step').all()) await expect(step.locator('.where')).toHaveCount(1);
  const first = page.locator('input[data-do]').first();
  await first.check();
  await page.reload();
  await expect(first).toBeChecked();
  await expect(page.locator('[data-lab-now]')).toHaveText('0 of 7 parts done');
});

test('a typed command is complete when the learner presses Run at once', async ({ page }) => {
  await page.goto('/linux/broken-service#practice');
  await page.locator('.coach__page.is-now [data-type]').click();
  await page.getByRole('button', { name: 'Run', exact: true }).click();
  await expect(page.locator('.term__log .in').last()).toContainText('systemctl status checkout-api');
});
