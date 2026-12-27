import { expect, test, type Locator, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

test.use({ reducedMotion: 'reduce' });

const projects = [
  'hpc-boost',
  'moe-memory-wall',
  'kladde',
  'life-os',
  'chronos-dsp',
  'modulation-studio',
  'cmos-standard-cells',
  'fsm-encoding',
  'speaker-verification',
  'riscv-simulator',
  'university-erp',
  'tasveer',
] as const;

const projectId = (slug: (typeof projects)[number]) =>
  'P-' + String(projects.indexOf(slug) + 1).padStart(2, '0');

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready);
}

// A visible element can still be obscured by a sticky top bar. Check the actual
// viewport position after real navigation, not merely the existence of a hash.
async function inUnobscuredViewport(target: Locator, extraSticky?: string) {
  await expect(target).toBeVisible();
  await expect
    .poll(() =>
      target.evaluate((element, blocker) => {
        const box = element.getBoundingClientRect();
        const header = document.querySelector('.site-header')?.getBoundingClientRect();
        const extra = blocker ? document.querySelector(blocker)?.getBoundingClientRect() : null;
        const visibleTop = Math.max(header?.bottom ?? 0, extra?.bottom ?? 0);
        return (
          box.width > 0 &&
          box.height > 0 &&
          box.left >= -1 &&
          box.right <= window.innerWidth + 1 &&
          box.top >= visibleTop - 1 &&
          box.bottom <= window.innerHeight + 1
        );
      }, extraSticky),
    )
    .toBe(true);
}

const labNotes = [
  ['cmos-standard-cells', 'After the layout', 'What changes after layout?'],
  ['fsm-encoding', 'One controller, two encodings', 'Same behavior, different logic'],
  ['speaker-verification', 'A voice in the noise', 'Clean speech is only the control'],
] as const;

test('Home selected work routes to three actual lab comparisons before the Kladde note', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/');
  await settle(page);
  await page.locator('.hero-actions').getByRole('link', { name: 'Selected work' }).click();
  await expect(page).toHaveURL(/\/#selected-work$/);
  await inUnobscuredViewport(page.getByRole('heading', { name: 'Selected work' }));
  const selectedWork = page.locator('#selected-work');
  const bench = selectedWork.getByRole('region', { name: 'From the lab bench' });
  await expect(bench.getByRole('link')).toHaveCount(3);
  await bench.getByRole('heading').scrollIntoViewIfNeeded();
  await expect(bench.getByRole('heading')).toBeInViewport();
  expect(
    await bench.evaluate((element) => {
      const note = document.querySelector('#selected-work [data-kladde-slip]');
      return Boolean(
        note && element.compareDocumentPosition(note) & Node.DOCUMENT_POSITION_FOLLOWING,
      );
    }),
  ).toBe(true);

  await expect(selectedWork.locator('.project-card')).toHaveCount(0);

  for (const [slug, linkName, heading] of labNotes) {
    await page.goto('/#selected-work');
    const link = page
      .getByRole('region', { name: 'From the lab bench' })
      .getByRole('link', { name: new RegExp(linkName) });
    const evidencePath = '/work/' + slug + '/?from=home&at=' + slug + '#course-evidence';
    await expect(link).toHaveAttribute('href', evidencePath);
    await link.click();
    await expect(page).toHaveURL(new URL(evidencePath, page.url()).href);
    await expect(page.getByRole('heading', { name: heading })).toHaveCount(1);
    await inUnobscuredViewport(page.getByRole('heading', { name: heading }));

    const proofReturn = page.locator('[data-proof-return]');
    await expect(proofReturn).toHaveAttribute('href', '/#bench-' + slug);
    await proofReturn.click();
    await expect(page).toHaveURL(new RegExp('/#bench-' + slug + '$'));
    await expect(link).toBeFocused();
    await inUnobscuredViewport(link);
  }
});

test('canonical project datums agree across Home, Work Index, and Cards', async ({ page }) => {
  await page.goto('/');
  await expect(
    page.getByRole('link', { name: 'All projects (12)', exact: true }).first(),
  ).toBeVisible();
  const homepageSlugs = ['hpc-boost', 'moe-memory-wall', 'chronos-dsp'] as const;
  for (const slug of homepageSlugs) {
    await expect(page.locator(`[data-atlas-specimen="${slug}"] [data-specimen-datum]`)).toHaveText(
      projectId(slug),
    );
    await expect(page.locator(`#atlas-entry-${slug}`)).toHaveAttribute(
      'href',
      `/work/${slug}/?from=home&at=atlas-entry-${slug}`,
    );
  }

  await page.goto('/work/');
  await expect(page.locator('[data-work-grid]')).toHaveAttribute('data-view', 'index');
  await expect(page.locator('.work-item__row:visible')).toHaveCount(projects.length);
  for (const slug of projects) {
    await expect(page.locator('#entry-' + slug + ' .work-index__id')).toHaveText(projectId(slug));
  }

  await page.getByRole('button', { name: 'CARDS', exact: true }).click();
  await expect(page.locator('[data-work-grid]')).toHaveAttribute('data-view', 'cards');
  await expect(page.locator('.work-item__card:visible')).toHaveCount(projects.length);
  for (const slug of projects) {
    await expect(page.locator('#project-' + slug + ' .project-card__datum')).toContainText(
      projectId(slug),
    );
  }

  await page.goto('/resume/');
  for (const slug of [
    'hpc-boost',
    'moe-memory-wall',
    'cmos-standard-cells',
    'fsm-encoding',
    'speaker-verification',
  ] as const) {
    await expect(page.locator('#resume-project-' + slug)).toHaveAttribute(
      'data-project-datum',
      projectId(slug),
    );
  }
});

