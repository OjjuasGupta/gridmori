(() => {
  const picker = document.querySelector('#language');
  if (!picker) return;

  const texts = new WeakMap();
  const attributes = new WeakMap();
  const cache = new Map([['en', {}]]);
  const ignored = 'script,style,textarea,code,svg,#language option';
  const names = ['aria-label', 'title', 'placeholder', 'alt'];
  const supported = ['en', 'zh-Hans', 'zh-Hant', 'th'];
  let dictionary = {};
  let language = 'en';
  let revision = 0;

  function translate(value) {
    const key = value.trim();
    if (!key || language === 'en') return value;
    if (Object.hasOwn(dictionary, key)) return value.replace(key, () => dictionary[key]);
    if (/^\d+:\d+ · /.test(key)) return value.replace(/Simple|Balanced|Detailed/, word => dictionary[word] || word);
    if (/^\d+ \/ \d+ colours · /.test(key)) return value.replace('colours', dictionary.colours || 'colours').replace('% of cells', dictionary['% of cells'] || '% of cells');
    const warning = 'Try fewer colours if the guide feels slow to paint.';
    if (key.endsWith(warning) && key !== warning) return translate(key.slice(0, -warning.length)) + translate(warning);
    return value;
  }
  window.gridMoriTranslate = translate;

  function updateText(node) {
    if (!node.parentElement || node.parentElement.closest(ignored)) return;
    const current = node.nodeValue;
    const old = texts.get(node);
    const original = old && old.display === current ? old.original : current;
    const display = translate(original);
    texts.set(node, {original, display});
    if (display !== current) node.nodeValue = display;
  }

  function updateElement(element) {
    if (element.matches('option') && !element.hasAttribute('value')) element.value = element.textContent;
    const originals = attributes.get(element) || {};
    for (const name of names) {
      if (!element.hasAttribute(name)) continue;
      originals[name] ??= element.getAttribute(name);
      element.setAttribute(name, translate(originals[name]));
    }
    attributes.set(element, originals);
  }

  function render(root) {
    if (!root) return;
    if (root.nodeType === Node.TEXT_NODE) return updateText(root);
    if (root.nodeType !== Node.ELEMENT_NODE || root.closest(ignored)) return;
    updateElement(root);
    for (const el of root.querySelectorAll('option,[aria-label],[title],[placeholder],[alt]')) updateElement(el);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) updateText(walker.currentNode);
  }

  const observer = new MutationObserver(records => {
    for (const record of records) {
      if (record.type === 'characterData') updateText(record.target);
      else for (const node of record.addedNodes) render(node);
    }
  });

  async function loadDictionary(next) {
    if (cache.has(next)) return cache.get(next);
    const baseResponse = await fetch('/i18n/' + next + '.json?v=studio3');
    if (!baseResponse.ok) throw new Error('Dictionary unavailable');
    const base = await baseResponse.json();
    let supplement = {};
    try {
      const extraResponse = await fetch('/i18n/' + next + '-grid.json?v=grid1');
      if (extraResponse.ok) supplement = await extraResponse.json();
    } catch {}
    const merged = Object.assign({}, base, supplement);
    cache.set(next, merged);
    return merged;
  }

  async function select(next) {
    const id = ++revision;
    if (!supported.includes(next) || ![...picker.options].some(option => option.value === next)) next = 'en';
    try {
      if (next !== 'en') await loadDictionary(next);
    } catch {
      if (id === revision) picker.value = language;
      return;
    }
    if (id !== revision) return;
    observer.disconnect();
    dictionary = cache.get(next) || {};
    language = next;
    picker.value = next;
    document.documentElement.lang = next;
    render(document.body);
    render(document.querySelector('title'));
    observer.observe(document.body, {subtree:true, childList:true, characterData:true});
    try { localStorage.setItem('gm.language', next); } catch {}
  }

  picker.addEventListener('change', () => select(picker.value));
  let initial = 'en';
  try {
    const saved = localStorage.getItem('gm.language');
    if (saved) initial = saved;
    else {
      const browser = navigator.language || '';
      if (/^zh-(TW|HK|MO)/i.test(browser)) initial = 'zh-Hant';
      else if (/^zh/i.test(browser)) initial = 'zh-Hans';
      else if (/^th/i.test(browser)) initial = 'th';
    }
  } catch {}
  select(initial);
})();
