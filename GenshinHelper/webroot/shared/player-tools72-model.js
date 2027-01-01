(function (root) {
  'use strict';
  const types = Object.freeze({ all: '全部类型', sword: '单手剑', claymore: '双手剑', polearm: '长柄武器', catalyst: '法器', bow: '弓' });
  function integer(value, min, max, label) {
    if (!/^\d+$/.test(String(value))) throw new Error(label + '必须是整数');
    const n = Number(value); if (!Number.isSafeInteger(n) || n < min || n > max) throw new Error(label + '须为 ' + min + '～' + max); return n;
  }
  function token(value) { if (!/^[A-Za-z0-9]{8,20}$/.test(String(value))) throw new Error('批次编号无效'); return String(value); }
  function rank(value) { return '/prop player_level ' + integer(value, 1, 60, '冒险等级'); }
  function map(mode, areas) {
    if (mode === 'list') return '/waypoints list';
    if (mode === 'scene') return '/waypoints';
    if (mode === 'all') return '/unlock map';
    if (mode !== 'areas') throw new Error('请选择地图范围');
    const text = String(areas || '').trim();
    if (!/^\d+(?:\s+\d+)*$/.test(text)) throw new Error('请填写游戏区域列表里的编号，以空格分隔');
    const ids = [...new Set(text.split(/\s+/).map(n => integer(n, 1, 2147483647, '区域编号')))];
    if (ids.length > 12) throw new Error('每次最多选择12个区域');
    const command = '/waypoints ' + ids.join(' '); if (command.length > 80) throw new Error('这条区域指令较长，请分成两次'); return command;
  }
  function weaponOptions(input) {
    const value = { level: integer(input.level, 1, 90, '武器等级'), refinement: integer(input.refinement, 1, 5, '精炼等阶'), stars: integer(input.stars, 0, 5, '星级'), type: String(input.type) };
    if (!Object.prototype.hasOwnProperty.call(types, value.type)) throw new Error('武器类型无效'); return value;
  }
  function weaponPlans(input, makeToken) {
    const options = weaponOptions(input), ids = [...new Set((input.ids || []).map(n => integer(n, 11100, 15999, '武器ID')))].sort((a,b) => a-b);
    if (ids.length > 300) throw new Error('一次最多选择300种武器');
    const plans = [], tail = ' -l=' + options.level + ' -r=' + options.refinement;
    function push(group, nonce) {
      const batch = token(nonce);
      const filter = group ? ' --ids=' + group.join(',') : (options.stars ? ' -s=' + options.stars : '') + (options.type !== 'all' ? ' -t=' + options.type : '');
      const preview = '/give weapons' + filter + tail + ' -b=' + batch;
      if (preview.length > 80) throw new Error('指令超过80字符，请减少本组武器');
      plans.push({ token: batch, ids: group || [], preview, confirm: '/give weapons confirm ' + batch, status: '/give weapons status ' + batch });
    }
    if (!ids.length) push(null, makeToken());
    else {
      let group = [], nonce = token(makeToken());
      for (const id of ids) {
        const next = [...group, id], text = '/give weapons --ids=' + next.join(',') + tail + ' -b=' + nonce;
        if (text.length > 80 && group.length) { push(group, nonce); nonce = token(makeToken()); group = [id]; } else group = next;
      }
      if (group.length) push(group, nonce);
    }
    return { options, plans };
  }
  function weaponKind(id) { return ({11:'sword',12:'claymore',13:'polearm',14:'catalyst',15:'bow'})[Math.floor(Number(id)/1000)] || ''; }
  function filterWeapons(data, input, search) {
    const options=weaponOptions(input), needle=String(search || '').trim().toLowerCase();
    return data.filter(item => Number(item.id)>=11100 && Number(item.id)<16000 &&
      (!options.stars || Math.floor(Number(item.id)/100)%10===options.stars) &&
      (options.type==='all' || weaponKind(item.id)===options.type) &&
      (!needle || (String(item.name)+' '+item.id).toLowerCase().includes(needle))).sort((a,b)=>Number(a.id)-Number(b.id));
  }
  root.PlayerTools72 = Object.freeze({ types, integer, rank, map, weaponOptions, weaponPlans, filterWeapons, weaponKind });
})(typeof window === 'undefined' ? globalThis : window);
