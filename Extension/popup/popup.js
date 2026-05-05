// popup/popup.js – Popup UI logic

// ── DOM refs ─────────────────────────────────────────────────────────────────

const el = {
  notConfigured:      document.getElementById('notConfigured'),
  goToSettings:       document.getElementById('goToSettings'),
  settingsBtn:        document.getElementById('settingsBtn'),
  summarizeBtn:       document.getElementById('summarizeBtn'),
  highlightControls:  document.getElementById('highlightControls'),
  highlightCount:     document.getElementById('highlightCount'),
  clearHighlightsBtn: document.getElementById('clearHighlightsBtn'),
  results:            document.getElementById('results'),
  summaryResult:      document.getElementById('summaryResult'),
  summaryText:        document.getElementById('summaryText'),
  summaryTone:        document.getElementById('summaryTone'),
  summaryRefCount:    document.getElementById('summaryRefCount'),
  keyPointsList:      document.getElementById('keyPointsList'),
  errorResult:        document.getElementById('errorResult'),
  errorText:          document.getElementById('errorText'),
};

// ── Cache ────────────────────────────────────────────────────────────────────

const CACHE_KEY = 'cachedSummary';
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

async function getCurrentUrl() {
  const tabs = await browser.tabs.query({ active: true, currentWindow: true });
  return tabs[0]?.url || '';
}

async function getCachedSummary() {
  const cached = await browser.storage.local.get(CACHE_KEY);
  const data = cached[CACHE_KEY];
  if (!data) return null;
  if (Date.now() - data.timestamp > CACHE_TTL_MS) {
    await browser.storage.local.remove(CACHE_KEY);
    return null;
  }
  const currentUrl = await getCurrentUrl();
  if (data.url !== currentUrl) {
    await browser.storage.local.remove(CACHE_KEY);
    return null;
  }
  return data.result;
}

async function setCachedSummary(result) {
  const url = await getCurrentUrl();
  await browser.storage.local.set({
    [CACHE_KEY]: { result, url, timestamp: Date.now() },
  });
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function show(el) { el.classList.remove('hidden'); }
function hide(el) { el.classList.add('hidden'); }
function clearEl(el) { el.innerHTML = ''; }

function hideAllResults() {
  hide(el.summaryResult);
  hide(el.errorResult);
  hide(el.summaryRefCount);
  el.results.classList.remove('expanded');
}

function showResults() {
  el.results.classList.add('expanded');
}

// ── Rainbow glow ─────────────────────────────────────────────────────────────

function startLoading() {
  hideAllResults();
  el.summarizeBtn.classList.add('loading');
}

function stopLoading() {
  el.summarizeBtn.classList.remove('loading');
}

function showError(msg) {
  stopLoading();
  hideAllResults();
  el.errorText.textContent = msg;
  show(el.errorResult);
  showResults();
}

// ── API calls via background ─────────────────────────────────────────────────

async function sendToBackground(action, extra = {}) {
  try {
    const tabs = await browser.tabs.query({ active: true, currentWindow: true });
    if (!tabs.length) return { error: 'No active tab.' };
    const tabId = tabs[0].id;
    return await browser.runtime.sendMessage({ action, tabId, ...extra });
  } catch (e) {
    return { error: e.message };
  }
}

// ── Render summary ───────────────────────────────────────────────────────────

function renderSummary(result) {
  hideAllResults();

  el.summaryText.textContent = result.summary || 'No summary available.';

  if (result.tone) {
    el.summaryTone.textContent = result.tone;
    show(el.summaryTone);
  } else {
    hide(el.summaryTone);
  }

  clearEl(el.keyPointsList);
  const refs = result.references || [];
  if (result.keyPoints?.length) {
    if (refs.length > 0) {
      el.summaryRefCount.textContent = `${refs.length}`;
      show(el.summaryRefCount);
    }
    result.keyPoints.forEach((pt) => {
      const li = document.createElement('li');
      li.textContent = pt;
      el.keyPointsList.appendChild(li);
    });
  }

  if (refs.length > 0) {
    el.highlightCount.textContent = `${refs.length} highlight${refs.length !== 1 ? 's' : ''} on page`;
    show(el.highlightControls);
  }

  show(el.summaryResult);
  showResults();
}

// ── Actions ──────────────────────────────────────────────────────────────────

async function checkConfiguration() {
  const { configured } = await browser.runtime.sendMessage({ action: 'checkConfigured' });
  if (configured) {
    hide(el.notConfigured);
  } else {
    show(el.notConfigured);
  }
}

async function tryLoadCache() {
  const cached = await getCachedSummary();
  if (cached && cached.keyPoints?.length) {
    renderSummary(cached);
  }
}

async function handleSummarize() {
  hideAllResults();
  startLoading();

  const result = await sendToBackground('summarize');
  stopLoading();

  if (result.error) {
    showError(result.error);
    return;
  }

  await setCachedSummary(result);
  renderSummary(result);
}

async function handleClearHighlights() {
  await sendToBackground('clearHighlights');
  hide(el.highlightControls);
  hide(el.summaryRefCount);
}

// ── Event bindings ───────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', async () => {
  checkConfiguration();
  tryLoadCache();

  el.summarizeBtn.addEventListener('click', handleSummarize);
  el.clearHighlightsBtn.addEventListener('click', handleClearHighlights);

  el.settingsBtn.addEventListener('click', () => {
    browser.runtime.openOptionsPage();
  });

  el.goToSettings.addEventListener('click', (e) => {
    e.preventDefault();
    browser.runtime.openOptionsPage();
  });
});
