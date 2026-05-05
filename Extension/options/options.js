// options/options.js – Settings page logic

// ── DOM refs ─────────────────────────────────────────────────────────────────

const el = {
  form:      document.getElementById('settingsForm'),
  apiUrl:    document.getElementById('apiUrl'),
  apiKey:    document.getElementById('apiKey'),
  model:     document.getElementById('model'),
  toggleKey: document.getElementById('toggleKey'),
  saveBtn:   document.getElementById('saveBtn'),
  testBtn:   document.getElementById('testBtn'),
  status:    document.getElementById('status'),
  clearDataBtn: document.getElementById('clearDataBtn'),
};

const DEFAULT_API_URL = 'https://api.openai.com/v1/chat/completions';
const DEFAULT_MODEL = 'gpt-4o-mini';

// ── Load settings ────────────────────────────────────────────────────────────

async function loadSettings() {
  const data = await browser.storage.local.get(['apiUrl', 'apiKey', 'model']);
  el.apiUrl.value = data.apiUrl || DEFAULT_API_URL;
  el.apiKey.value = data.apiKey || '';
  el.model.value = data.model || DEFAULT_MODEL;
}

// ── Save settings ────────────────────────────────────────────────────────────

async function saveSettings() {
  const apiUrl = el.apiUrl.value.trim() || DEFAULT_API_URL;
  const apiKey = el.apiKey.value.trim();
  const model = el.model.value.trim() || DEFAULT_MODEL;

  await browser.storage.local.set({ apiUrl, apiKey, model });
  showStatus('Settings saved.', 'success');
}

// ── Test connection ──────────────────────────────────────────────────────────

async function testConnection() {
  const apiUrl = el.apiUrl.value.trim() || DEFAULT_API_URL;
  const apiKey = el.apiKey.value.trim();
  const model = el.model.value.trim() || DEFAULT_MODEL;

  if (!apiKey) {
    showStatus('Please enter an API key first.', 'error');
    return;
  }

  showStatus('Testing connection…', 'testing');

  try {
    const response = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: model,
        messages: [
          { role: 'user', content: 'Reply with just: ok' },
        ],
        max_tokens: 5,
      }),
    });

    if (response.ok) {
      showStatus('Connection successful! API is responding.', 'success');
    } else if (response.status === 401 || response.status === 403) {
      showStatus('Authentication failed. Check your API key.', 'error');
    } else {
      const body = await response.text().catch(() => '');
      showStatus(`API error ${response.status}: ${body.substring(0, 120)}`, 'error');
    }
  } catch (e) {
    showStatus(`Connection failed: ${e.message}`, 'error');
  }
}

// ── Clear data ───────────────────────────────────────────────────────────────

async function clearAllData() {
  const confirmed = confirm(
    'This will delete all stored settings, API keys, and cached data. Are you sure?'
  );
  if (!confirmed) return;

  await browser.storage.local.clear();
  el.apiUrl.value = DEFAULT_API_URL;
  el.apiKey.value = '';
  el.model.value = DEFAULT_MODEL;
  showStatus('All data cleared.', 'success');
}

// ── Status helper ────────────────────────────────────────────────────────────

let statusTimeout;
function showStatus(msg, type) {
  el.status.textContent = msg;
  el.status.className = `status ${type}`;
  el.status.classList.remove('hidden');

  clearTimeout(statusTimeout);
  if (type === 'success' || type === 'error') {
    statusTimeout = setTimeout(() => {
      el.status.classList.add('hidden');
    }, 4000);
  }
}

// ── Toggle key visibility ────────────────────────────────────────────────────

function toggleKeyVisibility() {
  const input = el.apiKey;
  if (input.type === 'password') {
    input.type = 'text';
    el.toggleKey.textContent = '🙈';
  } else {
    input.type = 'password';
    el.toggleKey.textContent = '👁';
  }
}

// ── Event bindings ───────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  loadSettings();

  el.form.addEventListener('submit', (e) => {
    e.preventDefault();
    saveSettings();
  });

  el.testBtn.addEventListener('click', testConnection);
  el.toggleKey.addEventListener('click', toggleKeyVisibility);
  el.clearDataBtn.addEventListener('click', clearAllData);
});
