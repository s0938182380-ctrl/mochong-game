'use strict';
/* ============================================================
   魔寵大陸 — v2 精緻版
   Phaser 3 + localStorage，單機網頁 RPG
   角色表四方向動畫 / 地圖物件分層 / 暖木羊皮紙 UI /
   任務鏈 / WebAudio 合成音效 / 4 種魔寵
   ============================================================ */

// ---------------- 資料表 ----------------
const SAVE_KEY = 'mochong-continent-save-v1';

const JOBS = {
  sword: { name: '劍衛', icon: '⚔️', hp: 64, mp: 14, atk: 15, def: 11, spd: 9,
           skill: '重斬', skillCost: 5, skillDesc: '造成 160% 傷害' },
  bow:   { name: '弓手', icon: '🏹', hp: 52, mp: 18, atk: 13, def: 8,  spd: 14,
           skill: '連珠箭', skillCost: 6, skillDesc: '攻擊兩次，各 90%，20% 機率麻痺' },
  mage:  { name: '術師', icon: '🔮', hp: 46, mp: 32, atk: 16, def: 7,  spd: 10,
           skill: '催眠粉', skillCost: 7, skillDesc: '80% 傷害，60% 機率使敵人沉睡' }
};

// 職業 × 性別 共 6 名角色；外觀用各自的角色表，數值/技能依職業
const CHARACTERS = {
  'm-sword': { file: 'hero-sheet.webp',   job: 'sword', gender: '男' },
  'f-sword': { file: 'hero-f-sword.webp', job: 'sword', gender: '女' },
  'm-bow':   { file: 'hero-m-bow.webp',   job: 'bow',   gender: '男' },
  'f-bow':   { file: 'hero-f-bow.webp',   job: 'bow',   gender: '女' },
  'm-mage':  { file: 'hero-m-mage.webp',  job: 'mage',  gender: '男' },
  'f-mage':  { file: 'hero-f-mage.webp',  job: 'mage',  gender: '女' }
};
const IDLE_FRAME = { down: 0, left: 4, right: 8, up: 12 };

const SPECIES = {
  sprout: {
    name: '芽苞獸', tex: 'pet-sprout', tint: 0x86e38a, element: '植物系',
    role: '速度型', useText: '敏捷靈活，總是搶先一步出手，適合先手壓制與追擊。',
    baseCapture: 0.45, sellBase: 45, skill: { name: '種子連彈', mul: 1.35 },
    growth: { vit: [4, 8], pow: [3, 7], mag: [4, 8], agi: [7, 12], def: [3, 6] },
    personalities: ['膽小，但跑起來誰都追不上', '喜歡曬太陽，午休時間雷打不動', '害羞，卻會偷偷把撿到的果子推給你', '一緊張頭上的芽就會抖個不停']
  },
  rock: {
    name: '岩背獸', tex: 'pet-rock', tint: null, element: '岩石系',
    role: '承傷型', useText: '背著厚重岩殼，耐打又可靠，是站在最前面保護大家的盾。',
    baseCapture: 0.30, sellBase: 60, skill: { name: '岩殼衝擊', mul: 1.35 },
    growth: { vit: [8, 12], pow: [6, 10], mag: [2, 5], agi: [3, 6], def: [8, 12] },
    personalities: ['貪吃，聽到飼料聲立刻就醒', '慢吞吞，但擋在你面前時一步也不退', '喜歡被誇獎，一誇就把岩殼挺得高高的', '看起來兇，其實怕打雷']
  },
  bird: {
    name: '風絨鳥', tex: 'pet-bird', tint: null, element: '飛行系',
    role: '疾風型', useText: '乘著微風盤旋，速度是大陸數一數二的快，風刃出手往往快得看不清。',
    baseCapture: 0.38, sellBase: 55, skill: { name: '風刃', mul: 1.45 },
    growth: { vit: [4, 7], pow: [4, 8], mag: [5, 9], agi: [9, 13], def: [2, 5] },
    personalities: ['愛漂亮，每天都要梳理三遍羽毛', '好奇心旺盛，看到亮晶晶的東西就想叼回來', '唱起歌來像風鈴，整條街都聽得到', '怕高——但牠死也不肯承認']
  },
  beetle: {
    name: '琥珀甲蟲', tex: 'pet-beetle', tint: null, element: '昆蟲系',
    role: '鐵壁型', useText: '琥珀色的硬殼刀槍不入，縮起殼來像一座小堡壘，衝撞起來卻意外地猛。',
    baseCapture: 0.22, sellBase: 70, skill: { name: '硬殼衝撞', mul: 1.25, shell: true },
    growth: { vit: [9, 13], pow: [6, 10], mag: [1, 4], agi: [2, 5], def: [10, 14] },
    personalities: ['慢條斯理，但認定的事十頭牛也拉不回', '喜歡把殼曬得亮晶晶的', '看起來硬派，私底下最愛吃甜樹汁', '睡覺時會把自己埋進土裡，只露出一截觸角']
  },
  shroom: {
    name: '螢菇菇', tex: 'pet-shroom', tint: null, element: '幻光系',
    role: '控制型', useText: '紫色傘蓋會灑出發光的催眠孢子，讓敵人不知不覺沉進夢鄉。',
    baseCapture: 0.35, sellBase: 60, skill: { name: '催眠孢子', mul: 1.1, status: 'sleep', chance: 0.4 },
    growth: { vit: [5, 9], pow: [3, 6], mag: [8, 13], agi: [4, 8], def: [4, 7] },
    personalities: ['一開心傘蓋就冒出小光點', '喜歡下雨天，覺得全世界都在幫他洗澡', '睡覺會說夢話，內容全是點心', '膽子小，卻總想當第一個探路的']
  },
  owl: {
    name: '月羽鴞', tex: 'pet-owl', tint: null, element: '暗夜系',
    role: '爆發型', useText: '額頭的金色月紋是夜的印記，月影夜襲出手又快又重，但身板單薄。',
    baseCapture: 0.20, sellBase: 85, skill: { name: '月影夜襲', mul: 1.55 },
    growth: { vit: [4, 7], pow: [8, 13], mag: [6, 10], agi: [7, 11], def: [3, 6] },
    personalities: ['白天一臉沒睡飽，晚上精神比誰都好', '自認是森林的守夜人，巡邏超認真', '喜歡月亮，滿月那天特別亢奮', '看起來高冷，其實超怕自己被忘記']
  },
  crab: {
    name: '潮鉗蟹', tex: 'pet-crab', tint: null, element: '潮汐系',
    role: '坦克型', useText: '圓滾滾的硬殼在潮間帶磨得發亮，大鉗子夾住就不放，吐泡泡是他打招呼的方式。',
    baseCapture: 0.40, sellBase: 55, skill: { name: '泡泡巨鉗', mul: 1.3 },
    growth: { vit: [9, 13], pow: [7, 11], mag: [3, 6], agi: [4, 7], def: [9, 13] },
    personalities: ['走路一定要橫著走，覺得這樣比較帥', '吐泡泡是在打招呼，不是生氣', '大鉗子夾到晚餐就不肯放開', '殼越亮越得意，常常自己擦殼']
  },
  gull: {
    name: '灣鷗', tex: 'pet-gull', tint: null, element: '疾風系',
    role: '速度型', useText: '脖子上的紅領巾是老船長送的，啄擊快得像海風，一眨眼就連啄好幾下。',
    baseCapture: 0.30, sellBase: 65, skill: { name: '疾風連啄', mul: 1.25 },
    growth: { vit: [4, 7], pow: [6, 10], mag: [5, 8], agi: [10, 14], def: [3, 5] },
    personalities: ['看到亮晶晶的東西就想叼走', '自認是海港的空中巡邏隊', '搶食從不失手，但會分一半給朋友', '紅領巾是他的寶貝，睡覺也不摘']
  }
};
const STAT_NAMES = { vit: '體質', pow: '力量', mag: '魔力', agi: '敏捷', def: '防禦' };
// 草原遇敵權重（芽苞獸 45% / 岩背獸 25% / 風絨鳥 20% / 琥珀甲蟲 10%）
const ENCOUNTER_POOL = [['sprout', 45], ['rock', 25], ['bird', 20], ['beetle', 10]];
// 螢光森林遇敵權重（螢菇菇 40% / 芽苞獸 22% / 風絨鳥 20% / 月羽鴞 18%）
const FOREST_POOL = [['shroom', 40], ['sprout', 22], ['bird', 20], ['owl', 18]];
// 南灣海港遇敵權重（潮鉗蟹 38% / 灣鷗 32% / 風絨鳥 18% / 芽苞獸 12%）
const HARBOR_POOL = [['crab', 38], ['gull', 32], ['bird', 18], ['sprout', 12]];
const WILD_GROWTH = {
  sprout: { vit: 6, pow: 5, mag: 6, agi: 9, def: 4 },
  rock:   { vit: 10, pow: 8, mag: 3, agi: 4, def: 10 },
  bird:   { vit: 5, pow: 6, mag: 7, agi: 11, def: 3 },
  beetle: { vit: 11, pow: 8, mag: 2, agi: 3, def: 12 },
  shroom: { vit: 7, pow: 4, mag: 10, agi: 6, def: 5 },
  owl: { vit: 5, pow: 10, mag: 8, agi: 9, def: 4 },
  crab: { vit: 11, pow: 9, mag: 4, agi: 5, def: 11 },
  gull: { vit: 5, pow: 8, mag: 6, agi: 12, def: 3 }
};
// 場景顯示名（戰鬥結束按鈕等共用）
const SCENE_NAME = { Field: '微風草原', Forest: '螢光森林', Harbor: '南灣海港' };

const PRICES = { orb: 30, potion: 25, appraise: 50, jobReset: 200, feedMake: 20 };

// ---------------- 任務鏈（公會發布，依序進行） ----------------
const QUESTS = [
  { id: 'q1', name: '第一隻夥伴', desc: '抓到任意一隻魔寵', target: 1,
    cur: () => S.stats.captures, rewardText: '100 金幣', reward: { gold: 100 } },
  { id: 'q2', name: '開眼界', desc: '完成一次寵物鑑定', target: 1,
    cur: () => S.stats.appraisals, rewardText: '契約珠 ×3', reward: { orbs: 3 } },
  { id: 'q3', name: '草原試煉', desc: '在野戰中獲勝 3 場', target: 3,
    cur: () => S.stats.wins, rewardText: '300 金幣', reward: { gold: 300 } }
];
function currentQuest() { return S && S.questIdx < QUESTS.length ? QUESTS[S.questIdx] : null; }
function checkQuest() {
  if (!S) return;
  let changed = false;
  while (S.questIdx < QUESTS.length) {
    const q = QUESTS[S.questIdx];
    if (q.cur() < q.target) break;
    if (q.reward.gold) S.gold += q.reward.gold;
    if (q.reward.orbs) S.orbs += q.reward.orbs;
    S.questIdx++; changed = true;
    AU.play('quest');
    toast(`🎉 任務完成「${q.name}」！獎勵：${q.rewardText}`, 4000);
    const nq = currentQuest();
    if (nq) setTimeout(() => toast(`🎯 新任務「${nq.name}」：${nq.desc}（公會職員）`, 3600), 4200);
  }
  if (changed) saveGame(); else refreshHUD();
}

// ---------------- 存檔狀態 ----------------
let S = null;          // save data

function defaultState(name, job, charKey) {
  return {
    name: name, job: job, charKey: charKey,
    level: 1, exp: 0,
    hp: null, mp: null,               // null = 滿
    gold: 300, orbs: 5, potions: 2, feeds: 0, ingredients: 0, dex: [], seen: {},
    cookLevel: 1, cookExp: 0,
    pets: [], activeUid: null,
    stats: { captures: 0, appraisals: 0, wins: 0 },
    questIdx: 0, muted: false,
    scene: 'Town', px: 896, py: 980
  };
}
function migrateSave(d) {
  if (!d.charKey || !CHARACTERS[d.charKey])
    d.charKey = { sword: 'm-sword', bow: 'm-bow', mage: 'm-mage' }[d.job] || 'm-sword';
  if (!d.stats) d.stats = { captures: 0, appraisals: 0, wins: 0 };
  if (typeof d.stats.captures !== 'number') d.stats.captures = 0;
  if (typeof d.stats.appraisals !== 'number') d.stats.appraisals = 0;
  if (typeof d.stats.wins !== 'number') d.stats.wins = 0;
  if (typeof d.questIdx !== 'number') d.questIdx = 0;
  if (typeof d.ingredients !== 'number') d.ingredients = 0;
  if (!Array.isArray(d.dex)) d.dex = [...new Set((d.pets || []).map(p => p.species))];
  if (!d.seen || typeof d.seen !== 'object') d.seen = {};
  if (typeof d.muted !== 'boolean') d.muted = false;
  if (typeof d.cookLevel !== 'number') d.cookLevel = 1;
  if (typeof d.cookExp !== 'number') d.cookExp = 0;
  if (typeof d.feeds !== 'number') d.feeds = 0;
  return d;
}
function saveGame() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} refreshHUD(); }
function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || !d.name || !JOBS[d.job]) return null;
    return migrateSave(d);
  } catch (e) { return null; }
}

// ---------------- 數值計算 ----------------
function playerStats() {
  const j = JOBS[S.job], lv = S.level;
  return {
    maxHp: j.hp + (lv - 1) * 7,
    maxMp: j.mp + (lv - 1) * 2,
    atk: j.atk + (lv - 1) * 2,
    def: j.def + (lv - 1) * 1,
    spd: j.spd + Math.floor((lv - 1) / 2)
  };
}
function petStats(p) {
  const g = p.growth, lv = p.level;
  return {
    maxHp: 24 + g.vit * 3 + (lv - 1) * 5,
    atk: 6 + Math.round(g.pow * 1.3) + (lv - 1) * 2,
    def: 3 + Math.round(g.def * 0.9) + (lv - 1),
    spd: 5 + g.agi + Math.floor((lv - 1) / 2),
    spirit: 4 + Math.round(g.mag * 1.2) + (lv - 1),
    recover: 3 + Math.round(g.vit * 0.8) + Math.floor((lv - 1) / 2)
  };
}
function getPet(uid) { return S.pets.find(p => p.uid === uid) || null; }
function activePet() { return S.activeUid ? getPet(S.activeUid) : null; }
function rollGrowth(speciesKey) {
  const sp = SPECIES[speciesKey], g = {};
  for (const k of Object.keys(sp.growth)) {
    const [lo, hi] = sp.growth[k];
    g[k] = lo + Math.floor(Math.random() * (hi - lo + 1));
  }
  return g;
}
function gradeOf(p) {
  const sp = SPECIES[p.species];
  let sum = 0, lo = 0, hi = 0;
  for (const k of Object.keys(sp.growth)) { sum += p.growth[k]; lo += sp.growth[k][0]; hi += sp.growth[k][1]; }
  const r = (sum - lo) / Math.max(1, (hi - lo));
  if (r >= 0.88) return 'S'; if (r >= 0.74) return 'A'; if (r >= 0.58) return 'B'; if (r >= 0.40) return 'C'; return 'D';
}
function sellPrice(p) {
  const base = SPECIES[p.species].sellBase;
  if (!p.appraised) return base;
  const bonus = { S: 120, A: 80, B: 50, C: 25, D: 10 }[p.grade] || 0;
  return base + bonus + p.level * 5;
}
function captureRate(speciesKey, hpRatio, status) {
  let r = SPECIES[speciesKey].baseCapture + (1 - hpRatio) * 0.40;
  if (status === 'sleep' || status === 'paralyze') r += 0.15;
  return Math.max(0.05, Math.min(0.95, r));
}
function pickSpecies(pool) {
  const P = pool || ENCOUNTER_POOL;
  let total = 0; for (const [, w] of P) total += w;
  let r = Math.random() * total;
  for (const [k, w] of P) { r -= w; if (r <= 0) return k; }
  return 'sprout';
}
function rand(a, b) { return a + Math.random() * (b - a); }
function randi(a, b) { return Math.floor(rand(a, b + 1)); }
// 依來源尺寸把顯示大小等比縮進 maxW × maxH
function fitDisplay(obj, maxW, maxH) {
  const s = Math.min(maxW / obj.width, maxH / obj.height);
  obj.setDisplaySize(Math.round(obj.width * s), Math.round(obj.height * s));
  return obj;
}

// ---------------- 音效（WebAudio 即時合成，無外部檔案） ----------------
const AU = {
  ctx: null, bgmTimer: null, bgmStep: 0,
  get muted() { return !!(S && S.muted); },
  ensure() {
    if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; } }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },
  ready() { return !!this.ctx && this.ctx.state === 'running' && !this.muted; },
  tone(freq, delay, dur, type, vol, slideTo) {
    if (!this.ready()) return;
    const t0 = this.ctx.currentTime + (delay || 0);
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.12, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.ctx.destination);
    o.start(t0); o.stop(t0 + dur + 0.05);
  },
  noise(delay, dur, vol, freq) {
    if (!this.ready()) return;
    const t0 = this.ctx.currentTime + (delay || 0);
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 900;
    const g = this.ctx.createGain(); g.gain.value = vol || 0.15;
    src.connect(f); f.connect(g); g.connect(this.ctx.destination);
    src.start(t0);
  },
  play(name) {
    if (!this.ctx || this.muted) return;
    switch (name) {
      case 'click':    this.tone(660, 0, 0.06, 'square', 0.05); break;
      case 'hit':      this.noise(0, 0.12, 0.20, 1100); this.tone(170, 0, 0.12, 'triangle', 0.16, 80); break;
      case 'hurt':     this.tone(230, 0, 0.16, 'sawtooth', 0.08, 105); break;
      case 'throw':    this.tone(280, 0, 0.28, 'sine', 0.12, 760); break;
      case 'shake':    this.tone(180, 0, 0.07, 'triangle', 0.14); this.tone(150, 0.13, 0.07, 'triangle', 0.12); break;
      case 'captureOk': [523, 659, 784, 1046].forEach((f, i) => this.tone(f, i * 0.09, 0.22, 'triangle', 0.13)); break;
      case 'captureFail': this.tone(320, 0, 0.3, 'triangle', 0.12, 130); break;
      case 'appraise': [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, i * 0.07, 0.18, 'sine', 0.11)); break;
      case 'levelup':  [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, i * 0.08, 0.24, 'square', 0.06)); break;
      case 'quest':    this.tone(784, 0, 0.14, 'triangle', 0.12); this.tone(1175, 0.12, 0.26, 'triangle', 0.12); break;
      case 'coin':     this.tone(988, 0, 0.07, 'square', 0.06); this.tone(1319, 0.06, 0.16, 'square', 0.06); break;
      case 'heal':     this.tone(520, 0, 0.2, 'sine', 0.09, 880); break;
      case 'warp':     this.tone(300, 0, 0.34, 'sine', 0.11, 1250); this.tone(450, 0.08, 0.3, 'triangle', 0.07, 1600); break;
    }
  },
  startBgm() {
    this.ensure();
    if (this.bgmTimer || !this.ctx) return;
    const MEL = [523,587,659,784, 659,587,523,0, 440,523,587,659, 587,523,440,0,
                 392,523,659,784, 880,784,659,587, 659,587,523,0, 587,0,523,0];
    const BASS = [131,196, 110,165, 98,147, 131,196];
    this.bgmStep = 0;
    this.bgmTimer = setInterval(() => {
      if (!this.ready()) return;
      const i = this.bgmStep % MEL.length;
      if (MEL[i]) this.tone(MEL[i], 0, 0.23, 'triangle', 0.042);
      if (i % 4 === 0) this.tone(BASS[(i / 4) % BASS.length], 0, 0.4, 'sine', 0.05);
      this.bgmStep++;
    }, 235);
  },
  stopBgm() { if (this.bgmTimer) { clearInterval(this.bgmTimer); this.bgmTimer = null; } }
};
// 第一次互動後才啟動音訊（瀏覽器自動播放政策）
window.addEventListener('pointerdown', () => { AU.ensure(); if (window.__inWorld) AU.startBgm(); }, { passive: true });
window.addEventListener('keydown', () => { AU.ensure(); if (window.__inWorld) AU.startBgm(); });
// 按鈕點擊音（對話框與互動鈕自行處理，避免重複）
document.addEventListener('click', e => {
  if (e.target.closest('button, .char-card') && !e.target.closest('#btn-interact') && !e.target.closest('#dialog')) AU.play('click');
});

