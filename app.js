const view = document.getElementById('view');
const heading = document.getElementById('heading');
const sidebar = document.getElementById('sidebar');
const backdrop = document.getElementById('backdrop');

const STORAGE_KEY = 'aurevion_chat_history_v1';
let messages = loadHistory();
let adminToken = null;
let isSending = false;

function loadHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveHistory() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40)));
  } catch {
    // Ignore storage quota issues
  }
}

// Mobile Sidebar Drawer Controls
function openDrawer() {
  sidebar.classList.add('open');
  backdrop.classList.add('show');
}

function closeDrawer() {
  sidebar.classList.remove('open');
  backdrop.classList.remove('show');
}

document.getElementById('menu').onclick = openDrawer;
document.getElementById('closeMenu').onclick = closeDrawer;
backdrop.onclick = closeDrawer;

// Check server status & announcement on load
async function checkStatus() {
  const pill = document.getElementById('statusPill');
  const txt = document.getElementById('statusText');
  const banner = document.getElementById('announcementBanner');
  try {
    const res = await fetch('/api/status');
    const data = await res.json();
    if (data.configured && data.toolsEnabled) {
      pill.className = 'status-pill ready';
      txt.textContent = `Online · ${data.model}`;
    } else if (!data.toolsEnabled) {
      pill.className = 'status-pill warn';
      txt.textContent = 'Paused by Owner';
    } else {
      pill.className = 'status-pill warn';
      txt.textContent = 'API Key Needed';
    }
    if (data.announcement && data.announcement.trim()) {
      banner.textContent = data.announcement;
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  } catch {
    pill.className = 'status-pill warn';
    txt.textContent = 'Server Offline';
  }
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));
}

