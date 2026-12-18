import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test as base } from '@playwright/test';

const outputDir = process.env.UI_REVIEW_OUTPUT_DIR
  || resolve(dirname(fileURLToPath(import.meta.url)), '../../k6/results/ui-review-manual');
const test = base.extend({
  diagnostics: [async ({ page }, use, info) => {
    const id = info.title.match(/^T\d+/)?.[0] ?? 'negative';
    const data = { id, console: [], network: [], errors: [] };
    const record = (request, status) => {
      const url = new URL(request.url());
      const route = /^\/api\//.test(url.pathname)
        ? url.pathname.replace(/\d+/g, ':id') : request.resourceType();
      data.network.push({ route, method: request.method(), status });
      if (status === 'failed' || status >= 500) data.errors.push(String(status));
    };
    page.on('console', m => {
      data.console.push({ type: m.type(), source: m.location().lineNumber });
      if (m.type() === 'error') data.errors.push('console');
    });
    page.on('pageerror', () => data.errors.push('pageerror'));
    page.on('requestfailed', r => record(r, 'failed'));
    page.on('response', r => record(r.request(), r.status()));
    try { await use(data); }
    finally {
      mkdirSync(outputDir, { recursive: true });
      writeFileSync(resolve(outputDir, id + '.diagnostics.json'), JSON.stringify(data, null, 2));
      expect.soft(data.errors, id + ' browser events').toEqual([]);
    }
  }, { auto: true }],
});

async function getApi(request, diagnostics, endpoint) {
  try {
    const port = process.env.UI_API_PORT || (process.env.UI_LOCAL_PROFILE === '1' ? 18080 : 8080);
    const response = await request.get('http://127.0.0.1:' + port + '/api/v1/patients/1/' + endpoint);
    diagnostics.network.push({ route: endpoint, method: 'GET', status: response.status() });
    if (response.status() >= 500) diagnostics.errors.push(String(response.status()));
    return response;
  } catch (error) {
    diagnostics.network.push({ route: endpoint, method: 'GET', status: 'failed' });
    diagnostics.errors.push('API failed');
    throw error;
  }
}

function readOnlySql(sql) {
  const output = execFileSync('docker', [
    'exec', 'lab-postgres', 'psql', '-U', 'lab', '-d', 'labdb', '-qAt', '-v', 'ON_ERROR_STOP=1',
    '-c', `BEGIN READ ONLY; ${sql}; ROLLBACK;`,
  ], { encoding: 'utf8', windowsHide: true });
  return output.trim().split(/\r?\n/).filter(Boolean);
}

async function openPage(page, width = 1440, height = 900) {
  await page.setViewportSize({ width, height });
  await page.goto('/');
}

async function openLab(page) {
  await page.locator('aside li').filter({ hasText: 'Laboratuvar Sonuçları' }).first().click();
  await expect(page.getByRole('heading', { name: /LABORATUVAR.*TAHLİL SONUÇLARI/i })).toBeVisible();
  await expect(page.locator('table tbody tr')).toHaveCount(12);
}

async function openPerformance(page) {
  await page.locator('aside li').filter({ hasText: 'Performans Testi' }).first().click();
  await expect(page.getByRole('heading', { name: /MİKROSERVİS PERFORMANS KARŞILAŞTIRMASI/i })).toBeVisible();
}

