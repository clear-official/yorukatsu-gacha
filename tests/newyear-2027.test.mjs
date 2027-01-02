import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const omikuji = require('../newyear-2027.js');
const html = fs.readFileSync(new URL('../newyear-2027.html', import.meta.url), 'utf8');
const source = fs.readFileSync(new URL('../newyear-2027.js', import.meta.url), 'utf8');
const halloween = fs.readFileSync(new URL('../halloween-20000.html', import.meta.url), 'utf8');

test('the three fortunes have equal weight and the advertised points', () => {
  assert.equal(omikuji.FORTUNES.length, 3);
  assert.deepEqual(omikuji.FORTUNES.map(item => [item.id, item.name, item.points, item.code, item.weight]), [
    ['daikichi', '大吉', 100, 'DAI2027', 1],
    ['daidaikichi', '大大吉', 200, 'DAIDAI2027', 1],
    ['tokudaikichi', '特大吉', 300, 'TOKUDAI27', 1],
  ]);
  assert.equal(omikuji.fortuneWeightTotal(), 3);
  assert.match(source, /weight: 1/);
  assert.doesNotMatch(source, /Math\.random\(\) < /);
});

test('300,000 draws land near one third for every fortune', () => {
  const times = 300000;
  const counts = omikuji.simulate(times);
  const expected = times / 3;
  for (const fortune of omikuji.FORTUNES) {
    const count = counts[fortune.id];
    const ratio = count / times;
    assert.ok(Math.abs(ratio - 1 / 3) < 0.01, `${fortune.name} ratio ${ratio} count ${count}`);
    assert.ok(Math.abs(count - expected) < 2500, `${fortune.name} count ${count}`);
  }
  assert.equal(counts.daikichi + counts.daidaikichi + counts.tokudaikichi, times);
});

test('each fortune maps to its own campaign code and the shared placeholder is gone', () => {
  const codes = omikuji.FORTUNES.map(item => item.code);
  assert.deepEqual(codes, ['DAI2027', 'DAIDAI2027', 'TOKUDAI27']);
  assert.equal(new Set(codes).size, 3);
  assert.equal(omikuji.findFortune('daikichi').code, 'DAI2027');
  assert.equal(omikuji.findFortune('daidaikichi').code, 'DAIDAI2027');
  assert.equal(omikuji.findFortune('tokudaikichi').code, 'TOKUDAI27');
  assert.match(source, /fortune\.name \+ ' ' \+ fortune\.points \+ 'pt コード ' \+ fortune\.code/);
  assert.match(source, /querySelector\('\[data-code\]'\)\.textContent = fortune\.code/);
  assert.doesNotMatch(source, /NY2027/);
  assert.doesNotMatch(html, /NY2027/);
  assert.doesNotMatch(html + source, /CAMPAIGN_CODE/);
});

test('the new year page keeps the claim flow and drops Halloween restrictions', () => {
  assert.match(html, /キャンペーンコード/);
  assert.match(html, /ポイントを受け取る/);
  assert.match(html, /大吉・大大吉・特大吉/);
  assert.match(html, /おみくじはお一人様一回です/);
  assert.match(html, /マイページのキャンペーンコードに入力しよう/);
  assert.match(html, /自動でポイントが付与されます/);
  assert.match(html, /assets\/images\/ria_kimono_miko\.png/);
  assert.equal(fs.existsSync(new URL('../assets/images/ria_kimono.png', import.meta.url)), true);
  assert.equal(fs.existsSync(new URL('../assets/images/ria_kimono_miko.png', import.meta.url)), true);
  assert.match(html, /omikuji__hands--front/);
  assert.match(html, /omikuji__hands--back/);
  assert.match(html, /謹/);
  assert.match(html, /賀/);
  assert.match(html, /新/);
  assert.match(html, /年/);
  assert.match(html, /<span>箱を振ると、<\/span><span>大吉・大大吉・特大吉のいずれかが結ばれます。<\/span>/);
  assert.doesNotMatch(html, /omikuji_box_reference/);
  assert.match(html, /<title>CLEAR新春おみくじ<\/title>/);
  assert.match(html, /backdrop__year">2027/);
  assert.doesNotMatch(html, /background_reference_banner/);
  assert.match(html, /target="_blank"/);
  assert.doesNotMatch(html, /もう一度引く|夜活占い|1台につき|page_contact|お問い合わせ窓口/);
  assert.doesNotMatch(html, /ハロウィン|halloween|ガチャ|20,000|開催時間外|参加済み|参加状況/);
  assert.match(source, /localStorage/);
  assert.doesNotMatch(source, /GAS_WEB_APP_URL|already_played|halloween-2026/);
  assert.match(halloween, /data-event="halloween-20000"/);
  assert.match(halloween, /20,000pt/);
});

test('claim links go to the matching store and open in a new tab', () => {
  assert.equal(omikuji.claimStoreUrl('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', 'iPhone', 5), omikuji.APP_STORE_URL);
  assert.equal(omikuji.claimStoreUrl('Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)', 'iPad', 5), omikuji.APP_STORE_URL);
  assert.equal(omikuji.claimStoreUrl('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)', 'MacIntel', 5), omikuji.APP_STORE_URL);
  assert.equal(omikuji.claimStoreUrl('Mozilla/5.0 (Linux; Android 14)', 'Linux armv8l', 5), omikuji.PLAY_STORE_URL);
  assert.equal(omikuji.claimStoreUrl('Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Win32', 0), omikuji.APP_STORE_URL);
  assert.equal(omikuji.PLAY_STORE_URL, 'https://play.google.com/store/apps/details?id=com.clear.user');
  assert.equal(omikuji.APP_STORE_URL, 'https://apps.apple.com/jp/app/id6467590967');
  assert.match(html, /rel="noopener noreferrer"/);
});

test('one device can draw only once and a later visit restores the first result', () => {
  const memory = {};
  const storage = {
    getItem: key => (Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null),
    setItem: (key, value) => { memory[key] = String(value); },
  };
  const firstStore = omikuji.createPlayStore(storage);
  const first = firstStore.play(() => 0);
  assert.equal(first.alreadyPlayed, false);
  assert.equal(first.fortune.id, 'daikichi');
  assert.equal(first.fortune.code, 'DAI2027');

  const secondStore = omikuji.createPlayStore(storage);
  const second = secondStore.play(() => 2);
  assert.equal(second.alreadyPlayed, true);
  assert.equal(second.fortune.id, first.fortune.id);
  assert.equal(second.fortune.points, 100);
  assert.equal(second.fortune.code, 'DAI2027');
  assert.equal(secondStore.getDeviceId(), firstStore.getDeviceId());
  assert.equal(JSON.parse(memory[omikuji.RESULT_KEY]).fortuneId, 'daikichi');
});

test('a different device id can still draw once', () => {
  const storageA = {
    data: {},
    getItem(key) { return this.data[key] ?? null; },
    setItem(key, value) { this.data[key] = String(value); },
  };
  const storageB = {
    data: {},
    getItem(key) { return this.data[key] ?? null; },
    setItem(key, value) { this.data[key] = String(value); },
  };
  const playA = omikuji.createPlayStore(storageA).play(() => 0);
  const playB = omikuji.createPlayStore(storageB).play(() => 2);
  assert.equal(playA.fortune.id, 'daikichi');
  assert.equal(playB.fortune.id, 'tokudaikichi');
  assert.equal(playB.fortune.code, 'TOKUDAI27');
  assert.notEqual(storageA.data[omikuji.DEVICE_KEY], storageB.data[omikuji.DEVICE_KEY]);
});
