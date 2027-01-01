// One persisted syntax choice for the generator, settings and quick commands.
// This small script is shared by both documents and never changes saved commands.
(function (root) {
  'use strict';
  const profiles = new Set(['astaps-7.2', 'story-7.2']);
  const retiredProfiles = new Set(['lunagc-7.1', 'astaps-7.1', 'story-7.1']);
  const legacyProfiles = new Set(['1.6.1', '1.4.2', '1.2.1', 'GM', ...retiredProfiles]);
  const fallback = 'astaps-7.2';
  const listeners = new Set();
  function config() {
    try {
      const value = JSON.parse(root.localStorage.getItem('config') || '{}');
      return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
    } catch (_) { return {}; }
  }
  function migrateConfig(value) {
    if (!legacyProfiles.has(value.commandVersion)) return value;
    // Persist the old interpretation before any page switches the active choice.
    // A single write keeps the two values atomic even when storage is full.
    return {...value, legacyCommandVersion: legacyProfiles.has(value.legacyCommandVersion)
      ? value.legacyCommandVersion : value.commandVersion,
      ...(retiredProfiles.has(value.commandVersion) ? {previousCommandVersion: value.commandVersion} : {}),
      commandVersion: value.commandVersion === 'story-7.1' ? 'story-7.2' : fallback};
  }
  function currentConfig() {
    const stored = config(), next = migrateConfig(stored);
    if (next !== stored) {
      try { root.localStorage.setItem('config', JSON.stringify(next)); }
      catch (_) { /* Retry next time; the old source profile remains on disk. */ }
    }
    return next;
  }
  function get() { const value = currentConfig().commandVersion; return profiles.has(value) ? value : (value == null ? 'story-7.2' : fallback); }
  function legacyProfile() {
    const value = currentConfig().legacyCommandVersion;
    if (legacyProfiles.has(value)) return value;
    const previous = currentConfig().previousCommandVersion;
    return retiredProfiles.has(previous) ? previous : null;
  }
  let observed = get(), queued = false;
  function refresh() {
    if (queued) return;
    queued = true;
    Promise.resolve().then(() => {
      queued = false;
      const profile = get();
      if (profile === observed) return;
      observed = profile;
      root.dispatchEvent(new root.CustomEvent('command-core-change', {detail: {profile}}));
      for (const listener of [...listeners]) {
        try { listener(profile); }
        catch (error) { root.console?.error('指令写法界面更新失败', error); }
      }
    });
  }
  function set(profile) {
    // Old deep links remain usable, but cannot restore a retired daily profile.
    if (retiredProfiles.has(profile)) profile = profile === 'story-7.1' ? 'story-7.2' : fallback;
    if (!profiles.has(profile)) return false;
    try {
      const next = migrateConfig(config());
      next.commandVersion = profile;
      root.localStorage.setItem('config', JSON.stringify(next));
    } catch (_) { return false; }
    refresh();
    return true;
  }
  function subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    listeners.add(listener);
    return () => listeners.delete(listener);
  }
  root.addEventListener('storage', event => { if (event.key === 'config' || event.key === null) refresh(); });
  root.addEventListener('pageshow', refresh);
  root.document?.addEventListener('visibilitychange', () => { if (!root.document.hidden) refresh(); });
  root.CommandCoreState = Object.freeze({get, set, subscribe, refresh, legacyProfile});
})(window);
