'use strict';
/* ============================================================
   魔寵大陸 — 正式原型
   Phaser 3 + localStorage，單機網頁 RPG
   ============================================================ */

// ---------------- 資料表 ----------------
const SAVE_KEY = 'mochong-continent-save-v1';

const JOBS = {
  sword: { name: '劍衛', icon: '⚔️', hp: 64, mp: 14, atk: 15, def: 11, spd: 9,
           skill: '重斬', skillCost: 5, skillDesc: '造成 160% 傷害' },
  bow:   { name: '弓手', icon: '🏹', hp: 52, mp: 18, atk: 13, def: 8,  spd: 14,
           skill: '連珠箭', skillCost: 6, skillDesc: '攻擊兩次，各 80%，20% 機率麻痺' },
  mage:  { name: '術師', icon: '🔮', hp: 46, mp: 32, atk: 16, def: 7,  spd: 10,
           skill: '催眠粉', skillCost: 7, skillDesc: '50% 傷害，60% 機率使敵人沉睡' }
};

const SPECIES = {
  sprout: {
    name: '芽苞獸', tex: 'pet-sprout', tint: 0x86e38a, element: '植物系',
    role: '速度型', useText: '敏捷靈活，總是搶先一步出手，適合先手壓制與追擊。',
    baseCapture: 0.45, sellBase: 45,
    growth: { vit: [4, 8], pow: [3, 7], mag: [4, 8], agi: [7, 12], def: [3, 6] },
    personalities: ['膽小，但跑起來誰都追不上', '喜歡曬太陽，午休時間雷打不動', '害羞，卻會偷偷把撿到的果子推給你', '一緊張頭上的芽就會抖個不停']
  },
  rock: {
    name: '岩背獸', tex: 'pet-rock', tint: null, element: '岩石系',
    role: '承傷型', useText: '背著厚重岩殼，耐打又可靠，是站在最前面保護大家的盾。',
    baseCapture: 0.30, sellBase: 60,
    growth: { vit: [8, 12], pow: [6, 10], mag: [2, 5], agi: [3, 6], def: [8, 12] },
    personalities: ['貪吃，聽到飼料聲立刻就醒', '慢吞吞，但擋在你面前時一步也不退', '喜歡被誇獎，一誇就把岩殼挺得高高的', '看起來兇，其實怕打雷']
  }
};
const STAT_NAMES = { vit: '體質', pow: '力量', mag: '魔力', agi: '敏捷', def: '防禦' };

const PRICES = { orb: 30, potion: 25, appraise: 50, jobReset: 200, feedMake: 20 };

// ---------------- 存檔狀態 ----------------
let S = null;          // save data
let uidSeq = 1;

function defaultState(name, job) {
  return {
    name: name, job: job,
    level: 1, exp: 0,
    hp: null, mp: null,               // null = 滿
    gold: 300, orbs: 5, potions: 2, feeds: 0,
    cookLevel: 1, cookExp: 0,
    pets: [], activeUid: null,
    scene: 'Town', px: 896, py: 980
  };
}
function saveGame() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} refreshHUD(); }
function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || !d.name || !JOBS[d.job]) return null;
    return d;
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
    spd: 5 + g.agi + Math.floor((lv - 1) / 2)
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
function rand(a, b) { return a + Math.random() * (b - a); }
function randi(a, b) { return Math.floor(rand(a, b + 1)); }

// ---------------- DOM 小工具 ----------------
const $ = id => document.getElementById(id);
let toastTimer = null;
function toast(msg, ms) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), ms || 2600);
}
let uiOpen = false;   // 面板開啟時，主世界停止移動
function openPanel(title, html) {
  $('panel-title').innerHTML = title;
  $('panel-body').innerHTML = html;
  $('overlay').classList.remove('hidden');
  uiOpen = true;
}
function closePanel() { $('overlay').classList.add('hidden'); uiOpen = false; }
$('panel-close').addEventListener('click', closePanel);

function refreshHUD() {
  if (!S) { $('hud').classList.add('hidden'); return; }
  $('hud').classList.remove('hidden');
  const ps = playerStats();
  if (S.hp === null) S.hp = ps.maxHp;
  if (S.mp === null) S.mp = ps.maxMp;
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
}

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

// 互動鈕（由世界場景設定目前可互動的 NPC）
let interactTarget = null;
$('btn-interact').addEventListener('click', () => { if (interactTarget) interactTarget(); });

// ---------------- 創角 ----------------
let createJob = 'sword';
document.querySelectorAll('#job-row .job-card').forEach(card => {
  card.addEventListener('click', () => {
    document.querySelectorAll('#job-row .job-card').forEach(c => c.classList.remove('sel'));
    card.classList.add('sel'); createJob = card.dataset.job;
  });
});
document.querySelector('#job-row .job-card[data-job="sword"]').classList.add('sel');
$('btn-start').addEventListener('click', () => {
  const name = $('create-name').value.trim() || '小冒險者';
  S = defaultState(name, createJob);
  const ps = playerStats(); S.hp = ps.maxHp; S.mp = ps.maxMp;
  saveGame();
  $('overlay-create').classList.add('hidden');
  uiOpen = false;
  toast(`歡迎來到晨光城，${name}！先去城南的草原逛逛，試著抓第一隻魔寵吧。`, 4200);
  if (window.__bootScene) window.__bootScene.scene.start('Town');
});