test('T01 API verisi PostgreSQL ile tutarlı ve yalnızca okuma yapar', async ({ request, diagnostics }) => {
  const totals = readOnlySql(
    `SELECT (SELECT count(*) FROM patient) || '|' || (SELECT count(*) FROM lab_report) || '|' || (SELECT count(*) FROM lab_test_item)`,
  )[0].split('|').map(Number);
  expect(totals).toEqual([1000, 10080, 100800]);

  const dbRows = readOnlySql(
    `SELECT json_build_object(
      'id', p.id, 'tcNo', p.tc_no, 'fullName', p.full_name,
      'latestReport', (
        SELECT json_build_object('id', r.id, 'doctorName', r.doctor_name, 'sampleType', r.sample_type,
          'items', (SELECT count(*) FROM lab_test_item i WHERE i.report_id = r.id))
        FROM lab_report r WHERE r.patient_id = p.id ORDER BY r.created_at DESC, r.id DESC LIMIT 1
      )
    ) FROM patient p WHERE p.id = 1`,
  );
  const dbPatient = JSON.parse(dbRows[0]);
  const summaryResponse = await getApi(request, diagnostics, 'summary');
  expect(summaryResponse.status()).toBe(200);
  const summary = await summaryResponse.json();
  expect(summary.patient).toMatchObject({
    id: dbPatient.id, tcNo: dbPatient.tcNo, fullName: dbPatient.fullName,
  });
  expect(summary.latestReport).toMatchObject({
    id: dbPatient.latestReport.id,
    doctorName: dbPatient.latestReport.doctorName,
    sampleType: dbPatient.latestReport.sampleType,
  });
  expect(summary.latestReport.items).toHaveLength(dbPatient.latestReport.items);

  const historyResponse = await getApi(request, diagnostics, 'lab-history');
  expect(historyResponse.status()).toBe(200);
  const history = await historyResponse.json();
  expect(history.patient.fullName).toBe(dbPatient.fullName);
  expect(history.reports).toHaveLength(100);
  expect(history.reports.reduce((count, report) => count + report.items.length, 0)).toBe(1000);
});

test('T02 ana sayfa ve laboratuvar kayıt listesi kullanılabilir', async ({ page }) => {
  await openPage(page);
  await expect(page.locator('aside').first()).toBeVisible();
  await openLab(page);
  const rows = page.locator('table tbody tr');
  await expect(rows.first()).toBeVisible();
  expect(await rows.count()).toBeGreaterThan(0);
  await expect(rows.first().locator('td').first()).not.toBeEmpty();
  await page.screenshot({ path: resolve(outputDir, 'healthy-ui.png'), fullPage: true });
});

test('T03 hasta araması ve durum filtresi eşleşen kayıtları gösterir', async ({ page }) => {
  await openPage(page);
  await openLab(page);
  const rows = page.locator('table tbody tr');
  await expect(rows.first()).toBeVisible();
  const names = await rows.locator('td:first-child').allInnerTexts();
  const distinct = [...new Set(names.map(n => n.split(/\r?\n/)[0].trim()).filter(Boolean))];
  expect(distinct.length).toBeGreaterThan(1);
  const target = distinct.at(-1);
  const search = page.locator('input[placeholder*="T.C."]');
  await search.fill(target);
  await expect(rows.filter({ hasText: target }).first()).toBeVisible();
  for (const name of distinct.filter(n => n !== target && !n.includes(target))) {
    await expect(page.getByText(name, { exact: true })).toHaveCount(0);
  }
  await search.fill('YM491_NO_MATCH_983721');
  await expect(rows).toHaveCount(0);
  await search.clear();
  await expect(rows.first()).toBeVisible();
  await page.getByRole('button', { name: /Kritik/ }).click();
  await expect(rows.first()).toBeVisible();
});

test('T04 performans ekranı seçilen küçük iş yükünü gösterir ve tamamlar', async ({ page, diagnostics }) => {
  await openPage(page);
  await openPerformance(page);
  const calls = [];
  page.on('response', response => {
    const url = new URL(response.url());
    if (url.pathname.startsWith('/api/bff/')) calls.push({ url, status: response.status() });
  });
  await page.locator('select').first().selectOption('hepsi');
  await page.locator('select').nth(1).selectOption('S9-S1');
  await page.getByLabel(/Hedef hız/).fill('1');
  await page.getByLabel(/Süre/).fill('3');
  const start = page.getByRole('button', { name: 'Performans Testini Başlat' });
  await start.click();
  await expect(page.getByRole('button', { name: 'Durdur' })).toBeVisible();
  await expect(start).toBeVisible({ timeout: 22000 });
  await expect(page.getByText('Servis Bazlı Yanıt Süresi Karşılaştırması')).toBeVisible();
  await expect(page.getByText(/Canlı İstek/)).toHaveCount(3);
  await expect(page.getByText(/3 başarılı, 0 hatalı istek \(S1: 3, S2: 0\)/)).toHaveCount(3);
  await expect(page.getByText(/hedef 1, kaçırılan 0/)).toHaveCount(3);
  for (const protocol of ['rest', 'graphql', 'grpc']) {
    const group = calls.filter(({ url }) => url.searchParams.get('protocol') === protocol);
    expect(group, protocol + ' warmup + measured').toHaveLength(5);
    for (const { url, status } of group) {
      expect(url.pathname).toBe('/api/bff/patients/3/lab');
      expect(url.searchParams.get('scenario')).toBe('S1');
      expect(status).toBe(200);
    }
  }
  expect(calls).toHaveLength(15);
});

