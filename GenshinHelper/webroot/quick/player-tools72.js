(function () {
  'use strict';
  function mount(root, settings = {}) {
  const $ = id => root.querySelector('#' + id), M = window.PlayerTools72, storageKey = 'genshin.playerTools72.v1';
  let disposed = false;
  const selected = new Set(); let catalog = [], activePlan = null, copied = false, confirmAction = null, confirmReturn = null, draftInvalid = false;
  function status(text, error) { $('tools-status').textContent = text; $('tools-status').classList.toggle('error', Boolean(error)); }
  function element(tag, text, className) { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (className) e.className = className; return e; }
  function empty(e) { while (e.firstChild) e.removeChild(e.firstChild); }
  function options() { return { stars: $('weapon-stars').value, type: $('weapon-type').value, level: $('weapon-level').value, refinement: $('weapon-refinement').value }; }
  function nonce() { if (!window.crypto || typeof window.crypto.getRandomValues !== 'function') throw new Error('当前页面不能生成可靠批次编号，请重新打开应用'); const bytes = new Uint8Array(8); window.crypto.getRandomValues(bytes); return Array.from(bytes, n => n.toString(16).padStart(2, '0')).join(''); }
  function save() {
    if (draftInvalid) return false;
    try { localStorage.setItem(storageKey, JSON.stringify({ schema: 1, filters: options(), selected: [...selected], activePlan, copied })); return true; }
    catch (_) { status('本次批次无法保存到本机，暂不复制批量指令。请恢复存储空间后再试；不要换编号重复确认。', true); return false; }
  }
  function restore() {
    try {
      const raw = localStorage.getItem(storageKey); if (!raw) return; const state = JSON.parse(raw);
      if (state.schema !== 1) throw new Error('draft'); const filters = M.weaponOptions(state.filters);
      $('weapon-stars').value = String(filters.stars); $('weapon-type').value = filters.type; $('weapon-level').value = String(filters.level); $('weapon-refinement').value = String(filters.refinement);
      for (const id of state.selected || []) selected.add(M.integer(id, 11100, 15999, '武器ID'));
      if (state.activePlan) {
        const tokens = state.activePlan.plans.map(p => p.token); let at = 0;
        const rebuilt = M.weaponPlans({ ...state.activePlan.options, ids: state.activePlan.selected }, () => tokens[at++]);
        if (at !== tokens.length || JSON.stringify(rebuilt.plans) !== JSON.stringify(state.activePlan.plans)) throw new Error('draft');
        activePlan = { ...rebuilt, selected: state.activePlan.selected || [] }; copied = Boolean(state.copied);
      }
    } catch (_) { draftInvalid = true; activePlan = null; status('旧批次草稿未能完整读取，原数据仍保留。请先在游戏核对旧批次结果，再新建。', true); }
  }
  function ask(message, command, action, title, label) {
    confirmReturn = document.activeElement;
    $('confirm-title').textContent = title || '复制前确认'; $('confirm-message').textContent = message; $('confirm-text').textContent = command || '';
    $('confirm-copy').textContent = label || '确认复制'; confirmAction = action;
    if (typeof $('tools-confirm').showModal === 'function') $('tools-confirm').showModal(); else { $('tools-confirm').setAttribute('open', ''); }
  }
  function closeConfirm() { if (typeof $('tools-confirm').close === 'function') $('tools-confirm').close(); else $('tools-confirm').removeAttribute('open'); if (confirmReturn && confirmReturn.focus) confirmReturn.focus(); }
  const closeModal = function () { if (!$('tools-confirm').hasAttribute('open')) return false; confirmAction = null; closeConfirm(); return true; };
  async function copy(text, label) {
    if (text.length > 80 || /[\r\n]/.test(text)) { status('指令长度或格式不适合游戏输入，请重新生成', true); return; }
    if (text.startsWith('/give weapons') && !save()) return;
    let ok = false;
    if (window.AndroidBridge && typeof window.AndroidBridge.copyText === 'function') { try { ok = await window.AndroidBridge.copyText(text) === true; } catch (_) {} }
    if (!ok && !(Number(window.AndroidBridge?.commandWindowMillis?.())>0)) return;
    if (!ok) {
      const field = $('manual-text'); $('manual-copy').hidden = false; field.value = text; field.focus(); field.select();
    }
    if (ok) { $('manual-copy').hidden = true; status('已复制' + label + '，请粘贴到7.2游戏中的指令助手私聊。这里只复制，没有执行。'); }
    else status('请长按下方文本手动复制。当前没有发送或执行任何操作。', true);
    copied = true; save();
  }
  function tab(value) {
    const name = ['weapons', 'rank', 'map'].includes(value) ? value : 'weapons';
    root.querySelectorAll('[data-panel]').forEach(e => { e.hidden = e.dataset.panel !== name; });
    root.querySelectorAll('[data-tab]').forEach(e => { e.setAttribute('aria-pressed', String(e.dataset.tab === name)); });
    if (!settings.inline) history.replaceState(null, '', '#' + name);
  }
  function renderWeapons() {
    let items;
    try { items = M.filterWeapons(catalog, options(), $('weapon-search').value); } catch (error) { status(error.message, true); return; }
    $('selected-count').textContent = selected.size ? '已选 ' + selected.size + ' 种' : '未选择';
    $('weapon-match').textContent = items.length + ' 项资料' + (items.length > 100 ? ' · 请搜索缩小范围' : ''); empty($('weapon-options'));
    for (const item of items.slice(0, 100)) {
      const label = element('label'), input = element('input'); input.type = 'checkbox'; input.value = String(item.id); input.checked = selected.has(Number(item.id));
      const text = element('span', item.name); text.appendChild(element('small', item.id + ' · ' + (M.types[M.weaponKind(item.id)] || '') + ' · ' + Math.floor(item.id / 100) % 10 + '星'));
      input.addEventListener('change', () => { if (input.checked) selected.add(Number(item.id)); else selected.delete(Number(item.id)); renderWeapons(); save(); });
      label.append(input, text); $('weapon-options').appendChild(label);
    }
    $('weapon-scope').textContent = selected.size ? '将按自选的 ' + selected.size + ' 种生成；星级和类型筛选不会替换自选清单。超过一组时，请按顺序完成预览与确认。' : '按上方星级和类型筛选。资料中的数量不代表待发数量，已有武器与实际支持范围以游戏预览为准。';
  }
  function renderPlans() {
    empty($('weapon-plans')); if (!activePlan) return;
    const opts = activePlan.options;
    for (const [index, plan] of activePlan.plans.entries()) {
      const card = element('section', undefined, 'weapon-plan'); card.appendChild(element('h3', '批次 ' + (index + 1) + '/' + activePlan.plans.length + ' · ' + plan.token));
      card.appendChild(element('p', '等级 ' + opts.level + ' · 精炼' + opts.refinement + ' · 每种一把 · 默认补缺', 'field-hint'));
      card.appendChild(element('pre', plan.preview, 'tools-command'));
      for (const [caption, command, explanation] of [
        ['① 复制预览指令', plan.preview, '预览指令'],
        ['② 核对后复制确认', plan.confirm, '确认指令'],
        ['查询本批次结果', plan.status, '查询指令']
      ]) {
        const button = element('button', caption, caption.startsWith('①') ? 'primary-button' : 'secondary-button'); button.type = 'button';
        button.addEventListener('click', () => {
          if (caption.startsWith('②')) ask('请先在游戏查看这个编号的真实匹配、已有数量、待补数量及等级精炼。确认指令会让游戏开始处理本人的批次；没有预览或预览过期时不会发放。', command, () => copy(command, explanation));
          else copy(command, explanation);
        }); card.appendChild(button);
      }
      card.appendChild(element('p', '同一批次重复复制使用原编号。出现待核对时先查询；不要为重试盲目新建批次。', 'field-hint')); $('weapon-plans').appendChild(card);
    }
    $('make-weapons').textContent = '新建另一次批次';
  }
  function makePlan() {
    const previous = activePlan;
    try {
      if (draftInvalid) { localStorage.setItem(storageKey + '.recovery.' + Date.now(), localStorage.getItem(storageKey)); draftInvalid = false; }
      activePlan = { ...M.weaponPlans({ ...options(), ids: [...selected] }, nonce), selected: [...selected] }; copied = false;
      if (!save()) { activePlan = previous; return; }
      renderPlans(); status('本批次已生成。先复制预览，回到游戏核对，再复制确认。没有自动发放。');
    }
    catch (error) { status(error.message, true); }
  }
  function renderRank() { try { $('rank-preview').textContent = M.rank($('rank-value').value); $('copy-rank').disabled = false; } catch (error) { $('rank-preview').textContent = error.message; $('copy-rank').disabled = true; } }
  function renderMap() {
    const mode = $('map-mode').value; $('map-areas-box').hidden = mode !== 'areas';
    $('map-scope').textContent = mode === 'all' ? '这会处理全部已收录场景的地图点位，范围大于普通锚点。仍保留任务保护，不补完剧情，也不更改场景标签。' : mode === 'areas' ? '只处理当前场景中指定区域的普通锚点。区域编号以游戏的区域列表为准。' : '只处理当前场景的普通锚点。受任务保护的点位会保留，不会补完剧情。';
    try { $('map-preview').textContent = M.map(mode, $('map-areas').value); $('copy-map').disabled = false; } catch (error) { $('map-preview').textContent = error.message; $('copy-map').disabled = true; }
  }
  root.querySelectorAll('[data-tab]').forEach(e => e.addEventListener('click', () => tab(e.dataset.tab)));
  $('confirm-cancel').addEventListener('click', () => { confirmAction = null; closeConfirm(); });
  $('confirm-copy').addEventListener('click', () => { const action = confirmAction; confirmAction = null; closeConfirm(); if (action) action(); });
  $('make-weapons').addEventListener('click', () => { if (activePlan || draftInvalid) ask('旧批次若已在游戏确认，会继续处理。请先查询原编号的结果，确实需要另一次操作再新建。', '', makePlan, '新建另一次批次', '确认新建'); else makePlan(); });
  for (const id of ['weapon-stars', 'weapon-type', 'weapon-level', 'weapon-refinement']) $(id).addEventListener('change', () => { renderWeapons(); const saved = save(); if (activePlan && saved) status('参数已修改，已有批次仍保留原参数和编号。需要不同内容时点击“新建另一次批次”。'); });
  $('weapon-search').addEventListener('input', renderWeapons); $('clear-selection').addEventListener('click', () => { selected.clear(); renderWeapons(); save(); });
  root.querySelectorAll('[data-rank]').forEach(e => e.addEventListener('click', () => { $('rank-value').value = e.dataset.rank; renderRank(); }));
  $('rank-value').addEventListener('input', renderRank);
  $('copy-rank').addEventListener('click', () => { try { const command = M.rank($('rank-value').value); ask('将冒险等级设置为 ' + $('rank-value').value + '。这会联动世界等级及部分任务条件，可能改变进度。', command, () => copy(command, '冒险等级指令')); } catch (error) { status(error.message, true); } });
  $('map-mode').addEventListener('change', renderMap); $('map-areas').addEventListener('input', renderMap);
  $('copy-map-list').addEventListener('click', () => copy(M.map('list'), '区域查询指令'));
  $('copy-map').addEventListener('click', () => { try { const command = M.map($('map-mode').value, $('map-areas').value); ask($('map-scope').textContent, command, () => copy(command, '地图解锁指令')); } catch (error) { status(error.message, true); } });
  restore(); tab(settings.panel || location.hash.slice(1)); renderRank(); renderMap(); renderPlans();
  fetch('/data/zh-CN/7.2/weaponList.json').then(response => { if (!response.ok) throw new Error('读取失败'); return response.json(); }).then(data => { if (disposed) return; catalog = data; renderWeapons(); }).catch(() => { if (disposed) return; $('weapon-match').textContent = '武器资料暂未读取，仍可按星级/类型生成；实际以游戏预览为准。'; });
  return { closeModal, destroy() { disposed = true; confirmAction = null; closeConfirm(); } };
  }
  window.PlayerTools72Controller = Object.freeze({ mount });
  if (document.querySelector('.tools-shell')) {
    const controller = mount(document);
    window.__nativeBack = controller.closeModal;
  }
})();
