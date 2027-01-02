/*
 * 白馬雪場比較網站 — 端對端測試（Playwright）
 * 用法：
 *   1. python3 -m http.server 8765          （在專案根目錄）
 *   2. npm i -D playwright-core && npx playwright install chromium   （首次）
 *   3. node tests/site.test.js               （可用 BASE_URL / CHROME_PATH / SHOTS_DIR 覆寫）
 */
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');
const BASE = process.env.BASE_URL || 'http://localhost:8765/';
const REPO = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS_DIR || path.join(require('os').tmpdir(), 'hakuba-shots');
fs.mkdirSync(SHOTS, { recursive: true });
const data = JSON.parse(fs.readFileSync(path.join(REPO, 'data/resorts.json'), 'utf8'));

let pass = 0, fail = 0;
const ok = (cond, msg) => { if (cond) { pass++; console.log('  ✓', msg); } else { fail++; console.log('  ✗ FAIL:', msg); } };
const eq = (a, b, msg) => ok(a === b, `${msg} (got ${JSON.stringify(a)}, want ${JSON.stringify(b)})`);
const yen = n => '¥' + Math.round(n).toLocaleString('en-US');

(async () => {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});

  async function newPage(opts = {}) {
    const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, ...opts });
    // 預設攔截即時匯率 API，令測試結果固定使用後備匯率 0.0498（個別測試可用 page.route 覆寫）
    await ctx.route('https://open.er-api.com/**', r => r.abort());
    const page = await ctx.newPage();
    page.errors = [];
    page.on('pageerror', e => page.errors.push('pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) page.errors.push('console: ' + m.text()); });
    page.failed404 = [];
    page.on('response', r => { if (r.url().startsWith(BASE) && r.status() >= 400) page.failed404.push(r.status() + ' ' + r.url()); });
    return { ctx, page };
  }

  // ---------- 1. Desktop load ----------
  console.log('\n[1] 載入與渲染');
  let { ctx, page } = await newPage();
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForSelector('#compareTable tbody tr', { state: 'attached' });
  await page.waitForTimeout(800);
  eq(await page.locator('#compareTable tbody tr').count(), 5, '比較表 5 行');
  eq(await page.locator('.flip').count(), 5, '雪場卡 5 張');
  eq(await page.locator('.loc-item').count(), 5, '位置清單 5 項');
  eq(await page.locator('#carousel .carousel-slide').count(), 5, '輪播 5 張（其他雪場）');
  eq(await page.locator('#todoList li').count(), data.meta.todos.length, 'Hero 待辦清單');
  await page.locator('[data-todo="yakiniku"]').check();
  ok((await page.textContent('#todoCount')).startsWith('1 /'), '打剔後更新進度');
  await page.locator('[data-todo="yakiniku"]').uncheck();
  eq(await page.locator('#resortMap .leaflet-marker-icon').count(), 5, 'Leaflet 標記 5 個');
  eq(await page.locator('.stay-card').count(), 5, '住宿卡 5 張');
  for (const id of ['overview', 'booked', 'flights', 'route', 'arrival', 'tsugaike', 'budget', 'notes', 'others', 'maps', 'location', 'compare', 'lifts', 'resorts', 'stay'])
    ok(await page.locator('#' + id).count() === 1, `版塊 #${id} 存在`);
  eq(await page.title(), '栂池滑雪之旅', '頁面標題');

  // ---------- 1a. Trip-first layout ----------
  console.log('\n[1a] 已決定栂池：版面次序與摺疊');
  const order = await page.$$eval('main #app > section, main #app > details', xs => xs.map(x => x.id));
  eq(JSON.stringify(order), JSON.stringify(['overview', 'booked', 'flights', 'route', 'arrival', 'tsugaike', 'budget', 'notes', 'others']), '版塊次序：行程優先，其他雪場在最下方');
  ok(!(await page.$eval('#others', d => d.open)), '其他雪場預設摺疊');
  ok(!(await page.locator('#compareTable').isVisible()), '摺疊時比較表不可見');
  for (const id of ['maps', 'location', 'compare', 'lifts', 'resorts', 'stay'])
    ok(await page.$eval('#' + id, el => !!el.closest('#others')), `#${id} 位於「其他雪場」內`);
  eq(JSON.stringify(await page.$$eval('#resorts .flip', f => f.map(x => x.id))), JSON.stringify(['card-happo-one', 'card-goryu-47', 'card-iwatake', 'card-kashimayari']), '其他雪場卡只列 4 個（不重複栂池）');
  ok(await page.$eval('#card-tsugaike', el => el.closest('#tsugaike') !== null), '栂池卡在「栂池」版塊');
  const navs = await page.$$eval('.site-nav a', as => as.map(a => a.getAttribute('href')));
  eq(JSON.stringify(navs), JSON.stringify(['#overview', '#booked', '#flights', '#route', '#arrival', '#tsugaike', '#budget', '#notes', '#others']), '導覽列');
  // hero
  const heroTxt = await page.textContent('#overview');
  // 日期格式：全站 dd/mm，不可有 ISO、未補零或月日倒置（mm/dd）
  const badDates = await page.evaluate(() => {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), bad = [];
    const scan = s => {
      if (/20\d\d[-/]\d{1,2}[-/]\d/.test(s)) bad.push(s);
      for (const m of s.matchAll(/(?<![\w/.])(\d{1,2})\/(\d{1,2})(?!\d)/g)) if (!/^\d\d\/\d\d$/.test(m[0]) || !['01', '02', '03', '09', '11', '12'].includes(m[2])) bad.push(s);
    };
    while (w.nextNode()) if (!w.currentNode.parentElement.closest('script,style')) scan(w.currentNode.data);
    document.querySelectorAll('[alt],[title],[aria-label]').forEach(e => ['alt', 'title', 'aria-label'].forEach(k => e.getAttribute(k) && scan(e.getAttribute(k))));
    return bad;
  });
  eq(badDates.join(' | '), '', '全站日期為 dd/mm');
  for (const t of ['栂池滑雪之旅', '04/03/2027', '09/03/2027', '2 人', '住 5 晚、滑雪 4 天', '04/03 – 09/03', '週四至週二', '24/02/2027', 'hareruya tsugaike'])
    ok(heroTxt.includes(t), `Hero 含「${t}」`);
  const paidJpy = 107800 + 60000 + 2 * 2485 / 0.0498;
  eq((await page.locator('.stat-card').nth(2).locator('strong').textContent()).trim(), '≈ HK$' + Math.round(paidJpy * 0.0498).toLocaleString('en-US'), 'Hero 已付合共 HKD');
  // booked
  const bk = await page.textContent('#booked');
  for (const t of ['HX604', 'HX609', 'HK$2,485', 'HK$4,970', 'hareruya tsugaike', '標準雙床房', '2 位成人合共', '¥107,800', '¥98,000', '¥9,800', '¥21,560', '24/02/2027 23:59', '+81 261-72-5154', '早割ランチパック 1日券 大人', '8 張', '¥60,000', '¥7,500', '食事券', '2 人 × 4 日'])
    ok(bk.includes(t), `已預訂含「${t}」`);
  eq(await page.getAttribute('#booked a[href^="tel:"]', 'href'), 'tel:+81261725154', '酒店電話可直接撥打');
  ok(bk.includes('≈ ' + yen(paidJpy)), '已購買合共日圓');
  ok(!(await page.textContent('body')).includes('CHAN') && !(await page.textContent('body')).includes('094102'), '沒有公開乘客姓名或付款資料');
  // arrival plans
  const ap = data.meta.arrivalPlans;
  eq(await page.locator('#arrival .plan-card').count(), 4, '到達日 4 個方案');
  const pd = page.locator('#arrival .plan-card[data-plan="D"]');
  const pdt = await pd.textContent();
  eq(await page.locator('#arrival details.plan-alt').count(), 3, 'A／C／D 摺疊保留');
  ok(!(await pd.isVisible()) && await page.isVisible('#arrival .plan-card[data-plan="B"]'), '只展開已選的方案 B');
  await page.click('#arrival details.plan-alt:has([data-plan="D"]) > summary');
  ok(await pd.isVisible(), '點擊可展開方案 D');
  for (const t of ['15:00', 'T3', '22:20', '親之原停車場', 'HK$628', '¥12,610', '21/02', '¥1,500', '23:00'])
    ok(pdt.includes(t), `方案 D 含「${t}」`);
  eq(await pd.locator('a').getAttribute('href'), 'https://www.kkday.com/zh-hk/product/153935', '方案 D KKday 連結（已去除追蹤參數）');
  eq(await page.$eval('.brand-text span', el => el.textContent.trim()), '栂池滑雪之旅', '頁頂標題');
  ok((await page.textContent('#route')).includes('KKday SL105'), '栂池交通列出 KKday 巴士');
  eq(await page.locator('#arrival .plan-card.is-rec').count(), 1, '1 個建議方案');
  const atxt = await page.textContent('#arrival');
  for (const t of ['燒肉', '方案 A', '方案 B', '方案 C', '04/02 10:00', 'えきねっと', '20:30', '+81 261-72-5154', '計劃'])
    ok(atxt.includes(t), `到達日含「${t}」`);
  const extras = await page.$$eval('#arrival .plan-extra strong', x => x.map(e => e.textContent.trim()));
  ok(extras[0].includes('¥5,500') && extras[1].includes('¥5,500') && extras[2].includes('¥30,000'), '方案 A／B 的士、C 包車額外交通估算');
  const pb = page.locator('#arrival .plan-card[data-plan="B"]');
  ok(await pb.evaluate(el => el.classList.contains('is-rec')), '方案 B 為建議方案');
  const pbt = await pb.textContent();
  for (const t of ['上野', 'HAKUTAKA 573', '19:40', '20:30', '21:40', '不停栂池', '18:40 ASAMA 625', '現場購票', '¥25,000–35,000'])
    ok(pbt.includes(t), `方案 B 含「${t}」`);
  const comTxt = await page.textContent('#arrival .arrival-common');
  for (const t of ['Skyliner', '京成上野', '15:23', '≈14:25', 'Visit Japan Web']) ok(comTxt.includes(t), `共同部分含「${t}」`);
  ok(atxt.includes('15:20') && atxt.includes('17:00、17:10、18:20、20:30'), 'Alpico 冬季班次及預約制最後 15:20');
  ok(!atxt.includes('直達栂池（90'), '已移除不存在的長野→栂池直達巴士');
  ap.plans.forEach((pl, i) => ok(pl.steps.length > 0 && pl.book.length > 0, `方案 ${pl.id} 有步驟及預訂項目`));

  // 燒肉店（暫定）
  const rest = await page.textContent('#arrRestaurant');
  for (const t of ['一心Tansuke 上野本店', '16:00（2 位）', '上野4-5-9', '100 分鐘放題', '¥6,578', '+81-3-5817-8623', '暫定']) ok(rest.includes(t), `燒肉店卡含「${t}」`);
  eq(await page.locator('#arrRestaurant a[href^="https://tabelog.com"]').getAttribute('target'), '_blank', 'Tabelog 連結開新分頁');
  eq(await page.locator('#arrRestaurant a[href^="tel:"]').getAttribute('href'), 'tel:+81358178623', '燒肉店電話可直接撥打');
  ok((await page.textContent('#arrival .plan-card[data-plan="B"]')).includes('一心たん助'), '方案 B 列出燒肉店預約');
  const coArr = await page.textContent('#arrCompanion');
  for (const t of ['UO848', '14:25', 'T2', '16:02', '16:43', '一心たん助 上野本店會合', '16:40', '17:00', 'KAGAYAKI 515']) ok(coArr.includes(t), `到達日同行者路線含「${t}」`);
  // ---- 到達日分頁：方案比較 / 即時追蹤 ----
  const at = data.meta.arrivalTracker;
  eq(await page.locator('#arrival .arr-tabs [role="tab"]').count(), 2, '到達日 2 個分頁');
  eq(await page.getAttribute('#arrTabPlans', 'aria-selected'), 'true', '預設顯示方案比較');
  ok(await page.isVisible('#arrPanelPlans') && !(await page.isVisible('#arrPanelTrack')), '預設只顯示方案比較，追蹤分頁收起');
  await page.click('#arrTabTrack');
  ok(await page.isVisible('#arrPanelTrack') && !(await page.isVisible('#arrPanelPlans')), '按「即時追蹤」切換分頁');
  eq(await page.getAttribute('#arrTabTrack', 'aria-selected'), 'true', '追蹤分頁 aria-selected');
  const trk = page.locator('#trk');
  eq(await trk.locator('.mini li').count(), 7, '追蹤 7 個步驟（我）');
  ok((await trk.locator('.focus .big').textContent()).includes('HX604'), '初始下一步為落地');
  eq((await page.textContent('#trkHotel')).trim(), '22:05', '初始預計到酒店 22:05');
  // 上車點：資訊、地圖、相片位
  eq(await trk.locator('.focus .bp').first().getAttribute('data-point'), 'sky', '落地步驟顯示下一個上車點：成田機場站');
  ok((await trk.locator('.focus .bp').first().textContent()).includes('下一個上車點'), '等待步驟標示「下一個上車點」');
  ok((await trk.locator('.focus .bp').first().textContent()).includes('換票'), '成田機場站說明包括換票');
  eq(await trk.locator('.focus .bp-photo-empty').count(), 1, '預留相片位');
  ok((await trk.locator('.focus .bp-photo-empty').textContent()).includes('相片位'), '相片位文字');
  eq(await trk.locator('.focus .bp-maps').getAttribute('target'), '_blank', '上車點 Google Maps 開新分頁');
  await page.waitForFunction(() => document.querySelectorAll('#trk .bp-map .leaflet-marker-icon').length === 1, null, { timeout: 5000 }).catch(() => {});
  eq(await trk.locator('.bp-map .leaflet-marker-icon').count(), 1, '上車點小地圖有標記');
  ok(Object.values(at.points).every(pt => 'photo' in pt && pt.how.length >= 3 && pt.maps.startsWith('https://www.google.com/maps/')), '4 個上車點均有相片欄、3 項說明及 Google Maps');
  await trk.locator('[data-back]').isDisabled().then(v => ok(v, '第 1 步上一步按鈕停用'));
  // +10 分：落地 13:20 → 13:30
  await trk.locator('[data-plus="land"]').click();
  eq(await trk.locator('[data-actual="land"]').inputValue(), '13:30', '+10 分：13:20 → 13:30');
  await trk.locator('[data-lock="land"]').click();
  ok((await trk.locator('.focus .big').textContent()).includes('離開入境大堂'), '打剔已到達後跳到下一步');
  // 換票時間：14:25 出大堂 + 20 分 → 最早 14:59 Skyliner
  await trk.locator('[data-lock="exit"]').click();
  ok((await trk.locator('.focus').textContent()).includes('14:59') && (await trk.locator('.focus').textContent()).includes('換票'), '預留換票時間：14:25 出大堂 → 14:59 Skyliner');
  eq((await trk.locator('.chip').first().textContent()).includes('14:59'), true, '最早可搭 14:59（14:39 已趕不上）');
  eq(await trk.locator('.focus .bp').first().getAttribute('data-point'), 'sky', 'Skyliner 步驟顯示上車點');
  eq(JSON.stringify(await trk.locator('.focus .bp').evaluateAll(x => x.map(e => e.dataset.point))), JSON.stringify(['sky', 'meal']), 'Skyliner 步驟同時顯示燒肉店');
  ok((await trk.locator('.focus .bp[data-point="meal"]').textContent()).includes('燒肉店') && (await trk.locator('.focus .bp[data-point="meal"]').textContent()).includes('上野4-5-9'), '燒肉店方框有地址');
  eq(await trk.locator('.focus .bp[data-point="meal"] a[href^="https://tabelog.com"]').count(), 1, '燒肉店方框有 Tabelog 連結');
  await page.waitForFunction(() => document.querySelectorAll('#trk .focus .bp-map .leaflet-marker-icon').length === 2, null, { timeout: 5000 }).catch(() => {});
  eq(await trk.locator('.focus .bp-map .leaflet-marker-icon').count(), 2, '兩個方框各有小地圖');
  await trk.locator('[data-back]').click();
  eq((await page.textContent('#trkProgress')).trim(), '1 / 7', '進度 1 / 7');
  // 上一步
  await trk.locator('[data-back]').click();
  ok((await trk.locator('.focus .big').textContent()).includes('HX604'), '上一步回到落地並解鎖');
  ok(!(await trk.locator('[data-actual="land"]').isDisabled()), '上一步後時間可修改');
  // 示範：入境慢 15 分鐘
  await trk.locator('[data-demo]').click();
  ok((await trk.locator('.focus .big').textContent()).includes('燒肉'), '示範：下一步為燒肉');
  ok((await trk.textContent()).includes('最遲 18:10 離開餐廳'), '燒肉最遲離開時間 18:10');
  await trk.locator('[data-lock="meal"]').click();
  const chipTxt = await trk.locator('.chip').allTextContents();
  ok(chipTxt[0].includes('18:30') && chipTxt[0].includes('KAGAYAKI 515'), '燒肉 17:55 完 → 最早可搭 KAGAYAKI 515 上野 18:30');
  ok((await trk.textContent()).includes('原定 HAKUTAKA 573（18:10 開）趕不上，已自動改為 KAGAYAKI 515'), '趕不上原定班次時自動改班');
  ok((await trk.textContent()).includes('可接 20:30 尾班巴士'), '19:44 到長野可接尾班');
  eq(await trk.locator('.chip.late').count(), 2, '趕不上尾班巴士的新幹線標紅（3 個建議中 2 個）');
  // 選另一班 → 趕不上尾班
  await trk.locator('.chip').nth(1).click();
  ok((await trk.textContent()).includes('趕不上 20:30 尾班巴士'), '選 ASAMA 625 → 提示趕不上尾班');
  await trk.locator('.chip').nth(0).click();
  await trk.locator('[data-lock="shin"]').click();
  await trk.locator('[data-lock="bus"]').click();
  eq((await page.textContent('#trkHotel')).trim(), '22:05', '20:30 巴士 → 22:05 到酒店');
  // 修改已鎖定的步驟
  await trk.locator('[data-unlock="exit"]').click();
  ok(!(await trk.locator('.mini li[data-step="exit"]').getAttribute('class')).includes('done'), '「修改」解鎖已完成步驟');
  await trk.locator('[data-lock="exit"]').click();
  // 儲存於本機：重新載入後保留
  await page.reload({ waitUntil: 'load' });
  await page.waitForSelector('#trk .mini li');
  eq(await page.getAttribute('#arrTabTrack', 'aria-selected'), 'true', '重新載入後保持在追蹤分頁');
  eq((await page.textContent('#trkProgress')).trim(), '6 / 7', '重新載入後保留進度 6 / 7');
  // 我／同行者切換
  eq(await trk.locator('.trk-person').count(), 2, '追蹤分頁有「我／同行者」切換');
  await trk.locator('[data-person="co"]').click();
  eq(await trk.locator('[data-person="co"]').getAttribute('aria-pressed'), 'true', '切換到同行者');
  ok((await trk.locator('.mini').textContent()).includes('UO848') && !(await trk.locator('.mini').textContent()).includes('HX604'), '同行者步驟：UO848（不顯示 HX604）');
  eq(await trk.locator('.mini li').count(), 7, '同行者 7 個步驟');
  ok((await trk.locator('.mini li').nth(3).textContent()).includes('燒肉') && (await trk.locator('.mini li').nth(3).getAttribute('class')) === 'done', '燒肉起的共同步驟沿用已鎖定狀態');
  await trk.locator('[data-unlock="meal"]').click();
  ok((await trk.locator('.focus .big').textContent()).includes('UO848'), '同行者下一步為 UO848 落地');
  eq(await trk.locator('.focus .bp').first().getAttribute('data-point'), 'sky2', '同行者上車點為空港第2ビル站');
  await trk.locator('[data-lock="co_land"]').click();
  await trk.locator('[data-lock="co_exit"]').click();
  const coChip = await trk.locator('.chip').first().textContent();
  ok(coChip.includes('16:02') && coChip.includes('16:43'), '同行者 15:30 出大堂 → 最早 16:02 Skyliner（T2）→ 16:43');
  ok((await trk.locator('.focus').textContent()).includes('可吃燒肉約'), '同行者 Skyliner 步驟顯示可吃燒肉時間');
  await trk.locator('[data-plus="co_exit"]').count().then(n => ok(n === 0, '已鎖定步驟沒有 +10'));
  await trk.locator('[data-unlock="co_exit"]').click();
  await trk.locator('[data-actual="co_exit"]').fill('16:50');
  await trk.locator('[data-lock="co_exit"]').click();
  ok((await trk.locator('.focus').textContent()).includes('沒時間吃燒肉'), '同行者 16:50 出大堂 → 提示沒時間吃燒肉');
  await trk.locator('[data-unlock="co_exit"]').click();
  await trk.locator('[data-actual="co_exit"]').fill('17:20');
  await trk.locator('[data-lock="co_exit"]').click();
  ok((await trk.locator('.focus').textContent()).includes('趕不上 20:30 尾班巴士'), '同行者 17:20 出大堂 → 提示趕不上尾班');
  await trk.locator('[data-person="me"]').click();
  ok((await trk.locator('.mini').textContent()).includes('HX604'), '切換回我');
  // 重設並回到方案比較
  page.once('dialog', dlg => dlg.accept());
  await page.click('#trk [data-reset]');
  eq((await page.textContent('#trkProgress')).trim(), '0 / 7', '全部重設');
  await page.focus('#arrTabTrack');
  await page.keyboard.press('ArrowLeft');
  eq(await page.getAttribute('#arrTabPlans', 'aria-selected'), 'true', '鍵盤 ← 切換回方案比較');
  ok(await page.isVisible('#arrPanelPlans'), '方案比較重新顯示');
  // selected resort side panel
  const side = await page.textContent('#tsugaike .selected-side');
  ok(side.includes('索道一覽（16 條）') && side.includes('27,700') && side.includes('17 km'), '栂池索道一覽');
  eq(await page.locator('#tsugaike .sel-lifts svg.lift-icon').count(), 7, '栂池索道類型 6 種 + 輸送帶，皆有圖示');
  // open the collapsed area for the rest of the desktop tests
  await page.click('#others > summary');
  await page.waitForTimeout(300);
  ok(await page.$eval('#others', d => d.open), '點擊後展開其他雪場');
  ok(await page.locator('#compareTable').isVisible(), '展開後比較表可見');
  ok(await page.locator('#resortMap .leaflet-marker-icon').first().isVisible(), '展開後地圖標記可見（已重算地圖大小）');
  ok(await page.$eval('#resortMap', el => el.querySelector('.leaflet-tile-pane') && el.clientWidth > 300), '地圖容器大小正常');

  // ---------- 1b. Flights ----------
  console.log('\n[1b] 航班');
  const fl = data.meta.flights;
  const ftxt = await page.textContent('#flights');
  for (const t of ['HX604', 'HX609', '08:10', '13:20', '15:20', '19:55', '4 小時 10 分', '5 小時 35 分', '04/03/2027（四）', '09/03/2027（二）', 'HKG T2', 'HKG T1', 'NRT T1', '已核實'])
    ok(ftxt.includes(t), `航班資料含「${t}」`);
  ok(!ftxt.includes('HK$2,485') && (await page.textContent('#booked')).includes('HK$2,485'), '機票價只在「已預訂」顯示一次');
  ok(!ftxt.includes('不一致') && !ftxt.includes('Airbnb'), '航班與住宿日期一致，沒有不一致警告');
  ok(!ftxt.includes('HX605') && !ftxt.includes('2,629'), '已移除舊航班資料');
  ok(!(await page.textContent('body')).includes('CHAN') && !(await page.textContent('body')).includes('094102'), '沒有公開乘客姓名或信用卡資料');
  ok(!ftxt.includes('推斷'), '票價基準已確認，不再標示推斷');
  eq(await page.$$eval('#flights li', ls => ls.filter(l => l.textContent.trim() === '。' || l.textContent.trim() === '').length), 0, '注意事項沒有空白項目');
  eq(await page.locator('.site-nav a[href="#flights"]').count(), 1, '導覽有「航班」');
  const bags = await page.$$eval('#flights .flight-card .f-bag', ps => ps.map(p => p.textContent.trim()));
  eq(bags.length, 2, '去程、回程顯示行李');
  ok(bags[0].includes('寄艙行李 1 件 × 23 kg（每人）'), '去程：寄艙行李 1 件 × 23 kg');
  ok(bags[1].includes('寄艙行李 1 件 × 23 kg（每人）'), '回程：寄艙行李 1 件 × 23 kg');
  eq(fl.outbound.baggage.kg + fl.return.baggage.kg, 46, '數據：來回程各 23 kg');
  // 同行者 UO848
  const coCard = page.locator('#flights .f-companion');
  eq(await coCard.count(), 1, '航班版塊有同行者去程卡');
  const coTxt = await coCard.textContent();
  for (const t of ['UO848', '09:20', '14:25', 'NRT T2', 'HK Express', '04/03/2027（四）', '4 小時 05 分']) ok(coTxt.includes(t), `同行者航班含「${t}」`);
  ok(ftxt.includes('機票費用未計入預算'), '注意事項提示同行者機票未計入預算');

  // ---------- 1c. Route plan ----------
  console.log('\n[1c] 栂池往返交通');
  const rp = data.meta.routePlan;
  eq(await page.locator('.site-nav a[href="#route"]').count(), 1, '導覽有「栂池交通」');
  eq(await page.locator('#route .route-card').count(), 2, '去程、回程兩張路線卡');
  eq(await page.locator('#route .route-card').nth(0).locator('.route-step').count(), rp.outbound.steps.length, '去程步驟數');
  eq(await page.locator('#route .route-card').nth(1).locator('.route-step').count(), rp.return.steps.length, '回程步驟數');
  const rtxt = await page.textContent('#route');
  for (const t of ['13:20', 'N\'EX', '北陸新幹線', '長野站東口', 'hareruya tsugaike', '15:00–23:00', '08:25', 'KAGAYAKI 506', '日暮里', '12:43', '07:57', 'HX609 起飛', '19:55', '20:30', '計劃'])
    ok(rtxt.includes(t), `路線含「${t}」`);
  const totals = await page.$$eval('#route .route-total strong', x => x.map(e => e.textContent.trim()));
  ok(!rtxt.includes('07:30–08:00') && !rtxt.includes('¥10,280') && !rtxt.includes('¥4,970'), '已移除不存在的 07:30 班次及代訂加價票價');
  const tmin = t => { const [h, mi] = t.replace('≈', '').split(':').map(Number); return h * 60 + mi; };
  let rday = 0;
  const rtimes = rp.return.steps.map(x => { const [a, b] = x.time.split(' '); if (b) rday = +a.slice(0, 2); return rday * 1440 + tmin(b || a); });
  eq(rday, 9, '回程跨日：08/03 → 09/03');
  ok(rtimes.every((v, i) => !i || v > rtimes[i - 1]), '回程時間順序正確');
  ok(tmin('13:20') - tmin('12:31') >= 45, '回程到機場比起飛前 2 小時早 ≥ 45 分鐘');
  for (const pk of data.meta.costs.transportPackages) {
    const legs = pk.legs.map(id => data.meta.costs.transport.find(t => t.id === id).typical).reduce((x, y) => x + y, 0);
    eq(pk.roundTripJPY || pk.typical, legs, `交通套餐 ${pk.id} = 分段合計`);
  }
  eq(JSON.stringify(totals), JSON.stringify(['¥16,800', '¥11,525']), '去程 ¥16,800、回程 ¥11,525／人');
  for (const t of ['Skyliner', '上野燒肉', 'HAKUTAKA 573', '白馬八方巴士總站', '的士 白馬站／白馬八方 → 栂池', '¥2,580', '¥8,240', '預約制']) ok(rtxt.includes(t), `去程含「${t}」`);
  const icons = await page.$$eval('#route .route-card:first-child .route-icon', x => x.map(e => e.textContent));
  ok(icons.includes('🚕') && icons.includes('🍖'), '去程的士及燒肉圖示');
  ok(rtxt.includes('估算') && !rtxt.includes('¥3,800'), '的士車費標示估算；已移除趕不上的栂池直達巴士 ¥3,800');
  eq(await page.locator('#route .link-row a').count(), rp.sources.length, '路線來源連結');
  // 交通參考圖輪播（2 張路線圖 + 4 張時刻表）
  const dgList = rp.diagrams;
  eq(dgList.length, 6, '輪播共 6 張（2 張路線圖 + 4 張時刻表）');
  eq(await page.locator('#route figure').count(), 0, '舊並排圖已改為輪播');
  // 時刻表並列比較（電腦版）
  const tt = page.locator('#ttBoard [data-pane="0"]'), bd = data.meta.routePlan.board, ttTables = data.meta.arrivalTracker.tables;
  eq(await tt.locator('.tt-col').count(), 3, '時刻表並列 3 欄');
  ok(await tt.isVisible(), '電腦版顯示時刻表並列');
  const tops = await tt.locator('.tt-shot').evaluateAll(e => e.map(x => x.getBoundingClientRect().top));
  ok(Math.max(...tops) - Math.min(...tops) < 6, '3 張時刻表頂部對齊');
  for (const pl of bd.plans) {
    const [d1, a1] = pl.sky.replace('T2 ', '').split(' → '), [d2, a2] = pl.shin.split(' → ');
    ok(ttTables[pl.id === 'M' ? 'skylinerT2' : 'skyliner'].some(x => x.dep === d1 && x.arr === a1), `${pl.name} Skyliner 與時刻表一致`);
    ok(ttTables.shinkansen.some(x => x.dep === d2 && x.arr === a2), `${pl.name} 新幹線與時刻表一致`);
    if (!pl.bus.startsWith('的士')) { const [d3, a3] = pl.bus.split(' → '); ok(ttTables.alpico.some(x => x.dep === d3 && x.arr === a3), `${pl.name} 巴士與時刻表一致`); }
  }
  // 高亮列號對應的班次（裁剪圖第 0 列：Skyliner 13:59、新幹線上野 16:30）
  const base = (t, dep) => ttTables[t].findIndex(x => x.dep === dep);
  const skyDep = i => ttTables.skyliner[base('skyliner', '13:59') + i].dep, shDep = i => ttTables.shinkansen[base('shinkansen', '16:30') + i].dep;
  eq(skyDep(bd.columns[0].marks.find(m => m.tone === 'main').row), '14:59', '已選 Skyliner 高亮在 14:59');
  for (const m of bd.columns[1].marks) { const t = (m.label.match(/上野 (\d\d:\d\d)/) || [, '18:46'])[1]; eq(shDep(m.row), t, `新幹線高亮列「${m.label}」`); }
  await tt.locator('[data-tt=A]').click();
  eq(await tt.locator('.tt-tag:not(.tt-off)').count(), 3, '只看方案 A：3 個高亮');
  await tt.locator('[data-tt=A]').click();
  eq(await tt.locator('.tt-off').count(), 0, '再撳一次回復全部');
  await tt.locator('.tt-pic').nth(1).click();
  ok(await page.locator('#lightbox').isVisible(), '撳裁剪圖開啟原圖');
  ok((await page.locator('#lbCaption').textContent()).includes('北陸新幹線'), '原圖為新幹線時刻表');
  await page.keyboard.press('Escape');
  // 回程並列
  const tr = page.locator('#ttBoard [data-pane="1"]'), br = data.meta.routePlan.boardReturn;
  ok(!(await tr.isVisible()), '預設只顯示去程');
  await page.locator('[data-tt-tab="1"]').click();
  ok(await tr.isVisible() && !(await tt.isVisible()), '切換到回程');
  eq(await tr.locator('.tt-col').count(), 3, '回程並列 3 欄');
  eq(await tr.locator('.tt-pic').count(), 4, '回程 4 張裁剪圖');
  const mins = s => { const m = s.match(/(\d+):(\d+)/); return m[1] * 60 + +m[2]; };
  for (const pl of br.plans) {
    const [, busA] = pl.bus.split(' → '), [shD, shA] = pl.shin.split(' → '), [skD, skA] = pl.sky.split(' → ');
    eq(mins(shD) - mins(busA), parseInt(pl.wait, 10), `回程${pl.name}：長野候車時間正確`);
    ok(mins(skD) - mins(shA) >= 25, `回程${pl.name}：上野轉日暮里至少 25 分鐘`);
    const sp = 15 * 60 + 20 - mins(skA);
    eq(pl.spare, `${Math.floor(sp / 60)} 小時 ${sp % 60} 分`, `回程${pl.name}：起飛前餘裕正確`);
  }
  const mainSteps = rp.returnOptions.options.find(o => o.id === 'morning').steps.map(s => s.time);
  for (const t of ['07:40', '08:25', '10:14', '12:05', '12:43']) ok(mainSteps.includes(t) && JSON.stringify(br.plans[0]).includes(t), `回程首選 ${t} 與行程一致`);
  await tr.locator('[data-tt="1"]').click();
  eq(await tr.locator('.tt-tag:not(.tt-off)').count(), 5, '只看回程首選：5 個高亮');
  await tr.locator('[data-tt="1"]').click();
  await tr.locator('.tt-pic').first().click();
  ok(await page.locator('#lightbox').isVisible(), '撳回程圖開啟完整時刻表');
  await page.keyboard.press('Escape');
  await page.locator('[data-tt-tab="0"]').click();
  // 回程其他方案（08/03 晚先回東京）
  {
    const ro = rp.returnOptions, root = page.locator('#returnOptions'), rows = id => ro.rows.find(r => r.id === id).cells;
    eq(await root.locator('tbody tr').count(), 3, '回程比較表 3 個方案');
    eq(await root.locator('.ro-opt').count(), ro.options.length, '回程其他方案數目');
    ok(await root.locator('[data-ro="shinjuku"]').evaluate(e => e.open) && !(await root.locator('[data-ro="nightbus"]').evaluate(e => e.open)), '新宿方案展開、夜巴方案收起');
    for (const o of ro.options) {
      const steps = o.usesReturn ? rp.return.steps : o.steps;
      const box = root.locator(`[data-ro="${o.id}"]`), s = steps.reduce((a, x) => a + (x.costJPY || 0), 0);
      eq(await box.locator('.route-step').count(), o.usesReturn ? 0 : o.steps.length, `${o.id} 步驟數`);
      eq((await box.locator('.ro-total strong').textContent()).trim(), yen(s), `${o.id} 車費小計`);
      ok(Math.abs(+rows(o.id)[5].match(/¥([\d,]+)/)[1].replace(',', '') - s) < 10, `${o.id} 比較表車費與步驟一致`);
      for (const p of o.photos) {
        const f = path.join(REPO, p.src);
        ok(fs.existsSync(f) && fs.statSync(f).size > 5000, `相片存在：${p.src}`);
        ok(p.credit && p.sourceUrl && (p.src.includes('/tt-') || (p.license && p.licenseUrl)), `相片有出處及授權：${p.title}`);
      }
    }
    eq(ro.options.filter(o => o.usesReturn).map(o => o.id + o.tag).join(), 'shinjuku已選', '只有新宿方案為已選');
    ok(ro.rows.every(x => ro.options.some(o => o.id === x.id)), '比較表每行都有對應方案');
    const retCard = await page.locator('#route .route-card').nth(1).textContent();
    for (const k of ['17:07', '18:00', '23:13', '11:08', '12:31', 'HX609']) ok(retCard.includes(k), `回程卡包含 ${k}`);
    const txt = await root.textContent();
    for (const k of ['18:00', '23:13', '17:07', '12:31', '¥46,000', '08/02 04:00', '已選']) ok(txt.includes(k), `新宿方案包含 ${k}`);
    await root.locator('[data-ro-lb]').first().click();
    await page.waitForSelector('#lightbox.open');
    ok((await page.textContent('#lbCaption')).startsWith(ro.options[0].photos[0].title), '撳相片放大');
    await page.keyboard.press('Escape');
    await root.locator('[data-ro="nightbus"] > summary').click();
    await root.locator('[data-ro="nightbus"] [data-ro-lb]').first().click();
    await page.waitForSelector('#lightbox.open');
    ok((await page.textContent('#lbCaption')).includes(ro.options[1].photos[0].title), '夜巴相片放大次序正確');
    await page.keyboard.press('Escape');
    await root.locator('[data-ro="nightbus"] > summary').click();
  }
  const rc = page.locator('#routeCarousel');
  eq(await rc.locator('.carousel-slide').count(), 6, '輪播 6 張卡');
  eq(JSON.stringify(await rc.locator('.carousel-slide img').evaluateAll(x => x.map(e => e.getAttribute('src')))), JSON.stringify(dgList.map(d => d.src)), '輪播圖片次序');
  ok(dgList.every(d => d.src.endsWith('.webp')), '所有圖片為 WebP');
  const rcTitle = () => page.textContent('#rcTitle');
  const rcRemark = () => page.textContent('#rcRemark');
  eq(await rcTitle(), dgList[0].title, '第 1 張標題');
  ok((await rcRemark()).includes('¥8,240'), '第 1 張備註：新幹線以 ¥8,240 計');
  eq((await page.textContent('#rcCounter')).trim(), '1 / 6', '計數 1 / 6');
  await rc.scrollIntoViewIfNeeded();
  await page.click('#rcNext');
  eq(await rcTitle(), dgList[1].title, '下一張：5 種走法');
  ok((await rcRemark()).includes('④') && (await rcRemark()).includes('HK$628'), '第 2 張備註跟隨切換');
  await page.click('#rcNext');
  eq(await rcTitle(), dgList[2].title, '第 3 張：Skyliner 時刻表');
  eq(await page.locator('#rcRemark a').getAttribute('href'), 'https://www.keisei.co.jp/keisei/tetudou/skyliner/tc/traffic/skyliner_1125.php', 'Skyliner 備註為資料來源 URL');
  ok((await rcRemark()).startsWith('資料來源：'), '時刻表備註以「資料來源」開頭');
  const tts = [
    [3, 'N\'EX', 'https://japantravel.navitime.com/zh-tw/booking/jr/search/?departure=00004637&arrival=00006668&date=20270304&time=13:00'],
    [4, '北陸新幹線', 'https://japantravel.navitime.com/zh-tw/booking/jr/search?departure=00006668&arrival=00006275&date=20270304&time=15:00'],
    [5, 'Alpico', 'https://visit-nagano.alpico.co.jp/zh-hant/timetable/hakuba-nagano-winter'],
  ];
  for (const [k, name, url] of tts) {
    await page.locator('#rcDots button').nth(k).click();
    ok((await rcTitle()).includes(name), `圓點跳到第 ${k + 1} 張：${name}`);
    eq(await page.locator('#rcRemark a').getAttribute('href'), url, `${name} 時刻表來源 URL`);
    eq(await page.locator('#rcRemark a').getAttribute('target'), '_blank', `${name} 來源開新分頁`);
  }
  await page.click('#rcNext');
  eq(await rcTitle(), dgList[0].title, '最後一張再按下一張回到第 1 張');
  await page.click('#rcPrev');
  eq(await rcTitle(), dgList[5].title, '第 1 張按上一張到最後一張');
  // 滑鼠左右拉動
  const rcBox = await rc.boundingBox();
  await page.mouse.move(rcBox.x + rcBox.width * 0.7, rcBox.y + rcBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(rcBox.x + rcBox.width * 0.3, rcBox.y + rcBox.height / 2, { steps: 5 });
  await page.mouse.up();
  eq(await rcTitle(), dgList[0].title, '向左拉動切換到下一張');
  eq(await page.locator('#lightbox.open').count(), 0, '拉動不會打開放大檢視');
  await page.mouse.move(rcBox.x + rcBox.width * 0.3, rcBox.y + rcBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(rcBox.x + rcBox.width * 0.7, rcBox.y + rcBox.height / 2, { steps: 5 });
  await page.mouse.up();
  eq(await rcTitle(), dgList[5].title, '向右拉動切換到上一張');
  // 鍵盤
  await rc.locator('.carousel-slide').nth(5).focus();
  await page.keyboard.press('ArrowRight');
  eq(await rcTitle(), dgList[0].title, '鍵盤 → 切換');
  // 點擊放大
  await page.click('#rcNext');
  await rc.locator('.carousel-slide').nth(1).click();
  await page.waitForSelector('#lightbox.open');
  ok((await page.textContent('#lbCaption')).includes(dgList[1].title), '放大檢視顯示所點的圖');
  await page.waitForFunction(() => window.__lb.state().natW > 0, null, { timeout: 5000 });
  eq(await page.$eval('#lbImg', el => el.naturalWidth), dgList[1].width, '放大檢視載入原尺寸圖片');
  await page.click('#lbNext');
  ok((await page.textContent('#lbCaption')).includes(dgList[2].title), '放大檢視可切換到下一張');
  await page.click('#lbClose');
  eq(await page.locator('#lightbox.open').count(), 0, '關閉放大檢視');
  // 所有圖片可載入
  const sizes = await page.evaluate(async list => Promise.all(list.map(d => new Promise(res => { const im = new Image(); im.onload = () => res([im.naturalWidth, im.naturalHeight]); im.onerror = () => res([0, 0]); im.src = d.src; }))), dgList);
  ok(sizes.every((wh, k) => wh[0] === dgList[k].width && wh[1] === dgList[k].height), '6 張圖片載入且尺寸與資料一致');
  ok(await rc.evaluate(el => el.getBoundingClientRect().right <= document.documentElement.clientWidth), '輪播不超出畫面闊度');
  // 地圖輪播不受影響
  ok((await page.textContent('#lbCaption')) !== null, '放大檢視元件正常');
  ok(await page.$$eval('#route a[href^="http"]', as => as.every(a => a.target === '_blank' && a.rel.includes('noopener'))), '路線外部連結新分頁 + noopener');

  // ---------- 2. Data fidelity ----------
  console.log('\n[2] 數據核對（表格 vs JSON）');
  const rows = await page.$$eval('#compareTable tbody tr', trs => trs.map(tr => [...tr.children].map(td => td.textContent.trim())));
  data.resorts.forEach((r, i) => {
    const row = rows[i];
    eq(row[0], r.name, `第 ${i + 1} 行名稱`);
    eq(row[1].replace(/\s*✓$/, ''), yen(r.ticket.adult1Day), `${r.name} 1 日券`);
    eq(row[1].endsWith('✓'), r.ticket.status === 'verified', `${r.name} 已核實標記`);
    eq(row[2], r.slopes.totalKm + ' km', `${r.name} 雪道長度`);
    eq(row[3], String(r.slopes.runs), `${r.name} 雪道數`);
    eq(row[4], (r.slopes.ratio.beginner + r.slopes.ratio.intermediate) + '%', `${r.name} 初+中`);
    eq(row[6], r.elevation.vertical.toLocaleString('en-US') + ' m', `${r.name} 垂直落差`);
    eq(row[7], String(r.lifts.total), `${r.name} 索道數`);
    const capText = r.lifts.capacityPerHour == null ? '未公開' : r.lifts.capacityPerHour.toLocaleString('en-US') + (r.lifts.capacityStatus === 'estimate' ? '估算' : '');
    eq(row[8], capText, `${r.name} 總運力`);
    eq(row[9], r.access.fromHakubaStationMin + ' 分', `${r.name} 白馬站車程`);
    eq(row[10].length, r.beginnerScore, `${r.name} 星數`);
  });
  // 2026-27 官方價格
  const T27 = { 'happo-one': 9800, 'goryu-47': 9500, 'iwatake': 7500, 'tsugaike': 7500, 'kashimayari': 6200 };
  data.resorts.forEach(r => { eq(r.ticket.adult1Day, T27[r.id], `${r.name} 2026-27 票價`); ok(!r.ticket.season.includes('2025-26'), `${r.name} 不再標示 2025-26`); });
  const vs = data.meta.costs.localTransport.valleyShuttle; eq(vs.perRide + '/' + vs.child, '1000/500', '接駁巴士 ¥1,000／¥500');
  // ratio sums
  data.resorts.forEach(r => { const s = r.slopes.ratio; eq(s.beginner + s.intermediate + s.advanced, 100, `${r.name} 比例合計 100`); });
  data.resorts.forEach(r => { const k = r.slopes.km; ok(Math.abs(k.beginner + k.intermediate + k.advanced - r.slopes.totalKm) < 0.15, `${r.name} 分級 km 合計 ≈ 總長 (${(k.beginner + k.intermediate + k.advanced).toFixed(1)} vs ${r.slopes.totalKm})`); });
  data.resorts.forEach(r => eq(r.elevation.top - r.elevation.base, r.elevation.vertical, `${r.name} 落差 = 頂 − 底`));
  // hero stats
  eq((await page.locator('.stat-card').nth(0).locator('strong').textContent()).trim(), '栂池高原', 'Hero 雪場 = 栂池高原');
  // best highlights
  const bestTicket = await page.$$eval('#compareTable tbody tr td:nth-child(2).best', n => n.map(x => x.textContent));
  eq(JSON.stringify(bestTicket), JSON.stringify(['¥6,200 ✓']), '最平雪票高亮只有鹿島槍');

  // ---------- 3. Sorting ----------
  console.log('\n[3] 表格排序');
  const colVals = async n => page.$$eval(`#compareTable tbody tr > :nth-child(${n})`, c => c.map(x => x.textContent.replace(/\s*✓$/, '').trim()));
  await page.click('[data-sort="ticket"]');
  eq(JSON.stringify(await colVals(2)), JSON.stringify(['¥6,200', '¥7,500', '¥7,500', '¥9,500', '¥9,800']), '1 日券升序（栂池已購 ¥7,500）');
  eq(await page.getAttribute('th:has([data-sort="ticket"])', 'aria-sort'), 'ascending', 'aria-sort ascending');
  await page.click('[data-sort="ticket"]');
  eq((await colVals(2))[0], '¥9,800', '再按變降序');
  await page.click('[data-sort="cap"]');
  const caps = await colVals(9);
  eq(JSON.stringify(caps), JSON.stringify(['29,700', '28,500', '27,700', '14,600', '9,800']), '總運力降序（五竜 29,700 居首）');
  await page.click('[data-sort="cap"]');
  const caps2 = await colVals(9);
  eq(caps2[0], '9,800', '總運力升序首位 = 鹿島槍');
  await page.click('[data-sort="name"]');
  eq((await colVals(1)).length, 5, '名稱排序後仍 5 行');

  // ---------- 3b. Lifts & lengths ----------
  console.log('\n[3b] 索道與雪道長度');
  const SHOT = {
    'happo-one':  { total: 21, g: 1, c: 20, pm: 1, cap: 28500, km: null, types: { gondola6: 1, chair4hs: 5, chair3: 4, chair2: 11 } },
    'goryu-47':   { total: 19, g: 2, c: 17, pm: 1, cap: 29700, km: 15.9, types: { gondola8: 1, gondola6: 1, chair4hsb: 1, chair4hs: 3, chair4: 1, chair2hsb: 1, chair2: 11 } },
    'iwatake':    { total: 12, g: 1, c: 11, pm: 0, cap: 14600, km: 10.3, types: { gondola6: 1, chair4hs: 1, chair3: 1, chair2hs: 1, chair2: 7, chair1: 1 } },
    'tsugaike':   { total: 16, g: 1, c: 15, pm: 1, cap: 27700, km: 17.0, types: { gondola6: 1, chair6hs: 1, chair4hs: 8, chair3hs: 1, chair2hs: 2, chair2: 3 } },
    'kashimayari':{ total: 8,  g: 0, c: 8,  pm: 0, cap: 9800,  km: 4.3,  types: { chair4: 3, chair2: 5 } }
  };
  for (const r of data.resorts) {
    const e = SHOT[r.id], l = r.lifts;
    eq(l.total, e.total, `${r.name} 索道總數 = 截圖（不計輸送帶）`);
    eq(l.gondola + l.chairlifts, l.total, `${r.name} 纜車 + 吊椅 = 總數`);
    eq(l.peopleMover, e.pm, `${r.name} 人行輸送帶`);
    eq(l.capacityPerHour, e.cap, `${r.name} 總運力`);
    eq(l.totalLengthKm, e.km, `${r.name} 索道總長`);
    eq(JSON.stringify(l.types), JSON.stringify(e.types), `${r.name} 類型明細 = 截圖`);
    eq(Object.values(l.types).reduce((a, b) => a + b, 0), l.total, `${r.name} 類型加總 = 總數`);
  }
  eq(await page.locator('#liftTable tbody tr').count(), 5, '索道總覽 5 行');
  const lrows = await page.$$eval('#liftTable tbody tr', trs => trs.map(tr => [...tr.children].map(td => td.textContent.trim())));
  data.resorts.forEach((r, i) => {
    eq(lrows[i][1], r.lifts.total + ' 條', `${r.name} 表 1 索道總數`);
    eq(lrows[i][6], r.lifts.capacityPerHour.toLocaleString('en-US'), `${r.name} 表 1 總運力`);
    eq(lrows[i][7], r.lifts.totalLengthKm == null ? '未公開' : r.lifts.totalLengthKm + ' km', `${r.name} 表 1 索道總長`);
  });
  const hsExpect = { 'happo-one': 5, 'goryu-47': 5, 'iwatake': 2, 'tsugaike': 12, 'kashimayari': 0 };
  data.resorts.forEach((r, i) => eq(lrows[i][4], String(hsExpect[r.id]), `${r.name} 高速吊椅數`));
  ok(lrows[2][8].includes('存疑'), '岩岳雪道長度標示存疑');
  await page.click('#liftTable [data-sort="liftKm"]');
  const lk = await page.$$eval('#liftTable tbody tr > :nth-child(8)', c => c.map(x => x.textContent.trim()));
  eq(JSON.stringify(lk), JSON.stringify(['17 km', '15.9 km', '10.3 km', '4.3 km', '未公開']), '索道總長降序，未公開排最後');
  await page.click('#liftTable [data-sort="liftKm"]');
  const lk2 = await page.$$eval('#liftTable tbody tr > :nth-child(8)', c => c.map(x => x.textContent.trim()));
  eq(lk2[4], '未公開', '升序時未公開仍排最後');
  // type matrix
  const typeRows = await page.$$eval('#liftTypeTable tbody tr[data-type]', trs => trs.map(tr => ({ key: tr.dataset.type, cells: [...tr.querySelectorAll('td')].map(td => td.textContent.trim()), svg: !!tr.querySelector('svg.lift-icon') })));
  eq(typeRows.length, 13, '類型明細 12 種索道 + 輸送帶');
  ok(typeRows.every(t => t.svg), '每種類型都有圖示');
  for (const t of typeRows) {
    data.resorts.forEach((r, i) => {
      const n = t.key === 'pm' ? r.lifts.peopleMover : (r.lifts.types[t.key] || 0);
      eq(t.cells[i], n ? String(n) : '–', `明細 ${t.key} / ${r.name}`);
    });
  }
  const sums = await page.$$eval('#liftTypeTable .sum-row td', c => c.map(x => x.textContent.trim()));
  eq(JSON.stringify(sums), JSON.stringify(data.resorts.map(r => String(r.lifts.total))), '合計行 = 索道總數');
  ok((await page.textContent('#lifts')).includes('10 人座 Gondola Noah'), '註明岩岳官方已換 10 人纜車');
  ok(await page.$eval('#lifts', el => !!el.closest('#others')), '索道與雪道位於「其他雪場」內');
  ok((await page.locator('#card-happo-one .face.front').textContent()).includes('另有人行輸送帶 1 條'), '雪場卡註明人行輸送帶');
  await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  await page.evaluate(() => document.getElementById('lifts').scrollIntoView());
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SHOTS, 'lifts-desktop.png') });

  // ---------- 4. Budget ----------
  console.log('\n[4] 預算試算');
  const total = async () => (await page.textContent('#totalJpy')).trim();
  eq(await page.inputValue('#bRoute'), 'narita-shinjuku', '預設路線 = 去程鐵路＋回程新宿巴士');
  const FL = 2 * 2485 / 0.0498;
  eq(await total(), yen(60000 + 107800 + 46000 + 56650 + 94000 + FL), '預設總額（新宿方案，含新宿酒店及機票）');
  eq(await total(), '¥464,249', '預設總額 ¥464,249');
  {
    const rr = await page.textContent('#resultRows'), num = async () => +(await total()).replace(/[^\d]/g, '');
    ok(rr.includes('往返 ¥25,575 × 2 人 = ¥51,150') && rr.includes('× 1 程 × 1 車 = ¥5,500'), '交通：每人 ¥25,575＋的士 1 程');
    ok(rr.includes('新宿酒店（08/03）') && rr.includes('¥46,000'), '預算列出新宿酒店');
    eq(await page.locator('#legList li').count(), 6, '新宿方案分段 6 段');
    const t0 = await num();
    await page.fill('#bStay', '30000'); eq(t0 - await num(), 16000, '修改新宿酒店房價後總額同步');
    await page.fill('#bStay', '46000'); eq(await num(), t0, '還原新宿酒店房價');
    eq(25575, 2310 + 8240 + 3500 + rp.return.steps.reduce((a, x) => a + (x.costJPY || 0), 0), '預算交通費與行程卡一致');
  }
  await page.selectOption('#bRoute', 'narita-rail');
  ok(!(await page.locator('#bStay').isVisible()) && !(await page.textContent('#resultRows')).includes('新宿酒店'), '改選其他路線時不計新宿酒店');
  eq(await page.inputValue('#bRate'), '0.0498', '預設匯率 0.0498');
  eq(await page.inputValue('#bRoomPrice'), '21560', '預設房價 = 已預訂酒店 ¥107,800 ÷ 5 晚');
  ok((await page.textContent('#roomHint')).includes('hareruya tsugaike') && (await page.textContent('#roomHint')).includes('¥107,800'), '住宿提示顯示已預訂酒店');
  eq(await page.inputValue('#bShuttle'), '0', '住栂池酒店：接駁巴士預設 0 程');
  // default 2 人 4 日 5 晚: 52,000 + 107,800 + 66,960 + 94,000 + 機票 2×2485/0.0498
  eq(await page.inputValue('#bDays'), '4', '預設滑雪 4 日（按航班）');
  eq(await total(), yen(60000 + 107800 + 66960 + 94000 + 2 * 2485 / 0.0498), '鐵路來回總額（含機票）');
  eq(await total(), '¥428,559', '鐵路來回總額 ¥428,559');
  eq((await page.textContent('#totalHkd')).trim(), 'HK$21,342', '鐵路來回總額 HKD（0.0498）');
  ok((await page.textContent('#passAdvice')).includes('¥28,800'), '全山通票比較：目前便宜 ¥28,800');
  ok((await page.textContent('#dayList')).includes('¥7,500 已購'), '每日選單標示栂池已購價');
  const resText = await page.textContent('#resultRows');
  ok(resText.includes('¥60,000') && resText.includes('¥107,800') && resText.includes('HK$5,368') && resText.includes('¥66,960') && resText.includes('¥94,000'), '四項小計正確');
  ok(resText.includes('接駁巴士 ¥0'), '接駁巴士 ¥0');
  ok(resText.includes('HK$4,970') && resText.includes('HK$2,485 × 2 人'), '機票 HK$2,485 × 2 = HK$4,970');
  ok(resText.includes('每人平均 ¥214,280'), '每人平均');
  ok(resText.includes('每人 ¥30,000'), '雪票每人 ¥7,500 × 4 = 已購 ¥60,000 ÷ 2');
  const withFlight = await total();
  await page.uncheck('#bFlight');
  eq(await total(), yen(60000 + 107800 + 66960 + 94000), '取消機票後總額');
  ok(!(await page.textContent('#resultRows')).includes('機票'), '取消後不顯示機票行');
  await page.check('#bFlight');
  eq(await total(), withFlight, '重新勾選機票');
  ok(resText.includes('往返 ¥13,990 × 2 程'), '交通按成田鐵路 ¥13,990／程');
  eq(await page.locator('#legList li').count(), 3, '交通分段 3 段');
  const legTxt = await page.textContent('#legList');
  ok(legTxt.includes('¥2,250') && legTxt.includes('¥8,240') && legTxt.includes('¥3,500'), '分段價錢 2,250 / 8,240 / 3,500');
  eq(await page.locator('#legList a').count(), 3, '分段均有來源連結');
  await page.selectOption('#bRoute', 'kkday-bus-rail');
  ok((await page.textContent('#resultRows')).includes('往返 ¥26,660 × 2 人 = ¥53,320'), 'KKday 去程＋鐵路回程 ¥26,660／人');
  eq(await page.locator('#legList li').count(), 4, 'KKday 方案分段 4 段');
  ok((await page.textContent('#bRoute')).includes('¥26,660／來回'), '選項顯示來回價');
  ok(resText.includes('的士 ¥5,500 × 2 程 × 1 車 = ¥11,000'), '的士計入交通');
  const toN = x => +x.replace(/[^\d]/g, '');
  await page.selectOption('#bRoute', 'narita-rail');
  const tx0 = toN(await total());
  await page.fill('#bTaxi', '0');
  eq(tx0 - toN(await total()), 11000, '的士填 0 → 總額減 ¥11,000');
  await page.fill('#bTaxi', '5500');
  await page.fill('#bPeople', '5');
  ok((await page.textContent('#resultRows')).includes('× 2 程 × 2 車 = ¥22,000'), '5 人需 2 車');
  await page.fill('#bPeople', '2');
  await page.selectOption('#bBase', 'happo-one');
  ok(!(await page.textContent('#resultRows')).includes('的士'), '不住栂池時不計的士');
  await page.selectOption('#bBase', 'tsugaike');
  eq(toN(await total()), tx0, '還原後總額不變');
  await page.selectOption('#bRoute', 'kkday-bus-rail');
  ok((await page.textContent('#resultRows')).includes('× 1 程 × 1 車 = ¥5,500'), 'KKday 直達栂池：只計回程的士');
  await page.selectOption('#bRoute', 'narita-nex-rail');
  ok((await page.textContent('#resultRows')).includes('往返 ¥15,090 × 2 程'), "N'EX 方案 ¥3,140 + ¥8,450 + ¥3,500 = ¥15,090");
  await page.selectOption('#bRoute', 'airport');
  ok((await page.textContent('#resultRows')).includes('往返 ¥11,000 × 2 程'), '切換機場接駁');
  await page.selectOption('#bRoute', 'narita-rail');

  await page.fill('#bPeople', '3'); await page.dispatchEvent('#bPeople', 'input');
  eq(await page.inputValue('#bRooms'), '2', '3 人自動 2 房');
  eq(await page.inputValue('#bRentPeople'), '3', '租借人數跟隨');
  // ticket 7500*4*3; lodging 21560*2*5; transport 13990*2*3（接駁 0）; rental (46000+1000)*3
  eq(await total(), yen(90000 + 215600 + 83940 + 11000 + 141000 + 3 * 2485 / 0.0498), '3 人總額（含機票）');

  await page.click('[data-fill="valley"]');
  eq(await total(), yen(133200 + 215600 + 83940 + 11000 + 141000 + 3 * 2485 / 0.0498), '全山通票總額（接駁免費）');
  ok((await page.textContent('#passAdvice')).includes('已全部使用全山通票'), '全山通票提示');

  await page.fill('#bDays', '3'); await page.dispatchEvent('#bDays', 'input');
  eq(await page.locator('#dayList select').count(), 3, '日數 3 → 3 個選單');
  await page.fill('#bDays', '7'); await page.dispatchEvent('#bDays', 'input');
  eq(await page.locator('#dayList select').count(), 7, '日數 7 → 7 個選單');
  eq(await page.inputValue('#dayList select[data-day="6"]'), 'valley', '新增日子沿用最後選擇');

  await page.selectOption('#dayList select[data-day="0"]', 'kashimayari');
  ok((await page.textContent('#resultRows')).includes('每人 ' + yen(11100 * 6 + 6200)), '單日改雪場後雪票重算');

  await page.click('[data-fill="happo-one"]');
  eq(await page.inputValue('#bBase'), 'happo-one', '快速設定同步住宿區');
  eq(await page.inputValue('#bRoomPrice'), '36000', '八方房價中位數 36,000');

  // rental toggles
  await page.uncheck('#rBoard'); await page.uncheck('#rWear'); await page.uncheck('#rHelmet');
  ok((await page.textContent('#resultRows')).includes('不租借'), '全部不租 → 不租借');
  const noRent = await total();
  await page.check('#rHelmet');
  // 7 days * 2000 + 1000 cover per person *3 = 45000
  const withHelmet = await total();
  const toNum = s => +s.replace(/[^\d]/g, '');
  eq(toNum(withHelmet) - toNum(noRent), (2000 * 7 + 1000) * 3, '只租頭盔增加額正確（含保障）');
  await page.uncheck('#rCover');
  eq(toNum(await total()) - toNum(noRent), 2000 * 7 * 3, '取消保障');

  // invalid inputs
  await page.fill('#bPeople', ''); await page.dispatchEvent('#bPeople', 'input');
  ok(!/NaN|undefined|Infinity/.test(await page.textContent('#budgetResult')), '人數留空不出 NaN');
  await page.fill('#bPeople', '-5'); await page.dispatchEvent('#bPeople', 'change');
  eq(await page.inputValue('#bPeople'), '2', '負數人數修正為最少 2 人');
  await page.fill('#bPeople', '1'); await page.dispatchEvent('#bPeople', 'change');
  eq(await page.inputValue('#bPeople'), '2', '1 人修正為最少 2 人');
  await page.fill('#bDays', '99'); await page.dispatchEvent('#bDays', 'change');
  eq(await page.locator('#dayList select').count(), 14, '日數上限 14');
  await page.fill('#bRate', '0'); await page.dispatchEvent('#bRate', 'input');
  ok((await page.textContent('#passAdvice')).includes('匯率輸入無效'), '匯率 0 顯示警告');
  ok(!/NaN|undefined|Infinity/.test(await page.textContent('#budgetResult')), '匯率 0 不出 NaN');
  await page.fill('#bRate', '0.05'); await page.dispatchEvent('#bRate', 'input');
  await page.fill('#bRoomPrice', 'abc').catch(() => {});
  ok(!/NaN/.test(await page.textContent('#budgetResult')), '房價非數字不出 NaN');
  await page.fill('#bNights', '0'); await page.dispatchEvent('#bNights', 'input');
  ok((await page.textContent('#resultRows')).includes('× 0 晚'), '0 晚住宿');
  ok((await page.textContent('#rateHint')).includes('未能取得即時匯率'), '匯率 API 失敗時提示後備匯率');

  // ---------- 5. Flip cards ----------
  console.log('\n[5] 翻轉卡');
  const card = page.locator('.flip').first();
  await card.locator('[data-flip="open"]').click();
  ok(await card.evaluate(el => el.classList.contains('is-flipped')), '翻到背面');
  ok(await card.locator('.face.front').evaluate(el => el.inert), '正面 inert');
  ok(!(await card.locator('.face.back').evaluate(el => el.inert)), '背面可操作');
  await page.waitForTimeout(800);
  await card.screenshot({ path: path.join(SHOTS, 'card-back.png') });
  ok(await card.locator('.face.back a[href*="google.com/maps"]').isVisible(), '背面 Google Maps 連結可見');
  await card.locator('[data-flip="close"]').click();
  ok(!(await card.evaluate(el => el.classList.contains('is-flipped'))), '翻回正面');
  // back face fully within card height (no clipping)
  // 未翻轉：卡片只按正面高度；翻轉後撐到背面高度，背面不被裁切；翻回後收回
  for (const r of data.resorts) {
    const c = page.locator('#card-' + r.id);
    const h0 = await c.evaluate(el => ({ card: el.querySelector('.flip-inner').getBoundingClientRect().height, front: el.querySelector('.face.front').scrollHeight }));
    ok(Math.abs(h0.card - h0.front) <= 2 || h0.card > h0.front, `${r.name}：未翻轉時不預留背面高度`);
    await c.locator('[data-flip="open"]').click();
    await page.waitForTimeout(80);
    const h1 = await c.evaluate(el => ({ inner: el.querySelector('.flip-inner').clientHeight, back: el.querySelector('.face.back').scrollHeight }));
    ok(h1.back <= h1.inner + 1, `${r.name}：翻轉後背面完整顯示不被裁切`);
    await c.locator('[data-flip="close"]').click();
    await page.waitForTimeout(850);
    ok(!(await c.evaluate(el => el.classList.contains('show-back'))), `${r.name}：翻回動畫完成後收回背面高度`);
  }

  // ---------- 5b. Checked prices on card back ----------
  console.log('\n[5b] 卡背「已核實價格」');
  for (const r of data.resorts) {
    const cardEl = page.locator('#card-' + r.id);
    const items = cardEl.locator('.face.back .checked-list li');
    eq(await items.count(), (r.checkedPrices || []).length, `${r.name} 已核實項目數`);
    for (let k = 0; k < (r.checkedPrices || []).length; k++) {
      const it = r.checkedPrices[k];
      const li = items.nth(k);
      const txt = await li.textContent();
      ok(txt.includes(it.item), `${r.name}：${it.item}`);
      const priceTxt = it.currency === 'HKD' ? 'HK$' + (Number.isInteger(it.price) ? it.price.toLocaleString('en-US') : it.price.toLocaleString('en-US', { minimumFractionDigits: 2 })) : yen(it.price);
      ok(txt.includes(priceTxt), `  價格 ${priceTxt}`);
      const conv = it.currency === 'HKD' ? yen(it.price / data.meta.exchangeRate.rate) : 'HK$' + Math.round(it.price * data.meta.exchangeRate.rate).toLocaleString('en-US');
      ok(txt.includes(conv), `  換算 ${conv}`);
      if (it.url) eq(await li.locator('a').getAttribute('href'), it.url, '  來源連結');
      else ok(txt.includes('無連結'), '  無連結標示');
      if (it.purchaseBy) ok(txt.includes(it.purchaseBy), '  截止日期');
    }
  }
  ok((await page.locator('#card-tsugaike .face.front .pill').first().textContent()).includes('已購 1 日券＋餐券 ¥7,500'), '栂池卡正面顯示已購 ¥7,500');
  {
    const p4 = await ctx.newPage();
    await p4.goto(BASE); await p4.waitForSelector('#resultRows .res-row');
    await p4.fill('#bPeople', '4'); await p4.dispatchEvent('#bPeople', 'input');
    const lodgingRow = await p4.locator('#resultRows .res-row').nth(1).textContent();
    ok(lodgingRow.includes('2 房 × 5 晚') && lodgingRow.includes('¥215,600') && lodgingRow.includes('HK$10,737'),
       '4 人住宿 2 房 × 5 晚 × ¥21,560 = ¥215,600');
    await p4.close();
  }
  const tsBack = page.locator('#card-tsugaike .face.back');
  ok((await tsBack.locator('.info-box').first().textContent()).includes('8 張 ¥60,000'), '栂池卡背雪票註明已購 8 張 ¥60,000');
  ok((await tsBack.textContent()).includes('24/02/2027 23:59 前免費取消'), '栂池卡背註明酒店免費取消期限');
  ok((await tsBack.textContent()).includes('2022-23'), '栂池租借標示 2022-23 舊價目表');
  ok((await tsBack.textContent()).includes('hareruya tsugaike') && (await tsBack.textContent()).includes('¥107,800') && (await tsBack.textContent()).includes('已預訂'), '栂池卡背顯示已預訂酒店 ¥107,800');
  ok(!(await tsBack.textContent()).includes('Airbnb'), '栂池卡背已移除 Airbnb');
  ok((await page.textContent('#budget')).includes('至少 2 人'), '預算註明至少 2 人');
  ok((await page.locator('#card-iwatake .face.back').textContent()).includes('可能已含裝備租借'), '岩岳 KKday 標示可能含租借');
  ok((await page.locator('#card-goryu-47 .face.back .info-box').first().textContent()).includes('已核實'), '五竜雪票標示已核實');
  await page.locator('#card-tsugaike [data-flip="open"]').click();
  await page.waitForTimeout(800);
  await page.locator('#card-tsugaike').screenshot({ path: path.join(SHOTS, 'tsugaike-back.png') });
  const tsClip = await page.$eval('#card-tsugaike', c => c.querySelector('.face.back').scrollHeight <= c.querySelector('.flip-inner').clientHeight + 1);
  ok(tsClip, '栂池卡背內容完整不被裁切');
  await page.locator('#card-tsugaike [data-flip="close"]').click();

  // ---------- 6. Lightbox ----------
  console.log('\n[6] 燈箱放大');
  await page.locator('#card-tsugaike .thumb-btn').click();
  await page.waitForFunction(() => window.__lb.state().natW > 0, null, { timeout: 8000 });
  let st = await page.evaluate(() => window.__lb.state());
  eq(st.natW, data.resorts[3].trailMap.width, '燈箱載入全清版（原解像度）');
  eq(st.idx, 3, '打開對應雪場（栂池）');
  ok((await page.textContent('#lbCaption')).includes('栂池'), '標題 = 栂池');
  const src = await page.getAttribute('#lbImg', 'src');
  ok(src.endsWith('tsugaike.webp') && !src.includes('thumb'), '燈箱用 full 圖而非 thumb');
  await page.click('#lbZoomIn');
  const s1 = (await page.evaluate(() => window.__lb.state())).scale;
  ok(s1 > st.scale, '＋ 按鈕放大');
  const stage = await page.locator('#lbStage').boundingBox();
  await page.mouse.move(stage.x + stage.width / 2, stage.y + stage.height / 2);
  await page.mouse.wheel(0, -600);
  const s2 = (await page.evaluate(() => window.__lb.state())).scale;
  ok(s2 > s1, '滾輪放大');
  for (let k = 0; k < 20; k++) await page.mouse.wheel(0, -800);
  eq((await page.evaluate(() => window.__lb.state())).scale, 4, '放大上限 400%');
  const before = await page.evaluate(() => window.__lb.state());
  await page.mouse.down(); await page.mouse.move(stage.x + stage.width / 2 - 200, stage.y + stage.height / 2 - 100, { steps: 5 }); await page.mouse.up();
  const after = await page.evaluate(() => window.__lb.state());
  ok(after.tx < before.tx && after.ty < before.ty, '拖曳平移');
  // drag far beyond bounds → clamped
  await page.mouse.down(); await page.mouse.move(stage.x + 5000, stage.y + 5000, { steps: 3 }); await page.mouse.up();
  const cl = await page.evaluate(() => window.__lb.state());
  ok(cl.tx <= 0 && cl.ty <= 0, '拖曳不超出邊界');
  await page.screenshot({ path: path.join(SHOTS, 'lightbox-zoom.png') });
  await page.click('#lbReset');
  st = await page.evaluate(() => window.__lb.state());
  ok(Math.abs(st.scale - st.minScale) < 1e-9, '重設回適合大小');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => window.__lb.state().natW > 0);
  eq((await page.evaluate(() => window.__lb.state())).idx, 4, '→ 下一張');
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => window.__lb.state().natW > 0);
  eq((await page.evaluate(() => window.__lb.state())).idx, 0, '最後一張 → 回到第一張');
  await page.keyboard.press('Escape');
  ok(!(await page.locator('#lightbox').evaluate(el => el.classList.contains('open'))), 'Esc 關閉');
  eq(await page.evaluate(() => document.body.style.overflow), '', '關閉後恢復頁面捲動');

  // ---------- 7. Carousel ----------
  console.log('\n[7] 地圖輪播');
  await page.locator('#carousel').scrollIntoViewIfNeeded();
  ok((await page.textContent('#carCaption')).startsWith(data.resorts[0].name), '輪播第 1 張');
  await page.click('#carNext');
  ok((await page.textContent('#carCaption')).startsWith(data.resorts[1].name), '下一張');
  await page.click('#carPrev'); await page.click('#carPrev');
  ok((await page.textContent('#carCaption')).startsWith(data.resorts[4].name), '第 1 張按上一張 → 最後一張');
  eq((await page.textContent('#carCounter')).trim(), '5 / 5', '計數器');
  await page.waitForTimeout(500);
  await page.locator('#carousel .carousel-slide').nth(4).click();
  await page.waitForFunction(() => window.__lb.state().natW > 0);
  eq((await page.evaluate(() => window.__lb.state())).idx, 4, '點擊輪播開啟對應燈箱');
  await page.keyboard.press('Escape');

  // ---------- 8. Location map ----------
  console.log('\n[8] 雪場位置地圖');
  const locNames = await page.$$eval('.loc-body strong', n => n.map(x => x.textContent));
  const north = [...data.resorts].sort((a, b) => b.location.lat - a.location.lat).map(r => r.name);
  eq(JSON.stringify(locNames), JSON.stringify(north), '清單由北至南');
  eq(locNames[0], '栂池高原', '最北 = 栂池');
  eq(locNames[4], '鹿島槍', '最南 = 鹿島槍');
  const gmLinks = await page.$$eval('.loc-actions a', a => a.map(x => ({ href: x.href, t: x.target, rel: x.rel })));
  ok(gmLinks.every(l => l.href.startsWith('https://www.google.com/maps/search/?api=1&query=') && l.t === '_blank' && l.rel.includes('noopener')), 'Google Maps 連結格式正確、新分頁、noopener');
  const expectQ = [...data.resorts].sort((a, b) => b.location.lat - a.location.lat).map(r => r.location.googleMapsUrl);
  eq(JSON.stringify(gmLinks.map(l => l.href)), JSON.stringify(expectQ), 'Google Maps 連結與 JSON 一致');
  await page.locator('#resortMap .leaflet-marker-icon').nth(2).click();
  await page.waitForSelector('.leaflet-popup-content');
  const pop = await page.textContent('.leaflet-popup-content');
  ok(pop.includes('3.') && pop.includes('在 Google Maps 開啟'), '點擊標記出現 popup + Google Maps 按鈕');
  const popHref = await page.getAttribute('.leaflet-popup-content a', 'href');
  eq(popHref, expectQ[2], 'popup 連結對應第 3 個雪場');
  await page.locator('[data-focus-marker="kashimayari"]').click();
  await page.waitForTimeout(600);
  ok((await page.textContent('.leaflet-popup-content')).includes('鹿島槍'), '「地圖」按鈕打開對應 popup');
  // new tab opens google maps
  const [popupPage] = await Promise.all([ctx.waitForEvent('page'), page.locator('.leaflet-popup-content a').click()]);
  ok(!!popupPage, '點擊 popup 按鈕開新分頁（測試環境封鎖 Google，只驗證新分頁 + href）');
  await popupPage.close();

  // ---------- 9. Links & assets ----------
  console.log('\n[9] 連結與資源');
  const ext = await page.$$eval('a[href^="http"]', as => as.map(a => ({ h: a.href, t: a.target, r: a.rel })));
  ok(ext.every(a => a.t === '_blank' && a.r.includes('noopener')), `全部 ${ext.length} 個外部連結新分頁 + noopener`);
  ok(!(await page.$$eval('a', as => as.some(a => a.getAttribute('href') === '#' && !a.closest('.leaflet-control-zoom')))), '沒有無效 # 連結（Leaflet 縮放按鈕除外）');
  const inner = await page.$$eval('a[href^="#"]', as => as.filter(a => !a.closest('.leaflet-container')).map(a => a.getAttribute('href')));
  for (const h of new Set(inner)) ok(await page.locator(h).count() === 1, `錨點 ${h} 有目標`);
  for (const r of data.resorts) for (const f of [r.trailMap.thumb, r.trailMap.full]) {
    const res = await page.request.get(BASE + f); eq(res.status(), 200, `資源 ${f}`);
  }
  eq(page.failed404.length, 0, '無本地 404：' + page.failed404.join(', '));
  eq(page.errors.length, 0, 'JS 無錯誤：' + page.errors.join(' | '));
  await page.evaluate(() => document.getElementById('bPeople').scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(400);
  ok(!(await page.locator('#budgetSticky').isVisible()), '桌面版不顯示底部總額列');
  await page.screenshot({ path: path.join(SHOTS, 'desktop-light.png'), fullPage: true });

  // ---------- 10. Theme persistence ----------
  console.log('\n[10] 深色模式');
  const t0 = await page.getAttribute('html', 'data-theme');
  await page.click('#themeToggle');
  const t1 = await page.getAttribute('html', 'data-theme');
  ok(t0 !== t1, '切換主題');
  await page.reload(); await page.waitForSelector('#compareTable tbody tr', { state: 'attached' });
  eq(await page.getAttribute('html', 'data-theme'), t1, '重新整理後記住主題');
  await page.screenshot({ path: path.join(SHOTS, 'desktop-dark.png'), fullPage: true });
  await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  await page.evaluate(() => document.getElementById('liftTypeTable').scrollIntoView());
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(SHOTS, 'lifts-dark.png') });
  eq(page.errors.length, 0, '深色模式重載無 JS 錯誤');
  await ctx.close();

  // ---------- 11. Mobile ----------
  console.log('\n[11] 手機版 375px');
  ({ ctx, page } = await newPage({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }));
  await page.goto(BASE); await page.waitForSelector('#compareTable tbody tr', { state: 'attached' }); await page.waitForTimeout(600);
  const ov = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, iw: window.innerWidth }));
  ok(ov.sw <= 375 && ov.cw === 375 && ov.iw === 375, `無水平捲動（scroll ${ov.sw} / client ${ov.cw} / inner ${ov.iw} 皆 = 375）`);
  ok(!(await page.locator('#siteNav').isVisible()), '導覽預設收起');
  await page.click('#navToggle');
  ok(await page.locator('#siteNav').isVisible(), '漢堡選單展開');
  eq(await page.getAttribute('#navToggle', 'aria-expanded'), 'true', 'aria-expanded=true');
  await page.click('#siteNav a[href="#budget"]');
  await page.waitForTimeout(900);
  ok(!(await page.locator('#siteNav').isVisible()), '點選後自動收起');
  const tw = await page.$eval('.table-wrap', el => ({ sw: el.scrollWidth, cw: el.clientWidth }));
  ok(tw.sw > tw.cw, '比較表可在容器內橫向捲動');
  // wide elements overflow check
  const wide = await page.evaluate(() => [...document.querySelectorAll('body *')].filter(el => {
    if (el.closest('.table-wrap,.carousel-track,.leaflet-container,.lightbox,.skip-link')) return false;
    const r = el.getBoundingClientRect(); return r.width > 0 && (r.right > 376 || r.left < -1);
  }).map(el => el.tagName + '.' + el.className).slice(0, 5));
  eq(wide.length, 0, '沒有元素超出畫面：' + wide.join(', '));
  // tap target sizes for main buttons
  const small = await page.$$eval('.btn,.flip-btn,.icon-btn', bs => bs.filter(b => b.offsetParent && b.getBoundingClientRect().height < 32).length);
  eq(small, 0, '按鈕高度 ≥ 32px');
  // swipe carousel（位於其他雪場，先展開）
  await page.click('#others > summary');
  await page.waitForTimeout(300);
  const ov2 = await page.evaluate(() => document.documentElement.scrollWidth);
  ok(ov2 <= 375, `展開其他雪場後仍無水平捲動（${ov2}）`);
  await page.locator('#carousel').scrollIntoViewIfNeeded();
  const box = await page.locator('#carouselTrack').boundingBox();
  const cdp = await ctx.newCDPSession(page);
  const touch = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await touch('touchStart', box.x + box.width * 0.8, box.y + box.height / 2);
  await touch('touchMove', box.x + box.width * 0.5, box.y + box.height / 2);
  await touch('touchMove', box.x + box.width * 0.2, box.y + box.height / 2);
  await touch('touchEnd');
  await page.waitForTimeout(500);
  ok((await page.textContent('#carCaption')).startsWith(data.resorts[1].name), '手機左滑切換輪播');
  // 交通參考圖輪播：手機觸控左右拉動
  await page.locator('#routeCarousel').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const rb = await page.locator('#routeCarousel').boundingBox();
  const rcT0 = await page.textContent('#rcTitle');
  await touch('touchStart', rb.x + rb.width * 0.8, rb.y + rb.height * 0.4);
  await touch('touchMove', rb.x + rb.width * 0.5, rb.y + rb.height * 0.4);
  await touch('touchMove', rb.x + rb.width * 0.2, rb.y + rb.height * 0.4);
  await touch('touchEnd');
  await page.waitForTimeout(500);
  const rcT1 = await page.textContent('#rcTitle');
  ok(rcT1 !== rcT0 && rcT1 === data.meta.routePlan.diagrams[1].title, '手機左拉切換交通參考圖');
  eq(await page.locator('#lightbox.open').count(), 0, '手機拉動不會打開放大檢視');
  ok((await page.textContent('#rcRemark')).includes('④'), '手機版備註跟隨切換');
  // 手機版時刻表並列（文字三欄）
  {
    const pb = data.meta.routePlan, vp0 = page.viewportSize();
    for (const w of [320, 360, 390]) {
      await page.setViewportSize({ width: w, height: 844 });
      for (const [i, b] of [pb.board, pb.boardReturn].entries()) {
        await page.locator(`[data-tt-tab="${i}"]`).click();
        const pn = page.locator(`#ttBoard [data-pane="${i}"]`);
        const n = b.columns.reduce((s, c) => s + (c.shots || [c]).reduce((x, y) => x + y.marks.length, 0) + (c.miniExtra || []).length, 0);
        eq(await pn.locator('.tt-run:visible').count(), n, `${w}px 時刻表並列${i ? '回程' : '去程'}：${n} 個班次`);
        const m = await pn.evaluate(el => { const r = [...el.querySelectorAll('.tt-mcol')].map(x => x.getBoundingClientRect()), bx = el.getBoundingClientRect();
          return { same: Math.max(...r.map(x => x.top)) - Math.min(...r.map(x => x.top)) < 2, n: r.length, cut: [...el.querySelectorAll('.tt-run b,.tt-run span')].filter(x => x.scrollWidth > x.clientWidth).length,
            out: [...el.querySelectorAll('button')].filter(x => x.offsetWidth && x.getBoundingClientRect().right > bx.right + 1).length }; });
        ok(m.same && m.n === 3, `${w}px 三欄並列`); eq(m.cut, 0, `${w}px 班次文字沒有被切`); eq(m.out, 0, `${w}px 按鈕沒有超出卡片`);
        await pn.locator('[data-tt]').first().click();
        const sum = await pn.locator('tr.is-on td').evaluateAll(t => t.filter(x => x.offsetWidth && x.getBoundingClientRect().right <= innerWidth).length);
        eq(sum, 6, `${w}px 選方案後顯示 6 項摘要`);
        await pn.locator('[data-tt]').first().click();
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
    // 手機班次時間須與時刻表／方案一致
    const tb = data.meta.arrivalTracker.tables, has = (t, m) => tb[t].some(x => x.dep === m.t[0] && x.arr === m.t[1]);
    for (const m of pb.board.columns[0].marks) ok(has(m.cell[0] > 100 ? 'skylinerT2' : 'skyliner', m), `手機 Skyliner ${m.t.join('→')} 與時刻表一致`);
    for (const m of pb.board.columns[1].marks) ok(has('shinkansen', m), `手機新幹線 ${m.t.join('→')} 與時刻表一致`);
    for (const m of pb.board.columns[2].marks) ok(has('alpico', m), `手機巴士 ${m.t.join('→')} 與時刻表一致`);
    for (const pl of pb.boardReturn.plans) for (const [k, ci] of [['bus', 0], ['shin', 1], ['sky', 2]]) {
      const c = pb.boardReturn.columns[ci], all = (c.shots || [c]).flatMap(s => s.marks);
      ok(all.some(m => m.plan.includes(pl.id) && m.t.join(' → ') === pl[k]), `手機回程${pl.name} ${pl[k]} 一致`);
    }
    await page.locator('.route-tabs [data-leg="ret"]').click();
    ok(await page.locator('#ttBoard [data-pane="1"]').isVisible(), '切換回程行程時，時刻表跟着切換');
    await page.locator('#ttBoard [data-pane="1"] [data-tt-open="1"]').click();
    ok((await page.locator('#lightbox').evaluate(e => e.classList.contains('open'))), '手機可開啟完整時刻表');
    await page.keyboard.press('Escape');
    await page.locator('.route-tabs [data-leg="out"]').click();
    ok(await page.locator('#ttBoard [data-pane="0"]').isVisible(), '切回去程');
    await page.setViewportSize(vp0);
  }
  const rcW = await page.evaluate(() => document.querySelector('#routeCarousel').getBoundingClientRect().right);
  ok(rcW <= 375, `手機版交通輪播不超出畫面（${rcW}）`);
  // 到達日追蹤分頁：手機版
  await page.locator('#arrTabTrack').scrollIntoViewIfNeeded();
  await page.tap('#arrTabTrack');
  await page.tap('#trk [data-demo]');
  const trkOv = await page.evaluate(() => document.documentElement.scrollWidth);
  ok(trkOv <= 375, `手機版追蹤分頁無水平捲動（${trkOv}）`);
  const trkSmall = await page.$$eval('#trk button, #trk .lock', bs => bs.filter(b => b.offsetParent && b.getBoundingClientRect().height < 32).map(b => b.textContent.trim()));
  eq(trkSmall.length, 0, '追蹤分頁按鈕高度 ≥ 32px：' + trkSmall.join('、'));
  await page.tap('#trk [data-plus="meal"]');
  eq(await page.inputValue('#trk [data-actual="meal"]'), '18:05', '手機版 +10 分');
  await page.tap('#arrTabPlans');
  // pinch zoom in lightbox
  await page.locator('.flip').first().locator('.thumb-btn').scrollIntoViewIfNeeded();
  await page.locator('.flip').first().locator('.thumb-btn').click();
  await page.waitForFunction(() => window.__lb.state().natW > 0);
  const s0 = (await page.evaluate(() => window.__lb.state())).scale;
  const sb = await page.locator('#lbStage').boundingBox();
  const cx = sb.x + sb.width / 2, cy = sb.y + sb.height / 2;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: cx - 20, y: cy, id: 1 }, { x: cx + 20, y: cy, id: 2 }] });
  for (let d = 30; d <= 120; d += 15) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: cx - d, y: cy, id: 1 }, { x: cx + d, y: cy, id: 2 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const sPinch = (await page.evaluate(() => window.__lb.state())).scale;
  ok(sPinch > s0 * 2, `雙指放大（${s0.toFixed(3)} → ${sPinch.toFixed(3)}）`);
  eq(await page.evaluate(() => visualViewport.scale), 1, '雙指縮放只放大地圖，瀏覽器頁面不跟著縮放');
  const closeBox = await page.locator('#lbClose').boundingBox();
  ok(closeBox && closeBox.x + closeBox.width <= 375 && closeBox.x >= 0, '關閉按鈕完整在畫面內');
  await page.screenshot({ path: path.join(SHOTS, 'mobile-lightbox.png') });
  await page.click('#lbClose');
  // 底部總額列
  await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  ok(!(await page.isVisible('#bPeople')) && await page.isVisible('#totalJpy'), '手機先顯示預算結果，設定摺疊');
  ok(await page.evaluate(() => document.querySelector('#budgetResult').getBoundingClientRect().top < document.querySelector('#budgetSettings').getBoundingClientRect().top), '手機結果在設定上方');
  await page.click('#budgetSettings > summary');
  ok(await page.isVisible('#route [data-leg="out"].route-card') && !(await page.isVisible('#route [data-leg="ret"].route-card')), '手機交通預設只顯示去程');
  await page.click('#route .route-tabs [data-leg="ret"]');
  ok(!(await page.isVisible('#route [data-leg="out"].route-card')) && await page.isVisible('#route [data-leg="ret"].route-card'), '切換到回程');
  await page.evaluate(() => document.getElementById('bTaxi').scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(400);
  ok(await page.locator('#budgetSticky').isVisible(), '手機填表時顯示底部總額列');
  eq((await page.textContent('#stickyJpy')).trim(), (await page.textContent('#totalJpy')).trim(), '底部總額 = 結果總額');
  await page.fill('#bPeople', '4'); await page.dispatchEvent('#bPeople', 'input');
  eq((await page.textContent('#stickyJpy')).trim(), (await page.textContent('#totalJpy')).trim(), '修改人數後底部總額同步');
  await page.evaluate(() => document.getElementById('budgetResult').scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(400);
  ok(!(await page.locator('#budgetSticky').isVisible()), '看到結果卡時隱藏底部總額列');
  await page.evaluate(() => document.getElementById('overview').scrollIntoView());
  await page.waitForTimeout(400);
  ok(!(await page.locator('#budgetSticky').isVisible()), '離開預算版塊時隱藏');
  await page.locator('.flip').first().locator('.thumb-btn').click();
  await page.waitForFunction(() => window.__lb.state().natW > 0);
  await page.click('#lbClose');
  await page.screenshot({ path: path.join(SHOTS, 'mobile-full.png'), fullPage: true });
  eq(page.errors.length, 0, '手機版無 JS 錯誤：' + page.errors.join(' | '));
  await ctx.close();

  // ---------- 11b. Desktop widths (ZhangJiaJie 85vw) ----------
  console.log('\n[11b] 電腦版闊度與雪場卡欄數');
  for (const [vw, cols] of [[1024, 2], [1200, 2], [1280, 3], [1366, 3], [1920, 3], [2560, 3]]) {
    ({ ctx, page } = await newPage({ viewport: { width: vw, height: 900 } }));
    await page.goto(BASE); await page.waitForSelector('.flip');
    await page.evaluate(() => { document.getElementById('others').open = true; });
    await page.waitForTimeout(150);
    const m = await page.evaluate(() => {
      const c = document.querySelector('#overview .container').getBoundingClientRect().width;
      const tops = [...document.querySelectorAll('#resorts .flip')].map(f => Math.round(f.getBoundingClientRect().top));
      return { c, firstRow: tops.filter(t => t === tops[0]).length, sw: document.documentElement.scrollWidth };
    });
    const expectW = Math.min(vw * 0.85, vw - 48);
    ok(Math.abs(m.c - expectW) < 1, `${vw}px：內容闊 ${Math.round(m.c)}px（預期 ${Math.round(expectW)}px）`);
    eq(m.firstRow, cols, `${vw}px：雪場卡每行 ${cols} 張`);
    ok(m.sw <= vw, `${vw}px：無水平捲動`);
    const ts = page.locator('#card-tsugaike');
    const before = await ts.evaluate(el => el.getBoundingClientRect().height);
    await ts.locator('[data-flip="open"]').click(); await page.waitForTimeout(80);
    const clipOk = await ts.evaluate(el => el.querySelector('.face.back').scrollHeight <= el.querySelector('.flip-inner').clientHeight + 1);
    ok(clipOk, `${vw}px：栂池卡背（最長）翻轉後不被裁切`);
    const frontH = await ts.evaluate(el => el.querySelector('.face.front').scrollHeight);
    ok(before <= Math.max(frontH, await page.$$eval('.flip', cs => Math.max(...cs.map(c => c.querySelector('.face.front').scrollHeight)))) + 3, `${vw}px：未翻轉時卡片高度不超過該行正面最高者`);
    await ts.locator('[data-flip="close"]').click(); await page.waitForTimeout(800);
    const maxTitleLines = await page.$$eval('.face.front .face-head h3', hs => Math.max(...hs.map(h => Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight)))));
    ok(maxTitleLines <= 2, `${vw}px：雪場卡標題最多 2 行（實際 ${maxTitleLines}）`);
    if (vw === 1920 || vw === 1280) {
      await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
      await page.evaluate(() => document.getElementById('resorts').scrollIntoView());
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(SHOTS, `width-${vw}-resorts.png`) });
      await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(SHOTS, `width-${vw}-hero.png`) });
    }
    eq(page.errors.length, 0, `${vw}px：JS 無錯誤`);
    await ctx.close();
  }

  // ---------- 12. Leaflet fallback ----------
  console.log('\n[12] Leaflet 載入失敗後備');
  ({ ctx, page } = await newPage());
  await page.route('**/leaflet.js', r => r.abort());
  await page.goto(BASE); await page.waitForSelector('#compareTable tbody tr', { state: 'attached' });
  eq(await page.locator('.map-fallback a').count(), 5, 'SVG 後備圖 5 個可點擊標記');
  const fbHrefs = await page.$$eval('.map-fallback a', a => a.map(x => x.getAttribute('href')));
  ok(fbHrefs.every(h => h.startsWith('https://www.google.com/maps/')), '後備標記連 Google Maps');
  eq(page.errors.length, 0, '後備模式無 JS 錯誤：' + page.errors.join(' | '));
  await page.evaluate(() => { document.getElementById('others').open = true; });
  await page.locator('#location').screenshot({ path: path.join(SHOTS, 'fallback-map.png') });
  await ctx.close();

  // ---------- 13. Live exchange rate path ----------
  console.log('\n[13] 即時匯率成功路徑');
  ({ ctx, page } = await newPage());
  await page.route('https://open.er-api.com/**', r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ result: 'success', time_last_update_utc: 'Mon, 28 Sep 2026 00:00:01 +0000', rates: { HKD: 0.0531 } }) }));
  await page.goto(BASE); await page.waitForSelector('#compareTable tbody tr', { state: 'attached' });
  await page.waitForFunction(() => document.getElementById('rateHint').textContent.includes('即時匯率'));
  eq(await page.inputValue('#bRate'), '0.0531', '即時匯率填入');
  // 已付固定 0.0498、未付即時 0.0531
  const paidH = 60000 * 0.0498 + 4970;
  const H = v => 'HK$' + Math.round(v).toLocaleString('en-US');
  eq((await page.textContent('#totalHkd')).trim(), H(paidH + (107800 + 46000 + 56650 + 94000) * 0.0531), '總額港幣：已付固定、未付即時');
  eq((await page.textContent('#totalJpy')).trim(), '¥464,249', '日圓總額不受即時匯率影響');
  eq((await page.locator('.stat-card').nth(2).locator('strong').textContent()).trim(), '≈ ' + H(paidH + 107800 * 0.0531), '首屏合共同步');
  ok((await page.textContent('#booked')).includes(H(107800 * 0.0531)) && (await page.textContent('#resultRows')).includes(H(107800 * 0.0531)), '酒店港幣兩處一致');
  ok((await page.textContent('#booked')).includes('HK$2,988') && (await page.textContent('#resultRows')).includes('HK$2,988'), '雪票港幣固定，兩處一致');
  await page.route('https://open.er-api.com/**', r => r.fulfill({ contentType: 'application/json', body: '{"rates":{"HKD":"bad"}}' }));
  await page.reload(); await page.waitForSelector('#compareTable tbody tr', { state: 'attached' });
  await page.waitForFunction(() => document.getElementById('rateHint').textContent.includes('未能'));
  eq(await page.inputValue('#bRate'), String(data.meta.exchangeRate.rate), '異常匯率回應 → 保留後備值');
  eq(page.errors.length, 0, '匯率測試無 JS 錯誤');
  await ctx.close();

  // ---------- 14. file:// ----------
  console.log('\n[14] 直接開啟檔案（file://）');
  ({ ctx, page } = await newPage());
  await page.goto('file://' + REPO + '/index.html'); await page.waitForTimeout(1200);
  ok((await page.textContent('#app')).includes('無法載入雪場數據'), 'file:// 顯示清楚的錯誤指引');
  await ctx.close();

  // ---------- 14b. Hash into collapsed area ----------
  console.log('\n[14b] 連結到摺疊內容');
  ({ ctx, page } = await newPage());
  await page.goto(BASE + '#compare'); await page.waitForSelector('#compareTable tbody tr', { state: 'attached' }); await page.waitForTimeout(300);
  ok(await page.$eval('#others', d => d.open), '網址 #compare 自動展開其他雪場');
  await page.goto(BASE); await page.waitForSelector('#compareTable tbody tr', { state: 'attached' });
  ok(!(await page.$eval('#others', d => d.open)), '一般開啟維持摺疊');
  await page.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  await page.click('.site-nav a[href="#others"]');
  await page.waitForTimeout(300);
  ok(await page.$eval('#others', el => { const r = el.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }), '導覽「其他雪場」捲動到摺疊區');
  await page.click('#others > summary'); await page.waitForTimeout(200);
  await page.click('#compareTable tbody tr th a[href="#card-happo-one"]');
  await page.waitForTimeout(300);
  ok(await page.locator('#card-happo-one').isVisible(), '比較表雪場連結跳到其他雪場卡');
  eq(page.errors.length, 0, '摺疊測試無 JS 錯誤：' + page.errors.join(' | '));
  await ctx.close();

  // ---------- 14c. Compact header on scroll ----------
  console.log('\n[14c] 頁頂下拉後縮細');
  for (const [label, opts] of [['電腦版', { viewport: { width: 1366, height: 900 } }], ['手機版', { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true }]]) {
    ({ ctx, page } = await newPage(opts));
    await page.goto(BASE); await page.waitForSelector('.flip');
    await page.addStyleTag({ content: 'html{scroll-behavior:auto!important} *{transition:none!important}' });
    const h0 = await page.$eval('.site-header', el => el.getBoundingClientRect().height);
    ok(!(await page.$eval('.site-header', el => el.classList.contains('is-compact'))), `${label}：頁頂未下拉時為正常大小`);
    eq((await page.textContent('.brand-text strong')).trim(), '04/03 – 09/03 · 2 位成人 · 栂池', `${label}：頁頂日期小字`);
    await page.evaluate(() => window.scrollTo(0, 30)); await page.waitForTimeout(150);
    ok(!(await page.$eval('.site-header', el => el.classList.contains('is-compact'))), `${label}：下拉 30px 未縮細（門檻 40px）`);
    await page.evaluate(() => window.scrollTo(0, 600)); await page.waitForTimeout(150);
    ok(await page.$eval('.site-header', el => el.classList.contains('is-compact')), `${label}：下拉後加上 is-compact`);
    const h1 = await page.$eval('.site-header', el => el.getBoundingClientRect().height);
    ok(h1 < h0 - 10, `${label}：頁頂高度 ${Math.round(h0)}px → ${Math.round(h1)}px`);
    ok(!(await page.locator('.brand-text span').isVisible()), `${label}：縮細後隱藏大標題`);
    ok(await page.locator('.brand-text strong').isVisible(), `${label}：縮細後保留日期`);
    ok(await page.locator('#themeToggle').isVisible(), `${label}：深色模式按鈕照舊可用`);
    const btn = await page.$eval('#themeToggle', el => el.getBoundingClientRect().height);
    ok(btn >= 32, `${label}：按鈕高度 ${Math.round(btn)}px ≥ 32px`);
    if (label === '手機版') {
      await page.click('#navToggle');
      ok(await page.locator('#siteNav').isVisible(), '手機版：縮細後選單照舊可打開');
      await page.click('#siteNav a[href="#budget"]'); await page.waitForTimeout(200);
    } else {
      ok(await page.locator('.site-nav a[href="#budget"]').isVisible(), '電腦版：縮細後導覽連結可見');
    }
    const top = await page.$eval('.site-header', el => el.getBoundingClientRect().top);
    eq(Math.round(top), 0, `${label}：頁頂保持置頂`);
    await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(150);
    ok(!(await page.$eval('.site-header', el => el.classList.contains('is-compact'))), `${label}：回到頂部後恢復正常大小`);
    eq(page.errors.length, 0, `${label}：無 JS 錯誤`);
    if (label === '電腦版') { await page.evaluate(() => window.scrollTo(0, 600)); await page.waitForTimeout(150); await page.screenshot({ path: path.join(SHOTS, 'compact-desktop.png'), clip: { x: 0, y: 0, width: 1366, height: 160 } }); }
    else { await page.evaluate(() => window.scrollTo(0, 600)); await page.waitForTimeout(150); await page.screenshot({ path: path.join(SHOTS, 'compact-mobile.png'), clip: { x: 0, y: 0, width: 375, height: 160 } }); }
    await ctx.close();
  }

  // ---------- 15. Keyboard a11y ----------
  console.log('\n[15] 鍵盤操作');
  ({ ctx, page } = await newPage());
  await page.goto(BASE); await page.waitForSelector('#compareTable tbody tr', { state: 'attached' });
  await page.locator('.carousel-slide').first().focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.getElementById('lightbox').classList.contains('open'));
  eq(await page.evaluate(() => document.activeElement.id), 'lbClose', '開燈箱後焦點在關閉鍵');
  for (let k = 0; k < 10; k++) await page.keyboard.press('Tab');
  ok(await page.evaluate(() => !!document.activeElement.closest('#lightbox')), 'Tab 焦點鎖在燈箱內');
  await page.keyboard.press('Escape');
  ok(await page.evaluate(() => document.activeElement.classList.contains('carousel-slide')), '關閉後焦點回到觸發元素');
  const card0 = page.locator('.flip').first();
  await card0.locator('[data-flip="open"]').focus(); await page.keyboard.press('Enter');
  await page.waitForTimeout(150);
  ok(await page.evaluate(() => document.activeElement.dataset.flip === 'close'), '翻卡後焦點移到返回鍵');
  eq(page.errors.length, 0, '鍵盤測試無 JS 錯誤');
  await ctx.close();

  await browser.close();
  console.log(`\n結果：${pass} 通過，${fail} 失敗`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('TEST CRASH', e); process.exit(2); });