// Lightweight safe Markdown formatter for AI replies
function formatMarkdown(text) {
  const codeBlocks = [];
  let safe = escapeHtml(text);

  // Extract fenced code blocks first
  safe = safe.replace(/```([a-zA-Z0-9_-]*)
([\s\S]*?)```/g, (_, lang, code) => {
    const idx = codeBlocks.length;
    codeBlocks.push(`<pre><code>${code.trim()}</code></pre>`);
    return `__CODE_BLOCK_${idx}__`;
  });

  // Inline code
  safe = safe.replace(/`([^`
]+)`/g, '<code>$1</code>');

  // Bold & Italic
  safe = safe.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  safe = safe.replace(/\*([^*]+)\*/g, '<em>$1</em>');

  // Headings
  safe = safe.replace(/^### (.+)$/gm, '<h4>$1</h4>');
  safe = safe.replace(/^## (.+)$/gm, '<h3>$1</h3>');

  // Bullet lists
  safe = safe.replace(/(?:^[-*] .+(?:
|$))+/gm, (block) => {
    const items = block
      .trim()
      .split('
')
      .map((line) => `<li>${line.replace(/^[-*] /, '')}</li>`)
      .join('');
    return `<ul>${items}</ul>`;
  });

  // Numbered lists
  safe = safe.replace(/(?:^\d+\. .+(?:
|$))+/gm, (block) => {
    const items = block
      .trim()
      .split('
')
      .map((line) => `<li>${line.replace(/^\d+\. /, '')}</li>`)
      .join('');
    return `<ol>${items}</ol>`;
  });

  // Paragraphs & line breaks
  safe = safe
    .split(/
{2,}/)
    .map((para) => {
      if (para.startsWith('<ul>') || para.startsWith('<ol>') || para.startsWith('<h') || para.startsWith('__CODE_BLOCK_')) {
        return para;
      }
      return `<p>${para.replace(/
/g, '<br>')}</p>`;
    })
    .join('');

  // Restore code blocks
  codeBlocks.forEach((block, idx) => {
    safe = safe.replace(`__CODE_BLOCK_${idx}__`, block);
  });

  return safe;
}

function autoResizeTextarea(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 160) + 'px';
}

function home() {
  const hasMessages = messages.length > 0;
  view.innerHTML = `
    ${!hasMessages ? `
      <div class="welcome">
        <img src="/logo.png" alt="AUREVION AI" />
        <h2>How can AUREVION AI help you?</h2>
        <p class="muted">Ask anything — coding, mathematics, science, writing, translations, or study prep in English, Urdu, or Roman Urdu.</p>
        <div class="suggestions">
          <button class="suggestion-card" data-prompt="Explain quantum computing in simple words with a real-world analogy.">
            <strong>✦ Explain a Concept</strong>
            <span>Quantum computing in simple words</span>
          </button>
          <button class="suggestion-card" data-prompt="Solve this step-by-step and explain each rule: 3x² - 12x + 9 = 0">
            <strong>∑ Step-by-Step Math</strong>
            <span>Solve quadratic equations clearly</span>
          </button>
          <button class="suggestion-card" data-prompt="Write a clean, responsive JavaScript fetch function with error handling.">
            <strong>&lt;/&gt; Code Assistant</strong>
            <span>Modern JavaScript with error handling</span>
          </button>
        </div>
      </div>
    ` : ''}
    <div id="chat" class="chat"></div>
    <div class="composer-wrap">
      <div class="composer">
        <textarea id="prompt" rows="1" placeholder="Message AUREVION AI…"></textarea>
        <button id="send" class="primary">Send</button>
      </div>
    </div>
  `;

  renderMessages();

  const promptEl = document.getElementById('prompt');
  const sendBtn = document.getElementById('send');

  document.querySelectorAll('[data-prompt]').forEach((btn) => {
    btn.onclick = () => {
      promptEl.value = btn.dataset.prompt;
      autoResizeTextarea(promptEl);
      promptEl.focus();
    };
  });

  promptEl.addEventListener('input', () => autoResizeTextarea(promptEl));
  sendBtn.onclick = send;
  promptEl.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  };
}

function renderMessages() {
  const chatEl = document.getElementById('chat');
  if (!chatEl) return;

  chatEl.innerHTML = messages
    .map((m, i) => {
      if (m.role === 'user') {
        return `<div class="msg user">${escapeHtml(m.content)}</div>`;
      }
      return `
        <div class="msg assistant">
          <div class="msg-header">
            <span class="msg-role">✦ AUREVION AI</span>
            <button class="copy-btn" onclick="copyText(this, ${i})">Copy</button>
          </div>
          <div class="msg-body">${formatMarkdown(m.content)}</div>
        </div>
      `;
    })
    .join('');

  window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
}

window.copyText = async (btn, index) => {
  const text = messages[index]?.content || '';
  try {
    await navigator.clipboard.writeText(text);
    const old = btn.textContent;
    btn.textContent = 'Copied ✓';
    setTimeout(() => (btn.textContent = old), 1600);
  } catch {
    btn.textContent = 'Failed';
  }
};

async function send() {
  if (isSending) return;
  const promptEl = document.getElementById('prompt');
  const sendBtn = document.getElementById('send');
  const text = promptEl.value.trim();
  if (!text) return;

  isSending = true;
  sendBtn.disabled = true;
  promptEl.value = '';
  autoResizeTextarea(promptEl);

  const wasEmpty = messages.length === 0;
  messages.push({ role: 'user', content: text });
  saveHistory();

  if (wasEmpty) {
    home();
  } else {
    renderMessages();
  }

  const chatEl = document.getElementById('chat');
  chatEl.insertAdjacentHTML(
    'beforeend',
    `<div id="loading" class="msg assistant">
      <div class="msg-header"><span class="msg-role">✦ AUREVION AI</span></div>
      <div class="typing"><span></span><span></span><span></span></div>
    </div>`
  );
  window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages,
        mode: document.getElementById('mode').value
      })
    });
    const data = await res.json();
    document.getElementById('loading')?.remove();

    if (!res.ok) {
      throw new Error(data.error || 'Request failed');
    }

    messages.push({ role: 'assistant', content: data.answer });
    saveHistory();
    renderMessages();
  } catch (err) {
    document.getElementById('loading')?.remove();
    messages.push({
      role: 'assistant',
      content: `**Notice:** ${err.message}`
    });
    renderMessages();
  } finally {
    isSending = false;
    const currentSend = document.getElementById('send');
    if (currentSend) currentSend.disabled = false;
  }
}

const TOOL_ITEMS = [
  { name: 'Math Solver', tag: 'STEM', desc: 'Step-by-step algebra, calculus, and word problems.' },
  { name: 'Code & Debugging', tag: 'Dev', desc: 'Write, refactor, and debug JS, Python, C++, and web apps.' },
  { name: 'Writing Assistant', tag: 'Writing', desc: 'Draft essays, emails, and polish tone and clarity.' },
  { name: 'Text Summarizer', tag: 'Productivity', desc: 'Condense long articles or notes into key takeaways.' },
  { name: 'Translation (EN / UR)', tag: 'Language', desc: 'Translate accurately between English, Urdu, and Roman Urdu.' },
  { name: 'Grammar & Style', tag: 'Language', desc: 'Fix grammar, punctuation, and sentence flow.' },
  { name: 'Physics Tutor', tag: 'STEM', desc: 'Mechanics, electromagnetism, and conceptual derivations.' },
  { name: 'Chemistry Guide', tag: 'STEM', desc: 'Equations, stoichiometry, and organic chemistry.' },
  { name: 'MCQ Generator', tag: 'Exam Prep', desc: 'Create practice quizzes with answers and explanations.' },
  { name: 'Study Planner', tag: 'Exam Prep', desc: 'Break complex topics into digestible revision notes.' }
];

function tools() {
  view.innerHTML = `
    <h2>AI Specialized Tools</h2>
    <p class="muted">Select a specialized workspace to pre-configure AUREVION AI for your task.</p>
    <div class="grid">
      ${TOOL_ITEMS.map(
        (t) => `
        <div class="panel tool" onclick="toolPrompt('${escapeHtml(t.name)}')">
          <span class="tool-tag">${escapeHtml(t.tag)}</span>
          <h3>${escapeHtml(t.name)}</h3>
          <p class="muted">${escapeHtml(t.desc)}</p>
        </div>`
      ).join('')}
    </div>
  `;
}

window.toolPrompt = (toolName) => {
  show('chat');
  const promptEl = document.getElementById('prompt');
  if (promptEl) {
    promptEl.value = `[${toolName}] `;
    autoResizeTextarea(promptEl);
    promptEl.focus();
  }
};

function quran() {
  view.innerHTML = `
    <h2>Islamic Knowledge</h2>
    <div class="panel">
      <h3>Verified Quran Reader Integration</h3>
      <p class="muted">
        To guarantee 100% textual accuracy for Arabic script, Ayah numbering, and translations, AUREVION AI does not generate unverified Quran verses from memory.
      </p>
      <p class="muted">
        <strong>Developer Note:</strong> Connect a vetted, authenticated Quran API (such as Quran.com API v4 or Tanzil verified XML/JSON) to display exact Uthmani script, audio recitations, and scholarly Tafsir.
      </p>
    </div>
    <div class="panel">
      <h3>General Islamic Study Assistant</h3>
      <p class="muted">Explore Islamic history, Seerah, Arabic vocabulary, and general concepts. Always verify specific jurisprudential rulings (Fiqh) with qualified scholars.</p>
      <button class="primary" onclick="toolPrompt('Islamic History & Study Assistant')">Start Study Session</button>
    </div>
  `;
}

async function admin() {
  view.innerHTML = `
    <h2>Owner Settings</h2>
    <div class="panel">
      <p class="muted">Authenticate with your server-side <code>OWNER_PASSWORD</code> to manage AUREVION AI behavior.</p>
      <div class="form-row">
        <input id="pw" type="password" placeholder="Enter Owner Password" />
        <button id="login" class="primary">Sign In</button>
      </div>
      <div id="adminbox"></div>
    </div>
  `;

  const loginBtn = document.getElementById('login');
  const pwInput = document.getElementById('pw');
  pwInput.onkeydown = (e) => {
    if (e.key === 'Enter') loginBtn.click();
  };

  loginBtn.onclick = async () => {
    const box = document.getElementById('adminbox');
    box.innerHTML = '<p class="muted">Authenticating…</p>';
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pwInput.value })
      });
      const data = await res.json();
      if (!res.ok) {
        box.innerHTML = `<p class="error">${escapeHtml(data.error)}</p>`;
        return;
      }
      adminToken = data.token;
      await loadAdminPanel();
    } catch {
      box.innerHTML = '<p class="error">Network error while signing in.</p>';
    }
  };

  if (adminToken) {
    await loadAdminPanel();
  }
}

async function loadAdminPanel() {
  const box = document.getElementById('adminbox');
  try {
    const res = await fetch('/api/admin/settings', {
      headers: { Authorization: `Bearer ${adminToken}` }
    });
    if (!res.ok) {
      adminToken = null;
      box.innerHTML = '<p class="error">Session expired. Please sign in again.</p>';
      return;
    }
    const cfg = await res.json();
    box.innerHTML = `
      <hr style="border-color: var(--border); margin: 20px 0;" />
      <div class="form-group">
        <label><input id="enabled" type="checkbox" ${cfg.toolsEnabled ? 'checked' : ''} /> Enable AI Chat & Tools</label>
      </div>
      <div class="form-group">
        <label for="announcement">Top Banner Announcement (optional)</label>
        <textarea id="announcement" rows="2" placeholder="e.g., Welcome to AUREVION AI v2.0!">${escapeHtml(cfg.announcement || '')}</textarea>
      </div>
      <div class="form-group">
        <label for="instructions">System Persona & Instructions</label>
        <textarea id="instructions" rows="5">${escapeHtml(cfg.instructions || '')}</textarea>
      </div>
      <div class="form-row">
        <button id="save" class="primary">Save Settings</button>
        <button id="logout">Sign Out</button>
      </div>
      <div id="saveStatus" style="margin-top: 10px;"></div>
    `;

    document.getElementById('save').onclick = async () => {
      const statusEl = document.getElementById('saveStatus');
      statusEl.innerHTML = '<span class="muted">Saving…</span>';
      const payload = {
        toolsEnabled: document.getElementById('enabled').checked,
        announcement: document.getElementById('announcement').value,
        instructions: document.getElementById('instructions').value
      };
      const saveRes = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`
        },
        body: JSON.stringify(payload)
      });
      if (saveRes.ok) {
        statusEl.innerHTML = '<span class="success">Settings saved successfully ✓</span>';
        checkStatus();
      } else {
        statusEl.innerHTML = '<span class="error">Failed to save settings.</span>';
      }
    };

    document.getElementById('logout').onclick = async () => {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` }
      });
      adminToken = null;
      admin();
    };
  } catch {
    box.innerHTML = '<p class="error">Unable to load owner settings.</p>';
  }
}

function show(viewName) {
  closeDrawer();
  document.querySelectorAll('.nav').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === viewName);
  });

  const titles = {
    chat: 'AUREVION AI',
    tools: 'AI Tools',
    quran: 'Islamic Knowledge',
    admin: 'Owner Settings'
  };
  heading.textContent = titles[viewName] || 'AUREVION AI';

  if (viewName === 'chat') home();
  else if (viewName === 'tools') tools();
  else if (viewName === 'quran') quran();
  else if (viewName === 'admin') admin();
}

document.querySelectorAll('.nav').forEach((btn) => {
  btn.onclick = () => show(btn.dataset.view);
});

document.getElementById('newChat').onclick = () => {
  messages = [];
  saveHistory();
  show('chat');
};

checkStatus();
show('chat');