test('T05 UI performans ekranı üç protokol için seçim ve yük ayarı sunar', async ({ page }) => {
  await openPage(page);
  await openPerformance(page);
  const options = await page.locator('select option').allTextContents();
  expect(options).toEqual(expect.arrayContaining([expect.stringMatching(/REST/i), expect.stringMatching(/GraphQL/i), expect.stringMatching(/gRPC/i)]));
  await expect(page.getByLabel(/VU|sanal kullanıcı/i)).toBeVisible();
  await expect(page.getByRole('spinbutton', { name: 'Süre (saniye)' })).toBeVisible();
  const pilotDuration = page.getByLabel('Test süresi (sn)', { exact: true });
  await expect(pilotDuration).toBeVisible();
  await expect(pilotDuration.locator('option')).toHaveText(['30', '45', '60']);
});

test('T06 laboratuvar ekranı ilk hastayı API ile aynı gösterir', async ({ page, request, diagnostics }) => {
  const response = await getApi(request, diagnostics, 'summary');
  expect(response.status()).toBe(200);
  const apiPatient = (await response.json()).patient;
  await openPage(page);
  await openLab(page);
  expect(apiPatient.fullName?.trim()).toBeTruthy();
  await page.getByPlaceholder('Hasta adı veya T.C. ara...').fill(apiPatient.fullName);
  await expect(page.getByRole('row').filter({ hasText: apiPatient.fullName })).toHaveCount(1);
});

test('T07 geçersiz arama hastayı yanlış eşleştirmez ve temizlenebilir', async ({ page }) => {
  await openPage(page);
  await openLab(page);
  const rows = page.locator('table tbody tr');
  await expect(rows.first()).toBeVisible();
  const initial = await rows.count();
  expect(initial).toBeGreaterThan(0);
  const search = page.locator('input[placeholder*="T.C."]');
  await search.fill('%%%YM491_NO_MATCH_983721%%%');
  await expect(rows).toHaveCount(0);
  await search.clear();
  await expect(rows).toHaveCount(initial);
});

test('T08 mobil, tablet ve masaüstünde yatay taşma olmaz', async ({ page }) => {
  await openPage(page, 390, 844);
  await openLab(page);
  for (const viewport of [{ width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
    await page.setViewportSize(viewport);
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      page: document.documentElement.scrollWidth,
    }));
    expect(dimensions.page, `Horizontal overflow at ${viewport.width}px: ${JSON.stringify(dimensions)}`)
      .toBeLessThanOrEqual(dimensions.viewport);
  }
});

test('T09 temel erişilebilirlik: Türkçe dil, ana içerik ve adlandırılmış etkileşimler', async ({ page }) => {
  await openPage(page);
  const language = await page.locator('html').getAttribute('lang');
  expect(language).toBe('tr');
  await openLab(page);
  await expect(page.getByRole('main')).toHaveCount(1);
  await expect(page.getByPlaceholder('Hasta adı veya T.C. ara...')).toHaveAccessibleName(/Hasta adı/);
});

test('Negatif kontrol: yanlış UI beklentisini Playwright yakalar', async ({ page }) => {
  await openPage(page);
  await openLab(page);
  const title = page.getByRole('heading', { name: /LABORATUVAR.*TAHLİL SONUÇLARI/i });
  await expect(title).toBeVisible();
  const actual = (await title.innerText()).trim();
  expect(actual).toMatch(/LABORATUVAR/i);
  const sentinel = 'YM491_NEGATIVE_CONTROL_SENTINEL';
  expect(() => expect(actual).toBe(sentinel)).toThrow(/YM491_NEGATIVE_CONTROL_SENTINEL/);
});

test('T10 tarayıcı konsolunda beklenmeyen hata veya HTTP 5xx yok', async ({ page, diagnostics }) => {
  await openPage(page);
  await openLab(page);
  expect(diagnostics.network.some(r => r.route === 'document' && r.status === 200)).toBe(true);
  expect(diagnostics.errors).toEqual([]);
});