// ---------------- DOM 小工具 ----------------
const $ = id => document.getElementById(id);
let toastTimer = null;
function toast(msg, ms) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms || 2600);
}
let uiOpen = false;   // 面板/對話開啟時，主世界停止移動
function openPanel(title, html) {
  $('panel-title').innerHTML = title;
  $('panel-body').innerHTML = html;
  $('overlay').classList.remove('hidden');
  uiOpen = true;
}
function closePanel() { $('overlay').classList.add('hidden'); uiOpen = false; }
$('panel-close').addEventListener('click', closePanel);

// ---------------- 對話系統（打字機） ----------------
const DLG = { active: false, name: '', lines: [], idx: 0, shown: 0, timer: null, onDone: null };
function startDialog(name, lines, onDone) {
  DLG.active = true; DLG.name = name; DLG.lines = lines.slice(); DLG.idx = 0; DLG.onDone = onDone || null;
  uiOpen = true;
  $('dialog-name').textContent = name;
  $('dialog').classList.remove('hidden');
  dlgShowLine();
}
function dlgShowLine() {
  const line = DLG.lines[DLG.idx];
  DLG.shown = 0;
  $('dialog-text').textContent = '';
  $('dialog-hint').classList.remove('on');
  clearInterval(DLG.timer);
  DLG.timer = setInterval(() => {
    DLG.shown++;
    $('dialog-text').textContent = line.slice(0, DLG.shown);
    if (DLG.shown % 3 === 0) AU.tone(840 + Math.random() * 120, 0, 0.03, 'sine', 0.015);
    if (DLG.shown >= line.length) { clearInterval(DLG.timer); $('dialog-hint').classList.add('on'); }
  }, 26);
}
function advanceDialog() {
  if (!DLG.active) return;
  const line = DLG.lines[DLG.idx];
  if (DLG.shown < line.length) {
    clearInterval(DLG.timer); DLG.shown = line.length;
    $('dialog-text').textContent = line;
    $('dialog-hint').classList.add('on');
    return;
  }
  AU.play('click');
  DLG.idx++;
  if (DLG.idx >= DLG.lines.length) {
    DLG.active = false;
    $('dialog').classList.add('hidden');
    uiOpen = false;
    const cb = DLG.onDone; DLG.onDone = null;
    if (cb) cb();
  } else dlgShowLine();
}
$('dialog').addEventListener('click', advanceDialog);

// ---------------- HUD ----------------
function refreshHUD() {
  if (!S) { $('hud').classList.add('hidden'); return; }
  $('hud').classList.remove('hidden');
  const ps = playerStats();
  if (S.hp === null) S.hp = ps.maxHp;
  if (S.mp === null) S.mp = ps.maxMp;
  const ch = CHARACTERS[S.charKey] || CHARACTERS['m-sword'];
  $('hud-avatar').style.backgroundImage = `url('assets/${ch.file}')`;
  $('hud-name').textContent = S.name;
  $('hud-job').textContent = JOBS[S.job].icon + JOBS[S.job].name;
  $('hud-lv').textContent = S.level;
  $('hud-hp').style.width = Math.max(0, S.hp / ps.maxHp * 100) + '%';
  $('hud-hptext').textContent = S.hp + '/' + ps.maxHp;
  $('hud-mp').style.width = Math.max(0, S.mp / ps.maxMp * 100) + '%';
  $('hud-mptext').textContent = S.mp + '/' + ps.maxMp;
  $('hud-gold').textContent = S.gold;
  $('hud-orbs').textContent = S.orbs;
  $('hud-potions').textContent = S.potions;
  $('hud-cook').textContent = S.cookLevel;
  $('hud-cookexp').textContent = S.cookExp;
  const q = currentQuest();
  $('hud-quest').textContent = q
    ? `🎯 任務「${q.name}」：${q.desc}（${Math.min(q.cur(), q.target)}/${q.target}）`
    : '🎯 公會任務全數完成，做得好！';
  $('btn-mute').textContent = S.muted ? '🔇' : '🔊';
}
$('btn-mute').addEventListener('click', () => {
  if (!S) { AU.ensure(); return; }
  S.muted = !S.muted; saveGame();
  toast(S.muted ? '🔇 音效已靜音' : '🔊 音效已開啟');
});

