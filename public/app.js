// ==========================================
// AUREVION AI - UPGRADED FRONTEND
// ==========================================

const view = document.getElementById('view');
const heading = document.getElementById('heading');

let messages = [];
let speech = null;
let librariesReady = false;
let libraryPromise = null;
let currentChatId = null;

const STORAGE_KEY = 'aurevion_chats_v1';
const SETTINGS_KEY = 'aurevion_settings_v1';

let chats = loadChats();

let settings = loadSettings();

function loadChats() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {
      theme: 'dark',
      language: 'English',
      voice: true
    };
  } catch {
    return {
      theme: 'dark',
      language: 'English',
      voice: true
    };
  }
}

function saveChats() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
  } catch (error) {
    alert('Chat storage is full. Please remove some old chats.');
  }
}

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch (error) {
    console.error('Settings could not be saved:', error);
  }
}

function makeId() {
  return Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8);
}

// ==========================================
// LIBRARIES
// ==========================================

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = src;
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

function loadStyle(href) {
  if (document.querySelector(`link[href="${href}"]`)) return;

  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = href;
  document.head.appendChild(link);
}

function loadLibraries() {
  if (librariesReady) return Promise.resolve();
  if (libraryPromise) return libraryPromise;

  libraryPromise = (async () => {
    try {
      loadStyle(
        'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css'
      );

      await loadScript(
        'https://cdn.jsdelivr.net/npm/marked@12.0.2/marked.min.js'
      );

      await loadScript(
        'https://cdn.jsdelivr.net/npm/dompurify@3.1.6/dist/purify.min.js'
      );

      await loadScript(
        'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js'
      );

      await loadScript(
        'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/contrib/auto-render.min.js'
      );

      librariesReady = true;

    } catch (error) {
      console.error('Formatting libraries failed:', error);
      libraryPromise = null;
    }
  })();

  return libraryPromise;
}

// ==========================================
// THEME
// ==========================================

function applyTheme() {
  document.body.dataset.theme = settings.theme;

  document.body.classList.toggle(
    'aurevion-light',
    settings.theme === 'light'
  );

  document.body.classList.toggle(
    'aurevion-dark',
    settings.theme === 'dark'
  );
}

// ==========================================
// CHAT MANAGEMENT
// ==========================================

function saveCurrentChat() {
  if (!messages.length) return;

  if (!currentChatId) {
    currentChatId = makeId();
  }

  let chat = chats.find(c => c.id === currentChatId);

  if (!chat) {
    chat = {
      id: currentChatId,
      title: messages.find(m => m.role === 'user')?.content
        ?.slice(0, 40) || 'New Chat',
      messages: [],
      updated: Date.now()
    };

    chats.unshift(chat);
  }

  chat.messages = messages;
  chat.updated = Date.now();

  chats.sort((a, b) => b.updated - a.updated);

  saveChats();
}

function newChat() {
  stopSpeech();

  saveCurrentChat();

  messages = [];
  currentChatId = null;

  show('chat');
}

function openChat(id) {
  const chat = chats.find(c => c.id === id);

  if (!chat) return;

  stopSpeech();

  currentChatId = id;
  messages = Array.isArray(chat.messages)
    ? chat.messages.slice()
    : [];

  show('chat');
}

function renameChat(id) {
  const chat = chats.find(c => c.id === id);

  if (!chat) return;

  const name = prompt('Enter new chat name:', chat.title);

  if (name && name.trim()) {
    chat.title = name.trim().slice(0, 100);
    saveChats();
    show('chat');
  }
}

function deleteChat(id) {
  if (!confirm('Delete this chat permanently?')) return;

  chats = chats.filter(c => c.id !== id);

  if (currentChatId === id) {
    currentChatId = null;
    messages = [];
  }

  saveChats();
  show('chat');
}

function renderHistory() {
  const history = document.getElementById('history');

  if (!history) return;

  history.innerHTML = chats.map(chat => `
    <div class="history-item">
      <button
        class="history-open"
        data-open-chat="${escapeHtml(chat.id)}"
        title="${escapeHtml(chat.title)}">
        ${escapeHtml(chat.title)}
      </button>

      <div class="history-actions">
        <button data-rename-chat="${escapeHtml(chat.id)}"
          title="Rename">✏️</button>

        <button data-delete-chat="${escapeHtml(chat.id)}"
          title="Delete">🗑️</button>
      </div>
    </div>
  `).join('');

  history.onclick = event => {
    const open = event.target.closest('[data-open-chat]');
    const rename = event.target.closest('[data-rename-chat]');
    const del = event.target.closest('[data-delete-chat]');

    if (open) openChat(open.dataset.openChat);
    if (rename) renameChat(rename.dataset.renameChat);
    if (del) deleteChat(del.dataset.deleteChat);
  };
}