for (const viewport of [
  { width: 390, height: 664 },
  { width: 1440, height: 900 },
]) {
  test(
    'Work opens with real project evidence and controls in ' +
      viewport.width +
      '×' +
      viewport.height,
    async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/work/');
      await settle(page);
      await expect(page.locator('[data-work-grid]')).toHaveAttribute('data-view', 'index');
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeLessThanOrEqual(1);
      await inUnobscuredViewport(page.getByRole('heading', { name: 'Projects', level: 1 }));
      await inUnobscuredViewport(page.locator('[data-work-toolbar]'));
      await inUnobscuredViewport(page.getByRole('button', { name: 'CARDS', exact: true }));
      await inUnobscuredViewport(page.getByRole('button', { name: 'INDEX', exact: true }));
      await inUnobscuredViewport(page.locator('[data-work-toolbar] [data-open-cmd]'));
      await inUnobscuredViewport(
        page.locator('#entry-hpc-boost .work-item__row'),
        '[data-work-toolbar]',
      );
      const discovery = page.locator('[data-work-discovery]');
      await discovery.scrollIntoViewIfNeeded();
      await inUnobscuredViewport(discovery);
      await discovery.click();
      await expect(page).toHaveURL(
        /\/work\/moe-memory-wall\/\?view=index&from=work&at=work-discovery#prefetch-comparison$/,
      );
      await inUnobscuredViewport(page.locator('#prefetch-comparison-title'));
      await page.getByRole('link', { name: 'Back to work' }).click();
      await expect(page).toHaveURL(/\/work\/\?view=index&at=work-discovery$/);
      await expect(discovery).toBeFocused();
      await inUnobscuredViewport(discovery, '[data-work-toolbar]');
    },
  );
}

const caseJourneys = [
  {
    slug: 'hpc-boost',
    credit: 'Team research',
    action: 'View results & sources',
    hash: 'ledger-title',
    heading: '#ledger-title',
  },
  {
    slug: 'moe-memory-wall',
    credit: 'Group coursework · Simulation',
    action: 'Compare prefetch policies',
    hash: 'prefetch-comparison',
    heading: '#prefetch-comparison-title',
  },
  {
    slug: 'chronos-dsp',
    credit: 'Solo',
    action: 'Explore the signal path',
    hash: 'trace-title',
    heading: '#trace-title',
  },
  ...labNotes.map(([slug]) => ({
    slug,
    credit:
      slug === 'cmos-standard-cells'
        ? 'Individual coursework · Digital VLSI Design'
        : slug === 'fsm-encoding'
          ? 'Individual coursework · VLSI Design Flow'
          : 'Individual coursework · Machine Learning',
    action: 'See the lab results',
    hash: 'course-evidence',
    heading: '#course-evidence-title',
  })),
] as const;

test('each featured case puts its own proof action first and never drops project credit', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  for (const journey of caseJourneys) {
    await page.goto('/work/' + journey.slug + '/');
    await expect(page.locator('.case-hero .eyebrow')).toContainText(projectId(journey.slug));
    await expect(page.locator('.case-hero__credit')).toHaveText(journey.credit);
    if (journey.hash === 'course-evidence') {
      // Coursework reports are deliberately not redistributed.
      await expect(page.getByText('Source note.', { exact: true })).toBeVisible();
      await expect(page.locator('.case-links a[href^="https://"]')).toHaveCount(0);
      await expect(page.locator('.case-body')).toContainText(
        journey.slug === 'speaker-verification'
          ? 'No student data, audio, code, or assignment notebook is redistributed.'
          : /not redistributed/i,
      );
    } else {
      await expect(page.locator('.case-links a[href^="https://"]').first()).toHaveAttribute(
        'href',
        /github\.com/,
      );
    }
    await inUnobscuredViewport(page.locator('.case-hero__credit'));
    const actions = page.locator('.case-primary-action');
    const primary = actions.getByRole('link', { name: journey.action, exact: true });
    await expect(primary).toHaveCount(1);
    await expect(actions.getByRole('link').first()).toHaveAccessibleName(journey.action);
    const proofFirst = journey.slug === 'chronos-dsp' || journey.hash === 'course-evidence';
    await expect(actions.getByRole('link')).toHaveCount(proofFirst ? 2 : 1);
    if (proofFirst) {
      const story = actions.getByRole('link', { name: 'Read the project', exact: true });
      await expect(story).toHaveAttribute('href', '#overview');
      await expect(page.locator('#overview')).toBeAttached();
    }
    await expect(primary).toHaveText(new RegExp(journey.action));
    await expect(primary).toHaveAttribute('href', '#' + journey.hash);
    await inUnobscuredViewport(primary);
    await primary.click();
    await expect(page).toHaveURL(new RegExp('/work/' + journey.slug + '/#' + journey.hash + '$'));
    await inUnobscuredViewport(page.locator(journey.heading));
    if (proofFirst) {
      await actions.getByRole('link', { name: 'Read the project', exact: true }).click();
      await expect(page).toHaveURL(new RegExp('/work/' + journey.slug + '/#overview$'));
      await inUnobscuredViewport(page.getByRole('heading', { name: 'Overview', exact: true }));
    }
  }
});

