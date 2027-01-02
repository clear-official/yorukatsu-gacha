(function (root) {
  'use strict';

  // 3結果を同じ重み1で並べ、添字を均等に選ぶ。重みの合計は FORTUNES.length。
  var FORTUNES = Object.freeze([
    Object.freeze({
      id: 'daikichi',
      name: '大吉',
      points: 100,
      code: 'DAI2027',
      weight: 1,
      verse: '新しい年の始まりに、穏やかな追い風が吹きます。',
    }),
    Object.freeze({
      id: 'daidaikichi',
      name: '大大吉',
      points: 200,
      code: 'DAIDAI2027',
      weight: 1,
      verse: '願っていたことが、形になって近づいてきます。',
    }),
    Object.freeze({
      id: 'tokudaikichi',
      name: '特大吉',
      points: 300,
      code: 'TOKUDAI27',
      weight: 1,
      verse: '一年の門出に、いちばん大きな福が訪れます。',
    }),
  ]);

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

  var DEVICE_KEY = 'newyear_2027_device_id';
  var RESULT_KEY = 'newyear_2027_result';
  var DEVICE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

  function memoryStorage() {
    var data = {};
    return {
      getItem: function (key) { return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null; },
      setItem: function (key, value) { data[key] = String(value); },
    };
  }

  function browserStorage() {
    try {
      if (root.localStorage) return root.localStorage;
    } catch (e) {}
    return memoryStorage();
  }

  function createDeviceId() {
    if (root.crypto && typeof root.crypto.randomUUID === 'function') return root.crypto.randomUUID();
    if (root.crypto && root.crypto.getRandomValues) {
      var bytes = new Uint8Array(16);
      root.crypto.getRandomValues(bytes);
      bytes[6] = (bytes[6] & 15) | 64;
      bytes[8] = (bytes[8] & 63) | 128;
      var hex = Array.from(bytes, function (value) { return ('0' + value.toString(16)).slice(-2); }).join('');
      return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-4' + hex.slice(13, 16) + '-' +
        ((parseInt(hex.charAt(16), 16) & 3) | 8).toString(16) + hex.slice(17, 20) + '-' + hex.slice(20);
    }
    return '00000000-0000-4000-8000-000000000000';
  }

  function createPlayStore(storage) {
    var store = storage || browserStorage();

    function getDeviceId() {
      var id = '';
      try { id = String(store.getItem(DEVICE_KEY) || '').toLowerCase(); } catch (e) {}
      if (!DEVICE_ID_PATTERN.test(id)) {
        id = createDeviceId().toLowerCase();
        try { store.setItem(DEVICE_KEY, id); } catch (e) {}
      }
      return id;
    }

    function readSavedFortune() {
      var raw = '';
      try { raw = store.getItem(RESULT_KEY) || ''; } catch (e) { return null; }
      if (!raw) return null;
      try {
        var saved = JSON.parse(raw);
        var fortune = findFortune(saved && saved.fortuneId);
        if (!fortune || saved.deviceId !== getDeviceId()) return null;
        if (saved.points !== fortune.points || saved.code !== fortune.code) return null;
        return fortune;
      } catch (e) {
        return null;
      }
    }

    function saveFortune(fortune) {
      try {
        store.setItem(RESULT_KEY, JSON.stringify({
          deviceId: getDeviceId(),
          fortuneId: fortune.id,
          points: fortune.points,
          code: fortune.code,
        }));
      } catch (e) {}
    }

    function play(randomUint32) {
      var saved = readSavedFortune();
      if (saved) return { fortune: saved, alreadyPlayed: true };
      var fortune = drawFortune(randomUint32);
      saveFortune(fortune);
      return { fortune: fortune, alreadyPlayed: false };
    }

    return {
      getDeviceId: getDeviceId,
      readSavedFortune: readSavedFortune,
      saveFortune: saveFortune,
      play: play,
    };
  }

  var APP_STORE_URL = 'https://apps.apple.com/jp/app/id6467590967';
  var PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.clear.user';

  function claimStoreUrl(ua, platform, maxTouchPoints) {
    var text = String(ua || '');
    var ios = /iPhone|iPad|iPod/i.test(text) || (platform === 'MacIntel' && Number(maxTouchPoints) > 1);
    if (/Android/i.test(text) && !ios) return PLAY_STORE_URL;
    return APP_STORE_URL;
  }

  var api = {
    FORTUNES: FORTUNES,
    drawFortune: drawFortune,
    findFortune: findFortune,
    simulate: simulate,
    fortuneWeightTotal: fortuneWeightTotal,
    randomIndex: randomIndex,
    createPlayStore: createPlayStore,
    claimStoreUrl: claimStoreUrl,
    APP_STORE_URL: APP_STORE_URL,
    PLAY_STORE_URL: PLAY_STORE_URL,
    DEVICE_KEY: DEVICE_KEY,
    RESULT_KEY: RESULT_KEY,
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
  var playStore = createPlayStore();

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
    page.querySelector('[data-code]').textContent = fortune.code;
    page.querySelector('[data-slip-code]').textContent = fortune.code;
    page.querySelector('[data-result-label]').textContent = fortune.name + ' ' + fortune.points + 'pt コード ' + fortune.code;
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
    box.classList.remove('is-popped');
    slip.classList.remove('is-open', 'is-rising', 'is-out');
    root.setTimeout(function () {
      box.classList.remove('is-shaking');
      box.classList.add('is-popped');
      slip.classList.add('is-rising');
    }, 980);
    root.setTimeout(function () {
      slip.classList.add('is-out');
    }, 1280);
    root.setTimeout(function () {
      slip.classList.add('is-open');
      show('result');
      busy = false;
    }, 1760);
  }

  function draw() {
    if (busy || page.getAttribute('data-state') !== 'ready') return;
    var saved = playStore.readSavedFortune();
    if (saved) {
      reveal(saved, true);
      return;
    }
    busy = true;
    reveal(playStore.play().fortune, false);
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
    if (action === 'copy') copyCode(button);
  });

  var claimLink = page.querySelector('[data-claim-link]');
  if (claimLink) {
    claimLink.setAttribute('href', claimStoreUrl(root.navigator.userAgent, root.navigator.platform, root.navigator.maxTouchPoints));
  }

  var savedFortune = playStore.readSavedFortune();
  var previewFortune = findFortune(preview);
  if (savedFortune) reveal(savedFortune, true);
  else if (previewFortune) reveal(previewFortune, true);
  else show('ready');
}(typeof window !== 'undefined' ? window : globalThis));