// ==========================================
// HOME
// ==========================================

function home() {
  view.innerHTML = `
    <div class="aurevion-history">
      <h3>Saved Chats</h3>
      <div id="history"></div>
    </div>

    <div class="welcome">
      <img src="/logo.png" alt="Aurevion AI">

      <h1>What can I help with?</h1>

      <p class="muted">
        Ask about learning, maths, coding, science,
        writing and more.
      </p>

      <div class="suggestions">
        <button data-prompt="Explain a difficult topic in simple words.">
          Explain a topic
        </button>

        <button data-prompt="Solve this math problem step by step:">
          Math solver
        </button>

        <button data-prompt="Help me write and improve a paragraph.">
          Writing assistant
        </button>
      </div>
    </div>

    <div id="chat" class="chat"></div>

    <div class="composer">
      <textarea id="prompt" placeholder="Message Aurevion AI…"></textarea>
      <button id="send" class="primary">Send</button>
    </div>
  `;

  renderHistory();
  renderMessages();

  document.querySelectorAll('[data-prompt]').forEach(button => {
    button.onclick = () => {
      const prompt = document.getElementById('prompt');
      prompt.value = button.dataset.prompt;
      prompt.focus();
    };
  });

  document.getElementById('send').onclick = send;

  document.getElementById('prompt').onkeydown = event => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      send();
    }
  };

  const chat = document.getElementById('chat');

  chat.onclick = async event => {
    const button = event.target.closest('[data-action]');
    if (!button) return;

    const action = button.dataset.action;
    const index = Number(button.dataset.index);

    if (action === 'copy-answer') {
      await copyText(messages[index]?.content || '');
      button.textContent = 'Copied!';
    }

    if (action === 'speak') {
      speak(messages[index]?.content || '');
    }

    if (action === 'stop-speech') {
      stopSpeech();
    }

    if (action === 'copy-code') {
      await copyText(button.dataset.code || '');
      button.textContent = 'Copied!';
    }
  };
}

// ==========================================
// HTML SAFETY
// ==========================================

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

// ==========================================
// MARKDOWN
// ==========================================

function renderMarkdown(content) {
  if (!window.marked || !window.DOMPurify) {
    return escapeHtml(content).replace(/\n/g, '<br>');
  }

  const rawHTML = window.marked.parse(content, {
    gfm: true,
    breaks: true
  });

  return window.DOMPurify.sanitize(rawHTML);
}

function addCodeButtons(container) {
  container.querySelectorAll('pre').forEach(pre => {
    if (pre.querySelector('.code-copy')) return;

    const code = pre.querySelector('code');
    if (!code) return;

    const button = document.createElement('button');

    button.className = 'code-copy';
    button.textContent = 'Copy code';
    button.dataset.action = 'copy-code';

    button.dataset.code = code.textContent;

    pre.insertBefore(button, pre.firstChild);
  });
}

// ==========================================
// MATH
// ==========================================

function renderMath(container) {
  if (!window.renderMathInElement) return;

  try {
    window.renderMathInElement(container, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '\\[', right: '\\]', display: true },
        { left: '\\(', right: '\\)', display: false }
      ],
      throwOnError: false
    });
  } catch (error) {
    console.error('Math rendering error:', error);
  }
}

// ==========================================
// RENDER CHAT
// ==========================================

function renderMessages() {
  const chat = document.getElementById('chat');

  if (!chat) return;

  chat.innerHTML = messages.map((message, index) => {
    const content = message.role === 'assistant'
      ? renderMarkdown(message.content)
      : escapeHtml(message.content).replace(/\n/g, '<br>');

    if (message.role === 'assistant') {
      return `
        <div class="msg assistant">
          <div class="answer-content">${content}</div>

          <div class="answer-actions">
            <button data-action="copy-answer" data-index="${index}">
              📋 Copy
            </button>

            <button data-action="speak" data-index="${index}">
              🔊 Listen
            </button>

            <button data-action="stop-speech" data-index="${index}">
              ⏹ Stop
            </button>
          </div>
        </div>
      `;
    }

    return `
      <div class="msg user">
        ${content}
      </div>
    `;
  }).join('');

  chat.querySelectorAll('.answer-content').forEach(container => {
    addCodeButtons(container);
    renderMath(container);
  });

  chat.scrollTop = chat.scrollHeight;
}

