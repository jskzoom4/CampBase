// T. 화면 잘림 점검 테스트 (가짜 Firestore/Auth):
//  1) 스타일 구조: <style> 안에 규칙 밖으로 떨어진 선언·짝이 안 맞는 괄호가 없는지
//     (예전에 지운 규칙의 둘째 줄이 남아 바로 뒤 `.dr-ings` 규칙을 통째로 무효로 만들어, 직접 넣은 메뉴의 재료 목록이 들여쓰기·여백으로 깨졌었음)
//  2) 직접 넣은 메뉴를 펼치면 재료 목록이 카드 왼쪽에 붙어 있음(목록 기본 들여쓰기 없음)
//  3) ⋯ 메뉴가 본문 왼쪽 끝 가까이 있을 때(식단표 메뉴 칩) 사이드바 뒤·화면 밖으로 잘리지 않고 모든 항목의 왼쪽 끝·가운데·오른쪽 끝이 실제로 눌림
//     — 데스크톱 900px·1280px, 휴대폰 390px·360px
//  4) 모든 탭의 ⋯ 메뉴를 하나씩 열어서 같은 검사(위·아래·왼쪽·오른쪽 어디로도 잘리지 않음), 본문 가로 넘침 없음
// 실행: node tests/ui-clip-t.test.js   (저장소 루트에서, playwright 필요)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const FAKE = fs.readFileSync(path.join(__dirname, 'fake-firestore.js'), 'utf8');
const SITE = fs.mkdtempSync(path.join(os.tmpdir(), 'campbase-clip-'));
fs.cpSync(path.join(ROOT, 'docs'), SITE, { recursive: true });
fs.writeFileSync(path.join(SITE, 'firebase-config.js'), 'window.FIREBASE_CONFIG = { apiKey: "test-key", authDomain: "t.firebaseapp.com", projectId: "campbase-test", appId: "1:1:web:1" };\n');
const CHROMIUM = process.env.CHROMIUM_PATH || (fs.existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
const PORT = 8785;

const UA = { uid: 'uidAlice', displayName: '앨리스', email: 'alice@example.com', photoURL: '' };
const results = [];
const check = (name, ok, extra) => { results.push(!!ok); console.log((ok ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ymd = off => { const d = new Date(); d.setDate(d.getDate() + off); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

function seed() {
  const s = {}, A = 'users/uidAlice/', G = 'groups/grpFam';
  const mem = (n, r) => ({ name: n, photoURL: '', role: r });
  s[A + 'settings/app'] = { gearCategories: ['텐트', '타프'], homeWidgets: { nextTrip: true, camping: true, checklist: true } };
  s[A + 'gear/g1'] = { name: '랜드락', brand: 'Snow Peak', category: '텐트', footprint: { kind: 'tent', w: 6.3, d: 4.1, shape: 'rect', guy: 0.5 } };
  s[A + 'gear/g2'] = { name: '렉타 타프', brand: 'DOD', category: '타프' };
  s[A + 'campingLogs/c1'] = { name: '용인 숲속 캠핑장', date: ymd(-30), region: '용인', siteType: '데크', siteSize: '8x10m', rating: 4, notes: '조용함' };
  s[A + 'checklists/cl1'] = { title: '기본 준비물', tripId: 'tw', items: [{ id: 'i1', label: '텐트', status: 'pending', group: '기타' }, { id: 'i2', label: '침낭', status: 'packed', group: '기타' }] };
  s[A + 'layouts/lo1'] = { title: '용인 A-3', siteW: 8, siteD: 10, entrance: 'bottom', items: [{ id: 'a', gearId: 'g1', name: '랜드락', kind: 'tent', shape: 'rect', w: 6.3, d: 4.1, guy: 0.5, x: 4, y: 3, rot: 0 }], createdBy: 'uidAlice', createdAt: 'x', updatedBy: 'uidAlice', updatedAt: 'x' };
  // 사용자 화면 그대로: 3박 일정, 저녁에 직접 넣은 메뉴(재료 있음), 점심에 이름만 넣은 메뉴 — 메뉴 칩이 끼니 줄 왼쪽 맨 앞
  s[A + 'trips/tw'] = { title: '용인 겨울 장박', startDate: ymd(2), endDate: ymd(5), campsiteName: '용인 숲속 캠핑장', region: '용인', createdBy: 'uidAlice', createdAt: 'x', updatedBy: 'uidAlice', mealServings: 2,
    meals: [
      { id: 'm2_dinner', day: 2, slot: 'dinner', dishes: [{ id: 'w1', name: '오리 백숙', ingredients: [{ name: '오리' }, { name: '부추' }, { name: '마늘' }] }] },
      { id: 'm3_lunch', day: 3, slot: 'lunch', dishes: [{ id: 'w2', name: '오리죽' }] } ] };
  s[G] = { name: '캠핑팸', ownerUid: 'uidAlice', memberUids: ['uidAlice', 'uidBob'], createdAt: '1', gearCategories: [], members: { uidAlice: mem('앨리스', 'owner'), uidBob: mem('밥', 'member') } };
  s[G + '/trips/gt'] = { title: '팸 캠핑', startDate: ymd(8), endDate: ymd(9), campsiteName: '가평', region: '가평', memberUids: ['uidAlice', 'uidBob'], createdBy: 'uidAlice', createdAt: 'x', updatedBy: 'uidAlice',
    meals: [{ id: 'm1_dinner', day: 1, slot: 'dinner', dishes: [{ id: 'g1d', name: '김밥', assigneeUid: 'uidBob' }] }] };
  s[G + '/checklists/gl'] = { title: '팸 준비물', tripId: 'gt', items: [{ id: 'a1', label: '버너', status: 'pending', group: '조리', assigneeUid: 'uidBob' }] };
  return s;
}

// 화면에 보이는 ⋯ 메뉴를 하나씩 열어 모든 항목의 왼쪽 끝·가운데·오른쪽 끝이 실제로 눌리는지(다른 것에 가리거나 잘리지 않는지)
async function menuProblems(page) {
  const bad = [];
  const n = await page.locator('.more-btn:visible').count();
  for (let i = 0; i < n; i++) {
    const btn = page.locator('.more-btn:visible').nth(i);
    try { await btn.scrollIntoViewIfNeeded({ timeout: 1000 }); await btn.click({ timeout: 1500 }); } catch (e) { bad.push(`⋯ #${i} 누를 수 없음`); continue; }
    await sleep(60);
    const r = await page.evaluate(() => {
      const m = [...document.querySelectorAll('.more-menu')].find(x => !x.hidden);
      if (!m) return ['메뉴가 안 열림'];
      const who = m.closest('.more').querySelector('.more-btn').getAttribute('aria-label') || '';
      const out = [];
      for (const it of m.querySelectorAll('.more-item')) {
        const b = it.getBoundingClientRect(), y = b.top + b.height / 2;
        for (const x of [b.left + 3, b.left + b.width / 2, b.right - 3]) {
          const hit = document.elementFromPoint(x, y);
          if (!hit || !(hit === it || it.contains(hit))) { out.push(`${who} · "${it.innerText.trim()}" 가려짐/잘림`); break; }
        }
      }
      return out;
    });
    bad.push(...r);
    await page.keyboard.press('Escape'); await sleep(40);
  }
  return { n, bad };
}

(async () => {
  // 1) 스타일 구조
  {
    const html = fs.readFileSync(path.join(ROOT, 'docs/index.html'), 'utf8');
    const probs = [];
    for (const m of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) {
      const css = m[1].replace(/\/\*[\s\S]*?\*\//g, c => c.replace(/[^\n]/g, ' '));
      const base = html.slice(0, m.index).split('\n').length;
      let depth = 0, start = 0;
      for (let i = 0; i < css.length; i++) {
        const c = css[i], line = () => base + css.slice(0, i).split('\n').length - 1;
        if (c === '{') { const pre = css.slice(start, i).trim(); if (pre.includes(';') && !pre.startsWith('@')) probs.push(`${line()}줄: 선택자 자리에 선언이 섞임`); depth++; start = i + 1; }
        else if (c === '}') { depth--; if (depth < 0) { probs.push(`${line()}줄: 짝 없는 }`); depth = 0; } start = i + 1; }
      }
      if (depth !== 0) probs.push('스타일 괄호 짝이 안 맞음');
    }
    check('1) 스타일: 규칙 밖으로 떨어진 선언·짝 없는 괄호 없음', probs.length === 0, probs);
  }

  const srv = spawn('python3', ['-m', 'http.server', String(PORT), '-d', SITE], { stdio: 'ignore' });
  process.on('exit', () => { try { srv.kill(); } catch (e) {} });
  await sleep(700);
  const browser = await chromium.launch(CHROMIUM ? { executablePath: CHROMIUM } : {});
  const errors = [];

  for (const [w, h, name] of [[900, 760, '데스크톱 900px'], [1280, 860, '데스크톱 1280px'], [390, 760, '휴대폰 390px'], [360, 700, '휴대폰 360px']]) {
    const server = seed();
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    await ctx.route(/fonts\.(googleapis|gstatic)\.com|accounts\.google\.com/, r => r.fulfill({ status: 200, body: '' }));
    await ctx.exposeFunction('__fsDump', () => JSON.parse(JSON.stringify(server)));
    await ctx.exposeFunction('__fsWrite', async (p, d) => { if (d === null) delete server[p]; else server[p] = d; });
    await ctx.addInitScript(u => { window.__fakePopupUser = u; }, UA);
    await ctx.addInitScript(FAKE);
    const page = await ctx.newPage();
    page.on('pageerror', e => errors.push(`${name}: ${e.message}`));
    page.on('dialog', d => { errors.push('NATIVE DIALOG'); d.dismiss(); });
    await page.goto(`http://127.0.0.1:${PORT}/`);
    await page.waitForSelector('#login-btn:not([disabled])');
    await page.click('[data-action="login-google"]');
    await page.waitForFunction(() => /자동 저장 켜짐/.test(document.getElementById('db-status').textContent));
    const nav = async t => { await page.locator(`[data-nav="${t}"]:visible`).first().click(); await sleep(300); };

    // 2) 재료 목록
    await nav('cooking');
    await page.locator('.cook-trip-chip:has-text("용인 겨울 장박")').first().click(); await sleep(250);
    await page.locator('.dish-btn:has-text("오리 백숙")').first().click(); await sleep(250);
    const ing = await page.evaluate(() => {
      const card = document.querySelector('.dish-recipe'), ul = card && card.querySelector('.dr-ings'), li = ul && ul.querySelector('li');
      if (!li) return null;
      const cs = getComputedStyle(ul);
      return { padL: cs.paddingLeft, mt: cs.marginTop, list: cs.listStyleType, gap: Math.round(li.getBoundingClientRect().left - card.getBoundingClientRect().left) };
    });
    check(`2) ${name}: 직접 넣은 메뉴의 재료 목록이 카드 안쪽 여백에 맞춰 붙음(들여쓰기 없음)`, ing && ing.padL === '0px' && ing.mt === '0px' && ing.list === 'none' && ing.gap <= 16, ing);

    // 3) 사용자 화면: 왼쪽 끝 메뉴 칩의 ⋯
    for (const dish of ['오리 백숙', '오리죽']) {
      const more = page.locator(`.dish-chip:has(.dish-btn:has-text("${dish}")) .more-btn`).first();
      await more.scrollIntoViewIfNeeded();
      await page.evaluate(() => { const m = document.getElementById('main'); m.scrollTop = Math.max(0, m.scrollTop - 120); }); await sleep(80);
      await more.click(); await sleep(80);
      const r = await page.evaluate(() => {
        const m = [...document.querySelectorAll('.more-menu')].find(x => !x.hidden), main = document.getElementById('main').getBoundingClientRect();
        const items = [...m.querySelectorAll('.more-item')].map(it => {
          const b = it.getBoundingClientRect(), y = b.top + b.height / 2;
          const ok = [b.left + 3, b.left + b.width / 2, b.right - 3].every(x => { const hit = document.elementFromPoint(x, y); return hit && (hit === it || it.contains(hit)); });
          return { t: it.innerText.trim(), ok, inMain: b.left >= main.left && b.right <= main.right };
        });
        return items;
      });
      check(`3) ${name}: '${dish}' ⋯ 메뉴 — 항목이 모두 본문 안에 보이고 왼쪽 끝까지 눌림`, r.length > 0 && r.every(x => x.ok && x.inMain), r.filter(x => !x.ok || !x.inMain));
      // 항목을 실제로 눌러 동작하는지("다른 끼니로 옮기기" 창이 열림)
      if (dish === '오리죽') {
        await page.locator('.more-menu:not([hidden]) [data-action="dish-move"]').click(); await sleep(250);
        const opened = await page.locator('#modal-root .modal').count();
        check(`3) ${name}: 메뉴 항목을 누르면 동작함(옮기기 창)`, opened > 0);
        await page.keyboard.press('Escape'); await sleep(250);
      } else { await page.keyboard.press('Escape'); await sleep(60); }
    }

    // 4) 모든 탭의 ⋯ 메뉴 + 가로 넘침
    const all = [];
    let opened = 0;
    const scanAt = async label => {
      const hs = await page.evaluate(() => { const m = document.getElementById('main'); return { main: m.scrollWidth - m.clientWidth, doc: document.documentElement.scrollWidth - innerWidth }; });
      if (hs.main > 1 || hs.doc > 1) all.push(`${label}: 가로 넘침 ${JSON.stringify(hs)}`);
      const H = await page.evaluate(() => document.getElementById('main').scrollHeight);
      for (let y = 0, k = 0; y < H && k < 5; y += 500, k++) {
        await page.evaluate(yy => { document.getElementById('main').scrollTop = yy; }, y); await sleep(80);
        const r = await menuProblems(page); opened += r.n; all.push(...r.bad.map(b => `${label}: ${b}`));
      }
      await page.evaluate(() => { document.getElementById('main').scrollTop = 0; });
    };
    const tc = async sel => { const l = page.locator(sel).first(); if (await l.count() && await l.isVisible()) { await l.click(); await sleep(250); } };
    await scanAt('Cooking 용인');
    await tc('.cook-trip-chip:has-text("팸 캠핑")'); await scanAt('Cooking 팸');
    await nav('home'); await scanAt('Home');
    await nav('camping'); await scanAt('Camping');
    await nav('gear'); await scanAt('Gear');
    await tc('.sub-tab[data-view="layouts"]:visible, #nav [data-nav="layouts"]:visible'); await scanAt('사이트 배치');
    await tc('.lo-card:has-text("용인 A-3")'); await scanAt('배치 편집');
    await nav('checklist'); await tc('.trip-chip:has-text("용인 겨울 장박")'); await scanAt('Checklist 일정');
    await tc('.space-chip:has-text("캠핑팸")'); await tc('.trip-chip:has-text("팸 캠핑")'); await scanAt('Checklist 그룹');
    await tc('.sub-tab[data-view="templates"]:visible, #nav [data-nav="templates"]:visible'); await scanAt('템플릿');
    await nav('settings'); await scanAt('Settings');
    check(`4) ${name}: 모든 탭의 ⋯ 메뉴(${opened}번 열어 봄)가 잘리거나 가려지지 않고, 본문 가로 넘침 없음`, opened > 10 && all.length === 0, all.slice(0, 8));
    await ctx.close();
  }
  check('오류·네이티브 대화상자 없음', errors.length === 0, errors.slice(0, 5));
  await browser.close(); srv.kill();
  const fail = results.filter(x => !x).length;
  console.log(`\n${results.length - fail}/${results.length} passed`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