// ---------------- 說明 ----------------
$('btn-help').addEventListener('click', () => {
  openPanel('？ 冒險說明', `
    <p>🎯 <b>目標</b>：在城南草原捕捉魔寵，回城鑑定牠們的成長值，養出屬於你的最強夥伴。</p>
    <p>🚶 <b>移動</b>：方向鍵 / WASD，或左下角虛擬搖桿。靠近 NPC 按「互動」鈕（或 E 鍵）。</p>
    <p>🌿 <b>遇敵</b>：草原上深綠色的草叢區裡走動會遇見野生魔寵。</p>
    <p>⚔️ <b>戰鬥</b>：你和出戰寵各選一道指令，速度快者先出手。把敵人打得越殘、用契約珠越好抓；沉睡/麻痺還會再提高成功率。</p>
    <p>🔮 <b>契約珠</b>：在商店補給。捕捉率會即時顯示在戰鬥畫面上。</p>
    <p>🔍 <b>鑑定</b>：抓到的寵先是「未鑑定」，帶回城裡找鑑定師揭曉五維成長與評級！</p>
    <p>🍳 <b>料理</b>：料理熟練度是獨立的，找料理師做飼料餵寵物，可以回復忠誠度。</p>`);
});

// ---------------- 寵物收藏盒 ----------------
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
    acts += `<button class="alt" data-act="card" data-uid="${p.uid}">身分卡</button>`;
  }
  return `<div class="pet-item"><b>${sp.name}</b> ${isActive ? '⭐' : ''}${body}<div class="acts">${acts}</div></div>`;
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
    });
  });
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
  openPanel('🪪 寵物身分卡', `<div class="idcard">${inner}</div>`);
}

