/* Offline, data-driven quick command page. No command is sent to a server. */
(function () {
  'use strict';

  const $ = (id) => document.getElementById(id);
  // The original app targets older WebView providers. Keep this local instead
  // of patching global DOM prototypes or relying on replaceChildren().
  function replaceContent(node, child) {
    while (node.firstChild) node.removeChild(node.firstChild);
    if (child) node.appendChild(child);
  }
  function dialogIsOpen(dialog) { return dialog.hasAttribute('open'); }
  const storagePrefix = 'genshin.quick.v1.';
  const compatibilityLabels = { source: '格式核对', conditional: '条件支持', unverified: '待核验',
    confirmed: '常用写法', recent: '扩展写法', 'older-core': '基础写法' };
  let storyCatalog = '7.3';
  try { if (localStorage.getItem('commandhelper.story.catalog.v2') === '7.2') storyCatalog = '7.2'; }
  catch { /* Default to the bundled story catalog. */ }
  const coreLabels = {'astaps-7.2': '指令服语法 · A 型 · ' + storyCatalog, 'lunagc-7.1': '历史指令服 · L 型 · 7.1', 'astaps-7.1': '历史指令服 · A 型 · 7.1', 'story-7.1': '历史剧情服 · 7.1', 'story-7.2': '剧情服语法 · ' + storyCatalog};
  const astaOption = document.querySelector('#core-filter option[value="astaps-7.2"]');
  if(astaOption)astaOption.textContent=coreLabels['astaps-7.2'];
  const storyOption = document.querySelector('#core-filter option[value="story-7.2"]');
  if (storyOption) storyOption.textContent = coreLabels['story-7.2'];
  const riskLabels = { normal: '', caution: '执行前留意', danger: '谨慎执行' };
  const fallbackCategories = [
    { id: 'battle', label: '战斗辅助' }, { id: 'progress', label: '等级进度' },
    { id: 'items', label: '物品获取' }, { id: 'avatar', label: '角色培养' },
    { id: 'world', label: '世界探索' }, { id: 'coop', label: '多人互动' },
    { id: 'cleanup', label: '清理重置' }, { id: 'help', label: '查询帮助' }
  ];
  const categories = Array.isArray(window.QUICK_CATEGORIES) && window.QUICK_CATEGORIES.length ? window.QUICK_CATEGORIES : fallbackCategories;
  const categoryNames = new Map(categories.map((category) => [String(category.id), category.id === 'coop' ? '联机探索' : String(category.label)]));
  const rawCommands = Array.isArray(window.QUICK_COMMANDS) ? window.QUICK_COMMANDS : [];
  const playerPolicy = window.PlayerCommandPolicy;
  const commands = rawCommands.filter((item) => item && item.id && Array.isArray(item.commands) && item.commands.length && playerPolicy && playerPolicy.isPlayerQuick(item)).map((item) => ({
    id: String(item.id), title: playerPolicy.playerText(playerTitle(item)), category: String(item.category || 'help'),
    commands: item.commands.map(String), description: playerPolicy.playerText(playerDescription(item)), note: playerPolicy.playerText(playerNote(item)),
    compatibility: Object.prototype.hasOwnProperty.call(compatibilityLabels, item.compatibility) ? item.compatibility : 'unverified',
    risk: Object.prototype.hasOwnProperty.call(riskLabels, item.risk) ? item.risk : 'normal',
    origin: item.origin === 'user' ? 'user' : 'added', keywords: Array.isArray(item.keywords) ? item.keywords.map(String) : [],
    sources: Array.isArray(item.sources) ? item.sources.map(String) : [],
    cores: Array.isArray(item.cores) ? item.cores.filter((core) => coreLabels[core]) : []
  }));
  const currentProfiles = new Set(['astaps-7.2', 'story-7.2']);
  const currentCommand = item => item.cores.some(profile => currentProfiles.has(profile));
  const byId = new Map(commands.map((item) => [item.id, item]));
  const searchIndexes = new Map(commands.map((item) => [item.id, normalize([item.title, categoryNames.get(item.category), item.description, item.note, ...item.cores.map((core) => coreLabels[core]), ...item.commands, ...item.keywords].join(' '))]));
  let storageAvailable = true;
  let view = 'all';
  let category = 'all';
  const coreState = window.CommandCoreState;
  function coreProfile(value) {
    const profile = typeof value === 'string' ? value : value && value.profile;
    return currentProfiles.has(profile) ? profile : 'astaps-7.2';
  }
  let core = coreProfile(coreState && coreState.get());
  // Current generation has two choices; historical presets remain only in saved views.
  let coreScope = core;
  let currentItem = null;
  let toastTimer = 0;
  let searchTimer = 0;
  let pendingRisk = null;
  let detailTrigger = null;
  let riskTrigger = null;
  const cards = new Map();
  const unreadableStorage = new Map();
  const favoritesData = readStorage('favorites', []);
  const recentData = readStorage('recent', []);
  // Retain old hidden IDs in storage; only player-facing entries are rendered.
  const favorites = new Set((Array.isArray(favoritesData) ? favoritesData : []).filter((id) => typeof id === 'string'));
  let recent = validRecent(recentData);
  const confirmedDanger = new Set();
  const fallbackBackground = new Map();

  function normalize(value) { return String(value || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  function getPlaceholders(text) { return text.match(/\{[^{}\r\n]+\}/g) || []; }
  function updateParameterWarning() {
    const missing = Array.from(new Set(getPlaceholders($('command-editor').value)));
    $('parameter-warning').textContent = missing.length ? '请先将 ' + missing.join('、') + ' 替换成实际参数，填写完整后才能复制。' : '';
    $('parameter-warning').classList.toggle('hidden', !missing.length);
    $('copy-editor').textContent = missing.length ? '填写参数后复制' : $('command-editor').value.split(/\r?\n/).filter((line) => line.trim()).length > 1 ? '复制全部（换行分隔）' : '复制指令';
  }
  function readStorage(key, fallback) {
    let raw = null;
    try {
      raw = localStorage.getItem(storagePrefix + key);
      if (!raw) { unreadableStorage.delete(key); return fallback; }
      const value = JSON.parse(raw);
      if (!Array.isArray(value)) throw new Error('Invalid saved list');
      unreadableStorage.delete(key); return value;
    } catch (_) {
      if (raw) unreadableStorage.set(key, raw);
      storageAvailable = false; $('storage-note').classList.remove('hidden'); return fallback;
    }
  }
  function writeStorage(key, value) {
    try {
      if (unreadableStorage.has(key)) {
        const raw = localStorage.getItem(storagePrefix + key);
        let valid = false;
        try { valid = Array.isArray(JSON.parse(raw)); } catch (_) { /* Preserve unreadable bytes. */ }
        if (raw && !valid) {
          const recoveryKey = storagePrefix + key + '.recovery.v1', previous = localStorage.getItem(recoveryKey);
          if (previous !== null && previous !== raw) throw new Error('Different recovery backup exists');
          if (previous !== raw) localStorage.setItem(recoveryKey, raw);
        }
      }
      localStorage.setItem(storagePrefix + key, JSON.stringify(value));
      unreadableStorage.delete(key);
      storageAvailable = unreadableStorage.size === 0; $('storage-note').classList.toggle('hidden', storageAvailable);
      return true;
    } catch (_) { storageAvailable = false; $('storage-note').classList.remove('hidden'); return false; }
  }
  function validRecent(value) {
    const seen = new Set();
    return (Array.isArray(value) ? value : []).filter((entry) => {
      if (!entry || typeof entry.id !== 'string' || !Number.isFinite(entry.at) || seen.has(entry.id)) return false;
      seen.add(entry.id); return true;
    });
  }
  function element(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined) node.textContent = content;
    return node;
  }
  function button(className, label, action) {
    const node = element('button', className, label);
    node.type = 'button';
    if (action) node.addEventListener('click', action);
    return node;
  }
  function announce(message) {
    const toast = $('toast');
    toast.removeAttribute('inert'); toast.removeAttribute('aria-hidden');
    const host = dialogIsOpen($('risk-dialog')) ? $('risk-dialog') : dialogIsOpen($('detail-dialog')) ? $('detail-dialog') : document.body;
    if (toast.parentNode !== host) host.appendChild(toast);
    clearTimeout(toastTimer);
    toast.textContent = message;
    toast.classList.add('visible');
    toastTimer = setTimeout(() => { toast.classList.remove('visible'); }, 3500);
  }
  function starIcon() {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('fill', 'none'); svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'm12 3 2.8 5.7 6.3.9-4.6 4.4 1.1 6.3L12 17.4l-5.6 2.9 1.1-6.3L3 9.6l6.2-.9z');
    svg.appendChild(path); return svg;
  }
  function buildTags(item) {
    const fragment = document.createDocumentFragment();
    const coreTag = item.cores.length === 2 && item.cores.includes('lunagc-7.1') && item.cores.includes('astaps-7.1') ? '历史指令服 · 7.1 L / A'
      : item.cores.map((profile) => '仅限' + (coreLabels[profile] || profile)).join(' · ');
    fragment.appendChild(element('span', 'tag core-tag', coreTag || '适用语法待确认'));
    if (item.compatibility !== 'source') fragment.appendChild(element('span', 'tag tag-' + item.compatibility, compatibilityLabels[item.compatibility]));
    if (item.risk !== 'normal') fragment.appendChild(element('span', 'tag tag-' + item.risk, riskLabels[item.risk]));
    return fragment;
  }
  // User-facing wording is deliberately independent of packaged audit metadata.
  // The original records remain available to maintainers, but players see only
  // effects, requirements and differences that matter while playing.
  function playerTitle(item) {
    const titles = {'asta-bp-paid-status': '指令服 A 型：查看高级纪行状态', 'asta-bp-paid': '指令服 A 型：开启或关闭高级纪行', 'stamina-cap': '调整体力上限'};
    return titles[item.id] || String(item.title || item.id);
  }
  function playerDescription(item) {
    const replacements = {
      'god-on': '开启自己的无敌效果。',
      'asta-bp-paid-status': '查看自己的高级纪行是否开启。',
      'asta-bp-paid': '分别开启或关闭自己的高级纪行。',
      'namecard-default': '把自己的名片恢复为默认。',
      'teapot-level-10': '将尘歌壶信任等级设为 10。',
      'kill-original': '使当前角色倒下。',
      'energy-orbs': '尝试生成可拾取的充能实体。',
      'teapot-exp': '增加尘歌壶信任经验。',
      'monthly-card': '尝试获取月卡相关物品。',
      'stamina-cap': '修改自己的最大体力上限。',
      'unlock-all': '批量解锁地图、外观和相关内容；剧情与场景标签的改动范围取决于核心版本。'
    };
    return replacements[item.id] || String(item.description || '')
      .replace(/保留你提供的/g, '').replace(/目标玩家/g, '自己')
      .replace(/该 新语法 L 实现包含/g, '会改变');
  }
  function playerNote(item) {
    if (item.cores?.length === 1 && item.cores[0] === 'story-7.2') {
      return playerPolicy.story72Quick(item) === 'personal'
        ? '本人指令 · 首次使用请私聊机器人发送「开通指令」。复制后私聊游戏里的「指令专属机器人」。'
        : '游戏内可用 · 复制后私聊「指令专属机器人」。'
    }
    if (item.cores?.length === 1 && item.cores[0] === 'story-7.1') {
      if (item.compatibility === 'older-core') return '此预设使用基础写法；若提示未知指令，请查看同类功能的扩展写法。实际效果以游戏内为准。';
      if (item.compatibility === 'recent') {
        const family = String(item.commands?.[0] || '').trim().replace(/^\//, '').split(/\s+/)[0];
        return '此预设使用扩展写法。可先用 /help ' + family + ' 查看当前游戏是否支持。';
      }
    }
    const replacements = {
      'help-general': '查看当前游戏实际支持的指令与用法。',
      'asta-time-help': '指令服 A 型不含 /time；这里只查询当前游戏是否支持时间指令。',
      'asta-extra-id': '请填写完整角色 ID。角色需突破阶段 6，等级为 90 或 95；材料要求以当前游戏为准。',
      'asta-dps': '可改为 1–120 秒、x1–x10。用 /dps stop 停止；实际效果以当前游戏为准。',
      'adventure-exp': '这是增加经验，并非直接设置 60 级；结果取决于已有经验和等级突破。可搜索“冒险等级设为 60”。',
      'energy-direct': '恢复当前队伍能量，不是持续无限能量；部分角色机制可能不适用。'
    };
    if (replacements[item.id]) return replacements[item.id];
    return String(item.note || '')
      .replace(/你原清单写[^。]+。/g, '')
      .replace(/(?:新语法 L|新语法 A|两套写法) 扩展(?:指令)?。\s*/g, '')
      .replace(/按 (?:新语法 L|两套写法) · 7\.1 格式核对；其他版本先用 \/help 核实，未进行游戏实测。?/g, '')
      .replace(/按 新语法 A · 7\.1 分支核对；该命令在7\.0已存在，本次补录到助手。未实机验证。?/g, '')
      .replace(/(?:命令7\.0已存在，7\.1格式复核。?|7\.1格式已核对；|未实机验证。?)/g, '')
      .replace(/先备份存档并确认ID，/g, '先确认任务 ID，')
      .replace(/并备份存档/g, '').replace(/先备份存档。?/g, '')
      .replace(/核对的 新语法 L 实现默认/g, '新语法 L 默认')
      .replace(/气候名称在核对的版本中有定义；/g, '')
      .replace(/当前核对的版本/g, '当前版本')
      .replace(/服务端资源与实现/g, '当前游戏').replace(/服务端缺失的/g, '缺失的')
      .replace(/该版本分类逻辑和资源/g, '当前游戏的材料分类')
      .replace(/；；/g, '；').trim();
  }
  function specificNote(item) { return item.note; }
  function keyNotice(item) {
    const note = specificNote(item);
    // These notes explain a potentially misleading effect or a core-specific
    // argument, so show them before copying even when the preset is harmless.
    const hasImportantDifference = /不能|不代表|不是|不等于|不含|移除|扩展名|不会|仅|只会|只影响|必须|不自动|上限|默认|而非|talkId/.test(note);
    if (item.risk !== 'normal' || ['unverified','recent','older-core'].includes(item.compatibility) || hasImportantDifference) return note || item.description;
    return '';
  }
  function updateFavoriteButton(node, item) {
    const isFavorite = favorites.has(item.id);
    node.classList.toggle('active', isFavorite);
    node.setAttribute('aria-pressed', String(isFavorite));
    node.setAttribute('aria-label', (isFavorite ? '取消收藏：' : '收藏：') + item.title);
    node.title = isFavorite ? '取消收藏' : '收藏';
  }
  function updateFavoriteCount() {
    $('favorite-count').textContent = String(commands.filter((item) => favorites.has(item.id)).length);
  }
  function toggleFavorite(item) {
    const next = new Set(favorites);
    if (next.has(item.id)) next.delete(item.id); else next.add(item.id);
    if (!writeStorage('favorites', Array.from(next))) {
      announce('收藏更改未能保存，原有收藏仍保留。请检查本地存储后重试');
      return;
    }
    favorites.clear(); next.forEach((id) => favorites.add(id));
    const card = cards.get(item.id);
    if (card) updateFavoriteButton(card.querySelector('.favorite-button'), item);
    updateFavoriteCount();
    if (currentItem && currentItem.id === item.id) updateDetailFavorite();
    if (view === 'favorites') renderResults();
    announce(favorites.has(item.id) ? '已收藏「' + item.title + '」' : '已取消收藏');
  }
  function buildCard(item) {
    const card = element('article', 'command-card');
    card.dataset.commandId = item.id;
    const head = element('div', 'card-head');
    const titleGroup = element('div', 'title-group');
    titleGroup.appendChild(element('h3', 'card-title', item.title));
    const favorite = button('favorite-button', undefined, () => toggleFavorite(item));
    favorite.appendChild(starIcon()); updateFavoriteButton(favorite, item);
    head.append(titleGroup, favorite); card.appendChild(head);
    const preview = element('code', 'command-preview', item.commands.slice(0, 2).join('\n'));
    card.appendChild(preview);
    if (item.commands.length > 2) card.appendChild(element('p', 'command-more', '共 ' + item.commands.length + ' 条 · 可逐条复制'));
    const tags = element('div', 'tag-row'); tags.appendChild(buildTags(item)); card.appendChild(tags);
    const notice = keyNotice(item);
    if (notice) card.appendChild(element('p', 'card-note' + (item.risk === 'danger' ? ' danger' : ''), notice));
    const actions = element('div', 'card-actions');
    const details = button('secondary-button', '详情 / 编辑', () => openDetail(item, details));
    details.setAttribute('aria-label', '查看并编辑：' + item.title);
    const copy = button('primary-button', item.commands.length > 1 ? '选择复制' : getPlaceholders(item.commands[0]).length ? '填写参数' : '复制指令', () => {
      if (item.commands.length > 1) openDetail(item, copy);
      else requestCopy(item, item.commands[0], copy);
    });
    copy.setAttribute('aria-label', (item.commands.length > 1 ? '选择并复制：' : '复制：') + item.title);
    actions.append(copy, details); card.appendChild(actions);
    cards.set(item.id, card); return card;
  }
  function renderCategories() {
    const fragment = document.createDocumentFragment();
    [{ id: 'all', label: '全部分类' }, ...categories.filter((entry) => commands.some((item) => item.category === entry.id)).map((entry) => entry.id === 'coop' ? {id: entry.id, label: '联机探索'} : entry)].forEach((entry) => {
      const node = button('category-button' + (entry.id === category ? ' active' : ''), entry.label, () => {
        category = entry.id;
        $('category-list').querySelectorAll('button').forEach((item) => {
          const active = item.dataset.category === category;
          item.classList.toggle('active', active); item.setAttribute('aria-pressed', String(active));
        });
        renderResults();
      });
      node.dataset.category = entry.id;
      node.setAttribute('aria-pressed', String(entry.id === category));
      fragment.appendChild(node);
    });
    replaceContent($('category-list'), fragment);
  }
  function renderResults() {
    const featured = $('featured-tools72'); if (featured) featured.hidden = storyCatalog !== '7.3' || coreScope !== 'astaps-7.2' || view !== 'all';
    const generatorLink = $('all-command-generator');
    if (generatorLink) {
      generatorLink.href = '../index.html?openGenerator=1&commandProfile=' + encodeURIComponent(core);
      generatorLink.textContent = '玩家指令 →';
      generatorLink.setAttribute('aria-label', '查看 ' + (coreLabels[core] || '旧版语法 ' + core) + ' 玩家指令与参数');
      generatorLink.title = (coreLabels[core] || '旧版语法 ' + core) + ' 玩家指令与参数';
    }
    updateFavoriteCount();
    $('core-filter').value = coreScope;
    const query = normalize($('command-search').value);
    const terms = query.split(' ').filter(Boolean);
    const viewPool = view === 'favorites' ? commands.filter((item) => favorites.has(item.id)) : view === 'recent' ? recent.map((entry) => byId.get(entry.id)).filter(Boolean).slice(0, 30) : commands.filter(currentCommand);
    $('core-filter').closest('.core-controls').style.display = view === 'all' ? '' : 'none';
    const corePool = view === 'all' ? viewPool.filter((item) => item.cores.includes(coreScope)) : viewPool;
    const pool = corePool.filter((item) => (category === 'all' || item.category === category) && terms.every((term) => searchIndexes.get(item.id).includes(term)));
    const fragment = document.createDocumentFragment();
    pool.forEach((item) => fragment.appendChild(cards.get(item.id) || buildCard(item)));
    replaceContent($('command-list'), fragment);
    $('view-title').textContent = { all: '常用预设', favorites: '我的收藏', recent: '最近复制' }[view];
    const hasFilter = Boolean(query || category !== 'all');
    $('result-count').textContent = (hasFilter ? '筛选后 ' : '') + pool.length + ' 条';
    $('result-count').classList.remove('hidden');
    $('search-clear').classList.toggle('hidden', !$('command-search').value);
    $('empty-state').classList.toggle('hidden', pool.length > 0);
    $('reset-filters').classList.remove('hidden');
    $('reset-filters').dataset.action = 'reset';
    $('reset-filters').textContent = '清除筛选';
    if (commands.length === 0) {
      $('empty-title').textContent = '指令数据尚未载入';
      $('empty-description').textContent = '请返回后重新进入快捷指令。';
      $('reset-filters').classList.add('hidden');
    } else if (view !== 'all' && viewPool.length === 0) {
      $('empty-title').textContent = view === 'favorites' ? '还没有收藏' : '还没有复制记录';
      $('empty-description').textContent = view === 'favorites' ? '点击指令右上角的星星，把常用指令留在这里。' : '成功复制的预设会出现在这里，最多保留最近 30 条。';
      $('reset-filters').textContent = '浏览全部';
      $('reset-filters').dataset.action = 'browse';
    } else if (view !== 'all' && corePool.length === 0) {
      $('empty-title').textContent = '所选范围暂无' + (view === 'favorites' ? '收藏' : '复制记录');
      $('empty-description').textContent = '试试显示全部适用范围。';
      $('reset-filters').textContent = '显示全部';
      $('reset-filters').dataset.action = 'cores';
    } else {
      $('empty-title').textContent = '没有找到指令';
      $('empty-description').textContent = '试试其他关键词，或清除分类与搜索筛选。';
    }
  }
  function setView(nextView) {
    view = nextView;
    document.querySelectorAll('.nav-button').forEach((node) => {
      const active = node.dataset.view === view;
      node.classList.toggle('active', active);
      if (active) node.setAttribute('aria-current', 'page'); else node.removeAttribute('aria-current');
    });
    renderResults();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  function showDialog(dialog) {
    if (dialogIsOpen(dialog)) return;
    try {
      if (typeof dialog.showModal !== 'function') throw new Error('Dialog unavailable');
      dialog.showModal();
    } catch (_) { dialog.setAttribute('open', ''); dialog.setAttribute('role', 'dialog'); dialog.setAttribute('aria-modal', 'true'); dialog.classList.add('dialog-fallback'); }
    syncFallbackBackground();
  }
  function closeDialog(dialog) {
    if (typeof dialog.close === 'function') {
      try { dialog.close(); } catch (_) { /* Manual fallback below. */ }
    }
    dialog.removeAttribute('open'); dialog.removeAttribute('aria-modal'); dialog.classList.remove('dialog-fallback');
    syncFallbackBackground();
  }
  function activeDialog() {
    return dialogIsOpen($('risk-dialog')) ? $('risk-dialog') : dialogIsOpen($('detail-dialog')) ? $('detail-dialog') : null;
  }
  function syncFallbackBackground() {
    const dialog = activeDialog();
    const needsGuard = dialog && dialog.classList.contains('dialog-fallback');
    if (!needsGuard) {
      fallbackBackground.forEach((state, node) => {
        node.toggleAttribute('inert', state.inert);
        if (state.hidden === null) node.removeAttribute('aria-hidden'); else node.setAttribute('aria-hidden', state.hidden);
      });
      fallbackBackground.clear(); return;
    }
    Array.from(document.body.children).filter((node) => !/^(SCRIPT|STYLE|LINK)$/.test(node.tagName)).forEach((node) => {
      if (!fallbackBackground.has(node)) fallbackBackground.set(node, {inert: node.hasAttribute('inert'), hidden: node.getAttribute('aria-hidden')});
      node.toggleAttribute('inert', node !== dialog);
      if (node === dialog) node.removeAttribute('aria-hidden'); else node.setAttribute('aria-hidden', 'true');
    });
  }
  function openDetail(item, trigger) {
    currentItem = item;
    detailTrigger = trigger || document.activeElement;
    $('detail-title').textContent = item.title;
    $('detail-category').textContent = categoryNames.get(item.category) || '指令详情';
    replaceContent($('detail-tags'), buildTags(item));
    $('detail-description').textContent = item.description || '复制后，粘贴到游戏聊天框使用。';
    $('detail-note').textContent = item.note || '请按所选版本使用对应写法，能否生效取决于你所在游戏的支持情况。';
    $('detail-note').className = 'detail-note ' + item.risk;
    const notice = keyNotice(item);
    $('detail-key-note').textContent = notice;
    $('detail-key-note').className = 'detail-note ' + item.risk + (notice ? '' : ' hidden');
    $('source-details').removeAttribute('open');
    const commandList = document.createDocumentFragment();
    item.commands.forEach((command, index) => {
      const row = element('div', 'detail-command-item');
      row.appendChild(element('code', '', command));
      const copy = button('inline-copy', '复制', () => requestCopy(item, command, copy));
      copy.setAttribute('aria-label', '复制第 ' + (index + 1) + ' 条：' + command);
      row.appendChild(copy); commandList.appendChild(row);
    });
    replaceContent($('detail-commands'), commandList);
    $('detail-command-section').classList.toggle('hidden', item.commands.length < 2);
    $('command-editor').value = item.commands.join('\n');
    $('command-editor').rows = Math.min(8, Math.max(3, item.commands.length + 1));
    updateParameterWarning();
    $('copy-fallback').classList.add('hidden');
    updateDetailFavorite();
    showDialog($('detail-dialog'));
    $('detail-dialog').querySelector('.sheet-body').scrollTop = 0;
    $('detail-close').focus({ preventScroll: true });
  }
  function closeDetail() {
    closeDialog($('detail-dialog'));
    if (detailTrigger && detailTrigger.isConnected) detailTrigger.focus({ preventScroll: true });
    else $('command-search').focus({ preventScroll: true });
  }
  function updateDetailFavorite() {
    const active = currentItem && favorites.has(currentItem.id);
    $('detail-favorite').textContent = active ? '已收藏 ★' : '收藏 ☆';
    $('detail-favorite').setAttribute('aria-pressed', String(Boolean(active)));
  }
  function cancelRisk() {
    pendingRisk = null;
    closeDialog($('risk-dialog'));
    if (riskTrigger && riskTrigger.isConnected) riskTrigger.focus({ preventScroll: true });
  }
  function copyRiskNotice(item, text) {
    const notices = [];
    // An edited harmless preset can become a destructive command. Inspect the
    // final copy text too, without trying to validate unknown server syntax.
    text.split(/\r?\n/).forEach((line) => {
      const command = line.trim().toLowerCase();
      if (/^\/?clear(?:\s|$)/.test(command)) notices.push('包含背包清理命令：执行后可能删除符合筛选条件的物品，不能一键撤销。');
      if (/^\/?unlockall(?:\s|$)/.test(command)) notices.push('包含批量解锁命令：部分版本会强制完成主线，可能跳过你想体验的剧情。');
      if (/^\/?resetconst(?:\s|$)/.test(command)) notices.push('包含命座重置命令：会修改角色存档，重新登录不会自动恢复原来的命座。');
      if (/^\/?quest\s+(finish|remove|delete)(?:\s|$)/.test(command)) notices.push('包含任务进度修改命令：可能跳过剧情、移除任务或影响后续流程。');
      if (/^\/?quest\s+forcefinish(?:\s|$)/.test(command)) notices.push('包含强制完成任务命令：可能批量跳过剧情并影响后续流程。');
      if (/^\/?statue\s+(lock|level|reset)(?:\s|$)/.test(command)) notices.push('包含神像状态修改：可能改变解锁、供奉与奖励进度，设级时会清零供奉结晶计数。');
      if (/^\/?achievement\s+grantall(?:\s|$)/.test(command)) notices.push('包含全成就命令：会批量改变成就进度。');
      if (/^\/?give\s+all(?:\s|$)/.test(command)) notices.push('包含全物品发放命令：大量物品可能造成背包拥挤或游戏卡顿。');
      if (/^\/?max(?:\s|$)/.test(command)) notices.push('包含一键养成命令：可能同时改变角色等级、命座、天赋和装备武器等存档。');
    });
    if (item.risk === 'danger') notices.unshift([item.description, item.note].filter(Boolean).join('\n\n') || '执行此指令可能清空数据或改变角色进度，请核对目标和参数。');
    return Array.from(new Set(notices)).join('\n\n');
  }
  function requestCopy(item, text, trigger) {
    if (!text.trim()) { announce('待复制文本为空，请先输入指令'); return; }
    const placeholders = getPlaceholders(text);
    if (placeholders.length) {
      if (!dialogIsOpen($('detail-dialog')) || !currentItem || currentItem.id !== item.id) openDetail(item, trigger);
      $('command-editor').value = text;
      updateParameterWarning();
      const firstIndex = text.indexOf(placeholders[0]);
      $('command-editor').focus({ preventScroll: true });
      $('command-editor').setSelectionRange(firstIndex, firstIndex + placeholders[0].length);
      $('command-editor').scrollIntoView({ block: 'center' });
      announce('请先填写实际参数，带有占位符的指令不能直接复制');
      return;
    }
    const riskKey = item.id + '\n' + text;
    const riskNotice = copyRiskNotice(item, text);
    if (riskNotice && !confirmedDanger.has(riskKey)) {
      pendingRisk = { item, text, trigger, riskKey };
      riskTrigger = trigger || document.activeElement;
      $('risk-title').textContent = '确认复制「' + item.title + '」';
      $('risk-description').textContent = riskNotice;
      showDialog($('risk-dialog')); $('risk-cancel').focus({ preventScroll: true });
      return;
    }
    performCopy(item, text, trigger);
  }
  async function performCopy(item, text, trigger) {
    let copied = false;
    if (trigger) trigger.disabled = true;
    try {
      try { copied = window.AndroidBridge?.copyText?.(text) === true; } catch (_) {}
      if (!copied && !(Number(window.AndroidBridge?.commandWindowMillis?.())>0)) return;
    } finally { if (trigger) trigger.disabled = false; }
    if (copied) {
      let visibleRecentCount = 0;
      const nextRecent = [{ id: item.id, at: Date.now() }, ...recent.filter((entry) => entry.id !== item.id)]
        .filter((entry) => !byId.has(entry.id) || ++visibleRecentCount <= 30);
      const savedRecent = writeStorage('recent', nextRecent);
      if (savedRecent) recent = nextRecent;
      $('copy-fallback').classList.add('hidden');
      if (view === 'recent') renderResults();
      const lines = text.split(/\r?\n/).filter((line) => line.trim()).length;
      const message = lines > 1 ? '已复制 ' + lines + ' 条，以换行分隔；必要时请逐条执行' : '已复制，粘贴到游戏内执行';
      announce(message + (savedRecent ? '' : '；本次复制记录未能保存'));
    } else {
      if (!dialogIsOpen($('detail-dialog')) || !currentItem || currentItem.id !== item.id) openDetail(item, trigger);
      $('command-editor').value = text;
      updateParameterWarning();
      $('copy-fallback').classList.remove('hidden');
      $('command-editor').focus({ preventScroll: true });
      $('command-editor').select();
      $('command-editor').scrollIntoView({ block: 'center' });
      announce('未能自动复制，请长按选中的文本复制');
    }
  }
  function trapFallbackFocus(event) {
    const dialog = activeDialog();
    if (!dialog || !dialog.classList.contains('dialog-fallback')) return;
    if (event.key === 'Escape') { event.preventDefault(); if (dialog.id === 'risk-dialog') cancelRisk(); else closeDetail(); return; }
    if (event.key !== 'Tab') return;
    const focusable = Array.from(dialog.querySelectorAll('button:not(:disabled),a[href],textarea,input,summary,[tabindex="0"]')).filter((node) => node.offsetParent !== null);
    if (!focusable.length) return;
    const first = focusable[0], last = focusable[focusable.length - 1];
    if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
  }

  $('core-filter').value = coreScope;
  $('total-count').textContent = String(commands.filter(currentCommand).length);
  updateFavoriteCount();
  $('storage-note').classList.toggle('hidden', storageAvailable);
  $('command-search').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(renderResults, 65); });
  $('search-clear').addEventListener('click', () => { $('command-search').value = ''; renderResults(); $('command-search').focus(); });
  $('reset-filters').addEventListener('click', () => {
    const action = $('reset-filters').dataset.action;
    $('command-search').value = ''; category = 'all';
    if (action === 'cores') coreScope = core;
    renderCategories();
    if (action === 'browse') setView('all'); else renderResults();
  });
  $('core-filter').addEventListener('change', () => {
    const nextScope = $('core-filter').value;
    if (!currentProfiles.has(nextScope) || !coreState || coreState.set(nextScope) === false) {
      $('core-filter').value = coreScope;
      announce('指令写法选择未能保存，请检查本地存储后重试');
      return;
    }
    coreScope = nextScope;
    core = coreProfile(coreState.get());
    renderResults();
  });
  if (coreState && typeof coreState.subscribe === 'function') coreState.subscribe((profile) => {
    core = coreProfile(profile || coreState.get()); coreScope = core; renderResults();
  });
  document.querySelectorAll('.nav-button').forEach((node) => node.addEventListener('click', () => setView(node.dataset.view)));
  $('detail-close').addEventListener('click', closeDetail);
  $('detail-dialog').addEventListener('cancel', (event) => { event.preventDefault(); closeDetail(); });
  $('detail-dialog').addEventListener('click', (event) => { if (event.target === $('detail-dialog')) { const r = $('detail-dialog').getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) closeDetail(); } });
  $('detail-favorite').addEventListener('click', () => { if (currentItem) toggleFavorite(currentItem); });
  $('restore-command').addEventListener('click', () => { if (currentItem) { $('command-editor').value = currentItem.commands.join('\n'); updateParameterWarning(); $('copy-fallback').classList.add('hidden'); announce('已恢复这条预设的原始指令'); } });
  $('command-editor').addEventListener('input', updateParameterWarning);
  $('copy-editor').addEventListener('click', () => { if (currentItem) requestCopy(currentItem, $('command-editor').value, $('copy-editor')); });
  $('select-copy-text').addEventListener('click', () => { $('command-editor').focus(); $('command-editor').select(); });
  $('risk-cancel').addEventListener('click', cancelRisk);
  $('risk-dialog').addEventListener('cancel', (event) => { event.preventDefault(); cancelRisk(); });
  $('risk-confirm').addEventListener('click', () => {
    const action = pendingRisk;
    if (!action) return;
    pendingRisk = null;
    confirmedDanger.add(action.riskKey);
    closeDialog($('risk-dialog'));
    if (action.trigger && action.trigger.isConnected) action.trigger.focus({ preventScroll: true });
    performCopy(action.item, action.text, action.trigger);
  });
  document.addEventListener('keydown', trapFallbackFocus);
  document.addEventListener('focusin', (event) => {
    const dialog = activeDialog();
    if (dialog && dialog.classList.contains('dialog-fallback') && !dialog.contains(event.target)) {
      (dialog.id === 'risk-dialog' ? $('risk-cancel') : $('detail-close')).focus({preventScroll: true});
    }
  });
  document.addEventListener('click', (event) => {
    const dialog = activeDialog();
    if (dialog && dialog.classList.contains('dialog-fallback') && !dialog.contains(event.target)) {
      event.preventDefault(); event.stopImmediatePropagation();
    }
  }, true);
  window.addEventListener('storage', (event) => {
    if (event.key !== null && event.key !== storagePrefix + 'favorites' && event.key !== storagePrefix + 'recent') return;
    const nextFavorites = readStorage('favorites', null), nextRecent = readStorage('recent', null);
    if (Array.isArray(nextFavorites) || event.key === null || event.newValue === null && event.key === storagePrefix + 'favorites') {
      favorites.clear(); (Array.isArray(nextFavorites) ? nextFavorites : []).filter((id) => typeof id === 'string').forEach((id) => favorites.add(id));
      cards.forEach((card, id) => updateFavoriteButton(card.querySelector('.favorite-button'), byId.get(id)));
      if (currentItem) updateDetailFavorite();
    }
    if (Array.isArray(nextRecent) || event.key === null || event.newValue === null && event.key === storagePrefix + 'recent') recent = validRecent(nextRecent);
    renderResults();
  });
  function returnToHelper() {
    // Back preserves the generator's browser history when entered from the app.
    // A direct open still has a safe local destination.
    let fromHelper = false;
    try {
      const referrer = new URL(document.referrer);
      fromHelper = referrer.origin === location.origin && !/\/quick\//.test(referrer.pathname);
    } catch (_) { /* A directly opened page has no referrer. */ }
    if (fromHelper && history.length > 1) history.back();
    else location.replace('../index.html');
  }
  $('back-to-helper').addEventListener('click', (event) => { event.preventDefault(); returnToHelper(); });
  window.__nativeBack = function () {
    if (dialogIsOpen($('risk-dialog'))) { cancelRisk(); return true; }
    if (dialogIsOpen($('detail-dialog'))) { closeDetail(); return true; }
    returnToHelper();
    return true;
  };
  renderCategories();
  renderResults();
})();
