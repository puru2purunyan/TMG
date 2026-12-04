// =============================================================
//  ゲームロジック（画面に依存しない部分）
//  - 実時間ベース：最後に更新した時刻から現在まで「1分ずつ」シミュレーション
//  - 保存先：localStorage
// =============================================================
(function (root) {
  const { CHARACTERS } = root.TAMAGO_CHARS;
  const BY_ID = Object.fromEntries(CHARACTERS.map((c) => [c.id, c]));

  const KEY = 'tamago.save.v1';
  const MIN = 60 * 1000;

  // ---------------- 調整用パラメータ ----------------
  const CFG = {
    hatchTaps: 5,
    // 1分あたりの減少量（100→0 まで 16時間）
    decay: { full: 100 / 960, clean: 100 / 960, fun: 100 / 960 },
    babyDecayMul: 1.3,
    sickDecayMul: 1.5,
    poopEveryMin: [240, 420],   // うんちの間隔（分）
    maxPoops: 4,
    poopCleanDecay: 0.03,       // うんち1個あたり清潔度が追加で減る量/分
    // 進化タイミング（誕生からの経過分）
    evolveAt: { child: 60, teen: 24 * 60, adult: 4 * 24 * 60 },
    // 寿命（日）= base + bonus × お世話スコア
    lifeBaseDays: 10,
    lifeBonusDays: 4,
    // 体力（見えない値）
    zeroGraceMin: 240,          // パラメータ0がこの分数つづくと「お世話ミス」＆体力が減りはじめる
    hpDrainPerZeroStat: 0.03,   // 0のまま放置されたパラメータ1つにつき/分
    hpDrainSick: 0.05,
    hpDrainPoopFull: 0.02,
    hpRegen: 0.04,
    // 病気になる確率/分
    sickBase: 0.00005,
    sickPerRisk: 0.001,
  };

  // お世話の定義
  const CARE = {
    meal:   { cat: 'food', label: 'ごはん',   eff: { full: 35, fun: 3 },            main: 'full',  enough: 'おなかいっぱい！' },
    snack:  { cat: 'food', label: 'おやつ',   eff: { full: 12, fun: 15 },           main: 'full',  enough: 'もうたべられない…' },
    shower: { cat: 'bath', label: 'シャワー', eff: { clean: 40, fun: 2 },           main: 'clean', enough: 'もうピカピカだよ' },
    tub:    { cat: 'bath', label: '湯ぶね',   eff: { clean: 60, fun: 6, full: -4 }, main: 'clean', enough: 'もうピカピカだよ' },
    ball:   { cat: 'toy',  label: 'ボール',   eff: { fun: 35, full: -8, clean: -6 }, main: 'fun',  enough: 'ちょっとつかれた〜' },
    book:   { cat: 'toy',  label: 'えほん',   eff: { fun: 25 },                     main: 'fun',   enough: 'いまはいいや' },
  };

  const now = (s) => Date.now() + (s.debugOffset || 0);
  const clamp = (v, a = 0, b = 100) => Math.max(a, Math.min(b, v));
  const rand = (a, b) => a + Math.random() * (b - a);
  const todayStr = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const emptyCounts = () => ({ meal: 0, snack: 0, shower: 0, tub: 0, ball: 0, book: 0 });

  // ---------------- セーブデータ ----------------
  function defaultSave() {
    const t = Date.now();
    return {
      version: 1,
      debugOffset: 0,
      records: {
        firstPlay: t,
        views: 0,
        visitDays: 0,
        lastVisitDay: null,
        generations: 0,
        care: { ...emptyCounts(), clean: 0, medicine: 0 },
        poopsCleaned: 0,
        sickTimes: 0,
        evolutions: 0,
        history: [],
        dex: {},
      },
      pet: null,
    };
  }

  // localStorage が使えない環境（プライベートブラウズ・Cookieブロック等）でも止まらないようにする
  let storageOk = true;
  function load() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { s = null; storageOk = false; }
    if (!s || s.version !== 1) s = defaultSave();
    if (!s.pet) newEgg(s);
    return s;
  }
  function save(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); storageOk = true; } catch (e) { storageOk = false; }
  }
  function reset() { try { localStorage.removeItem(KEY); } catch (e) { /* noop */ } }
  function canSave() { return storageOk; }

  function countVisit(s) {
    const r = s.records;
    r.views++;
    const d = todayStr(now(s));
    if (r.lastVisitDay !== d) { r.visitDays++; r.lastVisitDay = d; }
  }

  function addDex(s, id, t) { if (!s.records.dex[id]) s.records.dex[id] = t; }

  // ---------------- たまご ----------------
  function newEgg(s) {
    s.pet = { gen: s.records.generations + 1, phase: 'egg', eggTaps: 0, charId: 'egg', createdAt: now(s) };
    addDex(s, 'egg', now(s));
  }

  function tapEgg(s) {
    const p = s.pet;
    if (p.phase !== 'egg') return null;
    p.eggTaps++;
    if (p.eggTaps < CFG.hatchTaps) return { type: 'tap', left: CFG.hatchTaps - p.eggTaps };
    const t = now(s);
    s.records.generations = p.gen;
    Object.assign(p, {
      phase: 'alive', charId: 'baby', stage: 'baby', born: t, lastUpdate: t,
      stats: { full: 70, clean: 90, fun: 70 },
      hp: 100, sick: false, sickSince: null, poops: 0, poopTimer: rand(...CFG.poopEveryMin),
      counts: emptyCounts(), stageMisses: 0, stageSum: 0, stageSamples: 0,
      lifeMisses: 0, lifeCare: 0, zeroMin: { full: 0, clean: 0, fun: 0 },
      lifespanMin: null, path: ['egg', 'baby'],
    });
    addDex(s, 'baby', t);
    return { type: 'hatch' };
  }

  // ---------------- 時間経過 ----------------
  function update(s) {
    const p = s.pet;
    const events = [];
    if (!p || p.phase !== 'alive') return events;
    const t = now(s);
    const steps = Math.floor((t - p.lastUpdate) / MIN);
    for (let i = 1; i <= steps; i++) {
      stepMinute(s, p.lastUpdate + i * MIN, events);
      if (p.phase !== 'alive') { return events; }
    }
    p.lastUpdate += steps * MIN;
    return events;
  }

  function stepMinute(s, t, ev) {
    const p = s.pet;
    const st = p.stats;
    let mul = p.sick ? CFG.sickDecayMul : 1;
    if (p.stage === 'baby') mul *= CFG.babyDecayMul;

    st.full = clamp(st.full - CFG.decay.full * mul);
    st.fun = clamp(st.fun - CFG.decay.fun * mul);
    st.clean = clamp(st.clean - (CFG.decay.clean + p.poops * CFG.poopCleanDecay) * mul);

    // お世話ミス（パラメータ0が zeroGraceMin 分つづいた）
    let starving = 0;
    for (const k of ['full', 'clean', 'fun']) {
      p.zeroMin[k] = st[k] <= 0 ? p.zeroMin[k] + 1 : 0;
      if (p.zeroMin[k] === CFG.zeroGraceMin) { p.stageMisses++; p.lifeMisses++; ev.push({ type: 'miss', stat: k, t }); }
      if (p.zeroMin[k] >= CFG.zeroGraceMin) starving++;
    }

    // うんち
    p.poopTimer -= 1;
    if (p.poopTimer <= 0) {
      if (p.poops < CFG.maxPoops) { p.poops++; ev.push({ type: 'poop', t }); }
      p.poopTimer = rand(...CFG.poopEveryMin);
    }

    // 病気
    if (!p.sick) {
      const risk = starving + Math.max(0, p.poops - 2);
      if (Math.random() < CFG.sickBase + CFG.sickPerRisk * risk) {
        p.sick = true; p.sickSince = t; p.stageMisses++; p.lifeMisses++;
        s.records.sickTimes++;
        ev.push({ type: 'sick', t });
      }
    }

    // 体力
    const drain = CFG.hpDrainPerZeroStat * starving + (p.sick ? CFG.hpDrainSick : 0) + (p.poops >= CFG.maxPoops ? CFG.hpDrainPoopFull : 0);
    if (drain > 0) p.hp -= drain;
    else p.hp = Math.min(100, p.hp + CFG.hpRegen);

    // お世話の質の記録
    p.stageSum += (st.full + st.clean + st.fun) / 3;
    p.stageSamples++;

    // 進化
    const age = (t - p.born) / MIN;
    if (p.stage === 'baby' && age >= CFG.evolveAt.child) evolve(s, decideChild(p), t, ev);
    else if (p.stage === 'child' && age >= CFG.evolveAt.teen) evolve(s, decideTeen(p), t, ev);
    else if (p.stage === 'teen' && age >= CFG.evolveAt.adult) {
      const { id, score } = decideAdult(p);
      evolve(s, id, t, ev);
      const k = clamp((score - 20) / 70, 0, 1);
      p.lifespanMin = Math.round((CFG.lifeBaseDays + CFG.lifeBonusDays * k) * 24 * 60);
    }

    // 旅立ち
    if (p.hp <= 0) die(s, t, 'early', ev);
    else if (p.stage === 'adult' && p.lifespanMin && age >= p.lifespanMin) die(s, t, 'natural', ev);
  }

  function stageScore(p) {
    const avg = p.stageSamples ? p.stageSum / p.stageSamples : 50;
    return avg - p.stageMisses * 5;
  }

  function pickMax(obj) {
    const max = Math.max(...Object.values(obj));
    const keys = Object.keys(obj).filter((k) => obj[k] === max);
    return keys[Math.floor(Math.random() * keys.length)];
  }

  function decideChild(p) {
    const c = p.counts;
    const cat = pickMax({ food: c.meal + c.snack, bath: c.shower + c.tub, toy: c.ball + c.book });
    return { food: 'c_cat', bath: 'c_pen', toy: 'c_rab' }[cat];
  }

  function decideTeen(p) {
    const c = p.counts;
    const food = c.meal + c.snack, bath = c.shower + c.tub, toy = c.ball + c.book;
    switch (p.charId) {
      case 'c_cat':
        if (toy >= 3 && toy >= food * 0.7) return 't_bear';
        return c.snack > c.meal ? 't_tanuki' : 't_cat';
      case 'c_pen':
        if (toy >= 3 && toy >= bath * 0.7) return 't_otter';
        return c.tub > c.shower ? 't_seal' : 't_pen';
      default:
        return c.ball >= c.book ? 't_rab' : 't_fox';
    }
  }

  function decideAdult(p) {
    const score = stageScore(p);
    const tier = score >= 70 ? 's' : score >= 45 ? 'a' : 'b';
    return { id: `a_${p.charId.slice(2)}_${tier}`, score };
  }

  function evolve(s, to, t, ev) {
    const p = s.pet;
    const from = p.charId;
    p.charId = to;
    p.stage = BY_ID[to].stage;
    p.counts = emptyCounts();
    p.stageMisses = 0; p.stageSum = 0; p.stageSamples = 0;
    p.path.push(to);
    s.records.evolutions++;
    addDex(s, to, t);
    ev.push({ type: 'evolve', from, to, t });
  }

  function die(s, t, cause, ev) {
    const p = s.pet;
    p.phase = 'farewell';
    p.died = t;
    p.cause = cause;
    p.lastUpdate = t;
    addDex(s, 'farewell', t);
    s.records.history.push({
      gen: p.gen, charId: p.charId, path: p.path, born: p.born, died: t,
      ageMin: Math.round((t - p.born) / MIN), cause, misses: p.lifeMisses, care: p.lifeCare,
    });
    ev.push({ type: 'farewell', cause, t });
  }

  function nextGeneration(s) {
    if (s.pet && s.pet.phase !== 'farewell') return;
    newEgg(s);
  }

  // ---------------- お世話 ----------------
  function care(s, kind) {
    const p = s.pet;
    if (!p || p.phase !== 'alive') return { ok: false };
    const def = CARE[kind];
    if (p.sick && def.cat === 'toy') return { ok: false, msg: 'ぐったりしてて あそべない…' };
    if (p.stats[def.main] >= 95) return { ok: false, msg: def.enough };
    for (const [k, v] of Object.entries(def.eff)) p.stats[k] = clamp(p.stats[k] + v);
    p.counts[kind]++;
    p.lifeCare++;
    s.records.care[kind]++;
    return { ok: true, cat: def.cat };
  }

  function cleanPoop(s) {
    const p = s.pet;
    if (!p || p.phase !== 'alive') return { ok: false };
    if (p.poops === 0) return { ok: false, msg: 'おへやはきれいだよ' };
    s.records.poopsCleaned += p.poops;
    s.records.care.clean++;
    p.poops = 0;
    p.stats.clean = clamp(p.stats.clean + 10);
    return { ok: true };
  }

  function medicine(s) {
    const p = s.pet;
    if (!p || p.phase !== 'alive') return { ok: false };
    if (!p.sick) return { ok: false, msg: 'げんきだよ！ くすりはいらない' };
    p.sick = false; p.sickSince = null;
    s.records.care.medicine++;
    return { ok: true };
  }

  // ---------------- 表示用ヘルパー ----------------
  // 画像の状態（normal / happy / eat / sad / angry / sick）を決める
  function mood(p) {
    if (!p || p.phase !== 'alive') return 'normal';
    if (p.sick) return 'sick';
    const st = p.stats;
    if (p.poops >= 3 || st.fun < 15) return 'angry';
    if (st.full < 25 || st.clean < 25 || st.fun < 25) return 'sad';
    if (st.full >= 75 && st.clean >= 75 && st.fun >= 75) return 'happy';
    return 'normal';
  }

  function ageMin(s) {
    const p = s.pet;
    if (!p || !p.born) return 0;
    const end = p.phase === 'farewell' ? p.died : now(s);
    return Math.floor((end - p.born) / MIN);
  }

  function imgPath(id, state = 'normal') { return `assets/chars/${id}/${state}.svg`; }

  root.TamagoEngine = {
    CFG, CARE, BY_ID, MIN,
    load, save, reset, canSave, countVisit, now,
    tapEgg, update, care, cleanPoop, medicine, nextGeneration,
    mood, ageMin, imgPath,
  };
})(window);
