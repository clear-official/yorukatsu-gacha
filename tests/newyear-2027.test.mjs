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
  assert.deepEqual(omikuji.FORTUNES.map(item => [item.id, item.name, item.points, item.weight]), [
    ['daikichi', '大吉', 100, 1],
    ['daidaikichi', '大大吉', 200, 1],
    ['tokudaikichi', '特大吉', 300, 1],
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

test('the new year page keeps the claim flow and drops Halloween restrictions', () => {
  assert.match(html, /キャンペーンコード/);
  assert.match(html, /https:\/\/app-clear\.com\/open\?act=page_contact/);
  assert.match(html, /ポイントを受け取る/);
  assert.match(html, /大吉・大大吉・特大吉/);
  assert.doesNotMatch(html, /ハロウィン|halloween|ガチャ|リアちゃん|20,000|開催時間外|参加済み|参加状況/);
  assert.doesNotMatch(source, /localStorage|deviceId|GAS_WEB_APP_URL|already_played|halloween-2026/);
  assert.match(halloween, /data-event="halloween-20000"/);
  assert.match(halloween, /20,000pt/);
});
