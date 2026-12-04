/* おなかログ：画面 */
(function () {
  'use strict';
  const L = window.Logic;
  const KEY = 'onaka-log-v1';
  const $ = sel => document.querySelector(sel);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const today = () => L.dateKey(Date.now());
  const WD = ['日', '月', '火', '水', '木', '金', '土'];
  const fmtDay = k => { const d = L.parseKey(k); return `${d.getMonth() + 1}/${d.getDate()}(${WD[d.getDay()]})`; };
  const pct = x => x == null ? '—' : Math.round(x * 100) + '%';
  const r1 = x => Math.round((x || 0) * 10) / 10;
  const SLOTS = [['breakfast', '朝'], ['lunch', '昼'], ['dinner', '夜'], ['snack', '間食']];

  // ---------- 保存 ----------
  function defaults() {
    return {
      version: 1, meals: [], stools: [], weights: [], daily: {}, favorites: [], recent: [], experiment: null,
      settings: { targetKcal: 2700, targetProtein: 100, targetWeight: 63 },
    };
  }
  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { const d = JSON.parse(raw); const def = defaults(); return { ...def, ...d, settings: { ...def.settings, ...(d.settings || {}) } }; }
    } catch (e) { console.error(e); }
    const d = defaults();
    d.favorites = L.DEFAULT_FAVORITES.map((n, i) => {
      const f = L.FOODS.find(x => x.name === n);
      return { id: uid(), name: f.name, slot: f.slot, kcal: f.kcal, protein: f.protein, fat: f.fat, tags: [...f.tags], order: i };
    });
    return d;
  }
  let S = load();
  let persistAsked = false;
  function save() {
    localStorage.setItem(KEY, JSON.stringify(S));
    if (!persistAsked && navigator.storage && navigator.storage.persist) { persistAsked = true; navigator.storage.persist().catch(() => {}); }
  }
  if (!localStorage.getItem(KEY)) save(); // 初回の定番メニューを保存

  const ui = { tab: 'home', day: today(), analysisDays: 28 };
  let draft = null; // シートで編集中の内容

  // ---------- 共通部品 ----------
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, 2200);
  }
  function openSheet(html) { $('#sheet').innerHTML = html; $('#overlay').hidden = false; document.body.classList.add('locked'); }
  function closeSheet() { $('#overlay').hidden = true; $('#sheet').innerHTML = ''; draft = null; document.body.classList.remove('locked'); }
  const tagChip = (k, on, act, extra) => { const t = L.TAG_MAP[k]; return `<button class="tag ${on ? 'on' : ''}" data-act="${act}" data-tag="${k}" ${extra || ''}>${t.emoji}${esc(t.label)}</button>`; };
  const tagBadges = tags => (tags || []).map(k => L.TAG_MAP[k] ? `<span class="badge">${L.TAG_MAP[k].emoji}${esc(L.TAG_MAP[k].label)}</span>` : '').join('');
  const tsOf = (dayKey, hhmm) => { const [h, m] = (hhmm || '12:00').split(':').map(Number); const d = L.parseKey(dayKey); d.setHours(h, m, 0, 0); return d.getTime(); };
  const nowHM = () => L.hm(Date.now());
  function defaultSlot() { const h = new Date().getHours(); return h < 10 ? 'breakfast' : h < 15 ? 'lunch' : h < 17 ? 'snack' : 'dinner'; }
  function bar(value, target, cls) {
    const w = target ? Math.min(100, value / target * 100) : 0;
    return `<div class="bar ${cls || ''}"><div style="width:${w}%"></div></div>`;
  }

  // ---------- 画面：今日 ----------
  function viewHome() {
    const day = ui.day;
    const meals = S.meals.filter(m => L.dateKey(m.ts) === day).sort((a, b) => a.ts - b.ts);
    const stools = S.stools.filter(s => L.dateKey(s.ts) === day).sort((a, b) => a.ts - b.ts);
    const tot = L.dayTotals(S, day);
    const w = S.weights.find(x => x.date === day);
    const avg = (() => { const ma = L.movingAverage(S.weights, 7).filter(x => x.date <= day); return ma.length ? ma[ma.length - 1].avg : null; })();
    const dl = S.daily[day] || {};
    const sugg = S.experiment && S.experiment.active ? L.lunchSuggestion(S.experiment, day) : null;

    return `
    <header class="top">
      <button class="icon" data-act="dayPrev">‹</button>
      <button class="daytitle" data-act="dayToday">${fmtDay(day)}${day === today() ? '' : ' <small>今日へ</small>'}</button>
      <button class="icon" data-act="dayNext" ${day >= today() ? 'disabled' : ''}>›</button>
      <button class="icon gear" data-act="settings">⚙</button>
    </header>
    ${sugg ? `<section class="card exp" data-act="tab" data-tab="experiment">
      <div class="small">🧪 実験中：${esc(L.phaseLabel(sugg.phase))}　${L.daysBetween(sugg.phase.from, day) + 1}/${sugg.phase.days}日目</div>
      <div><b>今日の昼：</b>${esc(sugg.text)}${sugg.kcal ? ` <span class="muted">約${sugg.kcal}kcal</span>` : ''}</div>
      ${S.experiment.excluded.includes(day) ? '<div class="warn small">この日は集計から除外中</div>' : ''}
    </section>` : ''}
    <section class="card">
      <div class="row head"><h2>🍚 食事</h2><button class="btn primary" data-act="newMeal">＋記録する</button></div>
      ${meals.length ? meals.map(m => `
        <div class="item" data-act="editMeal" data-id="${m.id}">
          <div class="time">${L.hm(m.ts)}<br><span class="muted">${L.SLOT_LABEL[m.slot] || ''}</span></div>
          <div class="body">${m.items.map(i => `<div>${esc(i.name)}${(i.qty || 1) !== 1 ? ` ×${i.qty}` : ''} ${tagBadges(i.tags)}</div>`).join('')}</div>
          <div class="kcal">${Math.round(m.items.reduce((a, i) => a + (i.kcal || 0) * (i.qty || 1), 0))}<small>kcal</small></div>
        </div>`).join('') : '<p class="muted">まだ記録がありません</p>'}
      <div class="totals">
        <div>エネルギー <b>${tot.kcal}</b> / ${S.settings.targetKcal} kcal ${bar(tot.kcal, S.settings.targetKcal)}</div>
        <div>たんぱく質 <b>${tot.protein}</b> / ${S.settings.targetProtein} g ${bar(tot.protein, S.settings.targetProtein, 'p')}</div>
        ${tot.kcal < S.settings.targetKcal && day === today() ? `<div class="small muted">あと ${S.settings.targetKcal - tot.kcal}kcal・たんぱく質 ${Math.max(0, S.settings.targetProtein - tot.protein)}g</div>` : ''}
      </div>
    </section>
    <section class="card">
      <div class="row head"><h2>🚽 お腹</h2><button class="btn primary" data-act="newStool">＋記録する</button></div>
      ${stools.length ? stools.map(s => `
        <div class="item" data-act="editStool" data-id="${s.id}">
          <div class="time">${L.hm(s.ts)}</div>
          <div class="body"><span class="bristol b${s.type}">${s.type}</span> ${esc(L.BRISTOL[s.type])}
            ${s.pain ? `<span class="badge">腹痛:${['', '少し', '強い'][s.pain]}</span>` : ''}
            ${s.urgency ? `<span class="badge">${['', '急ぎ', '我慢不可'][s.urgency]}</span>` : ''}
            ${s.memo ? `<div class="small muted">${esc(s.memo)}</div>` : ''}</div>
        </div>`).join('') : '<p class="muted">まだ記録がありません</p>'}
    </section>
    <section class="card">
      <div class="item" data-act="weight">
        <div class="body">⚖ 体重 <b>${w ? w.kg + 'kg' : '未入力'}</b> ${avg ? `<span class="muted">（7日平均 ${r1(avg)}kg）</span>` : ''}</div>
        <div class="muted">入力 ›</div>
      </div>
      <div class="row"><span class="lbl">😴 睡眠</span>
        ${[[5, '〜5h'], [6, '6h'], [7, '7h'], [8, '8h〜']].map(([v, t]) => `<button class="chip ${dl.sleep === v ? 'on' : ''}" data-act="sleep" data-v="${v}">${t}</button>`).join('')}
      </div>
      <div class="row"><span class="lbl">😣 ストレス</span>
        ${[[0, '低'], [1, '中'], [2, '高']].map(([v, t]) => `<button class="chip ${dl.stress === v ? 'on' : ''}" data-act="stress" data-v="${v}">${t}</button>`).join('')}
      </div>
    </section>`;
  }

  // ---------- 食事シート ----------
  function openMealSheet(meal) {
    draft = meal ? {
      kind: 'meal', editId: meal.id, slot: meal.slot, time: L.hm(meal.ts), day: L.dateKey(meal.ts),
      items: meal.items.map(i => ({ ...i, tags: [...(i.tags || [])] })),
    } : { kind: 'meal', slot: defaultSlot(), time: ui.day === today() ? nowHM() : '12:00', day: ui.day, items: [] };
    openSheet(`
      <div class="sheethead"><button class="icon" data-act="close">✕</button><h2>${meal ? '食事を編集' : '食事を記録'}</h2>
        ${meal ? '<button class="btn danger small" data-act="deleteMeal">削除</button>' : '<span></span>'}</div>
      <div class="row">
        <div class="seg" id="slotSeg">${SLOTS.map(([k, t]) => `<button data-act="slot" data-v="${k}" class="${draft.slot === k ? 'on' : ''}">${t}</button>`).join('')}</div>
        <input type="time" id="mealTime" value="${draft.time}">
      </div>
      <div id="pickers"></div>
      <h3>✏ 自由入力・検索</h3>
      <div class="row"><input id="q" placeholder="例：天ぷらそば、コンビニの親子丼" autocomplete="off" enterkeyhint="done"><button class="btn" data-act="addFree">追加</button></div>
      <div id="sugg" class="chips"></div>
      <details id="pasteBox"><summary>📋 成分表示・原材料を貼り付ける</summary>
        <p class="small muted">iPhoneのカメラでパッケージの成分表示や原材料欄を写し、文字を長押しでコピーして貼り付けます。</p>
        <input id="pasteName" placeholder="商品名（例：ローソン 肉そば）">
        <textarea id="pasteText" rows="4" placeholder="エネルギー 523kcal たんぱく質 21.4g 脂質 12.3g …&#10;原材料名：…（一部に小麦・乳成分を含む）"></textarea>
        <button class="btn" data-act="parsePaste">読み取って追加</button>
      </details>
      <h3>選択中</h3>
      <div id="mealItems"></div>
      <div class="sheetfoot" id="mealFoot"></div>`);
    renderPickers(); renderMealItems();
    $('#mealTime').addEventListener('change', e => { draft.time = e.target.value; });
    $('#q').addEventListener('input', renderSugg);
    $('#q').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); actions.addFree(); } });
  }

  function renderPickers() {
    const favs = [...S.favorites].sort((a, b) => ((b.slot === draft.slot) - (a.slot === draft.slot)) || (a.order - b.order));
    const favNames = new Set(S.favorites.map(f => f.name));
    const rec = S.recent.filter(r => !favNames.has(r.name)).slice(0, 12);
    $('#pickers').innerHTML = `
      <h3>⭐ 定番</h3><div class="chips">${favs.map(f => `<button class="chip" data-act="pickFav" data-id="${f.id}">${esc(f.name)}</button>`).join('') || '<span class="muted small">定番タブで追加できます</span>'}</div>
      ${rec.length ? `<h3>🕘 最近食べたもの</h3><div class="chips">${rec.map((r, i) => `<button class="chip" data-act="pickRecent" data-name="${esc(r.name)}">${esc(r.name)}</button>`).join('')}</div>` : ''}`;
  }

  function renderSugg() {
    const q = $('#q').value;
    const list = L.searchFoods(q, [...S.favorites, ...S.recent]);
    $('#sugg').innerHTML = list.map(f => `<button class="chip" data-act="pickFood" data-name="${esc(f.name)}">${esc(f.name)} <small>${f.kcal}kcal</small></button>`).join('');
  }

  function itemTotal(items) {
    return items.reduce((a, i) => ({ kcal: a.kcal + (i.kcal || 0) * (i.qty || 1), protein: a.protein + (i.protein || 0) * (i.qty || 1) }), { kcal: 0, protein: 0 });
  }

  function renderMealItems() {
    const favNames = new Set(S.favorites.map(f => f.name));
    $('#mealItems').innerHTML = draft.items.length ? draft.items.map((it, i) => `
      <div class="draftitem">
        <div class="row"><b class="grow">${esc(it.name)}</b>
          <button class="icon" data-act="qty" data-i="${i}" data-d="-0.5">−</button><span class="qty">×${it.qty}</span><button class="icon" data-act="qty" data-i="${i}" data-d="0.5">＋</button>
          <button class="icon" data-act="removeItem" data-i="${i}">🗑</button></div>
        <div class="row nums">
          <label><input type="number" inputmode="decimal" data-field="kcal" data-i="${i}" value="${it.kcal ?? ''}">kcal</label>
          <label>P<input type="number" inputmode="decimal" data-field="protein" data-i="${i}" value="${it.protein ?? ''}">g</label>
          <label>F<input type="number" inputmode="decimal" data-field="fat" data-i="${i}" value="${it.fat ?? ''}">g</label>
        </div>
        ${it.kcal === 0 && !it.estimated && !it.fromPaste ? '<div class="small warn">カロリー不明：わかれば入力してください（不明のままでも記録できます）</div>' : ''}
        <div class="chips tags">${L.TAGS.map(t => tagChip(t.key, it.tags.includes(t.key), 'toggleItemTag', `data-i="${i}"`)).join('')}</div>
        ${favNames.has(it.name) ? '' : `<label class="small"><input type="checkbox" data-field="fav" data-i="${i}" ${it.fav ? 'checked' : ''}> 定番に追加する</label>`}
      </div>`).join('') : '<p class="muted small">上の定番・最近・検索から選んでください（複数選べます）</p>';
    $('#mealItems').querySelectorAll('input[data-field]').forEach(inp => {
      inp.addEventListener('input', e => {
        const it = draft.items[+e.target.dataset.i]; const f = e.target.dataset.field;
        if (f === 'fav') it.fav = e.target.checked; else it[f] = e.target.value === '' ? 0 : parseFloat(e.target.value);
        renderMealFoot();
      });
    });
    renderMealFoot();
  }

  function renderMealFoot() {
    const t = itemTotal(draft.items);
    $('#mealFoot').innerHTML = `<div class="grow">計 <b>${Math.round(t.kcal)}</b>kcal・P ${Math.round(t.protein)}g</div>
      <button class="btn primary" data-act="saveMeal" ${draft.items.length ? '' : 'disabled'}>記録する</button>`;
  }

  function addDraftItem(src) {
    draft.items.push({ name: src.name, kcal: src.kcal || 0, protein: src.protein || 0, fat: src.fat || 0, tags: [...(src.tags || [])], qty: 1, estimated: src.estimated, fromPaste: src.fromPaste });
    renderMealItems();
    toast(`「${src.name}」を追加`);
  }

  // ---------- お腹シート ----------
  function openStoolSheet(st) {
    draft = st ? { kind: 'stool', editId: st.id, day: L.dateKey(st.ts), time: L.hm(st.ts), pain: st.pain || 0, urgency: st.urgency || 0, memo: st.memo || '', type: st.type }
      : { kind: 'stool', day: ui.day, time: ui.day === today() ? nowHM() : '12:00', pain: 0, urgency: 0, memo: '', type: null };
    renderStoolSheet();
  }
  function renderStoolSheet() {
    const d = draft;
    openSheet(`
      <div class="sheethead"><button class="icon" data-act="close">✕</button><h2>お腹の記録</h2>
        ${d.editId ? '<button class="btn danger small" data-act="deleteStool">削除</button>' : '<span></span>'}</div>
      <div class="row"><span class="lbl">時刻</span><input type="time" id="stoolTime" value="${d.time}"></div>
      <div class="row"><span class="lbl">腹痛</span>${['なし', '少し', '強い'].map((t, v) => `<button class="chip ${d.pain === v ? 'on' : ''}" data-act="stoolOpt" data-f="pain" data-v="${v}">${t}</button>`).join('')}</div>
      <div class="row"><span class="lbl">急ぎ度</span>${['普通', '急ぎ', '我慢不可'].map((t, v) => `<button class="chip ${d.urgency === v ? 'on' : ''}" data-act="stoolOpt" data-f="urgency" data-v="${v}">${t}</button>`).join('')}</div>
      <div class="row"><span class="lbl">メモ</span><input id="stoolMemo" value="${esc(d.memo)}" placeholder="任意"></div>
      <h3>形を選ぶと記録されます</h3>
      <div class="bristolgrid">
        ${[1, 2, 3, 4, 5, 6, 7].map(v => `<button class="bbtn b${v} ${d.type === v ? 'sel' : ''}" data-act="stoolType" data-v="${v}"><span class="bristol b${v}">${v}</span>${L.BRISTOL[v]}</button>`).join('')}
      </div>`);
    $('#stoolTime').addEventListener('change', e => { draft.time = e.target.value; });
    $('#stoolMemo').addEventListener('input', e => { draft.memo = e.target.value; });
  }

  // ---------- 体重シート ----------
  function openWeightSheet() {
    const w = S.weights.find(x => x.date === ui.day);
    const last = [...S.weights].sort((a, b) => a.date < b.date ? 1 : -1)[0];
    draft = { kind: 'weight' };
    openSheet(`
      <div class="sheethead"><button class="icon" data-act="close">✕</button><h2>体重 ${fmtDay(ui.day)}</h2>
        ${w ? '<button class="btn danger small" data-act="deleteWeight">削除</button>' : '<span></span>'}</div>
      <div class="row big"><input id="kg" type="number" inputmode="decimal" step="0.1" value="${w ? w.kg : last ? last.kg : ''}"> kg</div>
      <p class="small muted">毎日でなくても大丈夫です。朝・トイレの後など、同じ条件で量ると比べやすくなります。</p>
      <div class="sheetfoot"><span class="grow"></span><button class="btn primary" data-act="saveWeight">保存</button></div>`);
    setTimeout(() => $('#kg') && $('#kg').select(), 50);
  }

  // ---------- 画面：分析 ----------
  function viewAnalysis() {
    const days = ui.analysisDays;
    const sinceKey = days ? L.addDays(today(), -(days - 1)) : null;
    const logged = L.loggedDays(S).filter(k => !sinceKey || k >= sinceKey);
    const dDays = logged.filter(k => S.stools.some(s => L.isDiarrhea(s) && L.dateKey(s.ts) === k)).length;
    const mealDays = logged.filter(k => S.meals.some(m => L.dateKey(m.ts) === k));
    const avgK = mealDays.length ? Math.round(mealDays.reduce((a, k) => a + L.dayTotals(S, k).kcal, 0) / mealDays.length) : null;
    const avgP = mealDays.length ? Math.round(mealDays.reduce((a, k) => a + L.dayTotals(S, k).protein, 0) / mealDays.length) : null;
    const tags = L.analyzeTags(S, { sinceKey });
    const weeks = L.weeklyRates(S, 8);

    return `
    <header class="top"><h1>📊 分析</h1></header>
    <div class="seg wide">${[[14, '2週'], [28, '4週'], [0, '全期間']].map(([v, t]) => `<button data-act="range" data-v="${v}" class="${ui.analysisDays === v ? 'on' : ''}">${t}</button>`).join('')}</div>
    <section class="card stats">
      <div><small>記録した日</small><b>${logged.length}</b>日</div>
      <div><small>下痢の日</small><b>${logged.length ? pct(dDays / logged.length) : '—'}</b></div>
      <div><small>平均kcal</small><b>${avgK ?? '—'}</b></div>
      <div><small>平均たんぱく質</small><b>${avgP ?? '—'}</b>g</div>
    </section>
    <section class="card">
      <h2>下痢（⑥⑦）があった日の割合・週ごと</h2>
      ${weekChart(weeks)}
    </section>
    <section class="card">
      <h2>食べた後24時間以内の下痢率</h2>
      <p class="small muted">「食べた日」と「食べなかった日」を比べています。差が大きいほど上に並びます。各3日以上のデータで判定します。</p>
      ${tags.filter(t => t.exposedDays > 0).map(t => `
        <div class="tagrow">
          <div class="row"><span class="grow">${esc(t.label)}</span>
            ${t.enough ? `<b class="${t.diff >= 0.2 ? 'warn' : t.diff <= 0 ? 'good' : ''}">${t.diff > 0 ? '+' : ''}${Math.round(t.diff * 100)}pt</b>`
              : t.otherDays === 0 ? '<span class="muted small">毎日とっているので比べられません（実験で確認）</span>'
              : `<span class="muted small">データ不足（あと${t.need}日分）</span>`}</div>
          ${t.exposedDays || t.otherDays ? `
          <div class="cmp"><span>食べた日</span>${bar(t.exRate || 0, 1, 'x')}<span>${pct(t.exRate)} <small>(${t.exposedDiarrhea}/${t.exposedDays})</small></span></div>
          <div class="cmp"><span>それ以外</span>${bar(t.unRate || 0, 1, 'u')}<span>${pct(t.unRate)} <small>(${t.otherDiarrhea}/${t.otherDays})</small></span></div>` : ''}
        </div>`).join('')}
      ${(() => { const none = tags.filter(t => t.exposedDays === 0); return none.length ? `<p class="small muted">まだ記録なし：${none.map(t => esc(t.label)).join('、')}</p>` : ''; })()}
      <p class="small muted">※ 同じ日に食べた別の食品の影響も混ざります。はっきりさせたいときは「実験」タブを使ってください。</p>
    </section>
    <section class="card">
      <h2>⚖ 体重の推移（60日）</h2>
      ${weightChart()}
    </section>
    <section class="card">
      <h2>🤖 Claudeで詳しく分析</h2>
      <p class="small muted">直近の記録を文章にしてコピーします。個人のClaudeアプリに貼り付けて相談してください。</p>
      <div class="row"><button class="btn" data-act="copyExport" data-v="14">2週分をコピー</button><button class="btn" data-act="copyExport" data-v="28">4週分をコピー</button></div>
    </section>`;
  }

  function weekChart(weeks) {
    const W = 320, H = 120, bw = W / weeks.length;
    const bars = weeks.map((w, i) => {
      const h = w.rate == null ? 0 : Math.max(2, w.rate * (H - 30));
      const x = i * bw + 6, y = H - 18 - h;
      const d = L.parseKey(w.start);
      return `<rect x="${x}" y="${y}" width="${bw - 12}" height="${h}" rx="3" class="${w.rate == null ? 'none' : ''}"/>
        <text x="${x + (bw - 12) / 2}" y="${y - 3}" text-anchor="middle" class="v">${w.rate == null ? '' : Math.round(w.rate * 100)}</text>
        <text x="${x + (bw - 12) / 2}" y="${H - 4}" text-anchor="middle">${d.getMonth() + 1}/${d.getDate()}</text>`;
    }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" class="chart week">${bars}</svg><div class="small muted">数字は％。記録のない週は空欄です。</div>`;
  }

  function weightChart() {
    const from = L.addDays(today(), -59);
    const ma = L.movingAverage(S.weights, 7).filter(x => x.date >= from);
    if (ma.length < 2) return '<p class="muted small">2日分以上入力するとグラフが出ます。</p>';
    const W = 320, H = 160, pl = 30, pr = 8, pt = 10, pb = 20;
    const tw = S.settings.targetWeight;
    const vals = ma.flatMap(x => [x.kg, x.avg]).concat(tw ? [tw] : []);
    const lo = Math.floor(Math.min(...vals) - 0.5), hi = Math.ceil(Math.max(...vals) + 0.5);
    const X = k => pl + (L.daysBetween(from, k) / 59) * (W - pl - pr);
    const Y = v => pt + (hi - v) / (hi - lo) * (H - pt - pb);
    const grid = [];
    for (let v = lo; v <= hi; v++) grid.push(`<line x1="${pl}" x2="${W - pr}" y1="${Y(v)}" y2="${Y(v)}" class="g"/><text x="${pl - 4}" y="${Y(v) + 3}" text-anchor="end">${v}</text>`);
    const avgLine = ma.map((x, i) => `${i ? 'L' : 'M'}${X(x.date).toFixed(1)},${Y(x.avg).toFixed(1)}`).join('');
    return `<svg viewBox="0 0 ${W} ${H}" class="chart weight">
      ${grid.join('')}
      ${tw ? `<line x1="${pl}" x2="${W - pr}" y1="${Y(tw)}" y2="${Y(tw)}" class="target"/><text x="${W - pr}" y="${Y(tw) - 3}" text-anchor="end" class="tl">目標${tw}</text>` : ''}
      ${ma.map(x => `<circle cx="${X(x.date)}" cy="${Y(x.kg)}" r="2.5"/>`).join('')}
      <path d="${avgLine}" class="avg"/>
      <text x="${pl}" y="${H - 4}">${fmtDay(from)}</text><text x="${W - pr}" y="${H - 4}" text-anchor="end">今日</text>
    </svg><div class="small muted">点＝実測、線＝7日平均、点線＝目標（設定で変更可）</div>`;
  }

  // ---------- 画面：実験 ----------
  function viewExperiment() {
    const E = S.experiment;
    if (!E || !E.active) {
      const done = E && !E.active ? experimentSummary(E) : '';
      return `
      <header class="top"><h1>🧪 昼ごはん実験</h1></header>
      ${done}
      <section class="card">
        <h2>しくみ</h2>
        <ol class="small">
          <li><b>基準期間（7日）</b>：いつも通り食べて、普段の下痢の頻度を測ります。</li>
          <li><b>やさしい昼ごはん（4日）</b>：お腹に負担の少ない昼ごはんにします。</li>
          <li><b>1つずつ試す（各3日）</b>：やさしい昼ごはんに、疑わしい食品を1種類だけ足します。</li>
          <li>「やさしい昼ごはん」の期間と比べて、下痢が増えたかを判定します。</li>
        </ol>
        <p class="small muted">朝はいつも通り、夜は自由でOK。ただし全部記録してください。カロリーを減らさないよう、避ける食品は同じくらいのカロリーのものに置き換えます。</p>
      </section>
      <section class="card">
        <h2>試す食品（上から順に）</h2>
        <div class="chips">${['anko', 'wheat', 'dairy', 'fat', 'onion', 'cold', 'spicy'].map(k => tagChip(k, (ui.expPick || L.DEFAULT_CHALLENGE_ORDER).includes(k), 'expPick')).join('')}</div>
        <p class="small muted">順番：${(ui.expPick || L.DEFAULT_CHALLENGE_ORDER).map(k => L.TAG_MAP[k].label).join(' → ')}</p>
        <div class="row"><span class="lbl">開始日</span><input type="date" id="expStart" value="${today()}"></div>
        <div class="row"><label class="small"><input type="checkbox" id="expSkipBase"> 基準期間を省く（すでに1週間以上記録がある場合）</label></div>
        <button class="btn primary wide" data-act="expStart">実験を始める</button>
      </section>`;
    }
    const t = today();
    const sugg = L.lunchSuggestion(E, t);
    const ranges = L.phaseRanges(E);
    const last = ranges[ranges.length - 1];
    return `
    <header class="top"><h1>🧪 昼ごはん実験</h1></header>
    ${sugg ? `<section class="card exp">
      <div class="small">${esc(L.phaseLabel(sugg.phase))}　${L.daysBetween(sugg.phase.from, t) + 1}/${sugg.phase.days}日目</div>
      <h2>今日の昼</h2>
      <p class="big">${esc(sugg.text)}</p>
      ${sugg.kcal ? `<p class="small">約${sugg.kcal}kcal</p>` : ''}
      ${sugg.note ? `<p class="small muted">${esc(sugg.note)}</p>` : ''}
      <div class="row">
        ${sugg.phase.kind !== 'baseline' && !(sugg.phase.kind === 'challenge' && L.CHALLENGES[sugg.phase.tag] && L.CHALLENGES[sugg.phase.tag].replace) ? '<button class="btn" data-act="expShuffle">別の案</button>' : ''}
        <button class="btn" data-act="expExclude">${E.excluded.includes(t) ? '除外を取り消す' : '今日は守れなかった（除外）'}</button>
      </div>
    </section>` : t > last.to ? `<section class="card exp"><b>すべての期間が終わりました。</b>結果を確認して「実験を終える」を押してください。</section>` : `<section class="card"><p>実験は ${fmtDay(E.start)} から始まります。</p></section>`}
    ${experimentSummary(E)}
    <section class="card">
      <div class="row">
        ${sugg ? '<button class="btn" data-act="expExtend">今の期間を2日延長</button><button class="btn" data-act="expSkip">今の期間を終える</button>' : ''}
        <button class="btn danger" data-act="expEnd">実験を終える</button>
      </div>
    </section>`;
  }

  function experimentSummary(E) {
    const ranges = L.phaseRanges(E);
    const t = today();
    const gentle = ranges.find(r => r.kind === 'gentle');
    const gRes = gentle ? L.phaseResult(S, E, gentle) : null;
    return `<section class="card"><h2>${E.active ? '進み具合' : '前回の実験結果'}</h2>
      ${ranges.map(r => {
        const res = L.phaseResult(S, E, r);
        const status = t > r.to ? '✅' : t >= r.from ? '▶' : '⏳';
        const j = r.kind === 'challenge' ? L.judge(res.rate, gRes && gRes.rate, res.days) : null;
        return `<div class="phase ${t >= r.from && t <= r.to ? 'now' : ''}">
          <span>${status}</span><span class="grow">${esc(L.phaseLabel(r))}<br><small class="muted">${fmtDay(r.from)}〜${fmtDay(r.to)}</small></span>
          <span class="right">${res.days ? `下痢 ${pct(res.rate)}<small> (${res.diarrhea}/${res.days}日)</small>` : '<small class="muted">—</small>'}
          ${j && j.level !== 'pending' ? `<br><b class="j ${j.level}">${j.text}</b>` : ''}</span></div>`;
      }).join('')}
      <p class="small muted">下痢率は「その日の昼12時〜翌日12時に⑥⑦があったか」で数えています。1日しか経っていない日は翌日に反映されます。</p>
    </section>`;
  }

  // ---------- 画面：定番 ----------
  function viewFavorites() {
    const favs = [...S.favorites].sort((a, b) => a.order - b.order);
    return `
    <header class="top"><h1>📋 定番メニュー</h1><button class="btn primary" data-act="newFav">＋追加</button></header>
    <section class="card">
      ${favs.map((f, i) => `
        <div class="item">
          <div class="body" data-act="editFav" data-id="${f.id}"><b>${esc(f.name)}</b> <span class="muted small">${f.slot ? L.SLOT_LABEL[f.slot] : ''} ${f.kcal}kcal・P${f.protein}g</span><div>${tagBadges(f.tags)}</div></div>
          <div class="updown"><button class="icon" data-act="favUp" data-id="${f.id}" ${i === 0 ? 'disabled' : ''}>▲</button><button class="icon" data-act="favDown" data-id="${f.id}" ${i === favs.length - 1 ? 'disabled' : ''}>▼</button></div>
        </div>`).join('') || '<p class="muted">定番がありません</p>'}
    </section>
    <p class="small muted pad">タップで編集。よく食べる時間を設定すると、記録画面でその時間帯のときに先頭に並びます。</p>`;
  }

  function openFavSheet(f) {
    draft = f ? { kind: 'fav', ...f, tags: [...f.tags] } : { kind: 'fav', name: '', slot: '', kcal: 0, protein: 0, fat: 0, tags: [] };
    renderFavSheet();
  }
  function renderFavSheet() {
    const d = draft;
    openSheet(`
      <div class="sheethead"><button class="icon" data-act="close">✕</button><h2>${d.id ? '定番を編集' : '定番を追加'}</h2>
        ${d.id ? '<button class="btn danger small" data-act="deleteFav">削除</button>' : '<span></span>'}</div>
      <div class="row"><span class="lbl">名前</span><input id="favName" value="${esc(d.name)}" placeholder="例：コンビニ肉そば"><button class="btn small" data-act="favGuess">推定</button></div>
      <div class="row"><span class="lbl">時間</span><div class="seg">${[['', 'なし'], ...SLOTS].map(([k, t]) => `<button data-act="favSlot" data-v="${k}" class="${d.slot === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>
      <div class="row nums">
        <label><input id="favKcal" type="number" inputmode="decimal" value="${d.kcal}">kcal</label>
        <label>P<input id="favP" type="number" inputmode="decimal" value="${d.protein}">g</label>
        <label>F<input id="favF" type="number" inputmode="decimal" value="${d.fat}">g</label>
      </div>
      <div class="chips tags">${L.TAGS.map(t => tagChip(t.key, d.tags.includes(t.key), 'favTag')).join('')}</div>
      <p class="small muted">「推定」を押すと、名前から栄養の目安とタグを入れます。</p>
      <div class="sheetfoot"><span class="grow"></span><button class="btn primary" data-act="saveFav">保存</button></div>`);
  }
  function readFavInputs() {
    draft.name = $('#favName').value.trim();
    draft.kcal = parseFloat($('#favKcal').value) || 0;
    draft.protein = parseFloat($('#favP').value) || 0;
    draft.fat = parseFloat($('#favF').value) || 0;
  }

  // ---------- 設定 ----------
  function openSettings() {
    draft = { kind: 'settings' };
    const s = S.settings;
    openSheet(`
      <div class="sheethead"><button class="icon" data-act="close">✕</button><h2>設定</h2><span></span></div>
      <h3>目標</h3>
      <div class="row nums">
        <label>エネルギー<input id="sK" type="number" value="${s.targetKcal}">kcal</label>
        <label>たんぱく質<input id="sP" type="number" value="${s.targetProtein}">g</label>
        <label>体重<input id="sW" type="number" step="0.5" value="${s.targetWeight}">kg</label>
      </div>
      <button class="btn" data-act="saveSettings">目標を保存</button>
      <h3>バックアップ</h3>
      <p class="small muted">データはこのiPhoneの中だけに保存されています。機種変更やデータ消失に備えて、ときどき書き出してください（「ファイル」アプリやiCloud Driveに保存できます）。</p>
      <div class="row"><button class="btn" data-act="exportJson">書き出す</button>
        <label class="btn">読み込む<input type="file" id="importFile" accept="application/json,.json" hidden></label></div>
      <p class="small muted">最後の書き出し：${S.lastBackup ? new Date(S.lastBackup).toLocaleString('ja-JP') : 'なし'}</p>
      <h3>その他</h3>
      <p class="small muted">記録件数：食事${S.meals.length}・便${S.stools.length}・体重${S.weights.length}</p>
      <button class="btn danger" data-act="wipe">すべてのデータを削除</button>
      <p class="small muted">カロリー・たんぱく質の値とタグは一般的な目安です。医学的な診断の代わりにはなりません。</p>`);
    $('#importFile').addEventListener('change', importJson);
  }

  function importJson(e) {
    const file = e.target.files[0]; if (!file) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const d = JSON.parse(r.result);
        if (!Array.isArray(d.meals) || !Array.isArray(d.stools)) throw new Error('形式が違います');
        if (!confirm(`食事${d.meals.length}件・便${d.stools.length}件のデータで置き換えます。よろしいですか？`)) return;
        S = sanitize(d);
        save(); closeSheet(); render(); toast('読み込みました');
      } catch (err) { alert('読み込めませんでした：' + err.message); }
    };
    r.readAsText(file);
  }

  // 読み込んだデータの型を整える（壊れた・改変されたファイル対策）
  function sanitize(d) {
    const def = defaults();
    const n = v => Number.isFinite(+v) ? +v : 0;
    const id = v => String(v || uid()).replace(/[^\w-]/g, '');
    const tags = t => (Array.isArray(t) ? t : []).filter(k => L.TAG_MAP[k]);
    const item = i => ({ name: String(i.name || ''), kcal: n(i.kcal), protein: n(i.protein), fat: n(i.fat), tags: tags(i.tags), qty: n(i.qty) || 1 });
    const slot = s => SLOTS.some(([k]) => k === s) ? s : '';
    return {
      ...def,
      meals: d.meals.map(m => ({ id: id(m.id), ts: n(m.ts), slot: slot(m.slot), items: (m.items || []).map(item) })),
      stools: d.stools.map(s => ({ id: id(s.id), ts: n(s.ts), type: Math.min(7, Math.max(1, Math.round(n(s.type)) || 4)), pain: n(s.pain) % 3, urgency: n(s.urgency) % 3, memo: String(s.memo || '') })),
      weights: (d.weights || []).filter(w => /^\d{4}-\d\d-\d\d$/.test(w.date)).map(w => ({ date: w.date, kg: n(w.kg) })),
      daily: Object.fromEntries(Object.entries(d.daily || {}).filter(([k]) => /^\d{4}-\d\d-\d\d$/.test(k)).map(([k, v]) => [k, { sleep: v.sleep == null ? null : n(v.sleep), stress: v.stress == null ? null : n(v.stress) % 3 }])),
      favorites: (d.favorites || []).map((f, i) => ({ ...item(f), id: id(f.id), slot: slot(f.slot), order: n(f.order ?? i) })),
      recent: (d.recent || []).map(item),
      experiment: d.experiment && Array.isArray(d.experiment.phases) ? {
        start: String(d.experiment.start), active: !!d.experiment.active,
        phases: d.experiment.phases.map(p => ({ kind: String(p.kind), tag: p.tag && L.TAG_MAP[p.tag] ? p.tag : undefined, days: Math.max(1, n(p.days)) })),
        excluded: (d.experiment.excluded || []).map(String), suggestShift: {},
      } : null,
      settings: { targetKcal: n(d.settings?.targetKcal) || def.settings.targetKcal, targetProtein: n(d.settings?.targetProtein) || def.settings.targetProtein, targetWeight: n(d.settings?.targetWeight) || def.settings.targetWeight },
      lastBackup: d.lastBackup ? n(d.lastBackup) : null,
    };
  }

  function copyText(text) {
    const done = () => toast('コピーしました。Claudeアプリに貼り付けてください');
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, () => fallback());
    else fallback();
    function fallback() {
      openSheet(`<div class="sheethead"><button class="icon" data-act="close">✕</button><h2>コピー</h2><span></span></div>
        <p class="small">全選択してコピーしてください。</p><textarea rows="14" id="cp">${esc(text)}</textarea>`);
      draft = { kind: 'copy' };
      setTimeout(() => { const t = $('#cp'); t.focus(); t.select(); }, 50);
    }
  }

  // ---------- 操作 ----------
  const actions = {
    tab(el) { ui.tab = el.dataset.tab; if (ui.tab === 'home') ui.day = today(); render(); window.scrollTo(0, 0); },
    close: closeSheet,
    dayPrev() { ui.day = L.addDays(ui.day, -1); render(); },
    dayNext() { if (ui.day < today()) { ui.day = L.addDays(ui.day, 1); render(); } },
    dayToday() { ui.day = today(); render(); },
    settings: openSettings,

    // 食事
    newMeal() { openMealSheet(null); },
    editMeal(el) { openMealSheet(S.meals.find(m => m.id === el.dataset.id)); },
    slot(el) { draft.slot = el.dataset.v; $('#slotSeg').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === draft.slot)); renderPickers(); },
    pickFav(el) { addDraftItem(S.favorites.find(f => f.id === el.dataset.id)); },
    pickRecent(el) { addDraftItem(S.recent.find(r => r.name === el.dataset.name)); },
    pickFood(el) {
      const n = el.dataset.name;
      addDraftItem(S.favorites.find(f => f.name === n) || S.recent.find(r => r.name === n) || L.FOODS.find(f => f.name === n));
      $('#q').value = ''; renderSugg();
    },
    addFree() {
      const q = $('#q').value.trim(); if (!q) return;
      addDraftItem(L.itemFromFreeText(q, [...S.favorites, ...S.recent]));
      $('#q').value = ''; renderSugg();
    },
    parsePaste() {
      const text = $('#pasteText').value; const name = $('#pasteName').value.trim();
      const r = L.parseLabel(text);
      if (!r.found) { alert('成分や原材料を読み取れませんでした。「エネルギー」「たんぱく質」などの文字が含まれているか確認してください。'); return; }
      const guess = name ? L.itemFromFreeText(name) : null;
      const tags = new Set([...r.tags, ...(guess ? guess.tags : [])]);
      addDraftItem({
        name: name || '商品（成分表示より）',
        kcal: r.kcal ?? (guess ? guess.kcal : 0), protein: r.protein ?? (guess ? guess.protein : 0), fat: r.fat ?? (guess ? guess.fat : 0),
        tags: L.TAGS.map(t => t.key).filter(k => tags.has(k)), fromPaste: true,
      });
      $('#pasteText').value = ''; $('#pasteName').value = ''; $('#pasteBox').open = false;
      if (r.kcal == null) toast('カロリーが読み取れませんでした。数値を確認してください');
    },
    qty(el) { const it = draft.items[+el.dataset.i]; it.qty = Math.max(0.5, r1(it.qty + parseFloat(el.dataset.d))); renderMealItems(); },
    removeItem(el) { draft.items.splice(+el.dataset.i, 1); renderMealItems(); },
    toggleItemTag(el) {
      const it = draft.items[+el.dataset.i]; const k = el.dataset.tag;
      it.tags = it.tags.includes(k) ? it.tags.filter(x => x !== k) : L.TAGS.map(t => t.key).filter(x => x === k || it.tags.includes(x));
      el.classList.toggle('on');
    },
    saveMeal() {
      const items = draft.items.map(({ name, kcal, protein, fat, tags, qty }) => ({ name, kcal: kcal || 0, protein: protein || 0, fat: fat || 0, tags, qty: qty || 1 }));
      const meal = { id: draft.editId || uid(), ts: tsOf(draft.day, draft.time), slot: draft.slot, items };
      if (draft.editId) S.meals = S.meals.map(m => m.id === draft.editId ? meal : m); else S.meals.push(meal);
      items.forEach(i => { S.recent = [{ name: i.name, kcal: i.kcal, protein: i.protein, fat: i.fat, tags: i.tags }, ...S.recent.filter(r => r.name !== i.name)].slice(0, 40); });
      draft.items.forEach(i => {
        if (i.fav && !S.favorites.some(f => f.name === i.name)) {
          S.favorites.push({ id: uid(), name: i.name, slot: draft.slot, kcal: i.kcal || 0, protein: i.protein || 0, fat: i.fat || 0, tags: i.tags, order: S.favorites.length });
        }
      });
      save(); closeSheet(); render(); toast('記録しました');
    },
    deleteMeal() { if (!confirm('この食事の記録を削除しますか？')) return; S.meals = S.meals.filter(m => m.id !== draft.editId); save(); closeSheet(); render(); },

    // お腹
    newStool() { openStoolSheet(null); },
    editStool(el) { openStoolSheet(S.stools.find(s => s.id === el.dataset.id)); },
    stoolOpt(el) { draft[el.dataset.f] = +el.dataset.v; el.parentElement.querySelectorAll('.chip').forEach(b => b.classList.toggle('on', b === el)); },
    stoolType(el) {
      const st = { id: draft.editId || uid(), ts: tsOf(draft.day, draft.time), type: +el.dataset.v, pain: draft.pain, urgency: draft.urgency, memo: draft.memo.trim() };
      if (draft.editId) S.stools = S.stools.map(s => s.id === draft.editId ? st : s); else S.stools.push(st);
      save(); closeSheet(); render(); toast(`記録しました（${st.type}：${L.BRISTOL[st.type]}）`);
    },
    deleteStool() { if (!confirm('この記録を削除しますか？')) return; S.stools = S.stools.filter(s => s.id !== draft.editId); save(); closeSheet(); render(); },

    // 体重・体調
    weight: openWeightSheet,
    saveWeight() {
      const kg = parseFloat($('#kg').value);
      if (!(kg > 20 && kg < 200)) { alert('体重を入力してください'); return; }
      S.weights = [...S.weights.filter(x => x.date !== ui.day), { date: ui.day, kg: r1(kg) }];
      save(); closeSheet(); render(); toast('保存しました');
    },
    deleteWeight() { S.weights = S.weights.filter(x => x.date !== ui.day); save(); closeSheet(); render(); },
    sleep(el) { const d = S.daily[ui.day] ||= {}; const v = +el.dataset.v; d.sleep = d.sleep === v ? null : v; save(); render(); },
    stress(el) { const d = S.daily[ui.day] ||= {}; const v = +el.dataset.v; d.stress = d.stress === v ? null : v; save(); render(); },

    // 分析
    range(el) { ui.analysisDays = +el.dataset.v; render(); },
    copyExport(el) { copyText(L.exportText(S, +el.dataset.v)); },

    // 実験
    expPick(el) {
      const k = el.dataset.tag; const cur = ui.expPick || [...L.DEFAULT_CHALLENGE_ORDER];
      ui.expPick = cur.includes(k) ? cur.filter(x => x !== k) : [...cur, k]; render();
    },
    expStart() {
      const pick = ui.expPick || L.DEFAULT_CHALLENGE_ORDER;
      if (!pick.length) { alert('試す食品を1つ以上選んでください'); return; }
      const e = L.newExperiment($('#expStart').value || today(), pick);
      if ($('#expSkipBase').checked) e.phases.shift();
      S.experiment = e; save(); render(); toast('実験を始めました');
    },
    expShuffle() { const t = today(); S.experiment.suggestShift[t] = (S.experiment.suggestShift[t] || 0) + 1; save(); render(); },
    expExclude() {
      const t = today(); const ex = S.experiment.excluded;
      S.experiment.excluded = ex.includes(t) ? ex.filter(x => x !== t) : [...ex, t]; save(); render();
    },
    expExtend() { const p = L.currentPhase(S.experiment, today()); S.experiment.phases[p.index].days += 2; save(); render(); toast('2日延長しました'); },
    expSkip() {
      const p = L.currentPhase(S.experiment, today());
      if (!confirm('今の期間を今日で終えて、明日から次の期間に進みますか？')) return;
      S.experiment.phases[p.index].days = L.daysBetween(p.from, today()) + 1; save(); render();
    },
    expEnd() { if (!confirm('実験を終えますか？（結果は次に始めるまで表示されます）')) return; S.experiment.active = false; save(); render(); },

    // 定番
    newFav() { openFavSheet(null); },
    editFav(el) { openFavSheet(S.favorites.find(f => f.id === el.dataset.id)); },
    favSlot(el) { readFavInputs(); draft.slot = el.dataset.v; renderFavSheet(); },
    favTag(el) { const k = el.dataset.tag; draft.tags = draft.tags.includes(k) ? draft.tags.filter(x => x !== k) : L.TAGS.map(t => t.key).filter(x => x === k || draft.tags.includes(x)); el.classList.toggle('on'); },
    favGuess() {
      readFavInputs(); if (!draft.name) return;
      const g = L.itemFromFreeText(draft.name);
      Object.assign(draft, { kcal: g.kcal, protein: g.protein, fat: g.fat, tags: g.tags }); renderFavSheet();
      if (!g.kcal) toast('辞書にない料理です。カロリーは手入力してください');
    },
    saveFav() {
      readFavInputs(); if (!draft.name) { alert('名前を入力してください'); return; }
      const { kind, ...f } = draft;
      if (f.id) S.favorites = S.favorites.map(x => x.id === f.id ? f : x);
      else S.favorites.push({ ...f, id: uid(), order: Math.max(-1, ...S.favorites.map(x => x.order)) + 1 });
      save(); closeSheet(); render(); toast('保存しました');
    },
    deleteFav() { if (!confirm('この定番を削除しますか？（過去の記録は残ります）')) return; S.favorites = S.favorites.filter(f => f.id !== draft.id); save(); closeSheet(); render(); },
    favUp(el) { moveFav(el.dataset.id, -1); },
    favDown(el) { moveFav(el.dataset.id, 1); },

    // 設定
    saveSettings() {
      S.settings.targetKcal = parseInt($('#sK').value) || 2700;
      S.settings.targetProtein = parseInt($('#sP').value) || 100;
      S.settings.targetWeight = parseFloat($('#sW').value) || 63;
      save(); render(); toast('保存しました');
    },
    exportJson() {
      S.lastBackup = Date.now(); save();
      const blob = new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `onaka-log-${today()}.json`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    },
    wipe() {
      if (!confirm('すべての記録を削除します。元に戻せません。先にバックアップを書き出しましたか？')) return;
      if (!confirm('本当に削除しますか？')) return;
      localStorage.removeItem(KEY); S = load(); closeSheet(); render(); toast('削除しました');
    },
  };

  function moveFav(id, dir) {
    const favs = [...S.favorites].sort((a, b) => a.order - b.order);
    const i = favs.findIndex(f => f.id === id); const j = i + dir;
    if (j < 0 || j >= favs.length) return;
    [favs[i], favs[j]] = [favs[j], favs[i]];
    favs.forEach((f, k) => { f.order = k; });
    S.favorites = favs; save(); render();
  }

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (el && actions[el.dataset.act]) { e.preventDefault(); actions[el.dataset.act](el, e); return; }
    const tab = e.target.closest('[data-tab]');
    if (tab) actions.tab(tab);
  });
  $('#overlay').addEventListener('click', e => { if (e.target.id === 'overlay') closeSheet(); });

  // ---------- 描画 ----------
  function render() {
    const v = { home: viewHome, analysis: viewAnalysis, experiment: viewExperiment, favorites: viewFavorites }[ui.tab];
    $('#main').innerHTML = v();
    document.querySelectorAll('#tabbar button').forEach(b => b.classList.toggle('on', b.dataset.tab === ui.tab));
  }

  // 日付が変わったまま開きっぱなしでも「今日」を追従する
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !draft) { if (ui.tab === 'home' && ui.day < today() && ui._lastToday !== today()) ui.day = today(); ui._lastToday = today(); render(); }
  });
  ui._lastToday = today();
  render();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