// ==========================================
// COPY
// ==========================================

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch (error) {
    const textarea = document.createElement('textarea');

    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';

    document.body.appendChild(textarea);
    textarea.select();

    try {
      document.execCommand('copy');
    } catch (copyError) {
      console.error('Copy failed:', copyError);
    }

    textarea.remove();
  }
}

// ==========================================
// VOICE
// ==========================================

function plainText(content) {
  return String(content)
    .replace(/```[\s\S]*?```/g, match =>
      match.replace(/```/g, '')
    )
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\$\$([\s\S]*?)\$\$/g, '$1')
    .replace(/\\\((.*?)\\\)/g, '$1')
    .replace(/\\\[([\s\S]*?)\\\]/g, '$1')
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .replace(/\[([^\]]+)\]\(.*?\)/g, '$1')
    .replace(/[#*_~>|]/g, '')
    .replace(/<[^>]*>/g, '');
}

function speak(content) {
  if (!settings.voice) {
    alert('Voice is disabled in Settings.');
    return;
  }

  if (!('speechSynthesis' in window)) {
    alert('Voice playback is not supported in this browser.');
    return;
  }

  stopSpeech();

  speech = new SpeechSynthesisUtterance(plainText(content));

  speech.lang = settings.language === 'Urdu'
    ? 'ur-PK'
    : 'en-US';

  speech.rate = 1;
  speech.pitch = 1;

  window.speechSynthesis.speak(speech);
}

function stopSpeech() {
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

// ==========================================
// SEND MESSAGE
// ==========================================

async function send() {
  const prompt = document.getElementById('prompt');

  if (!prompt) return;

  const text = prompt.value.trim();

  if (!text) return;

  prompt.value = '';

  messages.push({
    role: 'user',
    content: text
  });

  saveCurrentChat();
  renderMessages();
  renderHistory();

  const chat = document.getElementById('chat');

  chat.insertAdjacentHTML(
    'beforeend',
    '<div id="loading" class="msg assistant muted">Thinking…</div>'
  );

  chat.scrollTop = chat.scrollHeight;

  try {
    await loadLibraries();

    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messages,
        mode: document.getElementById('mode')?.value
      })
    });

    const data = await response.json();

    document.getElementById('loading')?.remove();

    if (!response.ok) {
      throw new Error(data.error || 'Request failed');
    }

    messages.push({
      role: 'assistant',
      content: data.answer
    });

    saveCurrentChat();
    renderMessages();
    renderHistory();

  } catch (error) {
    document.getElementById('loading')?.remove();

    messages.push({
      role: 'assistant',
      content: 'Error: ' + error.message
    });

    saveCurrentChat();
    renderMessages();
  }
}

// ==========================================
// AI TOOLS
// ==========================================

function tools() {
  const toolNames = [
    'Math Solver',
    'Writing Assistant',
    'Text Summarizer',
    'Translation',
    'Grammar Checker',
    'Physics',
    'Chemistry',
    'Computer Science',
    'Programming',
    'MCQ Generator',
    'Study Assistant',
    'General Knowledge'
  ];

  view.innerHTML = `
    <h2>AI Tools</h2>

    <p class="muted">
      Choose a tool to start a focused chat.
    </p>

    <div class="grid">
      ${toolNames.map(name => `
        <div class="panel tool" data-tool="${escapeHtml(name)}">
          <h3>${escapeHtml(name)}</h3>
          <p class="muted">Open a focused assistant prompt</p>
        </div>
      `).join('')}
    </div>
  `;

  document.querySelectorAll('[data-tool]').forEach(button => {
    button.onclick = () => {
      newChat();

      messages.push({
        role: 'user',
        content: 'Act as my ' + button.dataset.tool +
          '. Help me with:'
      });

      saveCurrentChat();
      show('chat');
    };
  });
}

// ==========================================
// ISLAMIC KNOWLEDGE
// ==========================================

function quran() {
  view.innerHTML = `
    <h2>Islamic Knowledge</h2>

    <div class="panel">
      <h3>Quran Reader</h3>

      <p>
        A verified Quran data source is required
        for accurate Quran text and translations.
      </p>
    </div>

    <div class="panel">
      <h3>Islamic Q&A</h3>

      <p>
        Ask Islamic knowledge questions using AI Chat.
        Verify references with trusted sources.
      </p>

      <button id="askIslamic" class="primary">
        Ask a question
      </button>
    </div>
  `;

  document.getElementById('askIslamic').onclick = () => {
    newChat();

    messages.push({
      role: 'user',
      content: 'Help me with an Islamic knowledge question:'
    });

    saveCurrentChat();
    show('chat');
  };
}

// ==========================================
// SETTINGS
// ==========================================

function settingsPage() {
  view.innerHTML = `
    <h2>Settings</h2>

    <div class="panel">
      <h3>Appearance</h3>

      <label for="themeSelect">Theme</label>

      <select id="themeSelect">
        <option value="dark">Dark</option>
        <option value="light">Light</option>
      </select>
    </div>

    <div class="panel">
      <h3>Language Preference</h3>

      <label for="languageSelect">Language</label>

      <select id="languageSelect">
        <option value="English">English</option>
        <option value="Urdu">Urdu</option>
        <option value="Roman Urdu">Roman Urdu</option>
      </select>

      <p class="muted">
        Select your preferred language for settings and voice.
        You can also tell the AI which language to use in your chat.
      </p>
    </div>

    <div class="panel">
      <h3>Voice</h3>

      <label>
        <input type="checkbox" id="voiceToggle">
        Enable voice playback
      </label>
    </div>

    <div class="panel">
      <h3>Storage</h3>

      <p>
        Saved chats are stored locally in this browser.
      </p>

      <button id="clearChats" class="danger">
        Delete all saved chats
      </button>
    </div>

    <button id="saveSettings" class="primary">
      Save Settings
    </button>
  `;

  document.getElementById('themeSelect').value = settings.theme;

  document.getElementById('languageSelect').value =
    settings.language;

  document.getElementById('voiceToggle').checked =
    settings.voice;

  document.getElementById('saveSettings').onclick = () => {
    settings.theme = document.getElementById('themeSelect').value;

    settings.language =
      document.getElementById('languageSelect').value;

    settings.voice =
      document.getElementById('voiceToggle').checked;

    saveSettings();
    applyTheme();

    alert('Settings saved!');
  };

  document.getElementById('clearChats').onclick = () => {
    if (!confirm('Delete all saved chats?')) return;

    chats = [];
    messages = [];
    currentChatId = null;

    saveChats();
    show('chat');
  };
}

// ==========================================
// UPGRADE PLANS
// ==========================================

function plans() {
  view.innerHTML = `
    <h2>Upgrade Plans</h2>

    <p class="muted">
      Plan prices are display examples only.
      No payment is connected.
    </p>

    <div class="grid">

      <div class="panel">
        <h3>Free</h3>
        <h2>Rs. 0</h2>

        <ul>
          <li>Basic AI chat</li>
          <li>Copy answers</li>
          <li>Voice playback</li>
          <li>Basic tools</li>
        </ul>

        <button disabled>Current display plan</button>
      </div>

      <div class="panel">
        <h3>Plus</h3>
        <h2>Rs. 499 / month</h2>

        <ul>
          <li>Higher usage (planned)</li>
          <li>Advanced tools (planned)</li>
          <li>More features (planned)</li>
        </ul>

        <button disabled>Coming Soon</button>
      </div>

      <div class="panel">
        <h3>Pro</h3>
        <h2>Rs. 999 / month</h2>

        <ul>
          <li>Advanced features (planned)</li>
          <li>More usage (planned)</li>
          <li>Extra tools (planned)</li>
        </ul>

        <button disabled>Coming Soon</button>
      </div>

    </div>
  `;
}

// ==========================================
// ABOUT AUREVION AI
// ==========================================

function about() {
  view.innerHTML = `
    <h2>About Aurevion AI</h2>

    <div class="panel">
      <h3>Aurevion AI</h3>

      <p>
        Aurevion AI is an AI assistant project
        developed by Rafaqat Daniyal.
      </p>

      <p>
        Owner: Rafaqat Daniyal
      </p>

      <p>
        Country: Pakistan
      </p>

      <p>
        API Provider: Groq
      </p>

      <p>
        Aurev