test('résumé case return restores the precise project row and focus', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/resume/');
  const slug = 'moe-memory-wall';
  const row = page.locator('#resume-project-' + slug);
  const link = row.getByRole('link', { name: /MoE Memory Wall/ });
  await expect(link).toHaveAttribute('href', '/work/' + slug + '/?from=resume');
  await link.scrollIntoViewIfNeeded();
  const originalTop = await row.evaluate((element) => element.getBoundingClientRect().top);
  await link.click();
  await expect(page).toHaveURL(/\/work\/moe-memory-wall\/\?from=resume$/);
  const back = page.getByRole('link', { name: 'Back to résumé' });
  await expect(back).toHaveAttribute('href', '/resume/?at=' + slug);
  await back.click();
  await expect(page).toHaveURL(/\/resume\/\?at=moe-memory-wall$/);
  await expect(link).toBeFocused();
  await inUnobscuredViewport(link);
  await expect
    .poll(() =>
      row.evaluate(
        (element, original) => Math.abs(element.getBoundingClientRect().top - original),
        originalTop,
      ),
    )
    .toBeLessThanOrEqual(8);
});

test('résumé compact inline proof reveals its limit, closes to its trigger, and returns from the evidence', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/resume/');
  const row = page.locator('#resume-project-moe-memory-wall');
  const trigger = row.locator('[data-resume-proof]');
  const panel = row.locator('[data-resume-proof-panel]');
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(panel).toBeHidden();

  await trigger.click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('21.18');
  await expect(panel).toContainText('16.65');
  await expect(panel).toContainText(/simulat/i);

  await panel.locator('[data-resume-proof-close]').click();
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(panel).toBeHidden();

  await trigger.click();
  await panel.getByRole('link', { name: /full evidence/i }).click();
  await expect(page).toHaveURL(/\/work\/moe-memory-wall\/\?from=resume#prefetch-comparison$/);
  await inUnobscuredViewport(page.locator('#prefetch-comparison-title'));
  await page.getByRole('link', { name: 'Back to résumé' }).click();
  await expect(page).toHaveURL(/\/resume\/\?at=moe-memory-wall$/);
  await expect
    .poll(() => row.evaluate((element) => element.contains(document.activeElement)))
    .toBe(true);
  await inUnobscuredViewport(trigger);
});

test('Work and résumé proof remain navigable without JavaScript, with a one-page PDF', async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    viewport: { width: 390, height: 664 },
  });
  try {
    const page = await context.newPage();
    await page.goto(new URL('/work/', baseURL).href);
    await expect(page.locator('[data-work-toolbar]')).toBeHidden();
    const row = page.locator('#entry-moe-memory-wall .work-item__row');
    await expect(row).toBeVisible();
    await row.click();
    await expect(page).toHaveURL(/\/work\/moe-memory-wall\/$/);
    await page.getByRole('link', { name: 'Compare prefetch policies' }).click();
    await expect(page).toHaveURL(/#prefetch-comparison$/);
    await inUnobscuredViewport(page.locator('#prefetch-comparison-title'));

    await page.goto(new URL('/resume/', baseURL).href);
    const lab = page.locator('#resume-project-cmos-standard-cells');
    const cue = lab.locator('[data-resume-proof]');
    await expect(cue).toHaveAttribute(
      'href',
      '/work/cmos-standard-cells/?from=resume#course-evidence',
    );
    await cue.click();
    await expect(page).toHaveURL(/\/work\/cmos-standard-cells\/\?from=resume#course-evidence$/);
    await inUnobscuredViewport(page.locator('#course-evidence-title'));
    await page.getByRole('link', { name: 'Back to résumé' }).click();
    await expect(page).toHaveURL(/\/resume\/#resume-project-cmos-standard-cells$/);
    await inUnobscuredViewport(lab.getByRole('heading'));

    const download = page.getByRole('link', { name: 'Download PDF' });
    const pdfURL = new URL((await download.getAttribute('href')) ?? '', page.url()).href;
    const response = await context.request.get(pdfURL);
    expect(response.ok()).toBe(true);
    expect(response.headers()['content-type']).toContain('application/pdf');
    const pdf = await PDFDocument.load(await response.body(), { updateMetadata: false });
    expect(pdf.getPageCount()).toBe(1);
  } finally {
    await context.close();
  }
});
