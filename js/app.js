// =============================================================
//  画面まわり
// =============================================================
(function () {
  const E = window.TamagoEngine;
  const { CHARACTERS, STAGES } = window.TAMAGO_CHARS;
  const $ = (id) => document.getElementById(id);
  const ICON = (k) => `assets/icons/icon_${k}.svg`;

  const S = E.load();
  E.countVisit(S);
  const DEBUG = new URLSearchParams(location.search).has('debug');

  let tempMood = null;      // 一時的な表情 { state, until }
  let talkTimer = null;
  let lastPetSrc = '';
  let lastBg = '';

  // 起動処理はファイル末尾の start() で行う（ボタン登録を先に済ませるため）
  function start() {
    if (DEBUG) $('debug').hidden = false;
    const awayEvents = E.update(S);
    E.save(S);
    render();
    if (awayEvents.length) showAwaySummary(awayEvents);
    if (!E.canSave()) say('このブラウザでは データを保存できません\n（プライベートモードを オフにしてね）', 6000);
    setInterval(tick, 5000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(true); });
  }

  function tick(fromResume) {
    const ev = E.update(S);
    E.save(S);
    if (ev.length) handleLiveEvents(ev, fromResume === true);
    render();
  }

  // ---------------- 描画 ----------------
  function render() {
    const p = S.pet;
    const ch = E.BY_ID[p.charId];
    $('gen').textContent = `第${p.gen}世代`;
    $('name').textContent = p.phase === 'farewell' ? 'おほしさま' : ch.name;
    $('stage').textContent = p.phase === 'farewell' ? '旅立ち' : `${STAGES[ch.stage]}・${ch.species}`;
    $('age').textContent = p.phase === 'egg' ? '' : fmtAge(E.ageMin(S));

    // 背景
    const bg = `assets/bg/bg_${timeOfDay(new Date(E.now(S)))}.svg`;
    if (bg !== lastBg) { $('bg').src = bg; lastBg = bg; }

    // キャラ画像
    let src;
    if (p.phase === 'egg') src = E.imgPath('egg', p.eggTaps >= 4 ? 'crack2' : p.eggTaps >= 2 ? 'crack1' : 'normal');
    else if (p.phase === 'farewell') src = E.imgPath('farewell');
    else {
      const m = tempMood && tempMood.until > Date.now() ? tempMood.state : (p.sick ? 'sick' : E.mood(p));
      src = E.imgPath(p.charId, m);
    }
    if (src !== lastPetSrc) { $('pet').src = src; lastPetSrc = src; }

    // うんち
    renderPoops(p.phase === 'alive' ? p.poops : 0);

    // 欲しいものの吹き出し
    const need = p.phase === 'alive' ? needIcon(p) : null;
    $('need').hidden = !need;
    if (need) $('need').querySelector('img').src = ICON(need);

    // パラメータ
    const alive = p.phase === 'alive';
    $('stats').classList.toggle('off', !alive);
    for (const el of document.querySelectorAll('.stat')) {
      const v = alive ? p.stats[el.dataset.k] : 0;
      el.querySelector('i').style.width = `${Math.max(3, v)}%`;
      el.classList.toggle('low', alive && v < 25);
    }

    // ボタン
    for (const b of document.querySelectorAll('.actions button')) {
      b.disabled = !alive && b.dataset.act !== 'records';
    }
    document.querySelector('[data-act=medicine]').classList.toggle('alert', alive && p.sick);
    document.querySelector('[data-act=clean]').classList.toggle('alert', alive && p.poops >= 2);

    // たまご・旅立ち
    $('hint').hidden = p.phase !== 'egg';
    if (p.phase === 'egg') $('hint').textContent = p.eggTaps === 0 ? 'たまごをタップしてね' : `あと ${E.CFG.hatchTaps - p.eggTaps} 回！`;
    $('farewell').hidden = p.phase !== 'farewell';
    if (p.phase === 'farewell') {
      const last = S.records.history[S.records.history.length - 1];
      const name = E.BY_ID[last.charId].name;
      $('fwTitle').textContent = `${name}は おほしさまに なりました`;
      $('fwSub').textContent = `${fmtAge(last.ageMin)} いっしょにすごしたよ${last.cause === 'early' ? '（すこし はやい旅立ち）' : ''}`;
    }
  }

  function renderPoops(nPoop) {
    const box = $('poops');
    const cur = box.querySelectorAll('img:not(.bye)').length;
    const pos = [[8, 0], [78, 2], [18, 9], [70, 10]];
    for (let i = cur; i < nPoop; i++) {
      const img = document.createElement('img');
      img.src = ICON('poop');
      img.style.left = pos[i][0] + '%';
      img.style.bottom = 4 + pos[i][1] + '%';
      box.appendChild(img);
    }
    if (nPoop < cur) {
      box.querySelectorAll('img:not(.bye)').forEach((img) => { img.classList.add('bye'); setTimeout(() => img.remove(), 500); });
    }
  }

  function needIcon(p) {
    if (p.sick) return 'sick';
    const st = p.stats;
    const low = [['full', 'meal'], ['clean', 'bath'], ['fun', 'ball']].filter(([k]) => st[k] < 30).sort((a, b) => st[a[0]] - st[b[0]]);
    if (low.length) return low[0][1];
    if (p.poops >= 2) return 'poop';
    return null;
  }

  // ---------------- 入力 ----------------
  // タップは pointerdown で即反応（未対応の古い端末は click）
  const TAP = window.PointerEvent ? 'pointerdown' : 'click';
  $('petWrap').addEventListener(TAP, (e) => {
    if (e.button > 0) return;
    const p = S.pet;
    if (p.phase === 'egg') {
      const r = E.tapEgg(S);
      E.save(S);
      bump('shake');
      if (r && r.type === 'hatch') {
        bump('flash');
        setMood('happy', 2500);
        render();
        say('うまれたよ！\nよろしくね');
        floatIcon('heart');
      } else render();
      return;
    }
    if (p.phase !== 'alive') return;
    bump('jump');
    if (p.sick) { say('うう…'); return; }
    setMood('happy', 1500);
    floatIcon('heart');
    render();
  });

  const MENUS = {
    food: { title: 'なにをたべる？', opts: [['meal', 'meal', 'ごはん', 'おなかいっぱいになる'], ['snack', 'snack', 'おやつ', 'テンションも上がる']] },
    bath: { title: 'どうやって洗う？', opts: [['shower', 'shower', 'シャワー', 'さっぱり'], ['tub', 'bath', '湯ぶね', 'しっかりきれい']] },
    toy:  { title: 'なにであそぶ？', opts: [['ball', 'ball', 'ボール', 'げんきに遊ぶ（おなかがすく）'], ['book', 'book', 'えほん', 'のんびり遊ぶ']] },
  };

  document.querySelectorAll('[data-menu]').forEach((b) => b.addEventListener('click', () => openSheet(b.dataset.menu)));
  document.querySelector('[data-act=clean]').addEventListener('click', doClean);
  document.querySelector('[data-act=medicine]').addEventListener('click', doMedicine);
  document.querySelector('[data-act=records]').addEventListener('click', () => openRecords('stats'));
  $('sheet').addEventListener('click', (e) => { if (e.target.id === 'sheet' || e.target.hasAttribute('data-close')) closeSheet(); });
  $('modal').addEventListener('click', (e) => { if (e.target.id === 'modal' || e.target.closest('[data-close]')) closeModal(); });
  $('nextEgg').addEventListener('click', () => { E.nextGeneration(S); E.save(S); render(); say('あたらしい たまごが やってきた！'); });

  function openSheet(kind) {
    tick();
    const m = MENUS[kind];
    $('sheetTitle').textContent = m.title;
    $('sheetOpts').innerHTML = m.opts.map(([k, ic, l, d]) => `<button data-care="${k}" data-icon="${ic}"><img src="${ICON(ic)}" alt=""><b>${l}</b><small>${d}</small></button>`).join('');
    $('sheetOpts').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { closeSheet(); doCare(b.dataset.care, b.dataset.icon); }));
    $('sheet').hidden = false;
  }
  function closeSheet() { $('sheet').hidden = true; }

  function doCare(kind, icon) {
    E.update(S);
    const r = E.care(S, kind);
    E.save(S);
    if (!r.ok) {
      if (r.msg) { say(r.msg); setMood(S.pet.sick ? 'sick' : 'angry', 1500); bump('shake'); render(); }
      return;
    }
    if (r.cat === 'food') { setMood('eat', 2200); floatIcon(icon); say(kind === 'meal' ? 'もぐもぐ…おいしい！' : 'あま〜い！'); }
    else if (r.cat === 'bath') { setMood('happy', 2200); bubbles(); say(kind === 'tub' ? 'あったか〜い' : 'さっぱり！'); }
    else { setMood('happy', 2200); floatIcon(icon); bump('jump'); say(kind === 'ball' ? 'たのしい！' : 'もっとよんで！'); }
    render();
  }

  function doClean() {
    E.update(S);
    const r = E.cleanPoop(S);
    E.save(S);
    if (!r.ok) { if (r.msg) say(r.msg); return; }
    floatIcon('clean');
    setMood('happy', 1800);
    say('すっきり！');
    render();
  }

  function doMedicine() {
    E.update(S);
    const r = E.medicine(S);
    E.save(S);
    if (!r.ok) { if (r.msg) say(r.msg); return; }
    floatIcon('medicine');
    bump('flash');
    setMood('happy', 2000);
    say('げんきになった！');
    render();
  }

  // ---------------- 演出 ----------------
  function setMood(state, ms) { tempMood = { state, until: Date.now() + ms }; setTimeout(render, ms + 50); }

  function bump(cls) {
    const w = $('petWrap');
    w.classList.remove(cls); void w.offsetWidth; w.classList.add(cls);
    setTimeout(() => w.classList.remove(cls), 1200);
  }

  function say(text, ms = 2600) {
    const t = $('talk');
    t.textContent = text;
    t.hidden = false;
    t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
    clearTimeout(talkTimer);
    talkTimer = setTimeout(() => { t.hidden = true; }, ms);
  }

  function floatIcon(k) {
    const img = document.createElement('img');
    img.src = ICON(k);
    img.style.left = 42 + Math.random() * 16 + '%';
    img.style.top = '30%';
    $('fx').appendChild(img);
    setTimeout(() => img.remove(), 1700);
  }

  function bubbles() {
    for (let i = 0; i < 10; i++) {
      const b = document.createElement('span');
      b.className = 'bubble';
      b.style.left = 25 + Math.random() * 50 + '%';
      b.style.top = 45 + Math.random() * 35 + '%';
      b.style.animationDelay = Math.random() * 0.6 + 's';
      $('fx').appendChild(b);
      setTimeout(() => b.remove(), 2600);
    }
  }

  // ---------------- イベント ----------------
  function handleLiveEvents(ev, fromResume) {
    if (fromResume && ev.length > 3) { showAwaySummary(ev); return; }
    for (const e of ev) {
      if (e.type === 'evolve') showEvolution(e.from, e.to);
      else if (e.type === 'farewell') render();
      else if (e.type === 'poop') say('うんち でちゃった…');
      else if (e.type === 'sick') say('なんだか ぐあいが わるい…');
      else if (e.type === 'miss') say({ full: 'おなかペコペコ…', clean: 'からだが かゆい…', fun: 'つまんない…' }[e.stat]);
    }
  }

  function showEvolution(from, to) {
    const f = E.BY_ID[from], t = E.BY_ID[to];
    openModal(`<h2>おや…？</h2>
      <img class="evo-img from" src="${E.imgPath(from)}" alt="">
      <p class="center" style="margin:0">▼</p>
      <img class="evo-img" src="${E.imgPath(to, 'happy')}" alt="">
      <p class="center"><b>${f.name}</b> は<br><b style="font-size:1.2rem">${t.name}</b>（${t.species}）に しんかした！</p>
      <p class="center" style="font-size:.8rem;color:var(--sub)">${t.desc}</p>
      <p class="center"><button class="btn primary" data-close>やったね！</button></p>`);
  }

  function showAwaySummary(ev) {
    const items = [];
    const evo = ev.filter((e) => e.type === 'evolve');
    const poops = ev.filter((e) => e.type === 'poop').length;
    const sick = ev.some((e) => e.type === 'sick');
    const miss = ev.filter((e) => e.type === 'miss');
    const fw = ev.find((e) => e.type === 'farewell');
    for (const e of evo) items.push(`<li><img src="${E.imgPath(e.to)}" alt="">${E.BY_ID[e.to].name} に しんかした！</li>`);
    if (poops) items.push(`<li><img src="${ICON('poop')}" alt="">うんちを ${poops}回 した</li>`);
    if (miss.length) items.push(`<li><img src="${ICON('heart')}" alt="" style="filter:grayscale(1)">さみしい思いを ${miss.length}回 させちゃった</li>`);
    if (sick) items.push(`<li><img src="${ICON('sick')}" alt="">びょうきに なった</li>`);
    if (fw) items.push(`<li><img src="${E.imgPath('farewell')}" alt="">おほしさまに なった</li>`);
    if (!items.length) return;
    openModal(`<h2>るすの あいだに…</h2><ul class="list">${items.join('')}</ul>
      <p class="center"><button class="btn primary" data-close>OK</button></p>`);
  }

  // ---------------- きろく ----------------
  function openRecords(tab) {
    tick();
    const tabs = [['stats', 'きろく'], ['dex', 'ずかん'], ['hist', 'れきし'], ['opt', 'せってい']];
    const body = { stats: recStats, dex: recDex, hist: recHist, opt: recOpt }[tab]();
    openModal(`<div class="tabs">${tabs.map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? 'on' : ''}">${l}</button>`).join('')}</div>${body}
      <p class="center"><button class="btn ghost" data-close>とじる</button></p>`);
    $('modalBody').querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => openRecords(b.dataset.tab)));
    const rb = $('resetBtn');
    if (rb) rb.addEventListener('click', () => {
      if (confirm('すべての記録とキャラクターを消して、最初からやり直します。よろしいですか？')) { E.reset(); location.reload(); }
    });
  }

  function recStats() {
    const r = S.records;
    const h = r.history;
    const longest = h.reduce((m, x) => Math.max(m, x.ageMin), 0);
    const dexIds = CHARACTERS.filter((c) => !['egg', 'farewell'].includes(c.stage)).map((c) => c.id);
    const got = dexIds.filter((id) => r.dex[id]).length;
    const c = r.care;
    const row = (k, v) => `<div>${k}</div><div>${v}</div>`;
    const d = new Date(r.firstPlay);
    return `<div class="kv">
      <div class="h">あゆみ</div><div class="h"></div>
      ${row('いまの世代', `第${S.pet.gen}世代`)}
      ${row('これまでに育てた数', `${h.length} 体`)}
      ${row('ページをひらいた回数', `${r.views} 回`)}
      ${row('あそんだ日数', `${r.visitDays} 日`)}
      ${row('はじめた日', `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`)}
      ${row('いちばん長生き', longest ? fmtAge(longest) : '—')}
      ${row('しんかした回数', `${r.evolutions} 回`)}
      ${row('ずかん', `${got} / ${dexIds.length}`)}
      <div class="h">おせわ</div><div class="h"></div>
      ${row('ごはん / おやつ', `${c.meal} / ${c.snack}`)}
      ${row('シャワー / 湯ぶね', `${c.shower} / ${c.tub}`)}
      ${row('ボール / えほん', `${c.ball} / ${c.book}`)}
      ${row('うんちを片づけた数', `${r.poopsCleaned} 個`)}
      ${row('くすりをあげた回数', `${c.medicine} 回`)}
      ${row('びょうきになった回数', `${r.sickTimes} 回`)}
    </div>`;
  }

  function recDex() {
    const r = S.records;
    const groups = [['baby', '赤ちゃん期'], ['child', '幼少期'], ['teen', '青年期'], ['adult', '大人期']];
    const all = CHARACTERS.filter((c) => groups.some(([g]) => g === c.stage));
    const got = all.filter((c) => r.dex[c.id]).length;
    return `<p class="center" style="margin:0;font-size:.85rem">あつめた数 <b>${got}</b> / ${all.length}</p>
      <div class="progress"><i style="width:${(got / all.length) * 100}%"></i></div>` +
      groups.map(([g, l]) => `<div class="dex-stage">${l}</div><div class="dex">${CHARACTERS.filter((c) => c.stage === g).map((c) =>
        r.dex[c.id]
          ? `<div><img src="${E.imgPath(c.id)}" alt="" loading="lazy">${c.name}</div>`
          : `<div class="unk"><img src="${E.imgPath(c.id)}" alt="" loading="lazy">？？？</div>`).join('')}</div>`).join('');
  }

  function recHist() {
    const h = S.records.history.slice().reverse();
    if (!h.length) return '<p class="empty">まだ旅立った子はいません</p>';
    const ymd = (t) => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()}`; };
    return `<div class="hist">${h.map((x) => {
      const c = E.BY_ID[x.charId];
      const path = x.path.filter((id) => !['egg', 'baby'].includes(id) && id !== x.charId);
      return `<div class="h-item"><img src="${E.imgPath(x.charId)}" alt="">
        <div><b>第${x.gen}世代 ${c.name}</b><span class="tag ${x.cause === 'early' ? 'early' : ''}">${x.cause === 'early' ? 'はやい旅立ち' : '天寿'}</span>
        <p>${ymd(x.born)} 〜 ${ymd(x.died)}（${fmtAge(x.ageMin)}）・おせわ ${x.care}回</p>
        <div class="path">${path.map((id) => `<img src="${E.imgPath(id)}" alt="" title="${E.BY_ID[id].name}">`).join('')}</div></div></div>`;
    }).join('')}</div>`;
  }

  function recOpt() {
    return `<div class="kv"><div class="h">データ</div><div class="h"></div>
      <div>保存場所</div><div>このブラウザ</div></div>
      <p style="font-size:.8rem;color:var(--sub)">データはこの端末のブラウザに保存されています。別の端末やブラウザには引き継がれません。</p>
      <p class="center"><button class="btn danger" id="resetBtn">データをリセット</button></p>`;
  }

  function openModal(html) { $('modalBody').innerHTML = html; $('modal').hidden = false; }
  function closeModal() { $('modal').hidden = true; }

  // ---------------- デバッグ ----------------
  if (DEBUG) {
    document.querySelectorAll('[data-skip]').forEach((b) => b.addEventListener('click', () => {
      S.debugOffset = (S.debugOffset || 0) + Number(b.dataset.skip) * E.MIN;
      tick(true);
    }));
    document.querySelectorAll('[data-dbg]').forEach((b) => b.addEventListener('click', () => {
      const p = S.pet;
      if (p.phase !== 'alive') return;
      const k = b.dataset.dbg;
      if (k === 'fill') { p.stats = { full: 100, clean: 100, fun: 100 }; p.hp = 100; }
      if (k === 'sick') p.sick = true;
      if (k === 'poop') p.poops = Math.min(4, p.poops + 1);
      if (k === 'kill') { p.hp = 0.01; p.stats.full = 0; S.debugOffset = (S.debugOffset || 0) + E.MIN; }
      E.save(S);
      tick(true);
    }));
  }

  // ---------------- ユーティリティ ----------------
  function fmtAge(min) {
    const d = Math.floor(min / 1440), h = Math.floor((min % 1440) / 60), m = min % 60;
    if (d > 0) return `${d}日${h}時間`;
    if (h > 0) return `${h}時間${m}分`;
    return `${m}分`;
  }
  function timeOfDay(d) {
    const h = d.getHours();
    if (h >= 5 && h < 10) return 'morning';
    if (h >= 10 && h < 16) return 'day';
    if (h >= 16 && h < 19) return 'evening';
    return 'night';
  }

  start();
})();
