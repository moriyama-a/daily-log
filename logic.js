/* おなかログ：画面に依存しないロジック（Node からもテスト可能） */
(function (root) {
  'use strict';

  // ---------- タグ定義 ----------
  const TAGS = [
    { key: 'wheat', label: '小麦', emoji: '🌾' },
    { key: 'dairy', label: '乳製品', emoji: '🥛' },
    { key: 'bean', label: '豆類', emoji: '🫘' },
    { key: 'anko', label: 'あんこ', emoji: '🍡' },
    { key: 'onion', label: '玉ねぎ・にんにく', emoji: '🧅' },
    { key: 'fat', label: '脂っこい', emoji: '🍤' },
    { key: 'spicy', label: '辛い', emoji: '🌶️' },
    { key: 'caffeine', label: 'カフェイン', emoji: '☕' },
    { key: 'alcohol', label: 'アルコール', emoji: '🍺' },
    { key: 'sweetener', label: '甘味料', emoji: '🧪' },
    { key: 'cold', label: '冷たい', emoji: '🧊' },
  ];
  const TAG_MAP = Object.fromEntries(TAGS.map(t => [t.key, t]));

  // ---------- 料理辞書（1人前の概算。kcal / たんぱく質g / 脂質g） ----------
  const F = (name, kcal, protein, fat, tags, slot) => ({ name, kcal, protein, fat, tags: tags || [], slot: slot || '' });
  const FOODS = [
    // ご飯もの・丼
    F('納豆卵かけご飯', 330, 16, 10, ['bean'], 'breakfast'),
    F('ご飯(150g)', 234, 4, 0.5, []),
    F('ご飯大盛り(250g)', 390, 6, 0.8, []),
    F('おにぎり(鮭)', 180, 5, 1.5, []),
    F('おにぎり(梅)', 170, 3, 0.5, []),
    F('おにぎり(昆布)', 175, 3.5, 0.5, []),
    F('おにぎり(ツナマヨ)', 230, 5, 8, []),
    F('赤飯おにぎり', 200, 4, 1, ['bean']),
    F('親子丼', 650, 28, 18, ['onion']),
    F('牛丼(並)', 650, 20, 22, ['onion', 'fat']),
    F('カツ丼', 900, 30, 30, ['wheat', 'fat', 'onion']),
    F('天丼', 800, 20, 25, ['wheat', 'fat']),
    F('海鮮丼', 550, 25, 8, []),
    F('ネギトロ丼', 600, 20, 18, []),
    F('カレーライス', 750, 18, 25, ['wheat', 'onion', 'spicy', 'fat']),
    F('カツカレー', 1000, 28, 40, ['wheat', 'onion', 'spicy', 'fat']),
    F('チャーハン', 650, 15, 22, ['fat']),
    F('オムライス', 700, 20, 25, ['onion', 'dairy']),
    // 麺
    F('肉そば(コンビニ冷)', 500, 22, 10, ['wheat', 'cold']),
    F('かけそば', 350, 12, 2, ['wheat']),
    F('ざるそば', 330, 12, 2, ['wheat', 'cold']),
    F('天ぷらそば', 550, 15, 20, ['wheat', 'fat']),
    F('かけうどん', 350, 9, 1, ['wheat']),
    F('きつねうどん', 450, 13, 8, ['wheat', 'bean']),
    F('肉うどん', 550, 20, 12, ['wheat']),
    F('冷やし中華', 550, 18, 12, ['wheat', 'cold']),
    F('ラーメン(醤油)', 500, 20, 15, ['wheat', 'onion']),
    F('ラーメン(味噌)', 650, 25, 22, ['wheat', 'onion', 'fat']),
    F('ラーメン(豚骨)', 650, 25, 28, ['wheat', 'onion', 'fat']),
    F('つけ麺', 750, 30, 18, ['wheat', 'onion']),
    F('焼きそば', 600, 15, 22, ['wheat', 'onion', 'fat']),
    F('パスタ(ミートソース)', 650, 22, 18, ['wheat', 'onion']),
    F('パスタ(ナポリタン)', 650, 18, 20, ['wheat', 'onion']),
    F('パスタ(カルボナーラ)', 800, 25, 35, ['wheat', 'dairy', 'fat']),
    F('パスタ(ペペロンチーノ)', 600, 15, 22, ['wheat', 'onion', 'spicy', 'fat']),
    F('パスタ(たらこ・明太子)', 600, 20, 18, ['wheat', 'dairy']),
    // パン
    F('食パン(6枚切1枚)', 150, 5, 2.5, ['wheat']),
    F('メロンパン', 400, 7, 15, ['wheat', 'dairy']),
    F('サンドイッチ(ミックス)', 350, 13, 18, ['wheat', 'dairy']),
    F('カレーパン', 320, 6, 18, ['wheat', 'fat', 'spicy']),
    F('あんぱん', 280, 7, 5, ['wheat', 'anko']),
    // 弁当・おかず
    F('お弁当(手作り)', 650, 22, 18, [], 'lunch'),
    F('幕の内弁当', 700, 22, 20, []),
    F('のり弁', 700, 18, 25, ['wheat', 'fat']),
    F('唐揚げ弁当', 900, 30, 35, ['wheat', 'fat']),
    F('焼き鮭', 180, 22, 9, []),
    F('焼き鳥(塩・3本)', 250, 22, 15, []),
    F('サラダチキン', 120, 25, 1.5, []),
    F('ゆで卵', 80, 6, 5, []),
    F('卵焼き', 120, 7, 8, []),
    F('冷奴', 90, 8, 5, ['bean', 'cold']),
    F('唐揚げ(5個)', 400, 25, 25, ['wheat', 'fat']),
    F('とんかつ', 500, 22, 35, ['wheat', 'fat']),
    F('ハンバーグ', 450, 22, 30, ['onion', 'fat']),
    F('餃子(6個)', 350, 13, 18, ['wheat', 'onion', 'fat']),
    F('生姜焼き', 400, 20, 25, ['onion', 'fat']),
    F('フライドポテト(M)', 410, 5, 21, ['fat']),
    F('サラダ', 50, 1, 3, ['cold']),
    F('味噌汁', 40, 3, 1, []),
    F('豚汁', 120, 7, 6, ['onion']),
    // 間食・甘いもの
    F('どら焼き', 290, 6.5, 3, ['wheat', 'anko'], 'snack'),
    F('まんじゅう', 180, 4, 0.5, ['wheat', 'anko'], 'snack'),
    F('大福', 240, 4.5, 0.5, ['anko'], 'snack'),
    F('おはぎ', 220, 4, 1, ['anko'], 'snack'),
    F('羊羹', 170, 2, 0.1, ['anko'], 'snack'),
    F('みたらし団子', 200, 3, 0.5, [], 'snack'),
    F('カステラ', 160, 3, 2, ['wheat'], 'snack'),
    F('せんべい', 100, 2, 0.5, [], 'snack'),
    F('ポテトチップス(小袋)', 330, 3, 21, ['fat'], 'snack'),
    F('チョコレート(板1/2)', 280, 3.5, 17, ['dairy'], 'snack'),
    F('アイスクリーム', 250, 4, 13, ['dairy', 'cold'], 'snack'),
    F('ヨーグルト', 100, 4, 3, ['dairy'], 'snack'),
    F('バナナ', 90, 1, 0.2, [], 'snack'),
    F('焼き芋', 260, 2, 0.4, [], 'snack'),
    F('ナッツ(30g)', 180, 6, 16, [], 'snack'),
    F('プロテイン(水割り)', 110, 20, 1.5, [], 'snack'),
    F('プロテイン(牛乳割り)', 250, 27, 9, ['dairy'], 'snack'),
    // 飲み物
    F('牛乳(200ml)', 135, 6.6, 7.6, ['dairy']),
    F('コーヒー(ブラック)', 10, 0.5, 0, ['caffeine']),
    F('アイスコーヒー', 10, 0.5, 0, ['caffeine', 'cold']),
    F('カフェラテ', 130, 6, 7, ['caffeine', 'dairy']),
    F('緑茶', 0, 0, 0, ['caffeine']),
    F('エナジードリンク', 120, 0, 0, ['caffeine']),
    F('ゼロカロリー飲料', 0, 0, 0, ['sweetener', 'cold']),
    F('ビール(350ml)', 140, 1, 0, ['alcohol', 'cold']),
    F('ハイボール', 70, 0, 0, ['alcohol', 'cold']),
    F('日本酒(1合)', 190, 0.5, 0, ['alcohol']),
  ];

  // 初回起動時の定番メニュー
  const DEFAULT_FAVORITES = ['納豆卵かけご飯', 'お弁当(手作り)', 'おにぎり(鮭)', 'どら焼き', 'まんじゅう'];

  // ---------- 文字の正規化 ----------
  function normalize(s) {
    return String(s || '')
      .replace(/[！-～]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
      .replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60))
      .replace(/\s+/g, '')
      .toLowerCase();
  }

  function searchFoods(query, extra) {
    const q = normalize(query);
    if (!q) return [];
    const pool = [...(extra || []), ...FOODS];
    const seen = new Set();
    const out = [];
    for (const f of pool) {
      if (seen.has(f.name)) continue;
      if (normalize(f.name).includes(q)) { seen.add(f.name); out.push(f); }
    }
    return out.slice(0, 8);
  }

  // ---------- 料理名からタグを推定 ----------
  const NAME_RULES = {
    wheat: /パン|麺|うどん|そば|蕎麦|ラーメン|らーめん|パスタ|スパゲ|ピザ|餃子|ぎょうざ|天ぷら|天丼|天そば|天うどん|フライ|カツ|かつ丼|唐揚|から揚|からあげ|お好み|たこ焼|ケーキ|クッキー|ドーナツ|カステラ|どら焼|まんじゅう|饅頭|ナン|グラタン|シチュー|カレー|焼きそば|中華まん|肉まん|ワッフル|パンケーキ|ホットケーキ|ビスケット|コロッケ|春巻|ちくわ|麩/,
    dairy: /牛乳|ミルク|チーズ|ヨーグルト|クリーム|バター|ラテ|グラタン|シチュー|カルボナーラ|アイス(?!コーヒー|ティー)|ピザ|ドリア|オレ|プリン/,
    bean: /納豆|豆腐|冷奴|大豆|きつね|油揚|厚揚|豆乳|枝豆|ひよこ豆|レンズ豆|おから|赤飯|がんも/,
    anko: /あんこ|こしあん|つぶあん|餡|どら焼|まんじゅう|饅頭|大福|おはぎ|ぼたもち|羊羹|ようかん|たい焼|今川焼|あんぱん|最中|ぜんざい|おしるこ|汁粉/,
    onion: /玉ねぎ|たまねぎ|玉葱|オニオン|にんにく|ニンニク|ガーリック|親子丼|牛丼|カレー|ハンバーグ|餃子|生姜焼|ペペロンチーノ|ミートソース|ナポリタン|ラーメン|すき焼|豚汁|カツ丼|かつ丼/,
    fat: /揚|フライ|天ぷら|天丼|カツ|かつ丼|唐揚|から揚|からあげ|コロッケ|ポテト|豚骨|とんこつ|背脂|マヨ|ラード|ホルモン|カルビ|バラ|ポテチ|チャーハン|炒飯/,
    spicy: /辛|カレー|キムチ|麻婆|担々|坦々|担担|唐辛子|ラー油|チゲ|ペペロンチーノ|タンドリー|ハバネロ/,
    caffeine: /コーヒー|珈琲|ラテ|カフェ|緑茶|紅茶|ほうじ茶|抹茶|エナジー|コーラ|ウーロン|烏龍/,
    alcohol: /ビール|酒|ハイボール|ワイン|チューハイ|サワー|焼酎|ウイスキー|ウィスキー|梅酒|カクテル/,
    sweetener: /ゼロ|ノンシュガー|シュガーレス|糖類ゼロ|ガム|ソルビトール|キシリトール|マルチトール|スクラロース|アスパルテーム|アセスルファム/,
    cold: /冷|アイス|ざる|かき氷|ビール|フラッペ|スムージー|ハイボール|サワー|チューハイ/,
  };

  function guessTagsFromName(name) {
    const s = String(name || '');
    // 「甘酒」「酒粕」はアルコール扱いにしない
    const tags = [];
    for (const [key, re] of Object.entries(NAME_RULES)) {
      if (key === 'alcohol' && /甘酒|酒粕/.test(s) && !/ビール|ハイボール|ワイン|焼酎/.test(s)) continue;
      if (re.test(s)) tags.push(key);
    }
    return tags;
  }

  // 自由入力：辞書に一致すればその値、なければタグだけ推定
  function itemFromFreeText(name, extraPool) {
    const n = normalize(name);
    const pool = [...(extraPool || []), ...FOODS];
    const exact = pool.find(f => normalize(f.name) === n);
    if (exact) return { name: exact.name, kcal: exact.kcal, protein: exact.protein, fat: exact.fat, tags: [...exact.tags], qty: 1 };
    // 部分一致で最も長い辞書名を栄養の目安に使う（例：「コンビニの親子丼」→ 親子丼）
    let best = null;
    for (const f of FOODS) {
      const base = normalize(f.name.replace(/\(.*?\)/g, ''));
      if (base.length >= 2 && n.includes(base) && (!best || base.length > normalize(best.name.replace(/\(.*?\)/g, '')).length)) best = f;
    }
    const tags = new Set(guessTagsFromName(name));
    if (best) best.tags.forEach(t => tags.add(t));
    return {
      name: String(name).trim(),
      kcal: best ? best.kcal : 0,
      protein: best ? best.protein : 0,
      fat: best ? best.fat : 0,
      tags: TAGS.map(t => t.key).filter(k => tags.has(k)),
      qty: 1,
      estimated: !!best,
    };
  }

  // ---------- 成分表示・原材料の貼り付け解析 ----------
  function toHalf(s) {
    return String(s || '')
      .replace(/[０-９．，]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0))
      .replace(/[ｇＧ]/g, 'g')
      .replace(/ｋｃａｌ|ｋcal|Kcal|KCAL/g, 'kcal');
  }

  function num(re, s) {
    const m = s.match(re);
    return m ? Math.round(parseFloat(m[1].replace(/,/g, '')) * 10) / 10 : null;
  }

  function parseLabel(text) {
    const s = toHalf(text).replace(/\r/g, '');
    const flat = s.replace(/\s+/g, '');
    const kcal = num(/(?:エネルギー|熱量)[^\d]{0,12}([\d,.]+)kcal/, flat) ?? num(/([\d,.]+)kcal/, flat);
    const protein = num(/(?:たんぱく質|タンパク質|蛋白質)[^\d]{0,8}([\d.]+)g/, flat);
    const fat = num(/脂質[^\d]{0,8}([\d.]+)g/, flat);
    const carb = num(/炭水化物[^\d]{0,8}([\d.]+)g/, flat);
    const salt = num(/食塩相当量[^\d]{0,8}([\d.]+)g/, flat);

    // 「（一部に小麦・乳成分・大豆を含む）」のアレルギー表示を取り出す
    const allergenParts = [];
    const withoutAllergen = flat.replace(/[（(]一部に([^）)]*)を含む[）)]/g, (_, a) => { allergenParts.push(a); return ''; });
    const allergen = allergenParts.join('・');

    const tags = new Set();
    if (/小麦/.test(flat)) tags.add('wheat');
    if (/乳成分|乳製品|牛乳|チーズ|バター|クリーム|脱脂粉乳|全粉乳|乳糖|ホエイ|乳清|生乳|ヨーグルト|練乳/.test(flat)) tags.add('dairy');
    // 大豆はアレルギー表示だけだと醤油由来のことが多いので、原材料本文にあるときだけ
    if (/大豆(?!油)|納豆|豆腐|おから|豆乳|えんどう|ひよこ豆|油揚/.test(withoutAllergen.replace(/しょうゆ|醤油|味噌|みそ/g, ''))) tags.add('bean');
    if (/小豆|あん|餡/.test(withoutAllergen.replace(/あんかけ/g, ''))) tags.add('anko');
    if (/玉ねぎ|たまねぎ|玉葱|オニオン|にんにく|ニンニク|ガーリック/.test(flat)) tags.add('onion');
    if (/唐辛子|豆板醤|コチュジャン|ラー油|カレー粉|ハバネロ|チリ/.test(flat)) tags.add('spicy');
    if (/コーヒー|カフェイン|緑茶|紅茶/.test(withoutAllergen)) tags.add('caffeine');
    if (/ソルビトール|キシリトール|マルチトール|還元水あめ|スクラロース|アスパルテーム|アセスルファム|甘味料/.test(flat)) tags.add('sweetener');
    if (fat != null && fat >= 20) tags.add('fat');

    return {
      kcal, protein, fat, carb, salt, allergen,
      tags: TAGS.map(t => t.key).filter(k => tags.has(k)),
      found: kcal != null || protein != null || fat != null || tags.size > 0,
    };
  }

  // ---------- 日付 ----------
  const pad = n => String(n).padStart(2, '0');
  function dateKey(d) { d = new Date(d); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
  function parseKey(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); }
  function addDays(k, n) { const d = parseKey(k); d.setDate(d.getDate() + n); return dateKey(d); }
  function daysBetween(a, b) { return Math.round((parseKey(b) - parseKey(a)) / 86400000); }
  const HOUR = 3600000;

  // ---------- 分析 ----------
  const isDiarrhea = s => s.type >= 6;

  // 食事か便の記録がある日 = 記録した日
  function loggedDays(data) {
    const set = new Set();
    data.meals.forEach(m => set.add(dateKey(m.ts)));
    data.stools.forEach(s => set.add(dateKey(s.ts)));
    return [...set].sort();
  }

  function diarrheaBetween(data, from, to) {
    return data.stools.some(s => isDiarrhea(s) && s.ts > from && s.ts <= to);
  }

  // 対象日：記録があり、観察窓（24時間）が終わっている日
  function targetDays(data, opt) {
    const now = opt && opt.now || Date.now();
    let days = loggedDays(data).filter(k => parseKey(k).getTime() + 36 * HOUR <= now);
    if (opt && opt.sinceKey) days = days.filter(k => k >= opt.sinceKey);
    return days;
  }

  // 各タグ・要因ごとに「当てはまる日」と「当てはまらない日」の下痢率を比べる
  function analyzeTags(data, opt) {
    const days = targetDays(data, opt);
    const mealsByDay = {};
    data.meals.forEach(m => { (mealsByDay[dateKey(m.ts)] ||= []).push(m); });

    const factors = TAGS.map(t => ({
      key: t.key, label: `${t.emoji} ${t.label}`,
      exposure(day) {
        const ms = (mealsByDay[day] || []).filter(m => m.items.some(i => (i.tags || []).includes(t.key)));
        return ms.length ? Math.min(...ms.map(m => m.ts)) : null;
      },
    }));
    factors.push({
      key: 'sleep', label: '😴 睡眠6時間未満',
      exposure(day) { const d = data.daily[day]; return d && d.sleep != null && d.sleep < 6 ? parseKey(day).getTime() : null; },
      noonAnchor: false,
    });
    factors.push({
      key: 'stress', label: '😣 ストレス高',
      exposure(day) { const d = data.daily[day]; return d && d.stress === 2 ? parseKey(day).getTime() + 12 * HOUR : null; },
    });

    return factors.map(f => {
      let ex = 0, exD = 0, un = 0, unD = 0;
      for (const day of days) {
        const t = f.exposure(day);
        if (f.key === 'sleep') {
          const d = data.daily[day];
          if (!d || d.sleep == null) continue; // 睡眠を記録していない日は比較から外す
        }
        if (f.key === 'stress') {
          const d = data.daily[day];
          if (!d || d.stress == null) continue;
        }
        if (t != null) {
          ex++;
          if (diarrheaBetween(data, t + HOUR, t + 24 * HOUR)) exD++;
        } else {
          un++;
          const base = f.key === 'sleep' ? parseKey(day).getTime() : parseKey(day).getTime() + 12 * HOUR;
          if (diarrheaBetween(data, base, base + 24 * HOUR)) unD++;
        }
      }
      const enough = ex >= 3 && un >= 3;
      const exRate = ex ? exD / ex : null;
      const unRate = un ? unD / un : null;
      return {
        key: f.key, label: f.label, exposedDays: ex, exposedDiarrhea: exD, otherDays: un, otherDiarrhea: unD,
        exRate, unRate, diff: enough ? exRate - unRate : null, enough,
        need: Math.max(0, 3 - ex) + Math.max(0, 3 - un),
      };
    }).sort((a, b) => (b.diff ?? -9) - (a.diff ?? -9));
  }

  // 日ごとの結果（昼12時〜翌12時に下痢があったか）
  function dayOutcome(data, day) {
    const base = parseKey(day).getTime() + 12 * HOUR;
    return diarrheaBetween(data, base, base + 24 * HOUR);
  }

  // 週ごとの下痢日の割合（その日のうちに⑥⑦が1回以上）
  function weeklyRates(data, weeks) {
    const today = dateKey(Date.now());
    const logged = new Set(loggedDays(data));
    const out = [];
    for (let w = weeks - 1; w >= 0; w--) {
      const end = addDays(today, -7 * w);
      const start = addDays(end, -6);
      let n = 0, d = 0;
      for (let i = 0; i < 7; i++) {
        const k = addDays(start, i);
        if (!logged.has(k)) continue;
        n++;
        if (data.stools.some(s => isDiarrhea(s) && dateKey(s.ts) === k)) d++;
      }
      out.push({ start, end, days: n, rate: n ? d / n : null });
    }
    return out;
  }

  function movingAverage(weights, window) {
    const sorted = [...weights].sort((a, b) => a.date < b.date ? -1 : 1);
    return sorted.map(w => {
      const from = addDays(w.date, -(window - 1));
      const xs = sorted.filter(x => x.date >= from && x.date <= w.date).map(x => x.kg);
      return { date: w.date, kg: w.kg, avg: xs.reduce((a, b) => a + b, 0) / xs.length };
    });
  }

  function dayTotals(data, day) {
    let kcal = 0, protein = 0, fat = 0;
    data.meals.filter(m => dateKey(m.ts) === day).forEach(m => m.items.forEach(i => {
      const q = i.qty || 1;
      kcal += (i.kcal || 0) * q; protein += (i.protein || 0) * q; fat += (i.fat || 0) * q;
    }));
    return { kcal: Math.round(kcal), protein: Math.round(protein), fat: Math.round(fat) };
  }

  // ---------- 昼ごはん実験 ----------
  const GENTLE_LUNCHES = [
    { text: 'おにぎり2個（鮭・梅）＋焼き鳥（塩）＋ゆで卵', kcal: 680 },
    { text: '焼き鮭弁当（揚げ物なし）＋ゆで卵', kcal: 650 },
    { text: '海鮮丼（またはネギトロ丼）＋味噌汁', kcal: 600 },
    { text: 'おにぎり2個（鮭・昆布）＋サラダチキン＋バナナ', kcal: 570 },
    { text: 'ご飯大盛り＋焼き鳥（塩）＋卵焼き', kcal: 760 },
  ];
  const CHALLENGES = {
    anko: { food: '大福1個（小麦を含まないあんこ菓子）', kcal: 240 },
    wheat: { food: 'かけうどん1杯（やさしい昼のご飯を半分に）', kcal: 350 },
    dairy: { food: '牛乳200ml（またはヨーグルト1個）', kcal: 135 },
    fat: { food: 'フライドポテトM（または揚げ物1品）', kcal: 410 },
    onion: { food: '親子丼（やさしい昼の代わりに。玉ねぎ入り）', kcal: 650, replace: true },
    cold: { food: '冷たい飲み物500ml（水やお茶以外の冷たいもの）', kcal: 0 },
    spicy: { food: '辛いもの1品（キムチ以外の唐辛子系）', kcal: 100 },
  };
  const DEFAULT_CHALLENGE_ORDER = ['anko', 'wheat', 'dairy', 'fat', 'onion'];

  function newExperiment(startKey, challengeKeys) {
    const phases = [
      { kind: 'baseline', days: 7 },
      { kind: 'gentle', days: 4 },
      ...challengeKeys.map(tag => ({ kind: 'challenge', tag, days: 3 })),
    ];
    return { start: startKey, phases, excluded: [], active: true, suggestShift: {} };
  }

  function phaseRanges(exp) {
    let cur = exp.start;
    return exp.phases.map((p, i) => {
      const r = { ...p, index: i, from: cur, to: addDays(cur, p.days - 1) };
      cur = addDays(cur, p.days);
      return r;
    });
  }

  function phaseLabel(p) {
    if (p.kind === 'baseline') return '基準期間（いつも通り）';
    if (p.kind === 'gentle') return 'やさしい昼ごはん';
    const t = TAG_MAP[p.tag];
    return `${t ? t.emoji + ' ' + t.label : p.tag}を追加`;
  }

  function currentPhase(exp, todayKey) {
    return phaseRanges(exp).find(r => todayKey >= r.from && todayKey <= r.to) || null;
  }

  function phaseResult(data, exp, p, now) {
    const logged = new Set(loggedDays(data));
    let n = 0, d = 0;
    for (let k = p.from; k <= p.to; k = addDays(k, 1)) {
      if (exp.excluded.includes(k) || !logged.has(k)) continue;
      if (parseKey(k).getTime() + 36 * HOUR > (now || Date.now())) continue;
      n++;
      if (dayOutcome(data, k)) d++;
    }
    return { days: n, diarrhea: d, rate: n ? d / n : null };
  }

  function judge(challengeRate, gentleRate, days) {
    if (challengeRate == null || gentleRate == null || days < 2) return { level: 'pending', text: 'データ待ち' };
    const diff = challengeRate - gentleRate;
    if (diff >= 0.34) return { level: 'bad', text: '影響ありの疑い' };
    if (diff <= 0.1) return { level: 'ok', text: '影響は小さそう' };
    return { level: 'maybe', text: '判断保留（延長がおすすめ）' };
  }

  function lunchSuggestion(exp, todayKey) {
    const p = currentPhase(exp, todayKey);
    if (!p) return null;
    if (p.kind === 'baseline') return { phase: p, text: 'いつも通りに食べて、全部記録してください（普段の状態を測る期間です）', kcal: null };
    const idx = (daysBetween(exp.start, todayKey) + (exp.suggestShift[todayKey] || 0)) % GENTLE_LUNCHES.length;
    const base = GENTLE_LUNCHES[idx];
    if (p.kind === 'gentle') return { phase: p, text: base.text, kcal: base.kcal, note: 'パン・麺・あんこ・乳製品・揚げ物・玉ねぎ入りの味付けは避けてください' };
    const c = CHALLENGES[p.tag] || { food: '対象の食品', kcal: 0 };
    if (c.replace) return { phase: p, text: c.food, kcal: c.kcal, test: c.food, note: '試す食品以外は、やさしい昼ごはんと同じ条件にしてください' };
    return { phase: p, text: `${base.text}＋${c.food}`, kcal: base.kcal + c.kcal, test: c.food, note: '試す食品以外は、やさしい昼ごはんと同じ条件にしてください' };
  }

  // ---------- Claude 分析用テキスト ----------
  const SLOT_LABEL = { breakfast: '朝', lunch: '昼', dinner: '夜', snack: '間食' };
  const BRISTOL = ['', 'コロコロ', 'かたい', 'ややかたい', 'ふつう', 'やわらかい', '泥状', '水状'];
  const hm = ts => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };

  function exportText(data, days) {
    const today = dateKey(Date.now());
    const from = addDays(today, -(days - 1));
    const lines = [];
    lines.push('# おなかログ（食事・便・体調の記録）');
    lines.push('過敏性腸症候群（下痢型）の傾向があり、内視鏡検査では異常なし。増量（筋肉を付けて体重を増やす）も目標。');
    lines.push('便の形はブリストル便形状スケール（1〜7、6・7が下痢）。食事のタグは目安で、自動推定を含む。');
    lines.push('お願い：夜ごはん・睡眠・ストレスなどの交絡要因も考慮して、下痢に関係していそうな食品や条件、次に昼ごはんで試すべき食品を1つ、理由とともに提案してください。');
    lines.push('');
    for (let k = from; k <= today; k = addDays(k, 1)) {
      const meals = data.meals.filter(m => dateKey(m.ts) === k).sort((a, b) => a.ts - b.ts);
      const stools = data.stools.filter(s => dateKey(s.ts) === k).sort((a, b) => a.ts - b.ts);
      const dl = data.daily[k] || {};
      const w = data.weights.find(x => x.date === k);
      if (!meals.length && !stools.length && !w && dl.sleep == null && dl.stress == null) continue;
      const tot = dayTotals(data, k);
      const head = [`## ${k}`];
      if (dl.sleep != null) head.push(`睡眠${dl.sleep}h`);
      if (dl.stress != null) head.push(`ストレス${['低', '中', '高'][dl.stress]}`);
      if (w) head.push(`体重${w.kg}kg`);
      head.push(`計${tot.kcal}kcal/たんぱく質${tot.protein}g`);
      lines.push(head.join(' '));
      meals.forEach(m => {
        const items = m.items.map(i => `${i.name}${(i.qty || 1) !== 1 ? '×' + i.qty : ''}${i.tags && i.tags.length ? '[' + i.tags.map(t => TAG_MAP[t] ? TAG_MAP[t].label : t).join('・') + ']' : ''}`).join('、');
        lines.push(`- ${hm(m.ts)} ${SLOT_LABEL[m.slot] || ''}：${items}`);
      });
      stools.forEach(s => {
        const extra = [];
        if (s.pain) extra.push(`腹痛${['なし', '少し', '強い'][s.pain]}`);
        if (s.urgency) extra.push(['', '急ぎ', '我慢不可'][s.urgency]);
        if (s.memo) extra.push(s.memo);
        lines.push(`- ${hm(s.ts)} 便：${s.type}（${BRISTOL[s.type]}）${extra.length ? ' ' + extra.join('・') : ''}`);
      });
      lines.push('');
    }
    return lines.join('\n');
  }

  const api = {
    TAGS, TAG_MAP, FOODS, DEFAULT_FAVORITES, GENTLE_LUNCHES, CHALLENGES, DEFAULT_CHALLENGE_ORDER, SLOT_LABEL, BRISTOL,
    normalize, searchFoods, guessTagsFromName, itemFromFreeText, parseLabel,
    dateKey, parseKey, addDays, daysBetween, hm, HOUR,
    isDiarrhea, loggedDays, analyzeTags, dayOutcome, weeklyRates, movingAverage, dayTotals,
    newExperiment, phaseRanges, phaseLabel, currentPhase, phaseResult, judge, lunchSuggestion, exportText,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Logic = api;
})(typeof self !== 'undefined' ? self : this);