// ---------------- NPC：鑑定師 ----------------
function openAppraise() {
  const targets = S.pets.filter(p => !p.appraised);
  if (!targets.length) {
    openPanel('🔍 鑑定師', '<p>「你手邊沒有未鑑定的魔寵喔。去草原抓幾隻回來，我幫你看看牠們的潛力！」</p>');
    return;
  }
  openPanel('🔍 鑑定師', `<p>「把抓到的魔寵交給我吧——鑑定一隻 <b>${PRICES.appraise} 金幣</b>，保證揭曉得清清楚楚！」</p>` +
    targets.map(p => `<div class="pet-item"><b>${SPECIES[p.species].name}</b>（未鑑定）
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
  els.forEach((el, i) => setTimeout(() => el.classList.add('on'), 450 * (i + 1)));
  setTimeout(() => {
    p.appraised = true;
    const st = petStats(p);
    if (p.currentHp === null || p.currentHp === undefined) p.currentHp = st.maxHp;
    if (!S.activeUid) S.activeUid = p.uid;
    saveGame();
    const done = $('appraise-done');
    if (done) { done.disabled = false; done.addEventListener('click', () => showIdCard(p)); }
    toast('鑑定完成，身分卡已存入收藏盒！');
  }, 450 * els.length + 300);
}

// ---------------- NPC：商店 ----------------
function openShop() {
  const sellable = S.pets.filter(p => p.uid !== S.activeUid);
  openPanel('🏪 魔寵商店', `
    <p>「歡迎光臨！契約珠和藥水都齊全，也高價收購你多抓的魔寵喔。」</p>
    <h3>購買</h3>
    <div class="row">
      <button class="btn" id="buy-orb">🔮 契約珠（${PRICES.orb} 金幣）持有 ${S.orbs}</button>
      <button class="btn" id="buy-potion">🧪 補血藥水（${PRICES.potion} 金幣）持有 ${S.potions}</button>
    </div>
    <p>目前金幣：<b>${S.gold}</b></p>
    <h3>收購魔寵</h3>
    ${sellable.length ? sellable.map(p => `<div class="pet-item"><b>${SPECIES[p.species].name}</b> ${p.appraised ? `（${p.grade} 級）` : '（未鑑定）'} Lv.${p.level}
      <div class="acts"><button class="alt" data-sell="${p.uid}">賣出 +${sellPrice(p)} 金幣</button></div></div>`).join('')
      : '<p>沒有可以賣出的魔寵（出戰中的夥伴不能賣）。</p>'}
  `);
  $('buy-orb').addEventListener('click', () => {
    if (S.gold < PRICES.orb) { toast('金幣不夠！'); return; }
    S.gold -= PRICES.orb; S.orbs++; saveGame(); toast('買了 1 顆契約珠'); openShop();
  });
  $('buy-potion').addEventListener('click', () => {
    if (S.gold < PRICES.potion) { toast('金幣不夠！'); return; }
    S.gold -= PRICES.potion; S.potions++; saveGame(); toast('買了 1 瓶補血藥水'); openShop();
  });
  $('panel-body').querySelectorAll('button[data-sell]').forEach(btn => {
    btn.addEventListener('click', () => {
      const p = getPet(btn.dataset.sell);
      if (!p) return;
      S.gold += sellPrice(p);
      S.pets = S.pets.filter(x => x.uid !== p.uid);
      saveGame(); toast(`賣出 ${SPECIES[p.species].name}，金幣 +${sellPrice(p)}`); openShop();
    });
  });
}

// ---------------- NPC：公會（重置職業） ----------------
function openGuild() {
  openPanel('🏛️ 冒險者公會', `
    <p>「想換個職業重新開始嗎？支付 <b>${PRICES.jobReset} 金幣</b>就能重置職業，等級和夥伴都會保留。」</p>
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
    <p>料理熟練度 Lv.${S.cookLevel}（${S.cookExp}/100）　持有飼料：<b>${S.feeds}</b> 份</p>
    <div class="row">
      <button class="btn" id="cook-make">做一份飼料（${PRICES.feedMake} 金幣）</button>
      <button class="btn sub" id="cook-feed" ${pet && S.feeds > 0 ? '' : 'disabled'}>餵出戰寵吃（忠誠 +15）</button>
    </div>
    ${pet ? `<p>出戰中：${SPECIES[pet.species].name}，目前忠誠 ${pet.loyalty}/100</p>` : '<p>你還沒有出戰寵物，先去抓一隻吧！</p>'}
  `);
  $('cook-make').addEventListener('click', () => {
    if (S.gold < PRICES.feedMake) { toast('金幣不夠！'); return; }
    S.gold -= PRICES.feedMake; S.feeds++;
    S.cookExp += 25;
    if (S.cookExp >= 100) { S.cookExp -= 100; S.cookLevel++; toast('🍳 料理熟練度提升到 Lv.' + S.cookLevel + '！'); }
    saveGame(); openCook();
  });
  const feedBtn = $('cook-feed');
  if (feedBtn) feedBtn.addEventListener('click', () => {
    const p = activePet();
    if (!p || S.feeds <= 0) return;
    S.feeds--; p.loyalty = Math.min(100, p.loyalty + 15);
    saveGame(); toast(`${SPECIES[p.species].name} 吃得很開心，忠誠提升到 ${p.loyalty}！`); openCook();
  });
}

// ---------------- 重置存檔 ----------------
$('btn-wipe').addEventListener('click', () => {
  openPanel('⚠️ 重置存檔', `<p>確定要刪掉目前的冒險紀錄、重新開始嗎？此動作無法復原。</p>
    <div class="row"><button class="btn" id="wipe-yes" style="background:#c0392b">確定重置</button></div>`);
  $('wipe-yes').addEventListener('click', () => {
    localStorage.removeItem(SAVE_KEY); location.reload();
  });
});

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
    this.load.image('town', window.ASSETS['town']);
    this.load.image('field', window.ASSETS['field']);
    this.load.image('battle-bg', window.ASSETS['battle-bg']);
    this.load.image('hero', window.ASSETS['hero']);
    this.load.image('pet-sprout', window.ASSETS['pet-sprout']);
    this.load.image('pet-rock', window.ASSETS['pet-rock']);
  }
  create() {
    makeOrbTextures(this);
    window.__bootScene = this;
    if (S) this.scene.start(S.scene === 'Field' ? 'Field' : 'Town');
    else { uiOpen = true; $('overlay-create').classList.remove('hidden'); }
  }
}

// ---------------- 世界場景（主城 / 草原共用） ----------------
const WORLD_W = 1792, WORLD_H = 1344;
class WorldScene extends Phaser.Scene {
  constructor(key) { super(key); }
  create() {
    const cfg = this.cfg;
    this.transitioning = false;
    this.encAcc = 0; this.encNext = rand(2, 4);
    this.add.image(0, 0, cfg.tex).setOrigin(0, 0).setDepth(0);
    this.physics.world.setBounds(0, 0, WORLD_W, WORLD_H);
    this.cameras.main.setBounds(0, 0, WORLD_W, WORLD_H);

    // 草叢區標示
    this.grassZones = [];
    if (cfg.grass) cfg.grass.forEach(([x, y, w, h]) => {
      const r = this.add.rectangle(x, y, w, h, 0x1d5c26, 0.20).setDepth(1);
      r.setStrokeStyle(2, 0x2e7d32, 0.35);
      this.grassZones.push({ x1: x - w / 2, y1: y - h / 2, x2: x + w / 2, y2: y + h / 2 });
    });

    // 碰撞區
    this.blockerZones = [];
    cfg.blockers.forEach(([x, y, w, h]) => {
      const z = this.add.zone(x, y, w, h);
      this.physics.add.existing(z, true);
      this.blockerZones.push(z);
    });

    // 主角
    const sp = window.__spawn || cfg.defaultSpawn;
    window.__spawn = null;
    this.player = this.physics.add.image(sp.x, sp.y, 'hero');
    this.player.setDisplaySize(55, 90);
    this.player.body.setSize(560, 330); this.player.body.setOffset(106, 925);
    this.player.setCollideWorldBounds(true);
    this.player.setDepth(10);
    this.baseScaleY = this.player.scaleY;
    this.blockerZones.forEach(z => this.physics.add.collider(this.player, z));

    // NPC
    this.npcList = [];
    if (cfg.npcs) cfg.npcs.forEach(n => {
      const spr = this.physics.add.staticImage(n.x, n.y, 'hero');
      spr.setDisplaySize(52, 84); spr.setTint(n.tint); spr.refreshBody(); spr.setDepth(9);
      this.add.text(n.x, n.y - 62, n.name, { fontSize: '17px', color: '#fff', backgroundColor: 'rgba(20,32,24,.65)',
        padding: { x: 7, y: 3 } }).setOrigin(0.5).setDepth(15);
      this.physics.add.collider(this.player, spr);
      this.npcList.push(n);
    });

    // 出口
    cfg.exits.forEach(ex => {
      this.add.text(ex.lx, ex.ly, ex.label, { fontSize: '20px', color: '#ffffff', backgroundColor: 'rgba(20,60,30,.6)',
        padding: { x: 9, y: 4 } }).setOrigin(0.5).setDepth(3);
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
    const x = this.player.x, y = this.player.y;
    return this.grassZones.some(g => x >= g.x1 && x <= g.x2 && y >= g.y1 && y <= g.y2);
  }
  update(time, delta) {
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
    if (moving) {
      this.player.scaleY = this.baseScaleY * (1 + 0.05 * Math.sin(time * 0.022));
      this.player.rotation = 0.035 * Math.sin(time * 0.011);
      if (vx < -0.1) this.player.setFlipX(true);
      else if (vx > 0.1) this.player.setFlipX(false);
    } else {
      this.player.scaleY = this.baseScaleY; this.player.rotation = 0;
    }

    // NPC 互動偵測
    let near = null;
    if (this.npcList) for (const n of this.npcList) {
      if (Phaser.Math.Distance.Between(this.player.x, this.player.y, n.x, n.y) < 100) { near = n; break; }
    }
    const btn = $('btn-interact');
    if (near && !uiOpen) {
      btn.style.display = 'block'; btn.textContent = '互動・' + near.name;
      interactTarget = near.fn;
      if (Phaser.Input.Keyboard.JustDown(this.keys.E)) near.fn();
    } else { btn.style.display = 'none'; interactTarget = null; }

    // 草叢遇敵
    if (this.cfg.isField && moving && !uiOpen && this.inGrass()) {
      this.encAcc += delta / 1000;
      if (this.encAcc >= this.encNext) {
        this.encAcc = 0; this.encNext = rand(2, 4);
        this.transitioning = true;
        window.__spawn = { x: this.player.x, y: this.player.y };
        S.scene = 'Field'; saveGame();
        this.cameras.main.flash(180, 255, 255, 255);
        this.time.delayedCall(200, () => {
          this.scene.start('Battle', { returnScene: 'Field' });
        });
      }
    } else if (this.cfg.isField) {
      this.encAcc = Math.max(0, this.encAcc - delta / 2000);
    }
  }
}

const TOWN_BLOCKERS = [
  [896, 190, 1792, 380],        // 北側建築群
  [215, 560, 430, 380],         // 西側建築
  [1570, 480, 440, 460],        // 東側建築
  [896, 745, 330, 260],         // 中央噴泉
  [580, 545, 230, 150],         // 西北攤位
  [1150, 545, 260, 150],        // 東北攤位
  [1240, 920, 260, 180],        // 東南攤位
  [330, 640, 200, 160],         // 西側食攤
  [330, 1010, 460, 230],        // 西南花圃
  [1200, 1130, 360, 130]        // 南側樹籬
];
const TOWN_NPCS = [
  { x: 896, y: 520, name: '鑑定師', tint: 0xbfd9ff, fn: () => openAppraise() },
  { x: 450, y: 700, name: '商店老闆', tint: 0xffe1a8, fn: () => openShop() },
  { x: 1300, y: 670, name: '公會職員', tint: 0xd6ffd0, fn: () => openGuild() },
  { x: 1000, y: 1035, name: '料理師', tint: 0xffc7d9, fn: () => openCook() }
];
class TownScene extends WorldScene {
  constructor() {
    super('Town');
    this.cfg = {
      tex: 'town', isField: false, blockers: TOWN_BLOCKERS, npcs: TOWN_NPCS, grass: null,
      defaultSpawn: { x: 896, y: 980 },
      exits: [{ x: 900, y: 1322, w: 230, h: 48, to: 'Field', spawn: { x: 896, y: 280 }, label: '▼ 晨光草原', lx: 900, ly: 1272 }],
      onEnter: () => {
        const ps = playerStats();
        const hurt = S.hp < ps.maxHp || S.mp < ps.maxMp || S.pets.some(p => (p.currentHp === null || p.currentHp === undefined ? petStats(p).maxHp : p.currentHp) < petStats(p).maxHp);
        S.hp = ps.maxHp; S.mp = ps.maxMp;
        S.pets.forEach(p => { p.currentHp = petStats(p).maxHp; });
        saveGame();
        if (hurt) toast('回到晨光城休整，你和夥伴的 HP/MP 全回復了。');
      }
    };
  }
}

const FIELD_BLOCKERS = [
  [393, 90, 786, 180], [1403, 90, 778, 180],   // 北側丘陵（中間留出口）
  [1470, 1070, 640, 540],                       // 東南池塘
  [70, 420, 140, 520], [85, 1050, 170, 480],    // 西側樹叢
  [1725, 520, 130, 620]                         // 東側樹叢
];
const FIELD_GRASS = [
  [330, 880, 520, 260], [1060, 470, 560, 260], [620, 1090, 560, 250],
  [1180, 720, 340, 140], [330, 1240, 460, 150]
];
class FieldScene extends WorldScene {
  constructor() {
    super('Field');
    this.cfg = {
      tex: 'field', isField: true, blockers: FIELD_BLOCKERS, npcs: null, grass: FIELD_GRASS,
      defaultSpawn: { x: 896, y: 280 },
      exits: [{ x: 896, y: 105, w: 250, h: 60, to: 'Town', spawn: { x: 900, y: 1240 }, label: '▲ 晨光城', lx: 896, ly: 195 }]
    };
  }
}

// ---------------- 戰鬥場景 ----------------
const PET_SKILLS = { sprout: { name: '種子連彈', mul: 1.35 }, rock: { name: '岩殼衝擊', mul: 1.35 } };
const WILD_GROWTH = { sprout: { vit: 6, pow: 5, mag: 6, agi: 9, def: 4 }, rock: { vit: 10, pow: 8, mag: 3, agi: 4, def: 10 } };

class BattleScene extends Phaser.Scene {
  constructor() { super('Battle'); }
  bd(ms) { return ms / (this.speedMul || 1); }
  create(data) {
    this.returnScene = (data && data.returnScene) || 'Field';
    this.speedMul = 1; this.over = false; this.busy = false;
    window.__battle = this;

    const bg = this.add.image(480, 320, 'battle-bg');
    bg.setScale(Math.max(960 / bg.width, 640 / bg.height)).setDepth(0);

    // 敵人
    const speciesKey = Math.random() < 0.55 ? 'sprout' : 'rock';
    const eLv = Math.max(1, S.level + randi(-1, 2));
    const eStats = petStats({ growth: WILD_GROWTH[speciesKey], level: eLv });
    this.enemy = { species: speciesKey, level: eLv, maxHp: eStats.maxHp, hp: eStats.maxHp,
                   atk: eStats.atk, def: eStats.def, spd: eStats.spd, status: null, statusTurns: 0, defending: false };
    // 我方
    const ps = playerStats();
    this.p = { hp: S.hp === null ? ps.maxHp : S.hp, mp: S.mp === null ? ps.maxMp : S.mp,
               maxHp: ps.maxHp, maxMp: ps.maxMp, atk: ps.atk, def: ps.def, spd: ps.spd, defending: false };
    const pet = activePet();
    this.petU = null;
    if (pet && (pet.currentHp === null || pet.currentHp === undefined || pet.currentHp > 0)) {
      const st = petStats(pet);
      this.petU = { ref: pet, hp: (pet.currentHp === null || pet.currentHp === undefined) ? st.maxHp : pet.currentHp,
                    maxHp: st.maxHp, atk: st.atk, def: st.def, spd: st.spd, defending: false };
    }

    // 精靈圖
    this.heroSpr = this.add.image(185, 320, 'hero'); this.heroSpr.setDisplaySize(126, 220).setDepth(5);
    if (this.petU) {
      this.petSpr = this.add.image(350, 385, SPECIES[this.petU.ref.species].tex);
      this.petSpr.setDisplaySize(150, 150).setDepth(5);
      if (SPECIES[this.petU.ref.species].tint) this.petSpr.setTint(SPECIES[this.petU.ref.species].tint);
    }
    this.enemySpr = this.add.image(715, 300, SPECIES[speciesKey].tex);
    this.enemySpr.setDisplaySize(290, 290).setDepth(5);
    if (SPECIES[speciesKey].tint) this.enemySpr.setTint(SPECIES[speciesKey].tint);

    this.barG = this.add.graphics().setDepth(20);
    this.heroLabel = this.add.text(85, 158, '', { fontSize: '16px', color: '#fff', stroke: '#000', strokeThickness: 3 }).setDepth(21);
    this.petLabel = this.add.text(255, 278, '', { fontSize: '15px', color: '#fff', stroke: '#000', strokeThickness: 3 }).setDepth(21);
    this.enemyLabel = this.add.text(600, 118, '', { fontSize: '17px', color: '#fff', stroke: '#000', strokeThickness: 3 }).setDepth(21);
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

    this.log(`🌿 野生的 ${SPECIES[speciesKey].name}（Lv.${eLv}）出現了！`);
    this.time.delayedCall(500, () => this.playerCmdPhase());
  }
  log(msg) { $('battle-log').innerHTML = msg; }
  drawBars() {
    const g = this.barG; g.clear();
    const bar = (x, y, w, ratio, color) => {
      g.fillStyle(0x000000, 0.55); g.fillRoundedRect(x - 3, y - 3, w + 6, 15, 5);
      g.fillStyle(0x555555, 1); g.fillRoundedRect(x, y, w, 9, 4);
      g.fillStyle(color, 1); g.fillRoundedRect(x, y, Math.max(0, w * ratio), 9, 4);
    };
    const hpColor = r => r > 0.5 ? 0x57d95e : (r > 0.22 ? 0xffc93c : 0xff5a4e);
    bar(85, 182, 200, this.p.hp / this.p.maxHp, hpColor(this.p.hp / this.p.maxHp));
    this.heroLabel.setText(`${S.name} Lv.${S.level}　HP ${Math.max(0, this.p.hp)}/${this.p.maxHp}`);
    if (this.petU) {
      bar(255, 300, 180, this.petU.hp / this.petU.maxHp, hpColor(this.petU.hp / this.petU.maxHp));
      this.petLabel.setText(`${SPECIES[this.petU.ref.species].name} Lv.${this.petU.ref.level}　HP ${Math.max(0, this.petU.hp)}/${this.petU.maxHp}`);
    }
    bar(600, 142, 230, this.enemy.hp / this.enemy.maxHp, hpColor(this.enemy.hp / this.enemy.maxHp));
    const st = this.enemy.status === 'sleep' ? ' 💤沉睡' : this.enemy.status === 'paralyze' ? ' ⚡麻痺' : '';
    this.enemyLabel.setText(`${SPECIES[this.enemy.species].name} Lv.${this.enemy.level}　HP ${Math.max(0, this.enemy.hp)}/${this.enemy.maxHp}${st}`);
  }
  captureNow() { return captureRate(this.enemy.species, this.enemy.hp / this.enemy.maxHp, this.enemy.status); }
  setCmds(buttons) {
    const box = $('battle-cmds');
    box.innerHTML = buttons.map((b, i) => `<button data-i="${i}" class="${b.cls || ''}" ${b.disabled ? 'disabled' : ''}>${b.label}</button>`).join('');
    box.querySelectorAll('button').forEach(btn => btn.addEventListener('click', () => buttons[+btn.dataset.i].fn()));
  }
  playerCmdPhase() {
    if (this.over) return;
    $('battle-info').textContent = `🔮 目前捕捉率 ${Math.round(this.captureNow() * 100)}%（契約珠 ×${S.orbs}）${this.petU ? '' : '　※尚無出戰寵'}｜輪到 ${S.name} 下指令`;
    const job = JOBS[S.job];
    this.setCmds([
      { label: '⚔️ 攻擊', fn: () => this.pickPlayer({ type: 'attack' }) },
      { label: `✨ ${job.skill}（MP ${job.skillCost}）`, disabled: this.p.mp < job.skillCost, fn: () => this.pickPlayer({ type: 'skill' }) },
      { label: '🛡️ 防禦', fn: () => this.pickPlayer({ type: 'defend' }) },
      { label: `🧪 藥水（×${S.potions}）`, disabled: S.potions <= 0, fn: () => this.pickPlayer({ type: 'potion' }) },
      { label: `🔮 捕捉（×${S.orbs}）`, cls: 'cap', disabled: S.orbs <= 0, fn: () => this.pickPlayer({ type: 'capture' }) },
      { label: '🏃 逃跑', fn: () => this.pickPlayer({ type: 'flee' }) }
    ]);
  }
  pickPlayer(cmd) {
    this.playerCmd = cmd;
    if (this.petU && this.petU.hp > 0) {
      $('battle-info').textContent = `輪到 ${SPECIES[this.petU.ref.species].name} 下指令`;
      const sk = PET_SKILLS[this.petU.ref.species];
      this.setCmds([
        { label: '⚔️ 攻擊', fn: () => { this.petCmd = { type: 'attack' }; this.executeRound(); } },
        { label: `✨ ${sk.name}`, fn: () => { this.petCmd = { type: 'skill' }; this.executeRound(); } },
        { label: '🛡️ 防禦', fn: () => { this.petCmd = { type: 'defend' }; this.executeRound(); } }
      ]);
    } else { this.petCmd = null; this.executeRound(); }
  }
  executeRound() {
    $('battle-cmds').innerHTML = ''; $('battle-info').textContent = '';
    const acts = [];
    const pc = this.playerCmd;
    if (pc.type === 'flee') acts.push({ unit: 'player', cmd: pc, spd: 9999 });
    else if (pc.type === 'capture') acts.push({ unit: 'player', cmd: pc, spd: this.p.spd });
    else acts.push({ unit: 'player', cmd: pc, spd: this.p.spd });
    if (this.petCmd && this.petU && this.petU.hp > 0) acts.push({ unit: 'pet', cmd: this.petCmd, spd: this.petU.spd });
    const eCmd = Math.random() < 0.25 ? { type: 'skill' } : { type: 'attack' };
    acts.push({ unit: 'enemy', cmd: eCmd, spd: this.enemy.spd });
    acts.sort((a, b) => b.spd - a.spd || Math.random() - 0.5);
    this.runActs(acts, 0);
  }
  runActs(acts, i) {
    if (this.over) return;
    if (i >= acts.length) { this.endRoundCheck(); return; }
    const a = acts[i];
    const next = () => this.runActs(acts, i + 1);
    if (a.unit === 'enemy' && this.enemy.hp <= 0) return next();
    if (a.unit === 'pet' && (!this.petU || this.petU.hp <= 0)) return next();
    if (a.unit === 'player' && this.p.hp <= 0) return next();
    this.doAction(a, next);
  }
  dmgText(x, y, txt, color) {
    const t = this.add.text(x, y, txt, { fontSize: '30px', color: color || '#ff5a4e', fontStyle: 'bold', stroke: '#000', strokeThickness: 4 }).setOrigin(0.5).setDepth(40);
    this.tweens.add({ targets: t, y: y - 52, alpha: 0, duration: this.bd(750), onComplete: () => t.destroy() });
  }
  lunge(spr, dir, back) {
    this.tweens.add({ targets: spr, x: spr.x + dir * 46, duration: this.bd(130), yoyo: true, onComplete: back });
  }
  flashHit(spr) {
    spr.setTintFill(0xff6b5e);
    this.time.delayedCall(this.bd(110), () => {
      spr.clearTint();
      const sp = spr === this.enemySpr ? SPECIES[this.enemy.species] : (spr === this.petSpr ? SPECIES[this.petU.ref.species] : null);
      if (sp && sp.tint) spr.setTint(sp.tint);
    });
  }
  dealDamage(target, rawAtk, mul) {
    const def = target === 'enemy' ? this.enemy.def : target === 'player' ? this.p.def : this.petU.def;
    const tgt = target === 'enemy' ? this.enemy : target === 'player' ? this.p : this.petU;
    let dmg = Math.max(1, Math.round((rawAtk * mul - def * 0.55) * rand(0.9, 1.1)));
    if (tgt.defending) dmg = Math.max(1, Math.round(dmg * 0.5));
    tgt.hp -= dmg;
    return dmg;
  }
  doAction(a, done) {
    const E = this.enemy, P = this.p, PU = this.petU;
    const pause = ms => this.time.delayedCall(this.bd(ms), done);
    if (a.unit === 'enemy') {
      E.defending = false;
      if (E.status === 'sleep') {
        E.statusTurns--;
        if (E.statusTurns <= 0) { E.status = null; this.log(`💤 ${SPECIES[E.species].name} 醒過來了！`); }
        else this.log(`💤 ${SPECIES[E.species].name} 正在沉睡……`);
        this.drawBars(); return pause(650);
      }
      if (E.status === 'paralyze') {
        E.statusTurns--; if (E.statusTurns <= 0) E.status = null;
        if (Math.random() < 0.5) { this.log(`⚡ ${SPECIES[E.species].name} 麻痺了，動彈不得！`); this.drawBars(); return pause(650); }
      }
      const targetPet = PU && PU.hp > 0 && Math.random() < 0.4;
      const mul = a.cmd.type === 'skill' ? 1.3 : 1.0;
      const tSpr = targetPet ? this.petSpr : this.heroSpr;
      const tName = targetPet ? SPECIES[PU.ref.species].name : S.name;
      this.lunge(this.enemySpr, -1, () => {
        const dmg = this.dealDamage(targetPet ? 'pet' : 'player', E.atk, mul);
        this.flashHit(tSpr);
        this.dmgText(tSpr.x, tSpr.y - 130, '-' + dmg);
        this.log(`${SPECIES[E.species].name} ${a.cmd.type === 'skill' ? '使出猛擊' : '攻擊'}，${tName} 受到 ${dmg} 點傷害！`);
        this.drawBars(); pause(620);
      });
      return;
    }
    if (a.unit === 'pet') {
      PU.defending = false;
      if (a.cmd.type === 'defend') { PU.defending = true; this.log(`${SPECIES[PU.ref.species].name} 擺出防禦姿態。`); return pause(450); }
      const sk = PET_SKILLS[PU.ref.species];
      const mul = a.cmd.type === 'skill' ? sk.mul : 1.0;
      this.lunge(this.petSpr, 1, () => {
        const dmg = this.dealDamage('enemy', PU.atk, mul);
        this.flashHit(this.enemySpr);
        this.dmgText(this.enemySpr.x, this.enemySpr.y - 160, '-' + dmg);
        this.log(`${SPECIES[PU.ref.species].name} ${a.cmd.type === 'skill' ? '使出「' + sk.name + '」' : '攻擊'}，造成 ${dmg} 點傷害！`);
        this.drawBars(); pause(620);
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
      case 'defend': P.defending = true; this.log(`${S.name} 擺出防禦姿態。`); return pause(450);
      case 'potion': {
        S.potions--;
        const heal = Math.round(P.maxHp * 0.45);
        P.hp = Math.min(P.maxHp, P.hp + heal);
        this.dmgText(this.heroSpr.x, this.heroSpr.y - 140, '+' + heal, '#57d95e');
        this.log(`🧪 使用補血藥水，回復 ${heal} 點 HP！`);
        this.drawBars(); saveGame(); return pause(620);
      }
      case 'capture': return this.doCapture(done);
      case 'attack': case 'skill': {
        const job = JOBS[S.job];
        if (a.cmd.type === 'skill') P.mp -= job.skillCost;
        this.lunge(this.heroSpr, 1, () => {
          if (a.cmd.type === 'attack') {
            const dmg = this.dealDamage('enemy', P.atk, 1.0);
            this.flashHit(this.enemySpr); this.dmgText(this.enemySpr.x, this.enemySpr.y - 160, '-' + dmg);
            this.log(`${S.name} 攻擊，造成 ${dmg} 點傷害！`);
          } else if (S.job === 'sword') {
            const dmg = this.dealDamage('enemy', P.atk, 1.6);
            this.flashHit(this.enemySpr); this.dmgText(this.enemySpr.x, this.enemySpr.y - 160, '-' + dmg);
            this.log(`⚔️ 「重斬」！造成 ${dmg} 點傷害！`);
          } else if (S.job === 'bow') {
            const d1 = this.dealDamage('enemy', P.atk, 0.8);
            const d2 = this.dealDamage('enemy', P.atk, 0.8);
            this.flashHit(this.enemySpr); this.dmgText(this.enemySpr.x, this.enemySpr.y - 160, '-' + (d1 + d2));
            let extra = '';
            if (E.hp > 0 && !E.status && Math.random() < 0.20) { E.status = 'paralyze'; E.statusTurns = 2; extra = ' 敵人被麻痺了！'; }
            this.log(`🏹 「連珠箭」兩連擊，共 ${d1 + d2} 點傷害！${extra}`);
          } else {
            const dmg = this.dealDamage('enemy', P.atk, 0.5);
            this.flashHit(this.enemySpr); this.dmgText(this.enemySpr.x, this.enemySpr.y - 160, '-' + dmg);
            let extra = '';
            if (E.hp > 0 && !E.status && Math.random() < 0.60) { E.status = 'sleep'; E.statusTurns = 2; extra = ' 敵人沉沉睡去……現在超好抓！'; }
            this.log(`🔮 「催眠粉」造成 ${dmg} 點傷害！${extra}`);
          }
          this.drawBars(); pause(680);
        });
        return;
      }
    }
  }
  doCapture(done) {
    const E = this.enemy;
    if (S.orbs <= 0) { this.log('沒有契約珠了！'); return done(); }
    S.orbs--; saveGame();
    const rate = this.captureNow();
    const success = Math.random() < rate;
    const lights = success ? 3 : randi(0, 2);
    this.log(`🔮 丟出契約珠！（成功率 ${Math.round(rate * 100)}%）`);

    const orb = this.add.container(this.heroSpr.x + 50, this.heroSpr.y - 70).setDepth(30).setScale(0.55);
    const segs = [];
    for (let i = 0; i < 3; i++) { const s = this.add.image(0, 0, 'orb-seg' + i).setAlpha(0.13); segs.push(s); orb.add(s); }
    orb.add(this.add.image(0, 0, 'orb-base'));
    const ex = this.enemySpr.x, ey = this.enemySpr.y;
    const groundY = ey + 120;

    this.tweens.add({ targets: orb, x: ex, duration: this.bd(380), ease: 'Quad.easeOut' });
    this.tweens.add({ targets: orb, y: ey - 60, duration: this.bd(190), yoyo: true, ease: 'Sine.easeOut',
      onComplete: () => {
        // 吸入
        this.tweens.add({ targets: this.enemySpr, x: ex, y: ey - 60, scaleX: 0.05, scaleY: 0.05, alpha: 0.4,
          duration: this.bd(240), onComplete: () => {
            this.enemySpr.setVisible(false);
            this.tweens.add({ targets: orb, y: groundY, duration: this.bd(200), ease: 'Bounce.easeOut',
              onComplete: () => this.shakeStep(orb, segs, 0, lights, success, done) });
          }});
      }});
  }
  shakeStep(orb, segs, step, lights, success, done) {
    if (step >= 3) return;
    this.tweens.add({ targets: orb, rotation: 0.32, duration: this.bd(120), yoyo: true, repeat: 1, ease: 'Sine.easeInOut',
      onComplete: () => {
        orb.setRotation(0);
        if (step < lights) {
          segs[step].setAlpha(1);
          this.dmgText(orb.x, orb.y - 60, '✦', '#ffd75e');
          this.log(`🔮 契約珠的符文亮起了 ${step + 1} 格……`);
          this.time.delayedCall(this.bd(430), () => {
            if (step + 1 >= 3 && success) this.captureSuccess(orb, done);
            else this.shakeStep(orb, segs, step + 1, lights, success, done);
          });
        } else {
          // 掙脫
          this.enemySpr.setVisible(true);
          this.tweens.add({ targets: this.enemySpr, x: this.enemySpr.x, y: 300, scaleX: 290 / this.enemySpr.width, scaleY: 290 / this.enemySpr.height, alpha: 1, duration: this.bd(10) });
          this.enemySpr.setDisplaySize(290, 290); this.enemySpr.setAlpha(1); this.enemySpr.y = 300;
          orb.destroy();
          this.log(`💥 ${SPECIES[this.enemy.species].name} 掙脫了契約珠！`);
          this.drawBars();
          this.time.delayedCall(this.bd(600), done);
        }
      }});
  }
  captureSuccess(orb, done) {
    for (let i = 0; i < 10; i++) {
      const star = this.add.image(orb.x, orb.y, 'star').setDepth(35).setScale(rand(0.6, 1.3));
      const ang = (Math.PI * 2 / 10) * i;
      this.tweens.add({ targets: star, x: orb.x + Math.cos(ang) * 95, y: orb.y + Math.sin(ang) * 80,
        alpha: 0, rotation: 2.5, duration: this.bd(620), onComplete: () => star.destroy() });
    }
    this.log(`🎉 抓到了！${SPECIES[this.enemy.species].name} 成為夥伴（未鑑定），已送進收藏盒！`);
    const key = this.enemy.species;
    const pet = {
      uid: 'p' + Date.now() + randi(100, 999), species: key, level: this.enemy.level, exp: 0,
      growth: rollGrowth(key), appraised: false, grade: null,
      personality: SPECIES[key].personalities[randi(0, SPECIES[key].personalities.length - 1)],
      loyalty: 60, currentHp: null
    };
    const st = petStats(pet);
    pet.currentHp = Math.max(1, Math.round(st.maxHp * (this.enemy.hp / this.enemy.maxHp)));
    S.pets.push(pet);
    if (!S.activeUid) { S.activeUid = pet.uid; toast('第一隻夥伴加入，自動設為出戰寵！'); }
    S.exp += 5;
    this.syncHp(); saveGame();
    this.over = true;
    orb.destroy();
    this.time.delayedCall(this.bd(1200), () => {
      this.setCmds([{ label: '🌿 返回草原', fn: () => this.finishTo('Field') }]);
      $('battle-info').textContent = '捕捉成功！回城找鑑定師揭曉牠的成長值吧。';
    });
    done && done();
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
    return msgs;
  }
  endRoundCheck() {
    if (this.over) return;
    if (this.enemy.hp <= 0) {
      this.over = true; this.syncHp();
      this.enemySpr.setVisible(false);
      const gold = randi(20, 40) + this.enemy.level * 8;
      const exp = 15 + this.enemy.level * 6;
      S.gold += gold;
      const lvMsgs = this.gainExp(exp);
      this.syncHp(); saveGame();
      this.log(`🏆 戰鬥勝利！獲得 ${gold} 金幣、經驗 ${exp}。${lvMsgs.join(' ')}`);
      $('battle-info').textContent = '';
      this.setCmds([{ label: '🌿 返回草原', fn: () => this.finishTo('Field') }]);
      return;
    }
    if (this.petU && this.petU.hp <= 0 && this.petSpr) {
      this.petSpr.setVisible(false);
      this.log(`💫 ${SPECIES[this.petU.ref.species].name} 倒下了……`);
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
        S.scene = 'Town'; window.__spawn = { x: 900, y: 1000 }; saveGame();
        this.finishTo('Town');
      } }]);
      return;
    }
    this.drawBars();
    this.playerCmdPhase();
  }
  finishTo(sceneKey) {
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
if (S) { const ps = playerStats(); if (S.hp === null) S.hp = ps.maxHp; if (S.mp === null) S.mp = ps.maxMp; refreshHUD(); }

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game-container',
  width: 960, height: 640,
  backgroundColor: '#1a2b1e',
  physics: { default: 'arcade', arcade: { gravity: { y: 0 }, debug: false } },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [BootScene, TownScene, FieldScene, BattleScene]
});
