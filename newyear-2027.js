(function (root) {
  'use strict';

  // 3結果を同じ重み1で並べ、添字を均等に選ぶ。重みの合計は FORTUNES.length。
  var FORTUNES = Object.freeze([
    Object.freeze({
      id: 'daikichi',
      name: '大吉',
      points: 100,
      weight: 1,
      verse: '新しい年の始まりに、穏やかな追い風が吹きます。',
    }),
    Object.freeze({
      id: 'daidaikichi',
      name: '大大吉',
      points: 200,
      weight: 1,
      verse: '願っていたことが、形になって近づいてきます。',
    }),
    Object.freeze({
      id: 'tokudaikichi',
      name: '特大吉',
      points: 300,
      weight: 1,
      verse: '一年の門出に、いちばん大きな福が訪れます。',
    }),
  ]);

  // ハロウィン専用ページと同じく、結果画面に出して問い合わせ窓口へ伝えるコード。
  // ハロウィン本番コードはシート管理で、このリポジトリには含まれていません。
  // 正月版の正式コードが決まったら、この値を差し替えてください。
  var CAMPAIGN_CODE = 'NY2027';

  function fortuneWeightTotal() {
    return FORTUNES.reduce(function (sum, fortune) { return sum + fortune.weight; }, 0);
  }

  function assertEqualOdds() {
    var total = fortuneWeightTotal();
    if (FORTUNES.length !== 3 || total !== 3) {
      throw new Error('おみくじは3結果・合計重み3である必要があります。');
    }
    FORTUNES.forEach(function (fortune) {
      if (fortune.weight !== 1) throw new Error(fortune.id + ' の重みが1ではありません。');
    });
  }

  function randomIndex(length, randomUint32) {
    var limit = Math.floor(0x100000000 / length) * length;
    var value;
    do { value = randomUint32(); } while (value >= limit);
    return value % length;
  }

  function defaultUint32() {
    if (root.crypto && typeof root.crypto.getRandomValues === 'function') {
      var buf = new Uint32Array(1);
      root.crypto.getRandomValues(buf);
      return buf[0];
    }
    return Math.floor(Math.random() * 0x100000000);
  }

  function drawFortune(randomUint32) {
    assertEqualOdds();
    var total = fortuneWeightTotal();
    var ticket = randomIndex(total, randomUint32 || defaultUint32);
    var cursor = 0;
    for (var i = 0; i < FORTUNES.length; i++) {
      cursor += FORTUNES[i].weight;
      if (ticket < cursor) return FORTUNES[i];
    }
    return FORTUNES[FORTUNES.length - 1];
  }

  function findFortune(id) {
    for (var i = 0; i < FORTUNES.length; i++) {
      if (FORTUNES[i].id === id) return FORTUNES[i];
    }
    return null;
  }

  function simulate(times, randomUint32) {
    var counts = { daikichi: 0, daidaikichi: 0, tokudaikichi: 0 };
    for (var i = 0; i < times; i++) counts[drawFortune(randomUint32).id] += 1;
    return counts;
  }

  var api = {
    FORTUNES: FORTUNES,
    CAMPAIGN_CODE: CAMPAIGN_CODE,
    drawFortune: drawFortune,
    findFortune: findFortune,
    simulate: simulate,
    fortuneWeightTotal: fortuneWeightTotal,
    randomIndex: randomIndex,
  };

  if (typeof module === 'object' && module.exports) module.exports = api;
  root.NewYearOmikuji = api;

  if (typeof document === 'undefined') return;

  var page = document.querySelector('[data-app]');
  if (!page) return;

  var box = page.querySelector('[data-box]');
  var slip = page.querySelector('[data-slip]');
  var reduceMotion = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var busy = false;
  var preview = new URLSearchParams(root.location.search).get('preview');

  function show(state) {
    page.setAttribute('data-state', state);
    page.querySelectorAll('[data-view]').forEach(function (el) {
      el.hidden = el.getAttribute('data-view') !== state;
    });
  }

  function fillResult(fortune) {
    page.querySelector('[data-fortune-name]').textContent = fortune.name;
    page.querySelector('[data-fortune-points]').textContent = fortune.points + 'pt';
    page.querySelector('[data-fortune-verse]').textContent = fortune.verse;
    page.querySelector('[data-code]').textContent = CAMPAIGN_CODE;
    page.querySelector('[data-result-label]').textContent = fortune.name + '　' + fortune.points + 'pt';
    slip.setAttribute('data-rank', fortune.id);
  }

  function reveal(fortune, instant) {
    fillResult(fortune);
    if (instant || reduceMotion) {
      box.classList.remove('is-shaking');
      slip.classList.add('is-out', 'is-open');
      show('result');
      busy = false;
      return;
    }
    show('drawing');
    box.classList.add('is-shaking');
    slip.classList.remove('is-open');
    slip.classList.add('is-rising');
    root.setTimeout(function () {
      box.classList.remove('is-shaking');
      slip.classList.add('is-out');
    }, 900);
    root.setTimeout(function () {
      slip.classList.add('is-open');
      show('result');
      busy = false;
    }, 1680);
  }

  function draw() {
    if (busy || page.getAttribute('data-state') === 'drawing') return;
    busy = true;
    reveal(drawFortune(), false);
  }

  function reset() {
    busy = false;
    box.classList.remove('is-shaking');
    slip.classList.remove('is-rising', 'is-out', 'is-open');
    slip.removeAttribute('data-rank');
    page.querySelector('[data-copy-feedback]').textContent = '';
    show('ready');
  }

  function copyCode(button) {
    var code = page.querySelector('[data-code]').textContent;
    var feedback = page.querySelector('[data-copy-feedback]');
    if (!code) return;
    var done = function () {
      button.setAttribute('aria-label', 'コピーしました');
      feedback.textContent = 'コピーしました';
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(done).catch(function () { fallbackCopy(code, done, feedback); });
    } else fallbackCopy(code, done, feedback);
  }

  function fallbackCopy(code, done, feedback) {
    var field = document.createElement('textarea');
    field.value = code;
    field.readOnly = true;
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.appendChild(field);
    field.select();
    try {
      if (document.execCommand('copy')) done();
      else feedback.textContent = 'コードを選択してコピーしてください';
    } catch (e) {
      feedback.textContent = 'コードを選択してコピーしてください';
    }
    document.body.removeChild(field);
  }

  page.addEventListener('click', function (event) {
    var button = event.target.closest('[data-action]');
    if (!button) return;
    var action = button.getAttribute('data-action');
    if (action === 'draw') draw();
    if (action === 'again') reset();
    if (action === 'copy') copyCode(button);
  });

  var previewFortune = findFortune(preview);
  if (previewFortune) reveal(previewFortune, true);
  else show('ready');
}(typeof window !== 'undefined' ? window : globalThis));