// ---------------- 虛擬搖桿 ----------------
const JOY = { x: 0, y: 0 };
(function initJoystick() {
  const base = $('joystick'), knob = $('joy-knob');
  let pid = null;
  function setKnob(dx, dy) { knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`; }
  function handle(e) {
    const r = base.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const max = r.width / 2 - 8, d = Math.hypot(dx, dy);
    if (d > max) { dx = dx / d * max; dy = dy / d * max; }
    JOY.x = dx / max; JOY.y = dy / max;
    if (Math.hypot(JOY.x, JOY.y) < 0.18) { JOY.x = 0; JOY.y = 0; }
    setKnob(dx, dy);
  }
  base.addEventListener('pointerdown', e => { pid = e.pointerId; base.setPointerCapture(pid); handle(e); });
  base.addEventListener('pointermove', e => { if (e.pointerId === pid) handle(e); });
  const end = e => { if (e.pointerId === pid) { pid = null; JOY.x = 0; JOY.y = 0; setKnob(0, 0); } };
  base.addEventListener('pointerup', end); base.addEventListener('pointercancel', end);
})();

// 互動鈕（世界場景設定目前可互動目標；對話進行中則推進對話）
let interactTarget = null;
$('btn-interact').addEventListener('click', () => {
  if (DLG.active) { advanceDialog(); return; }
  if (interactTarget) interactTarget();
});

// ---------------- 創角（6 名角色卡） ----------------
let createChar = 'm-sword';
document.querySelectorAll('#char-row .char-card').forEach(card => {
  card.addEventListener('click', () => {
    document.querySelectorAll('#char-row .char-card').forEach(c => c.classList.remove('sel'));
    card.classList.add('sel'); createChar = card.dataset.char;
  });
});
document.querySelector('#char-row .char-card[data-char="m-sword"]').classList.add('sel');
$('btn-start').addEventListener('click', () => {
  const name = $('create-name').value.trim() || '小冒險者';
  const ch = CHARACTERS[createChar];
  S = defaultState(name, ch.job, createChar);
  const ps = playerStats(); S.hp = ps.maxHp; S.mp = ps.maxMp;
  saveGame();
  $('overlay-create').classList.add('hidden');
  uiOpen = false;
  AU.ensure();
  toast(`歡迎來到晨光城，${name}！先去公會看看委託，再去城南草原抓第一隻魔寵吧。`, 4200);
  if (window.__bootScene) window.__bootScene.scene.start('Town');
});

// ---------------- 說明 ----------------
$('btn-help').addEventListener('click', () => {
  openPanel('？ 冒險說明', `
    <p>🎯 <b>目標</b>：接公會任務、在城南草原捕捉魔寵，回城鑑定牠們的成長值，養出屬於你的最強夥伴。</p>
    <p>🚶 <b>移動</b>：方向鍵 / WASD，或左下角虛擬搖桿。靠近 NPC 或告示牌按「互動」鈕（或 E 鍵）。</p>
    <p>🌿 <b>遇敵</b>：草原上深綠色的草叢區裡走動會遇見野生魔寵（芽苞獸、岩背獸、風絨鳥、琥珀甲蟲）。</p>
    <p>⚔️ <b>戰鬥</b>：你和出戰寵各選一道指令，速度快者先出手。把敵人打得越殘、用契約珠越好抓；沉睡/麻痺還會再提高成功率。</p>
    <p>🔮 <b>契約珠</b>：在商店補給。捕捉率會即時顯示在戰鬥畫面上。</p>
    <p>🔍 <b>鑑定</b>：抓到的寵先是「未鑑定」，帶回城裡找鑑定師揭曉五維成長與評級！</p>
    <p>🍳 <b>料理</b>：料理熟練度是獨立的，找料理師做飼料餵寵物，可以回復忠誠度。</p>
    <p>🎵 <b>音效</b>：右上角按鈕可以開關音效與音樂。</p>`);
});

// ---------------- 寵物收藏盒 / 身分卡 ----------------
function petCardHtml(p, opts) {
  opts = opts || {};
  const sp = SPECIES[p.species];
  const st = petStats(p);
  const isActive = S.activeUid === p.uid;
  let body = '';
  if (!p.appraised) {
    body = `<div>狀態：<b>未鑑定</b>（帶去找鑑定師揭曉成長值）</div>
            <div>等級 Lv.${p.level}　忠誠 ${p.loyalty}</div>`;
  } else {
    body = `<div>評級 <span class="grade grade-${p.grade}">${p.grade}</span>　${sp.element}・${sp.role}　Lv.${p.level}</div>
            <div>五維：體質 ${p.growth.vit}｜力量 ${p.growth.pow}｜魔力 ${p.growth.mag}｜敏捷 ${p.growth.agi}｜防禦 ${p.growth.def}</div>
            <div>HP ${Math.round(p.currentHp === null || p.currentHp === undefined ? st.maxHp : p.currentHp)}/${st.maxHp}　忠誠 ${p.loyalty}</div>
            <div style="color:#8a6d3b">性格：${p.personality}</div>`;
  }
  let acts = '';
  if (!opts.noActions) {
    if (!isActive) acts += `<button data-act="active" data-uid="${p.uid}">設為出戰</button>`;
    else acts += `<span style="align-self:center;color:#2e7d5b;font-weight:700">★ 出戰中</span>`;
    acts += `<button class="alt" data-act="status" data-uid="${p.uid}">狀態</button>`;
    acts += `<button class="alt" data-act="card" data-uid="${p.uid}">身分卡</button>`;
  }
  return `<div class="pet-item"><img class="pet-thumb" src="assets/${sp.tex}.webp" alt=""><b>${sp.name}</b> ${isActive ? '⭐' : ''}${body}<div class="acts">${acts}</div></div>`;
}
function openBox() {
  if (!S.pets.length) {
    openPanel('🐾 寵物收藏盒', '<p>收藏盒空空的。去城南草原的草叢裡走走，用契約珠抓你的第一隻魔寵吧！</p>');
    return;
  }
  openPanel('🐾 寵物收藏盒', S.pets.map(p => petCardHtml(p)).join(''));
  $('panel-body').querySelectorAll('button[data-act]').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = getPet(btn.dataset.uid);
      if (!p) return;
      if (btn.dataset.act === 'active') {
        S.activeUid = p.uid;
        const st = petStats(p);
        if (p.currentHp === null || p.currentHp === undefined) p.currentHp = st.maxHp;
        saveGame(); toast(`${SPECIES[p.species].name} 成為出戰夥伴！`); openBox();
      } else if (btn.dataset.act === 'card') showIdCard(p);
      else if (btn.dataset.act === 'status') openPetStatus(p.uid);
    });
  });
}
// ---------------- 寵物狀態窗（v3-4：參考密度＋翻頁切寵） ----------------
function openPetStatus(uid) {
  const idx = S.pets.findIndex(p => p.uid === uid);
  if (idx < 0) return;
  const p = S.pets[idx];
  const sp = SPECIES[p.species];
  const st = petStats(p);
  const curHp = p.currentHp === null || p.currentHp === undefined ? st.maxHp : Math.round(p.currentHp);
  const isActive = S.activeUid === p.uid;
  const bar = (v, max, color) => `<span style="display:inline-block;width:110px;height:10px;background:#241a0e;border:1px solid rgba(0,0,0,.5);border-radius:99px;overflow:hidden;vertical-align:middle"><span style="display:block;height:100%;width:${Math.max(0, Math.min(100, v / max * 100))}%;background:${color}"></span></span>`;
  const g = p.growth;
  const growRow = p.appraised ? `
    <table class="stat-table">
      <tr><td>體質 ${g.vit}</td><td>${bar(g.vit, 12, '#e57373')}</td><td>力量 ${g.pow}</td><td>${bar(g.pow, 12, '#ef6c00')}</td></tr>
      <tr><td>魔力 ${g.mag}</td><td>${bar(g.mag, 12, '#7e57c2')}</td><td>敏捷 ${g.agi}</td><td>${bar(g.agi, 12, '#26a69a')}</td></tr>
      <tr><td>防禦 ${g.def}</td><td>${bar(g.def, 12, '#5c6bc0')}</td><td></td><td></td></tr>
    </table>` : '<p>🔒 五維成長：<b>未鑑定</b>（找鑑定師揭曉）</p>';
  const derived = p.appraised ? `攻擊 ${st.atk}｜防禦 ${st.def}｜敏捷 ${st.spd}｜精神 ${st.spirit}｜回復 ${st.recover}` : '攻擊 ？？｜防禦 ？？｜敏捷 ？？｜精神 ？？｜回復 ？？';
  openPanel(`🐾 ${sp.name}・狀態`, `
    <div class="dex-card">
      <img src="assets/${sp.tex}.webp" alt="${sp.name}">
      <div>${p.appraised ? `評級 <span class="grade grade-${p.grade}">${p.grade}</span>　` : '未鑑定　'}${sp.element}・${sp.role}<br>
      Lv.${p.level}（經驗 ${p.exp}/${p.level * 40}）　${isActive ? '⭐ 出戰中' : '收藏盒'}<br>
      ✨ 技能：${sp.skill.name}（威力 ×${sp.skill.mul}）</div>
    </div>
    <p>❤️ HP ${curHp}/${st.maxHp}　${bar(curHp, st.maxHp, 'linear-gradient(90deg,#66bb6a,#43a047)')}</p>
    <p>⚔️ ${derived}</p>
    ${growRow}
    <p>💗 忠誠 ${p.loyalty}/100　${bar(p.loyalty, 100, '#ec407a')}</p>
    ${p.appraised ? `<p style="color:#8a6d3b">性格：${p.personality}</p>` : ''}
    <div class="row">
      <button class="btn sub" id="ps-prev">◀ 上一隻</button>
      <span style="align-self:center;color:#8a6d3b">${idx + 1} / ${S.pets.length}</span>
      <button class="btn sub" id="ps-next">下一隻 ▶</button>
    </div>
    <div class="row">
      ${isActive ? '' : '<button class="btn" id="ps-active">設為出戰</button>'}
      <button class="btn sub" id="ps-card">🪪 身分卡</button>
      <button class="btn sub" id="ps-box">📦 回收藏盒</button>
    </div>`);
  const n = S.pets.length;
  $('ps-prev').addEventListener('click', () => openPetStatus(S.pets[(idx - 1 + n) % n].uid));
  $('ps-next').addEventListener('click', () => openPetStatus(S.pets[(idx + 1) % n].uid));
  const ab = $('ps-active');
  if (ab) ab.addEventListener('click', () => {
    S.activeUid = p.uid;
    if (p.currentHp === null || p.currentHp === undefined) p.currentHp = st.maxHp;
    saveGame(); toast(`${sp.name} 成為出戰夥伴！`); openPetStatus(p.uid);
  });
  $('ps-card').addEventListener('click', () => showIdCard(p));
  $('ps-box').addEventListener('click', openBox);
}
$('btn-box').addEventListener('click', openBox);

function showIdCard(p) {
  const sp = SPECIES[p.species];
  const st = petStats(p);
  const inner = !p.appraised
    ? `<p>這隻 ${sp.name} 還沒鑑定，身分卡上只有一個剪影……<br>帶去晨光城找鑑定師，揭曉牠的成長值與評級吧！</p>`
    : `<div class="cid-name">${sp.name} <span class="grade grade-${p.grade}">${p.grade} 級</span></div>
       <p>${sp.element}・${sp.role}</p>
       <p>${sp.useText}</p>
       <p>五維成長：體質 ${p.growth.vit}｜力量 ${p.growth.pow}｜魔力 ${p.growth.mag}｜敏捷 ${p.growth.agi}｜防禦 ${p.growth.def}</p>
       <p>等級 Lv.${p.level}　HP 上限 ${st.maxHp}　忠誠 ${p.loyalty}</p>
       <p style="color:#8a6d3b">性格：${p.personality}</p>`;
  const frameCls = p.appraised ? ' idcard-' + p.grade : '';
  openPanel('🪪 寵物身分卡', `<div class="idcard${frameCls}"><img class="pet-thumb${p.appraised ? '' : ' silhouette'}" src="assets/${sp.tex}.webp" alt="">${inner}</div>`);
}

// ---------------- NPC：鑑定師 ----------------
function openAppraise() {
  const targets = S.pets.filter(p => !p.appraised);
  if (!targets.length) {
    openPanel('🔍 鑑定師', '<p>「你手邊沒有未鑑定的魔寵喔。去草原抓幾隻回來，我幫你看看牠們的潛力！」</p>');
    return;
  }
  openPanel('🔍 鑑定師', `<p>「把抓到的魔寵交給我吧——鑑定一隻 <b>${PRICES.appraise} 金幣</b>，保證揭曉得清清楚楚！」</p>` +
    targets.map(p => `<div class="pet-item"><img class="pet-thumb" src="assets/${SPECIES[p.species].tex}.webp" alt=""><b>${SPECIES[p.species].name}</b>（未鑑定）
      <div class="acts"><button data-uid="${p.uid}">開始鑑定（${PRICES.appraise} 金幣）</button></div></div>`).join(''));
  $('panel-body').querySelectorAll('button[data-uid]').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = getPet(btn.dataset.uid);
      if (!p || p.appraised) return;
      if (S.gold < PRICES.appraise) { toast('金幣不夠！去打怪或把重複的寵物賣給商店吧。'); return; }
      S.gold -= PRICES.appraise; saveGame();
      runAppraisal(p);
    });
  });
}
function runAppraisal(p) {
  const sp = SPECIES[p.species];
  p.grade = gradeOf(p);
  const lines = [
    `✨ 鑑定開始——這是一隻 <b>${sp.name}</b>！`,
    `📌 用途：${sp.role}。${sp.useText}`,
    `💪 體質成長：<b>${p.growth.vit}</b>`,
    `🗡️ 力量成長：<b>${p.growth.pow}</b>`,
    `🔮 魔力成長：<b>${p.growth.mag}</b>`,
    `💨 敏捷成長：<b>${p.growth.agi}</b>`,
    `🛡️ 防禦成長：<b>${p.growth.def}</b>`,
    `🎭 性格：${p.personality}`,
    `🏆 評級是…… <span class="grade grade-${p.grade}" style="font-size:26px">${p.grade}</span> 級！`
  ];
  openPanel('🔍 鑑定中……', lines.map(l => `<div class="reveal-line">${l}</div>`).join('') +
    `<div class="row"><button class="btn" id="appraise-done" disabled>鑑定完成！</button></div>`);
  const els = $('panel-body').querySelectorAll('.reveal-line');
  els.forEach((el, i) => setTimeout(() => {
    el.classList.add('on');
    if (i === els.length - 1) AU.play('appraise'); else AU.play('click');
  }, 450 * (i + 1)));
  setTimeout(() => {
    p.appraised = true;
    S.stats.appraisals++;
    const st = petStats(p);
    if (p.currentHp === null || p.currentHp === undefined) p.currentHp = st.maxHp;
    if (!S.activeUid) S.activeUid = p.uid;
    saveGame();
    const done = $('appraise-done');
    if (done) { done.disabled = false; done.addEventListener('click', () => showIdCard(p)); }
    toast('鑑定完成，身分卡已存入收藏盒！');
    checkQuest();
  }, 450 * els.length + 300);
}

// ---------------- 傳送陣 ----------------
function openTeleport(p) {
  const btns = p.dests.map((d, i) => `<button class="btn" id="tp-${i}">🌀 前往${d.label}</button>`).join('');
  openPanel('🌀 傳送陣', `
    <p>古老的魔法陣緩緩轉動，符文之光會帶你前往已連通的地點。</p>
    <div class="row">${btns}</div>`);
  p.dests.forEach((d, i) => {
    $('tp-' + i).addEventListener('click', () => {
      closePanel(); AU.play('warp');
      const sc = window.__worldScene;
      if (sc) sc.goExit({ to: d.to, spawn: d.spawn });
    });
  });
}

// ---------------- NPC：商店 ----------------
function openShop() {
  const sellable = S.pets.filter(p => p.uid !== S.activeUid);
  const bagPets = S.pets.map(p => `<div class="bag-pet"><img src="assets/${SPECIES[p.species].tex}.webp" alt=""><span><b>${SPECIES[p.species].name}</b> Lv.${p.level}${p.uid === S.activeUid ? ' ⭐出戰' : ''}${p.appraised ? `（${p.grade} 級）` : '（未鑑定）'}</span></div>`).join('');
  openPanel('🏪 魔寵商店', `
    <p>「歡迎光臨！契約珠和藥水都齊全，也高價收購你多抓的魔寵喔。」</p>
    <div class="shop-cols">
      <div class="shop-col">
        <h3>🏪 商店商品</h3>
        <div class="shop-item"><span>🔮 契約珠<br><b>${PRICES.orb} 金幣</b></span><button class="btn" id="buy-orb">購買</button></div>
        <div class="shop-item"><span>🧪 補血藥水<br><b>${PRICES.potion} 金幣</b></span><button class="btn" id="buy-potion">購買</button></div>
        <h3>💰 收購魔寵</h3>
        ${sellable.length ? sellable.map(p => `<div class="pet-item"><img class="pet-thumb" src="assets/${SPECIES[p.species].tex}.webp" alt=""><b>${SPECIES[p.species].name}</b> ${p.appraised ? `（${p.grade} 級）` : '（未鑑定）'} Lv.${p.level}
          <div class="acts"><button class="alt" data-sell="${p.uid}">賣出 +${sellPrice(p)} 金幣</button></div></div>`).join('')
          : '<p>沒有可以賣出的魔寵（出戰中的夥伴不能賣）。</p>'}
      </div>
      <div class="shop-col bag">
        <h3>🎒 我的背包</h3>
        <p>💰 金幣：<b>${S.gold}</b></p>
        <p>🔮 契約珠 ×${S.orbs}　🧪 藥水 ×${S.potions}　🍖 飼料 ×${S.feeds}　🌿 食材 ×${S.ingredients || 0}</p>
        <h3>🐾 夥伴（${S.pets.length} 隻）</h3>
        ${bagPets || '<p>還沒有夥伴。</p>'}
      </div>
    </div>
  `);
  $('buy-orb').addEventListener('click', () => {
    if (S.gold < PRICES.orb) { toast('金幣不夠！'); return; }
    S.gold -= PRICES.orb; S.orbs++; saveGame(); AU.play('coin'); toast('買了 1 顆契約珠'); openShop();
  });
  $('buy-potion').addEventListener('click', () => {
    if (S.gold < PRICES.potion) { toast('金幣不夠！'); return; }
    S.gold -= PRICES.potion; S.potions++; saveGame(); AU.play('coin'); toast('買了 1 瓶補血藥水'); openShop();
  });
  $('panel-body').querySelectorAll('button[data-sell]').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = getPet(btn.dataset.sell);
      if (!p) return;
      const price = sellPrice(p);
      S.gold += price;
      S.pets = S.pets.filter(x => x.uid !== p.uid);
      saveGame(); AU.play('coin'); toast(`賣出 ${SPECIES[p.species].name}，金幣 +${price}`); openShop();
    });
  });
}

// ---------------- NPC：公會（任務 + 重置職業） ----------------
function questListHtml() {
  return QUESTS.map((q, i) => {
    let cls, state;
    if (i < S.questIdx) { cls = 'done'; state = `✅ 已完成（獎勵：${q.rewardText}）`; }
    else if (i === S.questIdx) { cls = 'doing'; state = `🎯 進行中（${Math.min(q.cur(), q.target)}/${q.target}）獎勵：${q.rewardText}`; }
    else { cls = 'locked'; state = '🔒 完成前一個任務後解鎖'; }
    return `<div class="quest-item ${cls}"><b>任務${['一', '二', '三'][i]}「${q.name}」</b><br>${q.desc}<br>${state}</div>`;
  }).join('');
}
function openGuild() {
  openPanel('🏛️ 冒險者公會', `
    <h3>📜 公會委託</h3>
    ${questListHtml()}
    <h3>🔄 重置職業</h3>
    <p>「想換個職業重新開始嗎？支付 <b>${PRICES.jobReset} 金幣</b>就能重置職業，等級和夥伴都會保留（外觀不變）。」</p>
    <p>目前職業：<b>${JOBS[S.job].icon} ${JOBS[S.job].name}</b>　金幣：<b>${S.gold}</b></p>
    <div class="row">
      ${Object.keys(JOBS).filter(j => j !== S.job).map(j =>
        `<button class="btn sub" data-job="${j}">改任 ${JOBS[j].icon} ${JOBS[j].name}</button>`).join('')}
    </div>`);
  $('panel-body').querySelectorAll('button[data-job]').forEach(btn => {
    btn.addEventListener('click', () => {
      if (S.gold < PRICES.jobReset) { toast('金幣不夠，重置職業需要 ' + PRICES.jobReset + ' 金幣。'); return; }
      S.gold -= PRICES.jobReset; S.job = btn.dataset.job;
      const ps = playerStats(); S.hp = ps.maxHp; S.mp = ps.maxMp;
      saveGame(); toast(`已改任 ${JOBS[S.job].name}！`); closePanel();
    });
  });
}

// ---------------- NPC：料理師 ----------------
function openCook() {
  const pet = activePet();
  openPanel('🍳 料理小屋', `
    <p>「料理是獨立的修煉喔——不管你是什麼職業，都能學做寵物飼料！」</p>
    <p>料理熟練度 Lv.${S.cookLevel}（${S.cookExp}/100）　持有飼料：<b>${S.feeds}</b> 份　食材：<b>${S.ingredients || 0}</b> 份</p>
    <p style="font-size:12.5px;opacity:.85">🌿 食材在野外戰鬥勝利時有機會採到（草原是野菜、森林是螢光菇、海港是鮮貝），用食材做飼料熟練度漲得比較快。</p>
    <div class="row">
      <button class="btn" id="cook-make">做一份飼料（${PRICES.feedMake} 金幣）</button>
      <button class="btn" id="cook-make2" ${(S.ingredients || 0) > 0 ? '' : 'disabled'}>用食材做飼料（食材 ×1・熟練 +40）</button>
      <button class="btn sub" id="cook-feed" ${pet && S.feeds > 0 ? '' : 'disabled'}>餵出戰寵吃（忠誠 +15）</button>
    </div>
    ${pet ? `<p>出戰中：${SPECIES[pet.species].name}，目前忠誠 ${pet.loyalty}/100</p>` : '<p>你還沒有出戰寵物，先去抓一隻吧！</p>'}
  `);
  $('cook-make').addEventListener('click', () => {
    if (S.gold < PRICES.feedMake) { toast('金幣不夠！'); return; }
    S.gold -= PRICES.feedMake; S.feeds++;
    S.cookExp += 25;
    if (S.cookExp >= 100) { S.cookExp -= 100; S.cookLevel++; AU.play('levelup'); toast('🍳 料理熟練度提升到 Lv.' + S.cookLevel + '！'); }
    saveGame(); openCook();
  });
  const make2Btn = $('cook-make2');
  if (make2Btn) make2Btn.addEventListener('click', () => {
    if ((S.ingredients || 0) <= 0) { toast('沒有食材！去野外打一場，勝利有機會採到。'); return; }
    S.ingredients--; S.feeds++;
    S.cookExp += 40;
    if (S.cookExp >= 100) { S.cookExp -= 100; S.cookLevel++; AU.play('levelup'); toast('🍳 料理熟練度提升到 Lv.' + S.cookLevel + '！'); }
    saveGame(); openCook();
  });
  const feedBtn = $('cook-feed');
  if (feedBtn) feedBtn.addEventListener('click', () => {
    const p = activePet();
    if (!p || S.feeds <= 0) return;
    S.feeds--; p.loyalty = Math.min(100, p.loyalty + 15);
    saveGame(); AU.play('heal'); toast(`${SPECIES[p.species].name} 吃得很開心，忠誠提升到 ${p.loyalty}！`); openCook();
  });
}

// ---------------- 重置存檔 ----------------
$('btn-wipe').addEventListener('click', () => {
  openPanel('⚠️ 重置存檔', `<p>確定要刪掉目前的冒險紀錄、重新開始嗎？此動作無法復原。</p>
    <div class="row"><button class="btn" id="wipe-yes" style="background:linear-gradient(180deg,#d84f3d,#c0392b);border-color:#7c241a;box-shadow:0 3px 0 #7c241a">確定重置</button></div>`);
  $('wipe-yes').addEventListener('click', () => {
    localStorage.removeItem(SAVE_KEY); location.reload();
  });
});

// ---------------- 世界地圖（v4） ----------------
function openWorldMap() {
  const cur = S.scene || 'Town';
  const pin = (x, y, key, name) => cur === key
    ? `<span class="wpin cur" style="left:${x}%;top:${y}%">📍 ${name}（你在這裡）</span>`
    : `<button class="wpin" data-go="${key}" style="left:${x}%;top:${y}%">📍 ${name}</button>`;
  const lock = (x, y, name) => `<span class="wpin lock" style="left:${x}%;top:${y}%">🔒 ${name}</span>`;
  openPanel('🗺️ 塞爾蘭王國全圖', `
    <div class="wmap">
      <img src="assets/worldmap.webp" alt="塞爾蘭王國全圖">
      ${pin(47, 30, 'Town', '晨光城')}
      ${pin(60, 70, 'Field', '微風草原')}
      ${pin(79, 39, 'Forest', '螢光森林')}
      ${lock(52, 11, '北境雪山')}
      ${lock(15, 40, '西漠')}
      ${pin(25, 74, 'Harbor', '南灣海港')}
    </div>
    <p>點已開放的地點，可借契約紋陣的力量直接前往。北境雪山與西漠尚未開放。</p>`);
  $('panel-body').querySelectorAll('button[data-go]').forEach(b =>
    b.addEventListener('click', () => travelTo(b.dataset.go)));
}
function travelTo(key) {
  const spawns = { Town: { x: 2300, y: 1580 }, Field: { x: 1792, y: 580 }, Forest: { x: 820, y: 1344 }, Harbor: { x: 1792, y: 1680 } };
  const sc = window.__worldScene;
  if (!sc || !spawns[key]) return;
  closePanel();
  S.scene = key; window.__spawn = spawns[key]; saveGame();
  AU.play('warp');
  sc.scene.start(key);
}

// ---------------- 小地圖＋底部功能列（v3） ----------------
function openStatus() {
  const ps = playerStats();
  openPanel('📊 冒險者狀態', `
    <p><b>${S.name}</b>・${JOBS[S.job].icon} ${JOBS[S.job].name}　Lv.${S.level}（經驗 ${S.exp}/${S.level * 50}）</p>
    <p>❤️ HP ${S.hp === null ? ps.maxHp : S.hp}/${ps.maxHp}　🔷 MP ${S.mp === null ? ps.maxMp : S.mp}/${ps.maxMp}</p>
    <p>🗡️ 攻擊 ${ps.atk}　🛡️ 防禦 ${ps.def}　💨 速度 ${ps.spd}</p>
    <p>💰 金幣 ${S.gold}　🔮 契約珠 ×${S.orbs}　🧪 藥水 ×${S.potions}　🍖 飼料 ×${S.feeds}</p>
    <p>🍳 料理熟練度 Lv.${S.cookLevel}（${S.cookExp}/100）</p>
    <p>🏆 戰績：勝利 ${S.stats.wins} 場・捕捉 ${S.stats.captures} 隻・鑑定 ${S.stats.appraisals} 次</p>`);
}
function openSkillPanel() {
  const job = JOBS[S.job];
  const pet = activePet();
  openPanel('✨ 技能', `
    <p>${job.icon} <b>${job.skill}</b>（職業技能・耗 MP ${job.skillCost}）：${job.skillDesc}</p>
    ${pet ? `<p>🐾 出戰寵 ${SPECIES[pet.species].name}：<b>${SPECIES[pet.species].skill.name}</b>（威力 ×${SPECIES[pet.species].skill.mul}${SPECIES[pet.species].skill.shell ? '，並披上硬殼' : ''}）</p>`
          : '<p>🐾 目前沒有出戰寵。</p>'}
    <p style="color:#8a6d3b">技能在戰鬥中從指令列施放；寵物技能不耗 MP。</p>`);
}
function openItems() {
  const ps = playerStats();
  const curHp = S.hp === null ? ps.maxHp : S.hp;
  openPanel('🎒 物品', `
    <p>🔮 <b>契約珠</b> ×${S.orbs}：捕捉野生魔寵的法器，在商店補給。</p>
    <p>🧪 <b>補血藥水</b> ×${S.potions}：回復 45% HP（目前 HP ${curHp}/${ps.maxHp}）</p>
    <div class="row"><button class="btn" id="use-potion" ${S.potions <= 0 || curHp >= ps.maxHp ? 'disabled' : ''}>🧪 使用藥水</button></div>
    <p>🍖 <b>寵物飼料</b> ×${S.feeds}：找料理師製作，在料理介面餵寵物提升忠誠。</p>
    <p>🌿 <b>食材</b> ×${S.ingredients || 0}：野外戰鬥勝利時採到（草原野菜／森林螢光菇／海港鮮貝），找料理師做成飼料。</p>
    <p>💰 金幣：${S.gold}</p>`);
  const btn = $('use-potion');
  if (btn) btn.addEventListener('click', () => {
    if (S.potions <= 0) return;
    S.potions--;
    const heal = Math.round(ps.maxHp * 0.45);
    S.hp = Math.min(ps.maxHp, curHp + heal);
    saveGame(); AU.play('heal'); toast(`回復 ${heal} 點 HP！`);
    openItems();
  });
}
function openDex() {
  const cards = Object.keys(SPECIES).map(k => {
    const sp = SPECIES[k];
    const caught = S.dex.includes(k), seen = !!S.seen[k];
    if (caught) return `<div class="dex-card">
      <img src="assets/${sp.tex}.webp" alt="${sp.name}">
      <div><b>${sp.name}</b>（${sp.element}・${sp.role}）<br>✨ 技能：${sp.skill.name}<br>🔮 基礎捕捉率 ${Math.round(sp.baseCapture * 100)}%<br><span style="color:#8a6d3b">${sp.useText}</span></div></div>`;
    if (seen) return `<div class="dex-card">
      <img src="assets/${sp.tex}.webp" class="silhouette" alt="剪影">
      <div><b>${sp.name}</b><br>👀 已遭遇・尚未捕捉<br><span style="color:#8a6d3b">把牠打殘一點，再丟契約珠試試！</span></div></div>`;
    return `<div class="dex-card">
      <img src="assets/${sp.tex}.webp" class="silhouette" alt="剪影">
      <div><b>？？？</b><br>尚未遭遇的魔寵<br><span style="color:#8a6d3b">${(k === 'shroom' || k === 'owl') ? '去螢光森林多走走吧。' : '去微風草原多走走吧。'}</span></div></div>`;
  }).join('');
  openPanel(`📖 魔寵圖鑑（${S.dex.length}/${Object.keys(SPECIES).length}）`, cards);
}
function openSystemPanel() {
  openPanel('⚙️ 系統', `
    <div class="row">
      <button class="btn" id="sys-help">？ 冒險說明</button>
      <button class="btn" id="sys-mute">${S.muted ? '🔇 音效：關' : '🔊 音效：開'}</button>
    </div>
    <div class="row">
      <button class="btn" id="sys-wipe" style="background:linear-gradient(180deg,#d84f3d,#c0392b);border-color:#7c241a;box-shadow:0 3px 0 #7c241a">⚠️ 重置存檔</button>
    </div>
    <p style="color:#8a6d3b">《魔寵大陸》封測版・進度自動保存在這台裝置。</p>`);
  $('sys-help').addEventListener('click', () => $('btn-help').click());
  $('sys-mute').addEventListener('click', () => { $('btn-mute').click(); openSystemPanel(); });
  $('sys-wipe').addEventListener('click', () => $('btn-wipe').click());
}
document.querySelectorAll('#funcbar button').forEach(b => b.addEventListener('click', () => {
  if (!S) return;
  const f = b.dataset.fn;
  if (f === 'status') openStatus();
  else if (f === 'skill') openSkillPanel();
  else if (f === 'items') openItems();
  else if (f === 'pet') $('btn-box').click();
  else if (f === 'dex') openDex();
  else if (f === 'map') openWorldMap();
  else if (f === 'system') openSystemPanel();
}));
setInterval(() => {
  const show = !!window.__inWorld && !!S;
  const mm = $('minimap'), fb = $('funcbar');
  if (mm) mm.style.display = show ? 'block' : 'none';
  if (fb) fb.style.display = show ? 'flex' : 'none';
  if (!show || !window.__minimap) return;
  const d = window.__minimap, cv = $('mm-canvas');
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height, sc = Math.min(W / d.w, H / d.h);
  const ox = (W - d.w * sc) / 2, oy = (H - d.h * sc) / 2;
  ctx.fillStyle = '#e9dcba'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(109,76,47,.35)'; ctx.lineWidth = 1;
  for (let gx = 0; gx <= 6; gx++) { ctx.beginPath(); ctx.moveTo(ox + d.w * sc * gx / 6, oy); ctx.lineTo(ox + d.w * sc * gx / 6, oy + d.h * sc); ctx.stroke(); }
  for (let gy = 0; gy <= 6; gy++) { ctx.beginPath(); ctx.moveTo(ox, oy + d.h * sc * gy / 6); ctx.lineTo(ox + d.w * sc, oy + d.h * sc * gy / 6); ctx.stroke(); }
  d.markers.forEach(m => {
    ctx.fillStyle = m.c;
    ctx.beginPath(); ctx.arc(ox + m.x * sc, oy + m.y * sc, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(60,40,10,.6)'; ctx.stroke();
  });
  const px = ox + d.x * sc, py = oy + d.y * sc;
  const pulse = 4.4 + Math.sin(Date.now() / 280) * 1.1;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(px, py, pulse, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#6d4c2f'; ctx.font = 'bold 10px sans-serif';
  ctx.fillText('北', W / 2 - 5, 11); ctx.fillText('南', W / 2 - 5, H - 3);
  ctx.fillText('西', 2, H / 2 + 3); ctx.fillText('東', W - 13, H / 2 + 3);
  $('mm-label').textContent = `${d.name}（${Math.round(d.x)}, ${Math.round(d.y)}）`;
}, 200);

// ============================================================
//  Phaser 場景
// ============================================================
function makeOrbTextures(scene) {
  if (scene.textures.exists('orb-base')) return;
  let g = scene.make.graphics({ x: 0, y: 0 }, false);
  g.lineStyle(10, 0x8a6d3b, 0.55); g.strokeCircle(70, 70, 52);          // 符文環軌道
  g.fillStyle(0x14666b, 1); g.fillCircle(70, 70, 42);                    // 青金珠身
  g.fillStyle(0x2bb3a3, 1); g.fillCircle(62, 60, 30);                    // 內層光澤
  g.lineStyle(3, 0xffd75e, 1); g.strokeCircle(70, 70, 42);               // 金邊
  g.fillStyle(0x9be9ff, 1); g.fillCircle(70, 70, 12);                    // 中央寶石
  g.lineStyle(2, 0xffd75e, 1); g.strokeCircle(70, 70, 12);
  g.fillStyle(0xffffff, 0.85); g.fillCircle(58, 52, 6);                  // 高光
  g.generateTexture('orb-base', 140, 140); g.destroy();
  for (let i = 0; i < 3; i++) {
    const gg = scene.make.graphics({ x: 0, y: 0 }, false);
    const start = -Math.PI / 2 + i * (Math.PI * 2 / 3) + 0.12;
    gg.lineStyle(10, 0xffd75e, 1);
    gg.beginPath(); gg.arc(70, 70, 52, start, start + (Math.PI * 2 / 3) - 0.24, false); gg.strokePath();
    gg.generateTexture('orb-seg' + i, 140, 140); gg.destroy();
  }
  const gs = scene.make.graphics({ x: 0, y: 0 }, false);
  gs.fillStyle(0xffe066, 1);
  gs.fillPoints([{x:16,y:0},{x:20,y:12},{x:32,y:16},{x:20,y:20},{x:16,y:32},{x:12,y:20},{x:0,y:16},{x:12,y:12}], true);
  gs.generateTexture('star', 32, 32); gs.destroy();
}

class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }
  preload() {
    const t = this.add.text(480, 320, '載入中……', { fontSize: '28px', color: '#ffe9a8' }).setOrigin(0.5);
    this.load.on('progress', v => t.setText('載入中…… ' + Math.round(v * 100) + '%'));
    this.load.image('ground-grass', 'assets/ground-grass.webp');
    this.load.image('ground-forest', 'assets/ground-forest.webp');
    this.load.image('ground-stone', 'assets/ground-stone.webp');
    this.load.image('ground-sand', 'assets/ground-sand.webp');
    this.load.image('battle-bg', 'assets/battle-bg.webp');
    // 6 名角色的角色表（4×4、每幀 400×400）
    for (const k of Object.keys(CHARACTERS))
      this.load.spritesheet('char-' + k, 'assets/' + CHARACTERS[k].file, { frameWidth: 200, frameHeight: 200 });
    // NPC 專屬圖
    this.load.image('npc-appraiser', 'assets/npc-appraiser.webp');
    this.load.image('npc-shop', 'assets/npc-shop.webp');
    this.load.image('npc-guild', 'assets/npc-guild.webp');
    this.load.image('npc-cook', 'assets/npc-cook.webp');
    this.load.image('npc-captain', 'assets/npc-captain.webp');
    // 地圖物件
    for (const k of Object.keys(PROP_DEFS)) this.load.image(PROP_DEFS[k].tex, 'assets/' + PROP_DEFS[k].tex + '.webp');
    // 魔寵
    this.load.image('pet-sprout', 'assets/pet-sprout.webp');
    this.load.image('pet-rock', 'assets/pet-rock.webp');
    this.load.image('pet-bird', 'assets/pet-bird.webp');
    this.load.image('pet-beetle', 'assets/pet-beetle.webp');
    this.load.image('pet-shroom', 'assets/pet-shroom.webp');
    this.load.image('pet-owl', 'assets/pet-owl.webp');
    this.load.image('pet-crab', 'assets/pet-crab.webp');
    this.load.image('pet-gull', 'assets/pet-gull.webp');
  }
  create() {
    makeOrbTextures(this);
    // 海面材質（程序：深藍底＋白色浪弧，均勻可平鋪）
    if (!this.textures.exists('tex-sea')) {
      const cv = this.textures.createCanvas('tex-sea', 256, 256);
      const cx = cv.getContext();
      cx.fillStyle = '#2679b4'; cx.fillRect(0, 0, 256, 256);
      cx.strokeStyle = 'rgba(255,255,255,0.32)'; cx.lineWidth = 3; cx.lineCap = 'round';
      for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) {
        const x = i * 64 + (r % 2) * 32 + 8, y = r * 64 + 30;
        cx.beginPath(); cx.arc(x, y, 15, Math.PI * 1.15, Math.PI * 1.85); cx.stroke();
      }
      cx.fillStyle = 'rgba(255,255,255,0.20)';
      for (let i = 0; i < 26; i++) cx.fillRect((i * 97) % 250 + 3, (i * 61) % 250 + 3, 3, 3);
      cv.refresh();
    }
    // 波光點材質（徑向漸層）
    if (!this.textures.exists('tex-sparkle')) {
      const cv2 = this.textures.createCanvas('tex-sparkle', 128, 128);
      const c2 = cv2.getContext();
      const gr = c2.createRadialGradient(64, 64, 2, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      c2.fillStyle = gr; c2.fillRect(0, 0, 128, 128);
      cv2.refresh();
    }
    // 傳送陣紋理（雙環＋符文點＋六芒星＋中心寶石）與光點
    if (!this.textures.exists('tex-portal')) {
      const pg = this.make.graphics({ x: 0, y: 0 }, false);
      pg.lineStyle(5, 0x64d8ff, 1); pg.strokeCircle(70, 70, 58);
      pg.lineStyle(3, 0xb39dff, 1); pg.strokeCircle(70, 70, 44);
      pg.fillStyle(0xffe082, 1);
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; pg.fillCircle(70 + Math.cos(a) * 51, 70 + Math.sin(a) * 51, 4); }
      pg.lineStyle(2, 0x64d8ff, 0.85);
      for (let k = 0; k < 2; k++) {
        pg.beginPath();
        for (let i = 0; i <= 3; i++) { const a = -Math.PI / 2 + k * Math.PI / 3 + i * (Math.PI * 2 / 3); const px = 70 + Math.cos(a) * 42, py = 70 + Math.sin(a) * 42; if (i === 0) pg.moveTo(px, py); else pg.lineTo(px, py); }
        pg.strokePath();
      }
      pg.fillStyle(0x64d8ff, 1); pg.fillCircle(70, 70, 9);
      pg.generateTexture('tex-portal', 140, 140); pg.destroy();
    }
    if (!this.textures.exists('tex-plaza-ring')) {
      const zg = this.make.graphics({ x: 0, y: 0 }, false);
      zg.lineStyle(7, 0x7a5a34, 0.9); zg.strokeCircle(240, 240, 226);
      zg.lineStyle(3, 0x7a5a34, 0.75); zg.strokeCircle(240, 240, 208);
      zg.lineStyle(3, 0x7a5a34, 0.75); zg.strokeCircle(240, 240, 150);
      zg.fillStyle(0x8a6a3d, 0.95);
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; zg.fillCircle(240 + Math.cos(a) * 188, 240 + Math.sin(a) * 188, 9); }
      zg.fillStyle(0xd4a017, 1); zg.fillCircle(240, 52, 15);
      zg.lineStyle(3, 0xd4a017, 1); zg.strokeCircle(240, 52, 19);
      zg.lineStyle(4, 0x7a5a34, 0.8);
      for (let k = 0; k < 2; k++) {
        zg.beginPath();
        for (let i = 0; i <= 3; i++) { const a = -Math.PI / 2 + k * Math.PI / 3 + i * (Math.PI * 2 / 3); const px = 240 + Math.cos(a) * 148, py = 240 + Math.sin(a) * 148; if (i === 0) zg.moveTo(px, py); else zg.lineTo(px, py); }
        zg.strokePath();
      }
      zg.fillStyle(0x8a6a3d, 0.9); zg.fillCircle(240, 240, 13);
      zg.generateTexture('tex-plaza-ring', 480, 480); zg.destroy();
    }
    if (!this.textures.exists('tex-dot')) {
      const dg = this.make.graphics({ x: 0, y: 0 }, false);
      dg.fillStyle(0xffffff, 1); dg.fillCircle(8, 8, 8); dg.generateTexture('tex-dot', 16, 16); dg.destroy();
    }
    if (!this.textures.exists('tex-shadow')) {
      const sg = this.add.graphics();
      for (let i = 0; i < 5; i++) { sg.fillStyle(0x000000, 0.055); sg.fillEllipse(64, 32, 126 - i * 16, 62 - i * 9); }
      sg.generateTexture('tex-shadow', 128, 64); sg.destroy();
    }
    // 6 名角色 × 4 方向走路動畫（幀序：0-3 下、4-7 左、8-11 右、12-15 上）
    const DIRS = { down: [0, 1, 2, 3], left: [4, 5, 6, 7], right: [8, 9, 10, 11], up: [12, 13, 14, 15] };
    for (const k of Object.keys(CHARACTERS)) {
      for (const d of Object.keys(DIRS)) {
        this.anims.create({
          key: `walk-${k}-${d}`,
          frames: this.anims.generateFrameNumbers('char-' + k, { frames: DIRS[d] }),
          frameRate: 10, repeat: -1
        });
      }
    }
    window.__bootScene = this;
    if (S) { const dest = ['Field', 'Forest', 'Harbor'].includes(S.scene) ? S.scene : 'Town'; S.scene = dest; this.scene.start(dest); }
    else { uiOpen = true; $('overlay-create').classList.remove('hidden'); }
  }
}

// ---------------- 地圖物件定義 ----------------
// w = 顯示寬度（高度依原圖比例）；col = 底部碰撞矩形 [寬, 高]，null = 無碰撞；flat = 平貼地面不參與深度排序
const PROP_DEFS = {
  tree:    { tex: 'prop-tree',    w: 175, col: [48, 16] },
  pine:    { tex: 'prop-pine',    w: 108, col: [32, 14] },
  sign:    { tex: 'prop-sign',    w: 64,  col: [30, 12] },
  stall:   { tex: 'prop-stall',   w: 178, col: [150, 26] },
  flowers: { tex: 'prop-flowers', w: 125, col: null, flat: true },
  lamp:    { tex: 'prop-lamp',    w: 44,  col: [16, 10] },
  fence:   { tex: 'prop-fence',   w: 118, col: [106, 10] },
  barrel:  { tex: 'prop-barrel',  w: 54,  col: [44, 14] },
  crate:   { tex: 'prop-crate',   w: 58,  col: [48, 16] },
  well:    { tex: 'prop-well',    w: 100, col: [86, 22] },
  housewood:  { tex: 'prop-house-wood',  w: 330, col: [280, 40] },
  housestone: { tex: 'prop-house-stone', w: 310, col: [265, 40] },
  shop:       { tex: 'prop-shop',        w: 350, col: [300, 42] },
  fountain:   { tex: 'prop-fountain',    w: 290, col: [230, 38] },
  shrooms:    { tex: 'prop-shroom-cluster', w: 135, col: [85, 20] },
  rock:       { tex: 'prop-rock',        w: 115, col: [85, 22] },
  pond:       { tex: 'prop-pond',        w: 540, col: null, flat: true },
  lighthouse: { tex: 'prop-lighthouse', w: 300, col: [150, 36] },
  boat:       { tex: 'prop-boat',       w: 340, col: null },
  dock:       { tex: 'prop-dock',       w: 560, col: null, flat: true },
  palm:       { tex: 'prop-palm',       w: 160, col: [36, 14] }
};

// ---------------- 世界場景（主城 / 草原共用） ----------------
const WORLD_W = 1792, WORLD_H = 1344;
// v6 物件地圖：三張圖皆以大地圖座標（3584×2688）直接撰寫，地面材質＋獨立物件組成
class WorldScene extends Phaser.Scene {
  constructor(key) { super(key); }
  create() {
    this.children.list.filter(o => o.texture && o.texture.key && o.texture.key.indexOf('fx-') === 0).forEach(o => o.destroy()); // v8.1 清上一場殘留特效物件
    this.propList = [];
    const cfg = this.cfg;
    this.transitioning = false;
    this.encAcc = 0; this.encNext = rand(150, 280); this.lastPX = null; this.lastPY = null;
    this.facing = 'down';
    window.__inWorld = true;
    window.__worldScene = this;
    window.__minimap = { name: ({ Town: '晨光城', Field: '微風草原', Forest: '螢光森林', Harbor: '南灣海港' })[this.scene.key] || '', w: cfg.w || WORLD_W, h: cfg.h || WORLD_H, x: 0, y: 0,
      markers: [
        ...(cfg.npcs || []).map(n => ({ x: n.x, y: n.y, c: '#f0b429' })),
        ...(cfg.portals || []).map(p => ({ x: p.x, y: p.y, c: '#4fc3f7' })),
        ...(cfg.exits || []).map(e => ({ x: e.x, y: e.y, c: '#81c784' }))
      ] };
    AU.startBgm();
    if (cfg.ground) this.add.tileSprite(0, 0, cfg.w, cfg.h, cfg.ground).setOrigin(0, 0).setDepth(-1);
    if (cfg.seaY) this.add.tileSprite(0, cfg.seaY, cfg.w, cfg.h - cfg.seaY, 'tex-sea').setOrigin(0, 0).setDepth(1);
    if (cfg.tex) this.add.image(0, 0, cfg.tex).setOrigin(0, 0).setDepth(0);
    this.physics.world.setBounds(0, 0, cfg.w || WORLD_W, cfg.h || WORLD_H);
    this.cameras.main.setBounds(0, 0, cfg.w || WORLD_W, cfg.h || WORLD_H);

    // 草叢區標示
    this.grassZones = [];
    if (cfg.grass) cfg.grass.forEach(([x, y, w, h]) => {
      const r = this.add.rectangle(x, y, w, h, 0x1d5c26, 0.20).setDepth(1);
      r.setStrokeStyle(2, 0x2e7d32, 0.35);
      this.grassZones.push({ x1: x - w / 2, y1: y - h / 2, x2: x + w / 2, y2: y + h / 2 });
    });

    // 背景建築/地形碰撞（已縮小到基座範圍）
    this.blockerZones = [];
    const addBlocker = (x, y, w, h) => {
      const z = this.add.zone(x, y, w, h);
      this.physics.add.existing(z, true);
      this.blockerZones.push(z);
    };
    cfg.blockers.forEach(([x, y, w, h]) => addBlocker(x, y, w, h));

    // 地圖物件：底部錨點、depth = 基座 y（可走到樹後被遮）、碰撞只算底部小矩形
    if (cfg.props) cfg.props.forEach(([key, x, y]) => {
      const def = PROP_DEFS[key];
      const img = this.add.image(x, y, def.tex).setOrigin(0.5, 1);
      const fr = this.textures.getFrame(def.tex);
      img.setDisplaySize(def.w, Math.round(def.w * fr.height / fr.width));
      if (!def.flat) (this.propList = this.propList || []).push({ x, y, w: def.w, h: img.displayHeight });
      img.setDepth(def.flat ? 2 : y);
      if (def.col) addBlocker(x, y - def.col[1] / 2, def.col[0], def.col[1]);
      // v7 生命感：影子、樹冠輕晃、蘑菇呼吸光、路燈光暈、噴泉與池塘閃光
      if (!def.flat) {
        const sw = Math.round(def.w * 0.55);
        this.add.image(x, y - 2, 'tex-shadow').setDisplaySize(sw, Math.round(sw * 0.30)).setDepth(2).setAlpha(0.9);
      }
      if (key === 'tree' || key === 'pine')
        this.tweens.add({ targets: img, angle: (key === 'tree' ? 1.7 : 1.2), duration: rand(2100, 3200), yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: rand(0, 1500) });
      if (key === 'shrooms') {
        this.tweens.add({ targets: img, alpha: 0.58, duration: rand(1400, 1900), yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: rand(0, 900) });
        this.tweens.add({ targets: img, scaleX: img.scaleX * 1.05, scaleY: img.scaleY * 1.05, duration: rand(1700, 2300), yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: rand(0, 700) });
      }
      if (key === 'lamp') {
        const g = this.add.image(x, y - 118, 'tex-dot').setTint(0xffd9a0).setDepth(3).setAlpha(0.13);
        g.setDisplaySize(105, 105);
        this.tweens.add({ targets: g, alpha: 0.21, duration: rand(700, 1200), yoyo: true, repeat: -1, ease: 'Sine.easeInOut', delay: rand(0, 600) });
      }
      if (key === 'fountain') for (let i = 0; i < 8; i++) {
        const spk = this.add.image(x + rand(-52, 52), y - rand(120, 190), 'tex-dot').setTint(0xcfeeff).setDepth(y + 2).setAlpha(0);
        spk.setDisplaySize(13, 13);
        this.tweens.add({ targets: spk, y: '-=' + rand(14, 30), alpha: 0.95, duration: rand(900, 1500), yoyo: true, repeat: -1, delay: rand(0, 1600), ease: 'Sine.easeOut' });
      }
      if (key === 'pond') for (let i = 0; i < 7; i++) {
        const spk = this.add.image(x + rand(-175, 175), y - rand(95, 300), 'tex-dot').setTint(0xeafcff).setDepth(3).setAlpha(0);
        spk.setDisplaySize(rand(9, 15), rand(9, 15));
        this.tweens.add({ targets: spk, alpha: 0.9, duration: rand(800, 1500), yoyo: true, repeat: -1, delay: rand(0, 1800), ease: 'Sine.easeInOut' });
      }
    });

    // 主角（角色表動畫）
    const sp = window.__spawn || (S.pos && S.pos.s === this.scene.key ? S.pos : null) || cfg.defaultSpawn;
    window.__spawn = null;
    this.player = this.physics.add.sprite(sp.x, sp.y, 'char-' + S.charKey, IDLE_FRAME[this.facing]);
    this.player.setDisplaySize(104, 104);
    this.player.body.setSize(75, 40); this.player.body.setOffset(62, 158);
    this.player.setCollideWorldBounds(true);
    this.player.setDepth(sp.y + 46);
    this.playerShadow = this.add.image(sp.x, sp.y + 42, 'tex-shadow').setDisplaySize(64, 19).setDepth(sp.y + 45).setAlpha(0.95);
    this.occMark = this.add.text(sp.x, sp.y - 106, '▼', { fontSize: '16px', color: '#ffd75e', stroke: '#1a1206', strokeThickness: 4 }).setOrigin(0.5, 1).setDepth(99999).setVisible(false);
    this.blockerZones.forEach(z => this.physics.add.collider(this.player, z));

    // 出戰寵跟隨
    this.follower = null; this.folPos = null; this.trail = [];
    const ap = activePet();
    if (ap && (ap.currentHp === null || ap.currentHp === undefined || ap.currentHp > 0)) {
      const f = this.add.image(sp.x - 34, sp.y + 18, SPECIES[ap.species].tex);
      fitDisplay(f, 62, 62);
      if (SPECIES[ap.species].tint) f.setTint(SPECIES[ap.species].tint);
      f.setDepth(sp.y + 20);
      this.folShadow = this.add.image(sp.x - 34, sp.y + 32, 'tex-shadow').setDisplaySize(46, 14).setDepth(sp.y + 19).setAlpha(0.9);
      this.follower = f;
      this.folPos = { x: f.x, y: f.y };
    }

    // 主城廣場：契約紋陣（巨型法陣地磚，緩慢旋轉）
    if (this.scene.key === 'Town') {
      const pr = this.add.image(1792, 1410, 'tex-plaza-ring').setDepth(1).setAlpha(0.68);
      pr.setDisplaySize(660, 660);
      this.tweens.add({ targets: pr, rotation: Math.PI * 2, duration: 120000, repeat: -1 });
    }

    // NPC（專屬圖 + 待機呼吸/浮動）與告示牌 → 可互動清單
    this.interactables = [];
    if (cfg.npcs) cfg.npcs.forEach(n => {
      const spr = this.physics.add.staticImage(n.x, n.y, n.tex);
      spr.setOrigin(0.5, 1);
      fitDisplay(spr, 120, 108);
      spr.refreshBody();
      spr.setDepth(n.y);
      this.add.image(n.x, n.y - 1, 'tex-shadow').setDisplaySize(72, 21).setDepth(2).setAlpha(0.9);
      this.add.text(n.x, n.y - spr.displayHeight - 12, n.name, { fontSize: '17px', color: '#fff', backgroundColor: 'rgba(20,32,24,.65)',
        padding: { x: 7, y: 3 } }).setOrigin(0.5).setDepth(5000);
      this.physics.add.collider(this.player, spr);
      this.tweens.add({ targets: spr, scaleY: spr.scaleY * 1.022, duration: rand(1300, 1800), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: spr, y: n.y - 2, duration: rand(1600, 2100), yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.interactables.push({ x: n.x, y: n.y - 20, label: n.name,
        action: () => startDialog(n.name, n.lines, n.open) });
    });
    if (cfg.signs) cfg.signs.forEach(sg => {
      this.interactables.push({ x: sg.x, y: sg.y - 10, label: '告示牌',
        action: () => startDialog('告示牌', sg.lines, null) });
    });

    // 傳送陣（旋轉魔法陣＋光暈呼吸＋符文光點上升，可互動開啟傳送選單）
    if (cfg.portals) cfg.portals.forEach(p => {
      const glow = this.add.image(p.x, p.y, 'tex-dot').setTint(0x4fc3f7).setAlpha(0.28).setDepth(3);
      glow.setDisplaySize(200, 200); glow.setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: glow, alpha: 0.5, duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const ring = this.add.image(p.x, p.y, 'tex-portal').setDepth(4);
      ring.setDisplaySize(134, 134);
      this.tweens.add({ targets: ring, rotation: Math.PI * 2, duration: 26000, repeat: -1 });
      for (let i = 0; i < 5; i++) {
        const sp = this.add.image(p.x + rand(-38, 38), p.y + rand(-6, 14), 'tex-dot').setTint(0x9be7ff).setDepth(5).setAlpha(0.9);
        sp.setDisplaySize(9, 9);
        this.tweens.add({ targets: sp, y: sp.y - rand(48, 86), alpha: 0, duration: rand(1300, 2200), repeat: -1, delay: i * 380, ease: 'Sine.easeOut' });
      }
      this.add.text(p.x, p.y - 64, '🌀 傳送陣', { fontSize: '16px', color: '#dff4ff', backgroundColor: 'rgba(16,42,66,.65)',
        padding: { x: 7, y: 3 } }).setOrigin(0.5).setDepth(5000);
      this.interactables.push({ x: p.x, y: p.y, radius: 150, label: '傳送陣', action: () => openTeleport(p) });
    });

    // 出口
    cfg.exits.forEach(ex => {
      this.add.text(ex.lx, ex.ly, ex.label, { fontSize: '20px', color: '#ffffff', backgroundColor: 'rgba(20,60,30,.6)',
        padding: { x: 9, y: 4 } }).setOrigin(0.5).setDepth(5000);
      const z = this.add.zone(ex.x, ex.y, ex.w, ex.h);
      this.physics.add.existing(z, false);
      this.physics.add.overlap(this.player, z, () => this.goExit(ex));
    });

    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);
    this.cameras.main.fadeIn(250);

    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('W,A,S,D,E');
    this.input.keyboard.addCapture('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE');
    if (cfg.onEnter) cfg.onEnter(this);
  }
  goExit(ex) {
    if (this.transitioning || uiOpen) return;
    this.transitioning = true;
    S.scene = ex.to; window.__spawn = ex.spawn; saveGame();
    this.cameras.main.fadeOut(250);
    this.time.delayedCall(270, () => this.scene.start(ex.to));
  }
  inGrass() {
    if (!this.grassZones.length) return false;
    const x = this.player.x, y = this.player.y + 38;
    return this.grassZones.some(g => x >= g.x1 && x <= g.x2 && y >= g.y1 && y <= g.y2);
  }
  update(time, delta) {
    // P1-4：主角被高物遮擋 → 半透明＋頭頂標記，不再整個人消失
    if (this.player && this.propList) {
      const px = this.player.x, feetY = this.player.y + 46;
      let occ = false;
      for (const pr of this.propList) {
        if (pr.h >= 85 && Math.abs(px - pr.x) < pr.w * 0.44 && feetY < pr.y - 4 && feetY > pr.y - pr.h * 0.95) { occ = true; break; }
      }
      const targetA = occ ? 0.5 : 1;
      this.player.alpha += (targetA - this.player.alpha) * 0.25;
      if (this.occMark) {
        this.occMark.setVisible(occ);
        if (occ) this.occMark.setPosition(px, this.player.y - 104 + Math.sin(time / 280) * 3);
      }
    }
    if (!this.player || this.transitioning) return;
    let vx = 0, vy = 0;
    if (!uiOpen) {
      if (this.cursors.left.isDown || this.keys.A.isDown) vx = -1;
      else if (this.cursors.right.isDown || this.keys.D.isDown) vx = 1;
      if (this.cursors.up.isDown || this.keys.W.isDown) vy = -1;
      else if (this.cursors.down.isDown || this.keys.S.isDown) vy = 1;
      if (JOY.x !== 0 || JOY.y !== 0) { vx = JOY.x; vy = JOY.y; }
    }
    const len = Math.hypot(vx, vy);
    if (len > 1) { vx /= len; vy /= len; }
    const SPEED = 255;
    this.player.setVelocity(vx * SPEED, vy * SPEED);
    const moving = len > 0.05;

    // 角色表動畫：移動播對應方向走路動畫，靜止停在該方向第 1 幀
    if (moving) {
      let dir;
      if (Math.abs(vx) > Math.abs(vy)) dir = vx < 0 ? 'left' : 'right';
      else dir = vy < 0 ? 'up' : 'down';
      this.facing = dir;
      const key = `walk-${S.charKey}-${dir}`;
      if (!this.player.anims.isPlaying || !this.player.anims.currentAnim || this.player.anims.currentAnim.key !== key)
        this.player.play(key);
    } else if (this.player.anims.isPlaying) {
      this.player.stop();
      this.player.setFrame(IDLE_FRAME[this.facing]);
    }
    this.player.setDepth(this.player.y + 46);
    if (this.playerShadow) { this.playerShadow.x = this.player.x; this.playerShadow.y = this.player.y + 42; this.playerShadow.setDepth(this.player.y + 45); }

    // 出戰寵跟隨：沿走過的路徑點延遲追蹤，移動時小跳
    if (this.follower && this.folPos) {
      this.trail.push({ x: this.player.x, y: this.player.y });
      if (this.trail.length > 42) this.trail.shift();
      const t = this.trail[0];
      const dx = t.x - this.folPos.x, dy = t.y - this.folPos.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 320) { this.folPos.x = t.x; this.folPos.y = t.y; }
      else { const k = Math.min(1, delta / 110); this.folPos.x += dx * k; this.folPos.y += dy * k; }
      const hop = dist > 10 ? Math.abs(Math.sin(time * 0.016)) * 9 : 0;
      this.follower.x = this.folPos.x;
      this.follower.y = this.folPos.y - hop;
      this.follower.setDepth(this.folPos.y + 26);
      if (this.folShadow) { this.folShadow.x = this.folPos.x; this.folShadow.y = this.folPos.y + 15; this.folShadow.setDepth(this.folPos.y + 25); }
      if (dx < -3) this.follower.setFlipX(true);
      else if (dx > 3) this.follower.setFlipX(false);
    }

    // 互動偵測（NPC / 告示牌）
    if (window.__minimap) { window.__minimap.x = this.player.x; window.__minimap.y = this.player.y; }
    let near = null;
    for (const it of this.interactables) {
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, it.x, it.y) < (it.radius || 100)) { near = it; break; }
    }
    const btn = $('btn-interact');
    if (DLG.active) {
      btn.style.display = 'block'; btn.textContent = '繼續 ▼';
      interactTarget = null;
    } else if (near && !uiOpen) {
      btn.style.display = 'block'; btn.textContent = '互動・' + near.label;
      interactTarget = near.action;
      if (Phaser.Input.Keyboard.JustDown(this.keys.E)) near.action();
    } else { btn.style.display = 'none'; interactTarget = null; }
    if (DLG.active && Phaser.Input.Keyboard.JustDown(this.keys.E)) advanceDialog();

    // 位置保存（重載回到原地，每 1.5 秒一次）
    if (!this._posT || time > this._posT) {
      this._posT = time + 1500;
      S.pos = { s: this.scene.key, x: Math.round(this.player.x), y: Math.round(this.player.y) };
      saveGame();
    }

    // 草叢遇敵（以草叢內步行距離計：走滿約 150–280px 觸發一場，離開草叢不倒扣）
    if (this.cfg.isField) {
      const stepDist = (this.lastPX === null) ? 0 :
        Math.hypot(this.player.x - this.lastPX, this.player.y - this.lastPY);
      if (this.cfg.seaGuard && this.player.y > 2240) {
        const px = this.player.x;
        const onPier = (px > 1205 && px < 1745) || (px > 2355 && px < 2895);
        if (!onPier) { this.player.setPosition(px, 2130); toast('💦 被海浪推回了岸邊。', 1800); }
      }
      if (moving && !uiOpen && this.inGrass()) {
        this.encAcc += stepDist;
        if (this.encAcc >= this.encNext) {
          this.encAcc = 0; this.encNext = rand(150, 280);
          this.transitioning = true;
          window.__spawn = { x: this.player.x, y: this.player.y };
          S.scene = this.scene.key; saveGame();
          this.cameras.main.flash(180, 255, 255, 255);
          this.time.delayedCall(200, () => {
            this.scene.start('Battle', { returnScene: this.scene.key, pool: this.cfg.pool });
          });
        }
      }
      this.lastPX = this.player.x; this.lastPY = this.player.y;
    }
  }
}

// 主城碰撞（縮小至建築基座）
const TOWN_BLOCKERS = [
  [1792, 36, 3584, 72], [1792, 2652, 3584, 72], [36, 1344, 72, 2688], [3548, 1344, 72, 2688]
];
const TOWN_PROPS = [
  ['shop', 1150, 760], ['housewood', 1792, 680], ['housestone', 2450, 760],
  ['housestone', 2950, 1200], ['housewood', 520, 1050],
  ['stall', 650, 1380], ['stall', 2450, 1130],
  ['fountain', 1792, 1130],
  ['housewood', 800, 2200], ['housestone', 2800, 2200], ['housewood', 1450, 2400], ['housestone', 2200, 2420],
  ['sign', 1650, 1580], ['sign', 1792, 2470],
  ['well', 1400, 2450],
  ['lamp', 1792, 900], ['lamp', 1000, 1410], ['lamp', 2600, 1410], ['lamp', 1792, 1950], ['lamp', 700, 760], ['lamp', 2900, 760],
  ['tree', 300, 420], ['tree', 3300, 420], ['tree', 300, 2420], ['tree', 3300, 2420], ['tree', 1250, 1950], ['tree', 2350, 1950],
  ['fence', 900, 1780], ['fence', 1018, 1780], ['fence', 2566, 1780], ['fence', 2684, 1780],
  ['barrel', 960, 900], ['crate', 1330, 910], ['barrel', 2870, 1290], ['crate', 700, 1470],
  ['flowers', 1500, 1230], ['flowers', 2100, 1230], ['flowers', 1500, 1680], ['flowers', 2100, 1680], ['flowers', 600, 2520], ['flowers', 3000, 2520]
];
const TOWN_NPCS = [
  { x: 650, y: 1520, tex: 'npc-appraiser', name: '鑑定師',
    lines: ['把抓到的魔寵交給我，我能看透牠們的潛力。', '鑑定一隻 50 金幣，揭曉五維成長與評級，絕不藏私！'],
    open: () => openAppraise() },
  { x: 1150, y: 920, tex: 'npc-shop', name: '商店老闆',
    lines: ['歡迎光臨魔寵商店！契約珠、藥水都齊全。', '多抓的重複魔寵也可以賣給我，價格公道喔。'],
    open: () => openShop() },
  { x: 2950, y: 1360, tex: 'npc-guild', name: '公會職員',
    lines: ['冒險者公會歡迎你。委託都按順序發布，完成就有獎勵。', '想換職業的話，公會也能幫你辦理重置。'],
    open: () => openGuild() },
  { x: 2450, y: 1270, tex: 'npc-cook', name: '料理師',
    lines: ['料理是獨立的修煉，跟職業無關，誰都能學！', '做份飼料餵你的夥伴，忠誠度會提升喔。'],
    open: () => openCook() }
];
class TownScene extends WorldScene {
  constructor() {
    super('Town');
    this.cfg = {
      tex: null, ground: 'ground-stone', w: 3584, h: 2688, isField: false, blockers: TOWN_BLOCKERS, npcs: TOWN_NPCS, props: TOWN_PROPS, grass: null,
      signs: [{ x: 1650, y: 1580, lines: ['晨光城 — 契約紋陣廣場', '出城冒險請用廣場東側的傳送陣。'] },
              { x: 1792, y: 2470, lines: ['晨光城・南郊', '井水清甜，旅人常在此歇腳。'] }],
      defaultSpawn: { x: 1792, y: 1620 },
      exits: [],
      portals: [{ x: 2300, y: 1410, dests: [{ to: 'Field', label: '微風草原', spawn: { x: 1792, y: 580 } }, { to: 'Forest', label: '螢光森林', spawn: { x: 820, y: 1344 } }, { to: 'Harbor', label: '南灣海港', spawn: { x: 1792, y: 1680 } }] }],
onEnter: () => {
        const ps = playerStats();
        const hurt = S.hp < ps.maxHp || S.mp < ps.maxMp || S.pets.some(p => (p.currentHp === null || p.currentHp === undefined ? petStats(p).maxHp : p.currentHp) < petStats(p).maxHp);
        S.hp = ps.maxHp; S.mp = ps.maxMp;
        S.pets.forEach(p => { p.currentHp = petStats(p).maxHp; });
        saveGame();
        if (hurt) { AU.play('heal'); toast('回到晨光城休整，你和夥伴的 HP/MP 全回復了。'); }
      }
    };
  }
}

const FIELD_BLOCKERS = [
  [1792, 36, 3584, 72], [1792, 2652, 3584, 72], [36, 1344, 72, 2688], [3548, 1344, 72, 2688],
  [2650, 1790, 500, 300]
];
const FIELD_GRASS = [
  [600, 700, 700, 480], [1400, 950, 760, 520], [2400, 820, 800, 500],
  [3150, 1300, 620, 560], [900, 1650, 800, 540], [1900, 1520, 700, 480],
  [2900, 2320, 620, 420], [600, 2380, 700, 420], [1750, 2280, 700, 450]
];
const HARBOR_BLOCKERS = [
  [595, 2180, 1190, 90], [2050, 2180, 580, 90], [3247, 2180, 674, 90],
  [1197, 2260, 24, 500], [1753, 2260, 24, 500], [1475, 2487, 556, 10],
  [2347, 2260, 24, 500], [2903, 2260, 24, 500], [2625, 2487, 556, 10],
  [595, 2420, 1190, 556], [2050, 2420, 580, 556], [3247, 2420, 674, 556],
  [1190, 2120, 60, 120], [1760, 2120, 60, 120], [2340, 2120, 60, 120], [2910, 2120, 60, 120]
];
const HARBOR_GRASS = [
  [850, 1650, 700, 400], [2750, 1650, 700, 400], [1750, 425, 900, 350]
];
const HARBOR_PROPS = [
  ['lighthouse', 420, 2080],
  ['housewood', 900, 700], ['housestone', 1750, 620], ['shop', 2550, 700],
  ['stall', 1500, 1150], ['stall', 2050, 1150],
  ['dock', 1475, 2500], ['dock', 2625, 2500],
  ['palm', 600, 1200], ['palm', 3100, 1100], ['palm', 800, 1900], ['palm', 2750, 1850], ['palm', 1750, 1980], ['palm', 3300, 1950],
  ['lamp', 1200, 900], ['lamp', 2300, 900], ['lamp', 1792, 1620],
  ['crate', 1350, 1300], ['crate', 1425, 1300], ['crate', 2250, 1300], ['barrel', 2180, 1300],
  ['crate', 1100, 2050], ['barrel', 1180, 2050], ['crate', 2900, 2050],
  ['fence', 1000, 1990], ['fence', 1350, 1990], ['fence', 2150, 1990], ['fence', 2500, 1990],
  ['tree', 500, 480], ['tree', 3200, 450], ['rock', 3400, 2050], ['rock', 250, 1500],
  ['sign', 1792, 1330]
];
const FIELD_PROPS = [
  ['pond', 2650, 1950],
  ['sign', 1980, 640],
  ['lamp', 1620, 470], ['lamp', 1965, 470], ['lamp', 1792, 1350],
  ['tree', 250, 300], ['pine', 600, 220], ['tree', 1000, 260], ['pine', 2600, 240], ['tree', 3100, 300],
  ['pine', 3380, 700], ['tree', 3400, 1500], ['pine', 3350, 2200], ['tree', 3000, 2500], ['pine', 2200, 2520],
  ['tree', 1200, 2540], ['pine', 500, 2500], ['tree', 220, 2100], ['pine', 200, 1200], ['tree', 250, 700],
  ['tree', 1150, 1250], ['pine', 2250, 1150], ['tree', 850, 1950], ['pine', 2050, 1950], ['tree', 1500, 480], ['pine', 3200, 900],
  ['rock', 1050, 720], ['rock', 2500, 1420], ['rock', 700, 2080], ['rock', 2150, 2480],
  ['flowers', 1300, 660], ['flowers', 2000, 1020], ['flowers', 1100, 2120], ['flowers', 2450, 1680], ['flowers', 1750, 1850],
  ['fence', 1450, 590], ['fence', 2134, 590]
];
class FieldScene extends WorldScene {
  constructor() {
    super('Field');
    this.cfg = {
      tex: null, ground: 'ground-grass', w: 3584, h: 2688, isField: true, blockers: FIELD_BLOCKERS, npcs: null, props: FIELD_PROPS, grass: FIELD_GRASS,
      signs: [{ x: 1980, y: 640, lines: ['微風草原 — 草叢裡有野生魔寵出沒', '回城或去螢光森林，請用北邊的傳送陣。'] }],
      defaultSpawn: { x: 1792, y: 600 },
      exits: [],
      portals: [{ x: 1792, y: 420, dests: [{ to: 'Town', label: '晨光城', spawn: { x: 2300, y: 1580 } }, { to: 'Forest', label: '螢光森林', spawn: { x: 820, y: 1344 } }, { to: 'Harbor', label: '南灣海港', spawn: { x: 1792, y: 1680 } }] }],
      pool: ENCOUNTER_POOL
    };
  }
}

const FOREST_BLOCKERS = [
  [1792, 36, 3584, 72], [1792, 2652, 3584, 72], [36, 1344, 72, 2688], [3548, 1344, 72, 2688],
  [2750, 1890, 500, 300]
];
const FOREST_GRASS = [
  [1300, 820, 700, 460], [2300, 720, 760, 480], [3100, 1120, 640, 520],
  [1500, 1520, 720, 500], [2500, 1680, 700, 480], [1100, 2180, 760, 480],
  [2300, 2320, 800, 420], [3200, 2020, 560, 500]
];
const FOREST_PROPS = [
  ['pond', 2750, 2050],
  ['sign', 920, 1520],
  ['lamp', 760, 1180], ['lamp', 760, 1520], ['lamp', 1800, 1360], ['lamp', 2600, 1360],
  ['pine', 300, 300], ['tree', 700, 250], ['pine', 1100, 280], ['tree', 1500, 240], ['pine', 1900, 260],
  ['tree', 2300, 240], ['pine', 2700, 280], ['tree', 3100, 260], ['pine', 3400, 500], ['tree', 3450, 1000],
  ['pine', 3400, 1600], ['tree', 3450, 2100], ['pine', 3200, 2500], ['tree', 2700, 2540], ['pine', 2200, 2520],
  ['tree', 1700, 2540], ['pine', 1200, 2520], ['tree', 700, 2500], ['pine', 280, 2300], ['tree', 220, 1800],
  ['pine', 240, 1200], ['tree', 260, 700], ['pine', 900, 600], ['tree', 2000, 550], ['pine', 2900, 650],
  ['tree', 600, 950], ['pine', 3300, 1350], ['tree', 550, 1750], ['pine', 1750, 1050], ['tree', 2650, 1200],
  ['pine', 1450, 1950], ['tree', 2250, 1950], ['pine', 950, 1350],
  ['shrooms', 1500, 1020], ['shrooms', 2600, 920], ['shrooms', 1900, 1780], ['shrooms', 2900, 1880],
  ['shrooms', 1200, 2330], ['shrooms', 3200, 1520], ['shrooms', 820, 720], ['shrooms', 820, 2020],
  ['rock', 1700, 620], ['rock', 2800, 1420], ['rock', 1000, 1720],
  ['flowers', 1400, 1220], ['flowers', 2400, 2020]
];
class ForestScene extends WorldScene {
  constructor() {
    super('Forest');
    this.cfg = {
      tex: null, ground: 'ground-forest', w: 3584, h: 2688, isField: true, blockers: FOREST_BLOCKERS, npcs: null, props: FOREST_PROPS, grass: FOREST_GRASS,
      signs: [{ x: 920, y: 1520, lines: ['螢光森林 — 螢菇菇與月羽鴞的棲地', '回城請用西邊的傳送陣。'] }],
      defaultSpawn: { x: 820, y: 1344 },
      exits: [],
      portals: [{ x: 620, y: 1344, dests: [{ to: 'Town', label: '晨光城', spawn: { x: 2300, y: 1580 } }, { to: 'Field', label: '微風草原', spawn: { x: 1792, y: 580 } }, { to: 'Harbor', label: '南灣海港', spawn: { x: 1792, y: 1680 } }] }],
      pool: FOREST_POOL
    };
  }
}

// ---------------- 南灣海港場景（v9） ----------------
class HarborScene extends WorldScene {
  constructor() {
    super('Harbor');
    this.cfg = {
      tex: null, ground: 'ground-sand', w: 3584, h: 2688, isField: true, seaY: 2150, seaGuard: true,
      blockers: HARBOR_BLOCKERS, props: HARBOR_PROPS, grass: HARBOR_GRASS,
      npcs: [{ x: 1560, y: 2060, tex: 'npc-captain', name: '老船長・巴爾',
        lines: ['唷，冒險者！海風把你吹來南灣啦。', '沙灘草叢裡有潮鉗蟹跟灣鷗出沒。', '灣鷗脖子上的紅領巾，還是我送的呢。', '打贏野戰有機會採到鮮貝，', '拿去給料理師做飼料，寵物可愛吃了。'] }],
      signs: [{ x: 1792, y: 1330, lines: ['南灣海港 — 潮鉗蟹與灣鷗的棲地', '棧道可以走上去看海，別真的跳下去游泳。'] }],
      defaultSpawn: { x: 1792, y: 1680 },
      exits: [],
      portals: [{ x: 1792, y: 1480, dests: [{ to: 'Town', label: '晨光城', spawn: { x: 2300, y: 1580 } }, { to: 'Field', label: '微風草原', spawn: { x: 1792, y: 580 } }, { to: 'Forest', label: '螢光森林', spawn: { x: 820, y: 1344 } }] }],
      pool: HARBOR_POOL
    };
  }
  create() {
    super.create();
    // 漁船泊在棧道盡頭，隨浪輕晃
    const sh = this.add.ellipse(1475, 2572, 300, 42, 0x14425f, 0.35).setDepth(3);
    const boat = this.add.image(1475, 2560, 'prop-boat').setOrigin(0.5, 1).setDepth(2560);
    boat.displayWidth = 340; boat.displayHeight = 340 * boat.height / boat.width;
    this.propList.push({ x: 1475, y: 2560, w: 340, h: boat.displayHeight });
    this.tweens.add({ targets: boat, y: '+=7', duration: 2100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.tweens.add({ targets: sh, scaleX: 1.06, duration: 2100, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    // 海面波光
    for (let i = 0; i < 16; i++) {
      const gx = rand(80, 3500), gy = rand(2220, 2620);
      const g = this.add.image(gx, gy, 'tex-sparkle').setDepth(3).setScale(rand(0.10, 0.22)).setAlpha(0.25).setTint(0xbfe8ff);
      this.tweens.add({ targets: g, alpha: 0.65, duration: rand(900, 2000), yoyo: true, repeat: -1, delay: rand(0, 1500) });
    }
  }
}

// ---------------- 戰鬥場景 ----------------
// ---------------- 戰鬥場景（v3：斜俯視對陣＋多敵人編隊＋目標選擇） ----------------
class BattleScene extends Phaser.Scene {
  constructor() { super('Battle'); }
  bd(ms) { return ms / (this.speedMul || 1); }
  aliveEnemies() { return this.enemies.filter(e => e.hp > 0 && !e.gone); }
  firstAlive() { return this.aliveEnemies()[0] || null; }
  create(data) {
    this.children.list.filter(o => o.texture && o.texture.key && o.texture.key.indexOf('fx-') === 0).forEach(o => o.destroy()); // v8.1 清上一場殘留特效物件
    this.returnScene = (data && data.returnScene) || 'Field';
    this.pool = (data && data.pool) || ENCOUNTER_POOL;
    this.speedMul = 1; this.over = false; this.busy = false;
    this.tweens.timeScale = 1; this.time.timeScale = 1; this._hs = false; this._dark = null; this.logLines = [];
    this.loot = { gold: 0, exp: 0 }; this.pickMarkers = [];
    window.__battle = this;
    window.__inWorld = false;
    this.makeFxTextures();
    AU.stopBgm();

    const bg = this.add.image(480, 320, 'battle-bg');
    bg.setScale(Math.max(960 / bg.width, 640 / bg.height)).setDepth(0);

    // ----- 我方（右下斜陣） -----
    const ps = playerStats();
    this.p = { kind: 'player', name: S.name, hp: S.hp === null ? ps.maxHp : S.hp, mp: S.mp === null ? ps.maxMp : S.mp,
               maxHp: ps.maxHp, maxMp: ps.maxMp, atk: ps.atk, def: ps.def, spd: ps.spd, defending: false, shellTurns: 0 };
    const pet = activePet();
    this.petU = null;
    if (pet && (pet.currentHp === null || pet.currentHp === undefined || pet.currentHp > 0)) {
      const st = petStats(pet);
      this.petU = { kind: 'pet', ref: pet, name: SPECIES[pet.species].name, hp: (pet.currentHp === null || pet.currentHp === undefined) ? st.maxHp : pet.currentHp,
                    maxHp: st.maxHp, atk: st.atk, def: st.def, spd: st.spd, defending: false, shellTurns: 0 };
    }
    this.heroSpr = this.add.sprite(735, 400, 'char-' + S.charKey, 4); fitDisplay(this.heroSpr, 195, 215); this.heroSpr.setDepth(5);
    this.p.spr = this.heroSpr;
    this.tweens.add({ targets: this.heroSpr, y: 391, duration: 1150, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    if (this.petU) {
      this.petSpr = this.add.image(568, 458, SPECIES[this.petU.ref.species].tex);
      fitDisplay(this.petSpr, 170, 170); this.petSpr.setDepth(5);
      if (SPECIES[this.petU.ref.species].tint) this.petSpr.setTint(SPECIES[this.petU.ref.species].tint);
      this.petU.spr = this.petSpr;
    }

    // ----- 敵方編隊（左上斜陣，1–3 隻） -----
    // v9.6 平衡：還沒有出戰寵時（開局單人）只出 1 隻，避免新手被圍毆
    const roll = Math.random();
    let count = !this.petU ? 1 : (roll < 0.55 ? 1 : roll < 0.85 ? 2 : 3);
    if (S.level === 1 && count > 2) count = 2; // v9.6.1：玩家 Lv.1 時最多 2 隻
    const SLOTS = [{ x: 225, y: 200 }, { x: 355, y: 268 }, { x: 485, y: 336 }];
    this.enemies = [];
    for (let i = 0; i < count; i++) {
      const speciesKey = pickSpecies(this.pool);
      const eLv = S.level === 1 ? 1 : Math.max(1, S.level + randi(-1, S.level <= 2 ? 1 : 2)); // v9.6.1：玩家 Lv.1 時野怪一律 Lv.1
      const eStats = petStats({ growth: WILD_GROWTH[speciesKey], level: eLv });
      const spr = this.add.image(SLOTS[i].x, SLOTS[i].y, SPECIES[speciesKey].tex);
      fitDisplay(spr, 235, 235); spr.setDepth(5);
      if (SPECIES[speciesKey].tint) spr.setTint(SPECIES[speciesKey].tint);
      const label = this.add.text(SLOTS[i].x - 100, SLOTS[i].y - 168, '', { fontSize: '16px', color: '#fff', stroke: '#000', strokeThickness: 3 }).setDepth(21);
      this.enemies.push({ kind: 'enemy', species: speciesKey, name: SPECIES[speciesKey].name, level: eLv,
        maxHp: eStats.maxHp, hp: eStats.maxHp, atk: eStats.atk, def: eStats.def, spd: eStats.spd,
        status: null, statusTurns: 0, defending: false, shellTurns: 0, gone: false, deadHandled: false,
        spr, label, base: { x: spr.x, y: spr.y, sx: spr.scaleX, sy: spr.scaleY } });
    }

    // v7：腳下陰影（紙片感主因）＋敵方待機浮動
    const shadow = (x, y, w) => { for (let i = 0; i < 2; i++) { const sh = this.add.image(x, y, 'tex-shadow').setDepth(1); sh.setDisplaySize(w, Math.round(w * 0.27)); } };
    this.enemies.forEach(e => shadow(e.spr.x, e.spr.y + 96, 195));
    shadow(this.heroSpr.x, this.heroSpr.y + 100, 125);
    if (this.petU) shadow(this.petSpr.x, this.petSpr.y + 76, 110);
    this.enemies.forEach((e, i) => this.tweens.add({ targets: e.spr, y: e.base.y - 9, duration: 950 + i * 150, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }));
    if (this.petU) this.tweens.add({ targets: this.petSpr, y: 449, duration: 1000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // ----- 腳下站位光圈 -----
    const ring = (x, y, w, tint) => {
      const r = this.add.image(x, y, 'fx-ring').setDepth(1).setTint(tint).setAlpha(0.5);
      r.setDisplaySize(w, w * 0.36);
    };
    this.enemies.forEach(e => ring(e.spr.x, e.spr.y + 94, 268, 0xffab7a));
    ring(this.heroSpr.x, this.heroSpr.y + 98, 165, 0x8fd8ff);
    if (this.petU) ring(this.petSpr.x, this.petSpr.y + 74, 145, 0x8fd8ff);

    this.barG = this.add.graphics().setDepth(20);
    this.heroLabel = this.add.text(622, 238, '', { fontSize: '16px', color: '#fff', stroke: '#000', strokeThickness: 3 }).setDepth(21);
    this.petLabel = this.add.text(452, 330, '', { fontSize: '15px', color: '#fff', stroke: '#000', strokeThickness: 3 }).setDepth(21);
    if (!this.petU) this.petLabel.setVisible(false);
    this.drawBars();

    // DOM 戰鬥 UI
    $('battle-ui').style.display = 'block';
    $('btn-speed').style.display = 'block';
    $('btn-speed').textContent = '⏩ 加速 ×1';
    $('joystick').style.display = 'none'; $('btn-interact').style.display = 'none';
    this.events.once('shutdown', () => {
      $('battle-ui').style.display = 'none'; $('btn-speed').style.display = 'none';
      $('joystick').style.display = 'block'; window.__battle = null;
    });

    this.enemies.forEach(e => { S.seen[e.species] = true; });
    saveGame();
    const names = this.enemies.map(e => `${e.name}（Lv.${e.level}）`).join('、');
    this.log(`🌿 野生的 ${names} 出現了！`);
    this.time.delayedCall(500, () => this.playerCmdPhase());
  }
  log(msg) { // P0-1：多行保留，不再被下一則瞬間蓋掉（慢一回合誤判主因之一）
    if (!this.logLines) this.logLines = [];
    this.logLines.push(msg);
    if (this.logLines.length > 3) this.logLines.shift();
    const n = this.logLines.length;
    $('battle-log').innerHTML = this.logLines.map((m, i) =>
      `<span class="${i === n - 1 ? '' : (i === n - 2 ? 'lg-old2' : 'lg-old1')}">${m}</span>`).join('<br>');
  }
  cmdLabel(cmd, who) {
    switch (cmd.type) {
      case 'attack': return '⚔️ 普通攻擊';
      case 'skill': return '✨ ' + (who === 'pet' && this.petU ? SPECIES[this.petU.ref.species].skill.name : JOBS[S.job].skill);
      case 'defend': return '🛡️ 防禦';
      case 'potion': return '🧪 使用藥水';
      case 'capture': return '🔮 契約珠捕捉';
      case 'flee': return '🏃 逃跑';
      default: return cmd.type;
    }
  }
  drawBars() {
    const g = this.barG; g.clear();
    const bar = (x, y, w, ratio) => {
      const r = Math.max(0, Math.min(1, ratio));
      const top = r > 0.5 ? 0x9be15d : (r > 0.22 ? 0xffd76a : 0xff8a5e);
      const bot = r > 0.5 ? 0x34a83e : (r > 0.22 ? 0xe09c1a : 0xd63a2a);
      g.fillStyle(0x000000, 0.55); g.fillRoundedRect(x - 4, y - 4, w + 8, 17, 6);
      g.fillStyle(0x3a3a3a, 1); g.fillRoundedRect(x, y, w, 10, 5);
      if (r > 0) { g.fillGradientStyle(top, top, bot, bot, 1); g.fillRoundedRect(x, y, Math.max(6, w * r), 10, 5); }
      g.lineStyle(1.5, 0xffffff, 0.75); g.strokeRoundedRect(x, y, w, 10, 5);
    };
    bar(622, 264, 200, this.p.hp / this.p.maxHp);
    this.heroLabel.setText(`${S.name} Lv.${S.level}　HP ${Math.max(0, this.p.hp)}/${this.p.maxHp}　MP ${Math.max(0, this.p.mp)}/${this.p.maxMp}`);
    if (this.petU) {
      bar(452, 356, 180, this.petU.hp / this.petU.maxHp);
      this.petLabel.setText(`${this.petU.name} Lv.${this.petU.ref.level}　HP ${Math.max(0, this.petU.hp)}/${this.petU.maxHp}`);
    }
    // HUD 同步（v9.4）：戰鬥即時 HP/MP 鏡射到 S 並刷新頂部 HUD，與名牌同回合一致；落盤仍由 syncHp 統一處理
    if (S && this.p) {
      S.hp = Math.max(0, this.p.hp); S.mp = Math.max(0, this.p.mp);
      if (this.petU) this.petU.ref.currentHp = Math.max(0, this.petU.hp);
      refreshHUD();
    }
    this.enemies.forEach(e => {
      if (e.gone) { e.label.setText(''); return; }
      bar(e.label.x, e.label.y + 26, 190, e.hp / e.maxHp);
      const st = e.status === 'sleep' ? ' 💤沉睡' : e.status === 'paralyze' ? ' ⚡麻痺' : '';
      const sh = e.shellTurns > 0 ? ' 🛡️硬殼' : '';
      e.label.setText(`${e.name} Lv.${e.level}　HP ${Math.max(0, e.hp)}/${e.maxHp}${st}${sh}`);
    });
  }
  captureNow(e) { return captureRate(e.species, e.hp / e.maxHp, e.status); }
  setCmds(buttons) {
    const box = $('battle-cmds');
    box.innerHTML = buttons.map((b, i) => `<button data-i="${i}" class="${b.cls || ''}" ${b.disabled ? 'disabled' : ''}>${b.label}</button>`).join('');
    box.querySelectorAll('button').forEach(btn => btn.addEventListener('click', () => buttons[+btn.dataset.i].fn()));
  }
  // ---------- 目標選擇（點按鈕或直接點場上敵人） ----------
  clearPick() {
    (this.pickMarkers || []).forEach(t => { this.tweens.killTweensOf(t); t.destroy(); });
    this.pickMarkers = [];
    this.enemies.forEach(e => { if (e.spr) { e.spr.removeAllListeners('pointerdown'); e.spr.disableInteractive(); } });
  }
  pickTarget(forCapture, cb) {
    const alive = this.aliveEnemies();
    if (alive.length === 1) { cb(alive[0]); return; }
    $('battle-info').textContent = '🎯 選擇目標（也可以直接點場上的敵人）';
    this.pickMarkers = alive.map(e => {
      const t = this.add.text(e.spr.x, e.spr.y - 190, '▼', { fontSize: '26px', color: '#ffd54f', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setDepth(38);
      this.tweens.add({ targets: t, y: t.y + 10, duration: 450, yoyo: true, repeat: -1 });
      return t;
    });
    alive.forEach(e => {
      e.spr.setInteractive({ useHandCursor: true });
      e.spr.once('pointerdown', () => { this.clearPick(); cb(e); });
    });
    const btns = alive.map(e => ({ label: forCapture
        ? `🎯 ${e.name} Lv.${e.level}（HP ${Math.max(0, e.hp)}｜捕捉率 ${Math.round(this.captureNow(e) * 100)}%）`
        : `🎯 ${e.name} Lv.${e.level}（HP ${Math.max(0, e.hp)}/${e.maxHp}）`,
      fn: () => { this.clearPick(); cb(e); } }));
    btns.push({ label: '↩️ 取消', fn: () => { this.clearPick(); this.playerCmdPhase(); } });
    this.setCmds(btns);
  }
  playerCmdPhase() {
    if (this.over) return;
    const first = this.firstAlive();
    const rateTxt = first ? `🔮 目前捕捉率 ${Math.round(this.captureNow(first) * 100)}%（契約珠 ×${S.orbs}）` : '';
    $('battle-info').textContent = `${rateTxt}${this.petU ? '' : '　※尚無出戰寵'}｜輪到 ${S.name} 下指令`;
    const job = JOBS[S.job];
    const withTarget = type => this.pickTarget(type === 'capture', t => {
      this.playerCmd = { type, target: t };
      this.petCmdPhase();
    });
    this.setCmds([
      { label: '⚔️ 攻擊', fn: () => withTarget('attack') },
      { label: `✨ ${job.skill}（MP ${job.skillCost}）`, disabled: this.p.mp < job.skillCost, fn: () => withTarget('skill') },
      { label: '🛡️ 防禦', fn: () => { this.playerCmd = { type: 'defend' }; this.petCmdPhase(); } },
      { label: `🧪 藥水（×${S.potions}）`, disabled: S.potions <= 0, fn: () => { this.playerCmd = { type: 'potion' }; this.petCmdPhase(); } },
      { label: `🔮 捕捉（×${S.orbs}）`, cls: 'cap', disabled: S.orbs <= 0, fn: () => withTarget('capture') },
      { label: '🏃 逃跑', fn: () => { this.playerCmd = { type: 'flee' }; this.petCmdPhase(); } }
    ]);
  }
  petCmdPhase() {
    if (this.playerCmd) this.log(`📋 ${S.name} 排定：${this.cmdLabel(this.playerCmd, 'hero')}`);
    if (this.petU && this.petU.hp > 0) {
      $('battle-info').textContent = `輪到 ${this.petU.name} 下指令（自動瞄準第一隻敵人）`;
      const sk = SPECIES[this.petU.ref.species].skill;
      this.setCmds([
        { label: '⚔️ 攻擊', fn: () => { this.petCmd = { type: 'attack' }; this.executeRound(); } },
        { label: `✨ ${sk.name}`, fn: () => { this.petCmd = { type: 'skill' }; this.executeRound(); } },
        { label: '🛡️ 防禦', fn: () => { this.petCmd = { type: 'defend' }; this.executeRound(); } }
      ]);
    } else { this.petCmd = null; this.executeRound(); }
  }
  executeRound() {
    if (this.petCmd && this.petU) this.log(`📋 ${this.petU.name} 排定：${this.cmdLabel(this.petCmd, 'pet')}`);
    $('battle-cmds').innerHTML = ''; $('battle-info').textContent = '';
    this.enemies.forEach(e => { if (e.shellTurns > 0) e.shellTurns--; });
    if (this.petU && this.petU.shellTurns > 0) this.petU.shellTurns--;
    const acts = [];
    const pc = this.playerCmd;
    if (pc.type === 'flee') acts.push({ unit: 'player', cmd: pc, spd: 9999 });
    else acts.push({ unit: 'player', cmd: pc, spd: this.p.spd });
    if (this.petCmd && this.petU && this.petU.hp > 0) acts.push({ unit: 'pet', cmd: this.petCmd, spd: this.petU.spd });
    this.enemies.forEach(e => {
      if (e.hp > 0 && !e.gone) acts.push({ unit: 'enemy', e, cmd: Math.random() < 0.25 ? { type: 'skill' } : { type: 'attack' }, spd: e.spd });
    });
    acts.sort((a, b) => b.spd - a.spd || Math.random() - 0.5);
    this.runActs(acts, 0);
  }
  runActs(acts, i) {
    if (this.over) return;
    if (i >= acts.length) { this.endRoundCheck(); return; }
    const a = acts[i];
    const next = () => this.runActs(acts, i + 1);
    if (a.unit === 'enemy' && (a.e.hp <= 0 || a.e.gone)) return next();
    if (a.unit === 'pet' && (!this.petU || this.petU.hp <= 0)) { this.log('💤 寵物已倒下，排定的行動取消'); return next(); }
    if (a.unit === 'player' && this.p.hp <= 0) { this.log(`💀 ${S.name} 在行動前倒下了，排定的行動取消`); return next(); }
    this.doAction(a, next);
  }
  dmgText(x, y, txt, color) {
    const t = this.add.text(x, y, txt, { fontSize: '30px', color: color || '#ff5a4e', fontStyle: 'bold', stroke: '#000', strokeThickness: 4 }).setOrigin(0.5).setDepth(40);
    this.tweens.add({ targets: t, y: y - 52, alpha: 0, duration: this.bd(750), onComplete: () => t.destroy() });
  }
  lunge(spr, dir, back) {
    this.tweens.add({ targets: spr, x: spr.x + dir * 46, duration: this.bd(130), yoyo: true, onComplete: back });
  }
  flashHit(spr, speciesKey) {
    AU.play(speciesKey ? 'hit' : 'hurt');
    spr.setTintFill(0xff6b5e);
    this.time.delayedCall(this.bd(110), () => {
      spr.clearTint();
      const sp = speciesKey ? SPECIES[speciesKey] : null;
      if (sp && sp.tint) spr.setTint(sp.tint);
    });
  }
  // ---------- 技能特效（紋理／演出與 v2 相同，僅沿用） ----------
  makeFxTextures() {
    if (this.textures.exists('fx-dot')) return;
    const g = this.make.graphics({ x: 0, y: 0 }, false);
    g.fillStyle(0xffffff, 1); g.fillCircle(8, 8, 8); g.generateTexture('fx-dot', 16, 16); g.clear();
    g.fillStyle(0xffffff, 1); g.fillTriangle(46, 8, 6, 2, 14, 8); g.fillRect(2, 6, 20, 4); g.generateTexture('fx-arrow', 48, 16); g.destroy();
    // 斬擊弧與光環改用 Canvas 紋理（Graphics 弧線描邊紋理實測未渲染；Canvas 路徑與 fx-glow 同，已證實可見）
    const sc = this.textures.createCanvas('fx-slash', 96, 96);
    const sx = sc.getContext();
    sx.lineCap = 'round';
    sx.strokeStyle = 'rgba(255,255,255,0.45)'; sx.lineWidth = 26;
    sx.beginPath(); sx.arc(48, 48, 32, -0.9, 1.1); sx.stroke();
    sx.strokeStyle = '#ffffff'; sx.lineWidth = 14;
    sx.beginPath(); sx.arc(48, 48, 32, -0.9, 1.1); sx.stroke();
    sc.refresh();
    const rc = this.textures.createCanvas('fx-ring', 96, 96);
    const rx = rc.getContext();
    rx.strokeStyle = 'rgba(255,255,255,0.5)'; rx.lineWidth = 13;
    rx.beginPath(); rx.arc(48, 48, 38, 0, Math.PI * 2); rx.stroke();
    rx.strokeStyle = '#ffffff'; rx.lineWidth = 6;
    rx.beginPath(); rx.arc(48, 48, 38, 0, Math.PI * 2); rx.stroke();
    rc.refresh();
    // 徑向漸層光暈（發光核心）
    const cv = this.textures.createCanvas('fx-glow', 128, 128);
    const ctx = cv.getContext();
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 128, 128);
    cv.refresh();
  }
  fxGlow(x, y, tint, scale, dur) { // 一團光暈：膨脹，前半保持亮度、後半淡出
    const s = this.add.image(x, y, 'fx-glow').setDepth(33).setTint(tint)
      .setAlpha(0.85).setScale(scale * 0.4);
    const D = dur || 640;
    this.tweens.add({ targets: s, scaleX: scale, scaleY: scale,
      duration: this.bd(D), ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: s, alpha: 0, delay: this.bd(D * 0.45), duration: this.bd(D * 0.55),
      ease: 'Quad.easeIn', onComplete: () => s.destroy() });
    this.time.delayedCall(this.bd(D + 500), () => { if (s.active) s.destroy(); });
    return s;
  }
  fxBurst(x, y, tint, n, speed) { // 粒子爆發
    const em = this.add.particles(x, y, 'fx-dot', {
      speed: { min: 70, max: speed || 300 }, lifespan: { min: 260, max: 620 }, quantity: 0,
      scale: { start: 1.0, end: 0 }, tint, gravityY: 300, emitting: false,
          }).setDepth(35);
    em.explode(n || 16, x, y);
    this.time.delayedCall(900, () => em.destroy());
  }
  fxSlash(x, y, tint, big, flip) { // 斬擊弧＋中心光暈（定格保持→淡出）
    this.fxGlow(x, y, tint, big ? 2.6 : 1.5, big ? 680 : 480);
    const s = this.add.image(x, y, 'fx-slash').setDepth(36).setTint(tint).setAlpha(0.98);
    const base = big ? 2.5 : 1.35;
    s.setScale(base * 0.4); if (flip) s.setFlipX(true);
    s.setRotation(flip ? 0.6 : -0.6);
    const total = big ? 980 : 720, hold = big ? 560 : 400;
    this.tweens.add({ targets: s, scaleX: base, scaleY: base,
      rotation: s.rotation + (flip ? -0.9 : 0.9), duration: this.bd(total),
      ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: s, alpha: 0, delay: this.bd(hold), duration: this.bd(total - hold),
      ease: 'Quad.easeIn', onComplete: () => s.destroy() });
    this.time.delayedCall(this.bd(total + 500), () => { if (s.active) s.destroy(); });
  }
  fxShockwave(x, y, tint) { // 地面衝擊波環（保持→淡出）
    const c = this.add.image(x, y, 'fx-ring').setDepth(34).setTint(tint).setAlpha(0.95)
      .setScale(0.5);
    c.setScale(0.5, 0.22);
    this.tweens.add({ targets: c, scaleX: 4.6, scaleY: 2.0, duration: this.bd(560),
      ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: c, alpha: 0, delay: this.bd(210), duration: this.bd(350),
      ease: 'Quad.easeIn', onComplete: () => c.destroy() });
  }
  fxProjectile(x1, y1, x2, y2, tex, tint, o, onHit) { // 投射物＋發光拖尾
    o = o || {};
    const p = this.add.image(x1, y1, tex).setDepth(36);
    if (tint !== null && tint !== undefined) p.setTint(tint);
    if (o.scale) p.setScale(o.scale);
    p.setRotation(Phaser.Math.Angle.Between(x1, y1, x2, y2));
    const glow = o.glow ? this.add.image(x1, y1, 'fx-glow').setDepth(35).setTint(tint || 0xffffff)
      .setScale((o.scale || 1) * 0.9).setAlpha(0.8) : null;
    const trail = o.glow ? this.time.addEvent({ delay: 34, loop: true, callback: () => {
      const d = this.add.image(p.x, p.y, 'fx-glow').setDepth(34).setTint(tint || 0xffffff)
        .setScale(0.55).setAlpha(0.5);
      this.tweens.add({ targets: d, alpha: 0, scaleX: 0.1, scaleY: 0.1, duration: 260, onComplete: () => d.destroy() });
    } }) : null;
    const st = { t: 0 }, arcH = o.arc !== undefined ? o.arc : 60;
    this.tweens.add({ targets: st, t: 1, duration: this.bd(o.dur || 300), ease: 'Sine.easeIn',
      onUpdate: () => {
        p.x = x1 + (x2 - x1) * st.t;
        p.y = y1 + (y2 - y1) * st.t - Math.sin(st.t * Math.PI) * arcH;
        if (glow) { glow.x = p.x; glow.y = p.y; }
        if (o.spin) p.rotation += 0.42;
      },
      onComplete: () => { if (trail) trail.remove(false); if (glow) glow.destroy(); p.destroy(); if (onHit) onHit(); } });
  }
  fxShield(spr) { // 防禦光罩：光暈＋雙環脈衝（保持→淡出）
    this.fxGlow(spr.x, spr.y - 20, 0x7fd4ff, 2.2, 1100);
    for (let i = 0; i < 2; i++) {
      const c = this.add.image(spr.x, spr.y - 12, 'fx-ring').setDepth(34).setTint(0x7fd4ff)
        .setAlpha(0.95).setScale(0.6);
      this.tweens.add({ targets: c, scaleX: 2.9, scaleY: 2.9, duration: this.bd(1350),
        delay: this.bd(i * 210), ease: 'Cubic.easeOut' });
      this.tweens.add({ targets: c, alpha: 0, delay: this.bd(800 + i * 210), duration: this.bd(550),
        ease: 'Quad.easeIn', onComplete: () => c.destroy() });
    }
  }
  fxZzz(spr) {
    for (let i = 0; i < 3; i++) {
      const t = this.add.text(spr.x + 26 + i * 16, spr.y - 150 - i * 8, 'Z', { fontSize: (17 + i * 5) + 'px', color: '#b9a7ff', fontStyle: 'bold' }).setDepth(37).setAlpha(0);
      this.tweens.add({ targets: t, y: t.y - 44, alpha: 1, duration: this.bd(460), delay: this.bd(i * 180), yoyo: true,
        onComplete: () => t.destroy() });
    }
  }
  fxChargeUp(spr, tint) { // 詠唱/蓄力：光點向角色匯聚
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const d = this.add.image(spr.x + Math.cos(a) * 95, spr.y - 40 + Math.sin(a) * 62, 'fx-glow')
        .setDepth(34).setTint(tint).setScale(0.5).setAlpha(0.85);
      this.tweens.add({ targets: d, x: spr.x, y: spr.y - 55, alpha: 0.1, duration: this.bd(360),
        ease: 'Cubic.easeIn', onComplete: () => d.destroy() });
    }
    this.fxGlow(spr.x, spr.y - 55, tint, 1.7, 480);
  }
  // 攻擊演出總管：kind 決定演出，impact() 在命中瞬間呼叫（套用傷害與數字）
  strikeFx(kind, atk, tgt, impact) {
    const dir = tgt.x >= atk.x ? 1 : -1;
    const tx = tgt.x, ty = tgt.y - 60;
    switch (kind) {
      case 'heavy': { // 重斬：金光匯聚蓄力→交叉雙斬＋衝擊波＋震屏
        this.fxChargeUp(atk, 0xffc94d);
        this.time.delayedCall(this.bd(330), () => {
          this.tweens.add({ targets: atk, x: atk.x + dir * 44, duration: this.bd(100), yoyo: true });
          this.fxSlash(tx, ty, 0xffa726, true, dir < 0);
          this.time.delayedCall(this.bd(120), () => this.fxSlash(tx + 10, ty + 10, 0xffe082, true, dir >= 0));
          this.fxShockwave(tx, tgt.y + 26, 0xffc94d);
          this.fxBurst(tx, ty, 0xffb74d, 20, 360);
          const pil = this.add.image(tx, tgt.y - 60, 'fx-glow').setDepth(33).setTint(0xffd54f).setAlpha(0.85);
          pil.setScale(1.15, 4.4);
          this.tweens.add({ targets: pil, alpha: 0, delay: this.bd(300), duration: this.bd(260), onComplete: () => pil.destroy() });
          this.cameras.main.shake(this.bd(150), 0.005);
          impact();
        });
        break; }
      case 'arrows': { // 連珠箭：青藍光箭帶拖尾，兩箭先後命中
        this.fxProjectile(atk.x + dir * 40, atk.y - 70, tx, ty - 16, 'fx-arrow', 0x9be7ff, { arc: 46, dur: 270, glow: true },
          () => { this.flashHit(tgt, null); impact(0); });
        this.time.delayedCall(this.bd(230), () =>
          this.fxProjectile(atk.x + dir * 40, atk.y - 84, tx, ty - 2, 'fx-arrow', 0x9be7ff, { arc: 60, dur: 270, glow: true },
            () => { this.flashHit(tgt, null); impact(1); }));
        break; }
      case 'powder': { // 催眠粉：紫粉星塵旋繞敵人
        for (let i = 0; i < 12; i++) {
          this.time.delayedCall(this.bd(i * 40), () =>
            this.fxProjectile(atk.x + dir * 30, atk.y - 80 + rand(-16, 16), tx + rand(-30, 30), ty + rand(-24, 24),
              'fx-glow', 0xce93d8, { arc: 30, dur: 480, scale: rand(0.35, 0.6), glow: true }, null));
        }
        this.time.delayedCall(this.bd(600), () => {
          this.fxGlow(tx, ty, 0xb388ff, 2.6, 620);
          this.fxBurst(tx, ty, 0xce93d8, 12, 150);
          impact();
        });
        break; }
      case 'seeds': { // 種子連彈：三顆翠綠光種帶葉光拖尾
        for (let i = 0; i < 3; i++) {
          this.time.delayedCall(this.bd(i * 140), () =>
            this.fxProjectile(atk.x + dir * 26, atk.y - 66, tx + rand(-14, 14), ty + rand(-12, 12),
              'fx-dot', 0x7dff6a, { arc: 78, dur: 280, scale: 1.3, glow: true },
              () => { this.flashHit(tgt, null); this.fxBurst(tx, ty, 0x69f0ae, 5, 170); if (i === 2) impact(); else this.dmgText(tx, ty - 60, '·', '#a5d6a7'); }));
        }
        break; }
      case 'rock': { // 岩殼衝擊：燃塵巨石天降＋衝擊波＋震屏
        this.fxProjectile(atk.x, atk.y - 120, tx, ty - 6, 'fx-dot', 0xa8896a, { arc: 200, dur: 470, scale: 3.6, glow: true },
          () => { this.fxShockwave(tx, tgt.y + 26, 0xd7a06a); this.fxBurst(tx, ty + 10, 0xbcaaa4, 18, 270);
            this.fxGlow(tx, ty, 0xffc98a, 2.4, 420); this.cameras.main.shake(this.bd(110), 0.0038); impact(); });
        break; }
      case 'wind': { // 風刃：三道翠綠旋刃連飛
        for (let i = 0; i < 3; i++) {
          this.time.delayedCall(this.bd(i * 110), () =>
            this.fxProjectile(atk.x + dir * 24, atk.y - 70 + (i - 1) * 16, tx, ty + (i - 1) * 14, 'fx-slash', 0x69f0ae,
              { arc: 10, dur: 230, scale: 1.6, spin: true, glow: true },
              () => { this.flashHit(tgt, null); if (i === 2) { this.fxBurst(tx, ty, 0xa5d6a7, 10, 220); impact(); } }));
        }
        break; }
      case 'charge': { // 硬殼衝撞：琥珀氣焰裹身衝撞＋衝擊塵環
        const aura = this.add.image(atk.x, atk.y - 40, 'fx-glow').setDepth(34).setTint(0xffb74d)
          .setScale(2.2).setAlpha(0.85);
        this.tweens.add({ targets: atk, x: atk.x + dir * 76, duration: this.bd(210), yoyo: true, ease: 'Cubic.easeIn',
          onUpdate: () => { aura.x = atk.x; aura.y = atk.y - 40; },
          onComplete: () => { aura.destroy(); this.fxShockwave(tx - dir * 16, tgt.y + 26, 0xffb74d);
            this.fxBurst(tx - dir * 20, ty + 26, 0xd7ccc8, 12, 200); impact(); } });
        break; }
      case 'spore': { // 催眠孢子：紫青光孢漂向敵人→柔光爆開
        for (let i = 0; i < 10; i++) {
          this.time.delayedCall(this.bd(i * 45), () =>
            this.fxProjectile(atk.x + dir * 26, atk.y - 76 + rand(-18, 18), tx + rand(-30, 30), ty + rand(-22, 22),
              'fx-glow', i % 2 ? 0x7be3ff : 0xc39bd3, { arc: 36, dur: 520, scale: rand(0.4, 0.7), glow: true }, null));
        }
        this.time.delayedCall(this.bd(640), () => {
          this.fxGlow(tx, ty, 0x9be7ff, 2.4, 560);
          this.fxBurst(tx, ty, 0xc39bd3, 12, 150);
          impact();
        });
        break; }
      case 'bubble': { // 泡泡巨鉗：泡泡群裹著鉗影轟向敵人→水花爆開
        for (let i = 0; i < 9; i++) {
          this.time.delayedCall(this.bd(i * 40), () =>
            this.fxProjectile(atk.x + dir * 26, atk.y - 70 + rand(-24, 24), tx + rand(-26, 26), ty + rand(-20, 20),
              'fx-glow', i % 2 ? 0x7be3ff : 0xbfeaff, { arc: 22, dur: 430, scale: rand(0.35, 0.62), glow: true }, null));
        }
        this.time.delayedCall(this.bd(520), () => {
          this.fxSlash(tx, ty, 0x7be3ff, dir, 1.15);
          this.fxBurst(tx, ty, 0x7be3ff, 14, 170);
          this.fxGlow(tx, ty, 0xbfeaff, 2.2, 480);
          impact();
        });
        break; }
      case 'night': { // 月影夜襲：深藍月弧斬＋金色月光
        this.fxChargeUp(atk, 0x8fa8ff);
        this.time.delayedCall(this.bd(300), () => {
          this.tweens.add({ targets: atk, x: atk.x + dir * 52, duration: this.bd(95), yoyo: true });
          this.fxSlash(tx, ty, 0x5f74d6, true, dir < 0);
          this.fxGlow(tx, ty - 26, 0xffd54f, 1.7, 430);
          this.fxBurst(tx, ty, 0x8fa8ff, 14, 300);
          this.time.delayedCall(this.bd(120), () => { this.fxSlash(tx + 8, ty + 8, 0xffd54f, true, dir >= 0); this.fxBurst(tx, ty, 0xffe082, 9, 240); });
          impact();
        });
        break; }
      case 'slash': // 普攻：白金斬弧＋爆點
        this.lunge(atk, dir, () => { this.fxSlash(tx, ty, 0xfff3c4, false, dir < 0); this.fxBurst(tx, ty, 0xffe9a8, 8, 190); impact(); });
        break;
      default: // 咬/撞：撲擊＋赤紅斬弧＋爆點
        this.lunge(atk, dir, () => { this.fxSlash(tx, ty, 0xff8a80, false, dir < 0); this.fxBurst(tx, ty, 0xff9e80, 8, 190); impact(); });
    }
  }
  hitStop(ms) { // v8 命中頓幀：全場凍結一瞬間，打擊感來源
    if (this._hs || this.over) return; this._hs = true;
    const tw = this.tweens.timeScale, tm = this.time.timeScale;
    this.tweens.timeScale = 0.0001; this.time.timeScale = 0.0001;
    setTimeout(() => { try { this.tweens.timeScale = tw; this.time.timeScale = tm; } catch (e) {} this._hs = false; }, ms);
  }
  darkPulse() { // v8 技能暗場：大招命中瞬間壓暗戰場，讓特效跳出來（單位變暗、特效與血條維持亮）
    if (!this._dark) this._dark = this.add.rectangle(480, 300, 960, 600, 0x060a18).setDepth(9).setAlpha(0);
    const d = this._dark;
    this.tweens.killTweensOf(d); d.setAlpha(0);
    this.tweens.add({ targets: d, alpha: 0.30, duration: this.bd(70), yoyo: true, hold: this.bd(230), onComplete: () => d.setAlpha(0) });
  }
  impactFeel(dmg, big) { // v8 打擊回饋：震屏隨傷害縮放＋頓幀分級＋大招暗場
    this.cameras.main.shake(110, Math.min(0.0022 + dmg * 0.00011, 0.0085));
    this.hitStop(big ? 80 : (dmg >= 18 ? 55 : 32));
    if (big) this.darkPulse();
  }
  dealDamage(tgt, rawAtk, mul) {
    let dmg = Math.max(1, Math.round((rawAtk * mul - tgt.def * 0.55) * rand(0.9, 1.1)));
    if (tgt.defending) dmg = Math.max(1, Math.round(dmg * 0.5));
    if (tgt.shellTurns > 0) dmg = Math.max(1, Math.round(dmg * 0.55));
    tgt.hp -= dmg;
    this.impactFeel(dmg, mul >= 1.3);
    return dmg;
  }
  onEnemyHurt(e) { // 敵人受擊後：若倒下，結算戰利品並淡出
    if (e.hp <= 0 && !e.deadHandled) {
      e.deadHandled = true;
      this.loot.gold += randi(20, 40) + e.level * 8;
      this.loot.exp += 15 + e.level * 6;
      this.log(`💥 ${e.name} 倒下了！`);
      this.tweens.add({ targets: e.spr, alpha: 0, y: e.spr.y + 14, duration: this.bd(420), onComplete: () => e.spr.setVisible(false) });
      e.label.setText('');
    }
    this.drawBars();
  }
  retarget(cmd) { // 目標已倒下/被抓走時，改打第一隻存活敵人
    const t = cmd.target;
    if (t && t.hp > 0 && !t.gone) return t;
    return this.firstAlive();
  }
  doAction(a, done) {
    const P = this.p, PU = this.petU;
    const pause = ms => this.time.delayedCall(this.bd(ms), done);
    if (a.unit === 'enemy') {
      const E = a.e;
      E.defending = false;
      if (E.status === 'sleep') {
        E.statusTurns--;
        if (E.statusTurns <= 0) { E.status = null; this.log(`💤 ${E.name} 醒過來了！`); }
        else this.log(`💤 ${E.name} 正在沉睡……`);
        this.drawBars(); return pause(650);
      }
      if (E.status === 'paralyze') {
        E.statusTurns--; if (E.statusTurns <= 0) E.status = null;
        if (Math.random() < 0.5) { this.log(`⚡ ${E.name} 麻痺了，動彈不得！`); this.drawBars(); return pause(650); }
      }
      const targetPet = PU && PU.hp > 0 && Math.random() < 0.4;
      const T = targetPet ? PU : P;
      const tSpr = T.spr;
      const eSkill = SPECIES[E.species].skill;
      const isSkill = a.cmd.type === 'skill';
      if (isSkill && eSkill.shell) {
        E.shellTurns = 2;
        this.strikeFx('charge', E.spr, tSpr, () => {
          const dmg = this.dealDamage(T, E.atk, eSkill.mul);
          this.flashHit(tSpr, null);
          this.dmgText(tSpr.x, tSpr.y - 130, '-' + dmg);
          this.log(`${E.name} 使出「硬殼衝撞」，${T.name} 受到 ${dmg} 點傷害，甲蟲披上了硬殼！`);
          this.fxShield(E.spr);
          this.drawBars(); pause(620);
        });
        return;
      }
      const mul = isSkill ? Math.max(1.3, eSkill.mul) : 1.0;
      const eKind = !isSkill ? 'bite' : (E.species === 'sprout' ? 'seeds' : E.species === 'rock' ? 'rock' : E.species === 'bird' ? 'wind' : E.species === 'shroom' ? 'spore' : E.species === 'owl' ? 'night' : E.species === 'crab' ? 'bubble' : E.species === 'gull' ? 'wind' : 'charge');
      this.strikeFx(eKind, E.spr, tSpr, () => {
        const dmg = this.dealDamage(T, E.atk, mul);
        this.flashHit(tSpr, null);
        this.dmgText(tSpr.x, tSpr.y - 130, '-' + dmg);
        this.log(`${E.name} ${isSkill ? '使出「' + eSkill.name + '」' : '攻擊'}，${T.name} 受到 ${dmg} 點傷害！`);
        this.drawBars(); pause(620);
      });
      return;
    }
    if (a.unit === 'pet') {
      PU.defending = false;
      if (a.cmd.type === 'defend') { PU.defending = true; this.fxShield(this.petSpr); this.log(`${PU.name} 擺出防禦姿態。`); return pause(450); }
      const T = this.retarget(a.cmd);
      if (!T) return pause(200);
      const sk = SPECIES[PU.ref.species].skill;
      const mul = a.cmd.type === 'skill' ? sk.mul : 1.0;
      if (a.cmd.type === 'skill' && sk.shell) PU.shellTurns = 2;
      const pKind = a.cmd.type !== 'skill' ? 'slash' : (PU.ref.species === 'sprout' ? 'seeds' : PU.ref.species === 'rock' ? 'rock' : PU.ref.species === 'bird' ? 'wind' : PU.ref.species === 'shroom' ? 'spore' : PU.ref.species === 'owl' ? 'night' : PU.ref.species === 'crab' ? 'bubble' : PU.ref.species === 'gull' ? 'wind' : 'charge');
      this.strikeFx(pKind, this.petSpr, T.spr, () => {
        const dmg = this.dealDamage(T, PU.atk, mul);
        this.flashHit(T.spr, T.species);
        this.dmgText(T.spr.x, T.spr.y - 160, '-' + dmg);
        this.log(`${PU.name} ${a.cmd.type === 'skill' ? '使出「' + sk.name + '」' + (sk.shell ? '，同時披上硬殼' : '') : '攻擊'} ${T.name}，造成 ${dmg} 點傷害！`);
        if (a.cmd.type === 'skill' && sk.shell) this.fxShield(this.petSpr);
        if (a.cmd.type === 'skill' && sk.status && T.hp > 0 && !T.gone && Math.random() < (sk.chance || 0.4)) {
          T.status = sk.status; T.statusTurns = 2;
          this.log(`💤 ${T.name} 吸入催眠孢子，沉沉睡去！`);
          this.drawBars();
        }
        this.onEnemyHurt(T); pause(620);
      });
      return;
    }
    // 玩家
    P.defending = false;
    switch (a.cmd.type) {
      case 'flee': {
        if (Math.random() < 0.75) {
          this.log('🏃 成功逃離戰鬥！'); this.syncHp();
          this.time.delayedCall(this.bd(800), () => this.finishTo(this.returnScene));
        } else { this.log('🏃 沒能逃掉！'); pause(650); }
        return;
      }
      case 'defend': P.defending = true; this.fxShield(this.heroSpr); this.log(`${S.name} 擺出防禦姿態。`); return pause(450);
      case 'potion': {
        S.potions--;
        const heal = Math.round(P.maxHp * 0.45);
        P.hp = Math.min(P.maxHp, P.hp + heal);
        AU.play('heal');
        this.fxBurst(this.heroSpr.x, this.heroSpr.y - 60, 0x81c784, 12, 150);
        this.dmgText(this.heroSpr.x, this.heroSpr.y - 140, '+' + heal, '#57d95e');
        this.log(`🧪 使用補血藥水，回復 ${heal} 點 HP！`);
        this.drawBars(); saveGame(); return pause(620);
      }
      case 'capture': return this.doCapture(a.cmd.target, done);
      case 'attack': case 'skill': {
        const T = this.retarget(a.cmd);
        if (!T) return pause(200);
        const job = JOBS[S.job];
        if (a.cmd.type === 'skill') P.mp -= job.skillCost;
        if (a.cmd.type === 'attack') {
          this.strikeFx('slash', this.heroSpr, T.spr, () => {
            const dmg = this.dealDamage(T, P.atk, 1.0);
            this.flashHit(T.spr, T.species); this.dmgText(T.spr.x, T.spr.y - 160, '-' + dmg);
            this.log(`${S.name} 攻擊 ${T.name}，造成 ${dmg} 點傷害！`);
            this.onEnemyHurt(T); pause(680);
          });
        } else if (S.job === 'sword') {
          this.strikeFx('heavy', this.heroSpr, T.spr, () => {
            const dmg = this.dealDamage(T, P.atk, 1.6);
            this.flashHit(T.spr, T.species); this.dmgText(T.spr.x, T.spr.y - 160, '-' + dmg);
            this.log(`⚔️ 「重斬」命中 ${T.name}，造成 ${dmg} 點傷害！`);
            this.onEnemyHurt(T); pause(680);
          });
        } else if (S.job === 'bow') {
          let total = 0;
          this.strikeFx('arrows', this.heroSpr, T.spr, (i) => {
            const d = this.dealDamage(T, P.atk, 0.9); // v9.6：連珠箭每段 80%→90%
            total += d;
            this.dmgText(T.spr.x, T.spr.y - 160 - i * 10, '-' + d);
            if (i === 1) {
              let extra = '';
              if (T.hp > 0 && !T.status && Math.random() < 0.20) { T.status = 'paralyze'; T.statusTurns = 2; extra = ` ${T.name} 被麻痺了！`; this.fxBurst(T.spr.x, T.spr.y - 60, 0xfff176, 8, 170); }
              this.log(`🏹 「連珠箭」兩連擊 ${T.name}，共 ${total} 點傷害！${extra}`);
              this.onEnemyHurt(T); pause(680);
            }
          });
        } else {
          this.strikeFx('powder', this.heroSpr, T.spr, () => {
            const dmg = this.dealDamage(T, P.atk, 0.8); // v9.6：催眠粉傷害 50%→80%
            this.flashHit(T.spr, T.species); this.dmgText(T.spr.x, T.spr.y - 160, '-' + dmg);
            let extra = '';
            if (T.hp > 0 && !T.status && Math.random() < 0.60) { T.status = 'sleep'; T.statusTurns = 2; extra = ` ${T.name} 沉沉睡去……現在超好抓！`; this.fxZzz(T.spr); }
            this.log(`🔮 「催眠粉」命中 ${T.name}，造成 ${dmg} 點傷害！${extra}`);
            this.onEnemyHurt(T); pause(680);
          });
        }
        return;
      }
    }
  }
  doCapture(target, done) {
    const E = (target && target.hp > 0 && !target.gone) ? target : this.firstAlive();
    if (!E) return done();
    if (S.orbs <= 0) { this.log('沒有契約珠了！'); return done(); }
    S.orbs--; saveGame();
    AU.play('throw');
    const rate = this.captureNow(E);
    const success = Math.random() < rate;
    const lights = success ? 3 : randi(0, 2);
    this.log(`🔮 對 ${E.name} 丟出契約珠！（成功率 ${Math.round(rate * 100)}%）`);

    const orb = this.add.container(this.heroSpr.x - 50, this.heroSpr.y - 70).setDepth(30).setScale(0.55);
    const segs = [];
    for (let i = 0; i < 3; i++) { const s = this.add.image(0, 0, 'orb-seg' + i).setAlpha(0.13); segs.push(s); orb.add(s); }
    orb.add(this.add.image(0, 0, 'orb-base'));
    const ex = E.base.x, ey = E.base.y;
    const groundY = ey + 100;

    this.tweens.add({ targets: orb, x: ex, duration: this.bd(380), ease: 'Quad.easeOut' });
    this.tweens.add({ targets: orb, y: ey - 60, duration: this.bd(190), yoyo: true, ease: 'Sine.easeOut',
      onComplete: () => {
        this.tweens.add({ targets: E.spr, x: ex, y: ey - 60, scaleX: E.base.sx * 0.04, scaleY: E.base.sy * 0.04, alpha: 0.4,
          duration: this.bd(240), onComplete: () => {
            E.spr.setVisible(false);
            this.tweens.add({ targets: orb, y: groundY, duration: this.bd(200), ease: 'Bounce.easeOut',
              onComplete: () => this.shakeStep(orb, segs, 0, lights, success, E, done) });
          }});
      }});
  }
  shakeStep(orb, segs, step, lights, success, E, done) {
    if (step >= 3) return;
    AU.play('shake');
    this.tweens.add({ targets: orb, rotation: 0.32, duration: this.bd(120), yoyo: true, repeat: 1, ease: 'Sine.easeInOut',
      onComplete: () => {
        orb.setRotation(0);
        if (step < lights) {
          segs[step].setAlpha(1);
          this.dmgText(orb.x, orb.y - 60, '✦', '#ffd75e');
          this.log(`🔮 契約珠的符文亮起了 ${step + 1} 格……`);
          this.time.delayedCall(this.bd(430), () => {
            if (step + 1 >= 3 && success) this.captureSuccess(orb, E, done);
            else this.shakeStep(orb, segs, step + 1, lights, success, E, done);
          });
        } else {
          AU.play('captureFail');
          E.spr.setVisible(true);
          E.spr.setPosition(E.base.x, E.base.y);
          E.spr.setScale(E.base.sx, E.base.sy);
          E.spr.setAlpha(1);
          orb.destroy();
          this.log(`💥 ${E.name} 掙脫了契約珠！`);
          this.drawBars();
          this.time.delayedCall(this.bd(600), done);
        }
      }});
  }
  captureSuccess(orb, E, done) {
    AU.play('captureOk');
    for (let i = 0; i < 10; i++) {
      const star = this.add.image(orb.x, orb.y, 'star').setDepth(35).setScale(rand(0.6, 1.3));
      const ang = (Math.PI * 2 / 10) * i;
      this.tweens.add({ targets: star, x: orb.x + Math.cos(ang) * 95, y: orb.y + Math.sin(ang) * 80,
        alpha: 0, rotation: 2.5, duration: this.bd(620), onComplete: () => star.destroy() });
    }
    this.log(`🎉 抓到了！${E.name} 成為夥伴（未鑑定），已送進收藏盒！`);
    const key = E.species;
    const pet = {
      uid: 'p' + Date.now() + randi(100, 999), species: key, level: E.level, exp: 0,
      growth: rollGrowth(key), appraised: false, grade: null,
      personality: SPECIES[key].personalities[randi(0, SPECIES[key].personalities.length - 1)],
      loyalty: 60, currentHp: null
    };
    const st = petStats(pet);
    pet.currentHp = st.maxHp; // v9.6.1：新夥伴入隊回滿血，不帶傷接下一場
    S.pets.push(pet);
    S.stats.captures++;
    if (!S.dex.includes(key)) S.dex.push(key);
    if (!S.activeUid) { S.activeUid = pet.uid; toast('第一隻夥伴加入，自動設為出戰寵！'); }
    S.exp += 5;
    E.gone = true; E.label.setText('');
    this.syncHp(); saveGame();
    checkQuest();
    orb.destroy();
    if (this.aliveEnemies().length === 0) {
      this.over = true;
      this.time.delayedCall(this.bd(1200), () => {
        this.setCmds([{ label: '🌿 回到' + (SCENE_NAME[this.returnScene] || '微風草原'), fn: () => this.finishTo(this.returnScene) }]);
        $('battle-info').textContent = '捕捉成功！回城找鑑定師揭曉牠的成長值吧。';
      });
    } else {
      this.drawBars();
      this.time.delayedCall(this.bd(700), done);
    }
  }
  syncHp() {
    S.hp = Math.max(0, this.p.hp); S.mp = Math.max(0, this.p.mp);
    if (this.petU) this.petU.ref.currentHp = Math.max(0, this.petU.hp);
    saveGame();
  }
  gainExp(amount) {
    let msgs = [];
    S.exp += amount;
    let need = S.level * 50;
    while (S.exp >= need) { S.exp -= need; S.level++; need = S.level * 50; msgs.push(`⭐ ${S.name} 升到 Lv.${S.level}！`); }
    if (this.petU) {
      const p = this.petU.ref;
      p.exp += amount;
      let pneed = p.level * 40;
      while (p.exp >= pneed) { p.exp -= pneed; p.level++; msgs.push(`⭐ ${SPECIES[p.species].name} 升到 Lv.${p.level}！`); pneed = p.level * 40; }
      const st = petStats(p); this.petU.maxHp = st.maxHp; this.petU.atk = st.atk; this.petU.def = st.def;
      p.loyalty = Math.min(100, p.loyalty + 2);
    }
    if (msgs.length) AU.play('levelup');
    return msgs;
  }
  endRoundCheck() {
    if (this.over) return;
    if (this.aliveEnemies().length === 0) {
      this.over = true; this.syncHp();
      S.gold += this.loot.gold;
      S.stats.wins++;
      let dropMsg = '';
      if (['Field', 'Forest', 'Harbor'].includes(this.returnScene) && Math.random() < 0.4) {
        S.ingredients = (S.ingredients || 0) + 1;
        dropMsg = ` 🌿 採到食材「${this.returnScene === 'Forest' ? '螢光菇' : this.returnScene === 'Harbor' ? '鮮貝' : '野菜'}」×1！`;
      }
      const lvMsgs = this.loot.exp > 0 ? this.gainExp(this.loot.exp) : [];
      this.syncHp(); saveGame();
      checkQuest();
      this.log(`🏆 戰鬥勝利！獲得 ${this.loot.gold} 金幣、經驗 ${this.loot.exp}。${lvMsgs.join(' ')}${dropMsg}`);
      $('battle-info').textContent = '';
      this.setCmds([{ label: '🌿 回到' + (SCENE_NAME[this.returnScene] || '微風草原'), fn: () => this.finishTo(this.returnScene) }]);
      return;
    }
    if (this.petU && this.petU.hp <= 0 && this.petSpr) {
      this.petSpr.setVisible(false);
      this.log(`💫 ${this.petU.name} 倒下了……`);
      this.petU.ref.currentHp = 0; saveGame();
      this.petU = null; this.petLabel.setVisible(false); this.drawBars();
    }
    if (this.p.hp <= 0) {
      this.over = true; this.syncHp();
      this.log('😵 你倒下了……被好心人送回晨光城休整。');
      $('battle-info').textContent = '';
      this.setCmds([{ label: '🏠 回晨光城', fn: () => {
        const ps = playerStats(); S.hp = ps.maxHp; S.mp = ps.maxMp;
        S.pets.forEach(p => { p.currentHp = petStats(p).maxHp; });
        S.scene = 'Town'; window.__spawn = { x: 1792, y: 1620 }; saveGame();
        this.finishTo('Town');
      } }]);
      return;
    }
    this.drawBars();
    this.playerCmdPhase();
  }
  finishTo(sceneKey) {
    S.scene = sceneKey; saveGame();
    this.cameras.main.fadeOut(220);
    this.time.delayedCall(240, () => this.scene.start(sceneKey));
  }
}

$('btn-speed').addEventListener('click', () => {
  const b = window.__battle;
  if (!b) return;
  b.speedMul = b.speedMul === 1 ? 3 : 1;
  $('btn-speed').textContent = b.speedMul === 1 ? '⏩ 加速 ×1' : '⏩ 加速 ×3';
});

// ---------------- 啟動 ----------------
S = loadGame();
refreshHUD();
if (S) { const ps = playerStats(); if (S.hp === null) S.hp = ps.maxHp; if (S.mp === null) S.mp = ps.maxMp; refreshHUD(); checkQuest(); }

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game-container',
  width: 960, height: 640,
  backgroundColor: '#1a2b1e',
  physics: { default: 'arcade', arcade: { gravity: { y: 0 }, debug: false } },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [BootScene, TownScene, FieldScene, ForestScene, HarborScene, BattleScene]
});
