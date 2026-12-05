// =============================================
// AUREVION AI - COMPLETE FRONTEND
// =============================================

const view = document.getElementById("view");
const heading = document.getElementById("heading");
const modeSelect = document.getElementById("mode");

const STORAGE_KEY = "aurevion_chats_v2";
const SETTINGS_KEY = "aurevion_settings_v2";

let chats = [];
let settings = {
  theme: "dark",
  language: "English",
  sound: true
};

let currentChatId = null;
let selectedImages = [];
let speech = null;
let isSending = false;

// =============================================
// STORAGE
// =============================================

function loadData() {
  try {
    chats = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    chats = [];
  }

  try {
    settings = {
      ...settings,
      ...JSON.parse(localStorage.getItem(SETTINGS_KEY))
    };
  } catch {}
}

function saveChats() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function makeId() {
  return Date.now().toString() + Math.random().toString(36).slice(2);
}

function escapeHTML(text) {
  return String(text ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function formatTime(time) {
  return new Date(time).toLocaleString();
}

// =============================================
// CHAT MANAGEMENT
// =============================================

function getCurrentChat() {
  return chats.find(c => c.id === currentChatId);
}

function createChat() {
  const chat = {
    id: makeId(),
    title: "New Chat",
    messages: [],
    created: Date.now(),
    updated: Date.now()
  };

  chats.unshift(chat);
  currentChatId = chat.id;

  saveChats();
  home();
}

function ensureChat() {
  let chat = getCurrentChat();

  if (!chat) {
    createChat();
    chat = getCurrentChat();
  }

  return chat;
}

function deleteChat(id) {
  if (!confirm("Delete this chat?")) return;

  chats = chats.filter(c => c.id !== id);

  if (currentChatId === id) {
    currentChatId = chats[0]?.id || null;
  }

  saveChats();
  home();
}

function renameChat(id) {
  const chat = chats.find(c => c.id === id);
  if (!chat) return;

  const newName = prompt("Enter new chat name:", chat.title);

  if (newName && newName.trim()) {
    chat.title = newName.trim();
    saveChats();
    home();
  }
}

function openChat(id) {
  currentChatId = id;
  selectedImages = [];
  home();
}

// =============================================
// NOTIFICATION
// =============================================

function notify(message) {
  let box = document.getElementById("aurevionNotice");

  if (!box) {
    box = document.createElement("div");
    box.id = "aurevionNotice";

    Object.assign(box.style, {
      position: "fixed",
      bottom: "25px",
      left: "50%",
      transform: "translateX(-50%)",
      background: "#222",
      color: "#fff",
      padding: "12px 18px",
      borderRadius: "12px",
      zIndex: "99999",
      maxWidth: "90%",
      textAlign: "center"
    });

    document.body.appendChild(box);
  }

  box.textContent = message;
  box.style.display = "block";

  clearTimeout(box._timer);
  box._timer = setTimeout(() => {
    box.style.display = "none";
  }, 2500);
}

// =============================================
// MARKDOWN
// =============================================

function renderMarkdown(text) {
  let safe = escapeHTML(text);

  safe = safe.replace(/```([\s\S]*?)```/g, (_, code) =>
    `<pre><code>${code}</code></pre>`
  );

  safe = safe.replace(/`([^`]+)`/g, "<code>$1</code>");

  safe = safe.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");

  safe = safe.replace(/\*(.*?)\*/g, "<em>$1</em>");

  safe = safe.replace(/^### (.*)$/gm, "<h3>$1</h3>");

  safe = safe.replace(/^## (.*)$/gm, "<h2>$1</h2>");

  safe = safe.replace(/^# (.*)$/gm, "<h1>$1</h1>");

  safe = safe.replace(/^\s*-\s+(.*)$/gm, "<li>$1</li>");

  safe = safe.replace(/(<li>.*<\/li>)/gs, "<ul>$1</ul>");

  safe = safe.replace(/\n/g, "<br>");

  return safe;
}

// =============================================
// HISTORY
// =============================================

function renderHistory() {
  const history = document.getElementById("chatHistory");

  if (!history) return;

  history.innerHTML = "";

  if (!chats.length) {
    history.innerHTML = `
      <div class="history-empty">
        <small>No chat history yet</small>
      </div>
    `;
    return;
  }

  chats.forEach(chat => {
    const item = document.createElement("div");

    item.className = "history-item";

    if (chat.id === currentChatId) {
      item.classList.add("active");
    }

    item.innerHTML = `
      <button class="history-open">
        ${escapeHTML(chat.title)}
      </button>

      <div class="history-actions">
        <button class="history-rename" title="Rename">✎</button>
        <button class="history-delete" title="Delete">×</button>
      </div>
    `;

    item.querySelector(".history-open").onclick = () => {
      openChat(chat.id);
    };

    item.querySelector(".history-rename").onclick = () => {
      renameChat(chat.id);
    };

    item.querySelector(".history-delete").onclick = () => {
      deleteChat(chat.id);
    };

    history.appendChild(item);
  });
}

// =============================================
// CHAT PAGE
// =============================================

function home() {
  heading.textContent = "Aurevion AI";

  view.innerHTML = `
    <div class="aurevion-layout">

      <aside class="aurevion-history">
        <h3>History</h3>

        <div id="chatHistory"></div>
      </aside>

      <div class="aurevion-chat">

        <div class="welcome" id="welcome">

          <h1>Aurevion AI</h1>

          <p>
            Your intelligent AI assistant for learning,
            creativity and knowledge.
          </p>

          <div class="suggestions">

            <button class="suggestion"
              data-prompt="Explain a difficult topic in simple words">
              📚 Learn something
            </button>

            <button class="suggestion"
              data-prompt="Solve this mathematics problem step by step">
              🧮 Solve mathematics
            </button>

            <button class="suggestion"
              data-prompt="Help me write a professional article">
              ✍️ Writing
            </button>

            <button class="suggestion"
              data-prompt="Explain artificial intelligence">
              🤖 AI & Technology
            </button>

          </div>

        </div>

        <div class="messages" id="messages"></div>

        <div id="imagePreview"></div>

        <div class="composer-wrap">

          <div class="composer">

            <button id="uploadImage" class="attach-btn"
              title="Upload image">
              ＋
            </button>

            <input
              type="file"
              id="imageInput"
              accept="image/*"
              multiple
              hidden
            >

            <textarea
              id="prompt"
              placeholder="Ask Aurevion AI anything..."
              rows="1"
            ></textarea>

            <button id="voiceInput" class="voice-btn"
              title="Voice input">
              🎙
            </button>

            <button id="sendBtn" class="send-btn"
              title="Send message">
              ➤
            </button>

          </div>

          <small class="composer-note">
            Aurevion AI can make mistakes. Verify important information.
          </small>

        </div>

      </div>

    </div>
  `;

  renderHistory();
  renderMessages();
  setupSuggestions();
  setupComposer();
}

// =============================================
// SUGGESTIONS
// =============================================

function setupSuggestions() {
  document.querySelectorAll(".suggestion").forEach(btn => {
    btn.onclick = () => {
      const prompt = document.getElementById("prompt");

      prompt.value = btn.dataset.prompt;
      prompt.focus();
    };
  });
}

// =============================================
// MESSAGE RENDERING
// =============================================

function renderMessages() {
  const container = document.getElementById("messages");
  const welcome = document.getElementById("welcome");

  if (!container) return;

  container.innerHTML = "";

  const chat = getCurrentChat();

  if (!chat || !chat.messages.length) {
    if (welcome) welcome.style.display = "block";
    return;
  }

  if (welcome) welcome.style.display = "none";

  chat.messages.forEach((message, index) => {
    container.appendChild(createMessageElement(message, index));
  });

  container.scrollTop = container.scrollHeight;
}

function createMessageElement(message, index) {
  const div = document.createElement("div");

  div.className = `message ${message.role}`;

  const label = message.role === "user" ? "You" : "Aurevion AI";

  let imagesHTML = "";

  if (message.images && message.images.length) {
    imagesHTML = `
      <div class="message-images">
        ${message.images.map(img => `
          <img src="${img}" alt="Uploaded image">
        `).join("")}
      </div>
    `;
  }

  div.innerHTML = `
    <div class="message-label">${label}</div>

    ${imagesHTML}

    <div class="message-content">
      ${renderMarkdown(message.content)}
    </div>

    ${message.role === "assistant" ? `
      <div class="message-actions">

        <button class="copy-message" title="Copy">
          📋
        </button>

        <button class="speak-message" title="Read aloud">
          🔊
        </button>

        <button class="regenerate-message" title="Regenerate">
          ↻
        </button>

      </div>
    ` : ""}
  `;

  if (message.role === "assistant") {
    const content = message.content;

    div.querySelector(".copy-message").onclick = async () => {
      try {
        await navigator.clipboard.writeText(content);
        notify("Copied!");
      } catch {
        notify("Copy not available");
      }
    };

    div.querySelector(".speak-message").onclick = () => {
      speak(content);
    };

    div.querySelector(".regenerate-message").onclick = () => {
      regenerate(index);
    };
  }

  return div;
}

// =============================================
// COMPOSER
// =============================================

function setupComposer() {
  const prompt = document.getElementById("prompt");
  const sendBtn = document.getElementById("sendBtn");
  const uploadBtn = document.getElementById("uploadImage");
  const imageInput = document.getElementById("imageInput");
  const voiceBtn = document.getElementById("voiceInput");

  sendBtn.onclick = sendMessage;

  prompt.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  });

  prompt.addEventListener("input", () => {
    prompt.style.height = "auto";
    prompt.style.height = Math.min(prompt.scrollHeight, 150) + "px";
  });

  uploadBtn.onclick = () => imageInput.click();

  imageInput.onchange = async () => {
    const files = Array.from(imageInput.files || []);

    if (selectedImages.length + files.length > 4) {
      notify("Maximum 4 images allowed.");
      imageInput.value = "";
      return;
    }

    for (const file of files) {
      if (!file.type.startsWith("image/")) {
        notify("Please select image files.");
        continue;
      }

      if (file.size > 5 * 1024 * 1024) {
        notify("Each image must be under 5 MB.");
        continue;
      }

      const base64 = await readImage(file);

      selectedImages.push(base64);
    }

    imageInput.value = "";

    renderImagePreview();
  };

  voiceBtn.onclick = startVoice;
}

// =============================================
// IMAGE READER
// =============================================

function readImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;

    reader.readAsDataURL(file);
  });
}

// =============================================
// IMAGE PREVIEW
// =============================================

function renderImagePreview() {
  const preview = document.getElementById("imagePreview");

  if (!preview) return;

  preview.innerHTML = "";

  selectedImages.forEach((image, index) => {
    const item = document.createElement("div");

    item.className = "image-preview-item";

    item.innerHTML = `
      <img src="${image}" alt="Preview">

      <button class="remove-image" title="Remove image">
        ×
      </button>
    `;

    item.querySelector(".remove-image").onclick = () => {
      selectedImages.splice(index, 1);
      renderImagePreview();
    };

    preview.appendChild(item);
  });
}

// =============================================
// VOICE INPUT
// =============================================

function startVoice() {
  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    notify("Voice input is not supported in this browser.");
    return;
  }

  speech = new SpeechRecognition();

  speech.lang =
    settings.language === "Urdu" ? "ur-PK" :
    settings.language === "Roman Urdu" ? "ur-PK" :
    "en-US";

  speech.continuous = false;
  speech.interimResults = false;

  speech.onstart = () => {
    notify("Listening...");
  };

  speech.onresult = event => {
    const text = event.results[0][0].transcript;

    const prompt = document.getElementById("prompt");

    if (prompt) {
      prompt.value += text;
      prompt.focus();
    }
  };

  speech.onerror = () => {
    notify("Voice input error.");
  };

  speech.start();
}

// =============================================
// READ ALOUD
// =============================================

function speak(text) {
  if (!window.speechSynthesis) {
    notify("Speech is not supported.");
    return;
  }

  speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);

  utterance.lang =
    settings.language === "Urdu" ? "ur-PK" :
    settings.language === "Roman Urdu" ? "ur-PK" :
    "en-US";

  speechSynthesis.speak(utterance);
}

// =============================================
// SEND MESSAGE
// =============================================

async function sendMessage() {
  if (isSending) return;

  const prompt = document.getElementById("prompt");

  if (!prompt) return;

  const text = prompt.value.trim();

  if (!text && !selectedImages.length) {
    notify("Enter a message first.");
    return;
  }

  const chat = ensureChat();

  const userMessage = {
    role: "user",
    content: text,
    images: [...selectedImages],
    time: Date.now()
  };

  chat.messages.push(userMessage);

  if (chat.messages.length === 1) {
    chat.title = text
      ? text.slice(0, 40)
      : "Image conversation";
  }

  chat.updated = Date.now();

  prompt.value = "";
  prompt.style.height = "auto";

  selectedImages = [];

  isSending = true;

  saveChats();
  home();

  await requestAI(chat);

  isSending = false;

  const btn = document.getElementById("sendBtn");

  if (btn) btn.disabled = false;
}

// =============================================
// AI REQUEST
// =============================================

async function requestAI(chat) {
  const container = document.getElementById("messages");

  if (container) {
    container.innerHTML += `
      <div class="message assistant loading-message">
        <div class="message-label">Aurevion AI</div>
        <div class="message-content">
          Thinking...
        </div>
      </div>
    `;
  }

  const payloadMessages = chat.messages.map(message => ({
    role: message.role,
    content: message.content,
    images: message.images || []
  }));

  try {
    const response = await fetch("/api/chat", {
      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify({
        messages: payloadMessages,
        mode: modeSelect?.value || "quick",
        language: settings.language
      })
    });

  
const rawResponse = await response.text();

let data = {};

try {
  data = rawResponse ? JSON.parse(rawResponse) : {};
} catch {
  data = {
    message: rawResponse || "Server returned an empty response."
  };
}

if (response.status === 429) {
  notify(
    data.message ||
    "Aurevion AI usage limit reached. Please try again later."
  );

  const loading = container?.querySelector(".loading-message");
  if (loading) loading.remove();

  return;
}

if (!response.ok) {
  throw new Error(
    data.message || data.error || "Server error"
  );
}


    
const answer =
  data.answer ||
  data.reply ||
  data.response ||
  data.message ||
  data.content ||
  data.choices?.[0]?.message?.content;

    if (!answer) {
      throw new Error("Empty AI response.");
    }

    chat.messages.push({
      role: "assistant",
      content: answer,
      time: Date.now()
    });

    chat.updated = Date.now();

    saveChats();

    home();

  } catch (error) {
    if (container) {
      const loading = container.querySelector(".loading-message");

      if (loading) loading.remove();
    }

    chat.messages.push({
      role: "assistant",
      content:
        "I could not connect to the AI server. Please check the backend, API key and deployment settings.\n\nError: " +
        error.message,
      time: Date.now()
    });

    saveChats();

    home();
  }
}

// =============================================
// REGENERATE
// =============================================

async function regenerate(index) {
  const chat = getCurrentChat();

  if (!chat || isSending) return;

  if (chat.messages[index]?.role !== "assistant") return;

  chat.messages.splice(index, 1);

  saveChats();

  isSending = true;

  home();

  await requestAI(chat);

  isSending = false;
}

// =============================================
// NEW CHAT
// =============================================

document.getElementById("newChat").onclick = () => {
  createChat();
};

// =============================================
// NAVIGATION
// =============================================

function showPage(page) {
  document.querySelectorAll(".nav").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.view === page);
  });

  closeSidebar();

  switch (page) {
    case "chat":
      home();
      break;

    case "tools":
      toolsPage();
      break;

    case "quran":
      quranPage();
      break;

    case "settings":
      settingsPage();
      break;

    case "plans":
      plansPage();
      break;

    case "account":
      accountPage();
      break;

    case "about":
      aboutPage();
      break;

    case "admin":
      adminPage();
      break;

    default:
      home();
  }
}

document.querySelectorAll(".nav").forEach(button => {
  button.onclick = () => {
    showPage(button.dataset.view);
  };
});

// =============================================
// TOOLS PAGE
// =============================================

function toolsPage() {
  heading.textContent = "AI Tools";

  view.innerHTML = `
    <div class="page-content">

      <h1>AI Tools</h1>

      <p>Explore tools powered by AI.</p>

      <div class="tools-grid">

        <button class="tool-card"
          data-prompt="Explain a mathematics problem step by step">
          🧮 Mathematics Solver
        </button>

        <button class="tool-card"
          data-prompt="Help me write an essay">
          ✍️ Writing Assistant
        </button>

        <button class="tool-card"
          data-prompt="Explain programming concepts with examples">
          💻 Coding Assistant
        </button>

        <button class="tool-card"
          data-prompt="Explain science concepts simply">
          🔬 Science Assistant
        </button>

        <button class="tool-card"
          data-prompt="Help me learn English grammar">
          📚 English Learning
        </button>

        <button class="tool-card"
          data-prompt="Explain artificial intelligence and technology">
          🤖 AI & Technology
        </button>

      </div>

    </div>
  `;

  view.querySelectorAll(".tool-card").forEach(button => {
    button.onclick = () => {
      createChat();

      const prompt = document.getElementById("prompt");

      if (prompt) {
        prompt.value = button.dataset.prompt;
      }
    };
  });
}

// =============================================
// ISLAMIC KNOWLEDGE PAGE
// =============================================

function quranPage() {
  heading.textContent = "Islamic Knowledge";

  view.innerHTML = `
    <div class="page-content">
      <h1>Islamic Knowledge</h1>
      <p>Explore Islamic knowledge carefully and responsibly.</p>

      <div class="tools-grid">
        <button class="tool-card" data-prompt="Explain a Quranic topic with a verified reference.">
          Quran
        </button>

        <button class="tool-card" data-prompt="Explain a Hadith topic and its reference, if verified.">
          Hadith
        </button>

        <button class="tool-card" data-prompt="Explain an Islamic topic and distinguish verified sources from explanations.">
          Islamic Questions
        </button>
      </div>

      <p>
        Quran verses, Hadith, Arabic text and references
        must not be invented. Unverified information
        must be clearly identified.
      </p>
    </div>
  `;

  view.querySelectorAll(".tool-card").forEach(button => {
    button.onclick = () => {
      createChat();
      const prompt = document.getElementById("prompt");

      if (prompt) prompt.value = button.dataset.prompt;
    };
  });
}

// =============================================
// SETTINGS
// =============================================

function settingsPage() {
  heading.textContent = "Settings";

  view.innerHTML = `
    <div class="page-content">
      <h1>Settings</h1>

      <label>Language</label>
      <select id="languageSelect">
        <option value="English">English</option>
        <option value="Urdu">Urdu</option>
        <option value="Roman Urdu">Roman Urdu</option>
      </select>

      <br><br>

      <label>Theme</label>
      <select id="themeSelect">
        <option value="dark">Dark</option>
        <option value="light">Light</option>
      </select>

      <br><br>

      <label>Sound</label>
      <select id="soundSelect">
        <option value="true">Enabled</option>
        <option value="false">Disabled</option>
      </select>

      <br><br>

      <button id="saveSettings" class="primary">
        Save Settings
      </button>
    </div>
  `;

  document.getElementById("languageSelect").value = settings.language;
  document.getElementById("themeSelect").value = settings.theme;
  document.getElementById("soundSelect").value = String(settings.sound);

  document.getElementById("saveSettings").onclick = () => {
    settings.language = document.getElementById("languageSelect").value;
    settings.theme = document.getElementById("themeSelect").value;
    settings.sound = document.getElementById("soundSelect").value === "true";

    saveSettings();
    applyTheme();

    notify("Settings saved.");
  };
}

// =============================================
// PLANS
// =============================================

function plansPage() {
  heading.textContent = "Upgrade Plans";

  view.innerHTML = `
    <div class="page-content">
      <h1>Upgrade Plans</h1>

      <div class="tools-grid">
        <div class="tool-card">
          <h2>Free</h2>
          <p>Basic AI access.</p>
        </div>

        <div class="tool-card">
          <h2>Plus</h2>
          <p>Future expanded features.</p>
        </div>

        <div class="tool-card">
          <h2>Pro</h2>
          <p>Future advanced features.</p>
        </div>
      </div>

      <p>No payment system is connected yet.</p>
    </div>
  `;
}

// =============================================
// ACCOUNT
// =============================================

function accountPage() {
  heading.textContent = "Account";

  view.innerHTML = `
    <div class="page-content">
      <h1>Account</h1>

      <div class="tool-card">
        <p>Total chats: ${chats.length}</p>
        <p>Total messages: ${
          chats.reduce((n, c) => n + c.messages.length, 0)
        }</p>
      </div>

      <br>

      <button id="exportChats" class="primary">
        Export Chats
      </button>

      <br><br>

      <button id="clearChats" class="danger">
        Delete All Chats
      </button>
    </div>
  `;

  document.getElementById("exportChats").onclick = () => {
    const blob = new Blob(
      [JSON.stringify(chats, null, 2)],
      { type: "application/json" }
    );

    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");

    a.href = url;
    a.download = "aurevion-chats.json";
    a.click();

    URL.revokeObjectURL(url);
  };

  document.getElementById("clearChats").onclick = () => {
    if (!confirm("Delete all chats?")) return;

    chats = [];
    currentChatId = null;

    saveChats();
    accountPage();
  };
}

// =============================================
// ABOUT
// =============================================

function aboutPage() {
  heading.textContent = "About Aurevion";

  view.innerHTML = `
    <div class="page-content">
      <h1>About Aurevion AI</h1>

      <h2>Fast · Intelligent · Versatile</h2>

      <p>
        Aurevion AI is an AI-powered assistant
        designed for learning, creativity,
        knowledge and productivity.
      </p>

      <h3>Features</h3>

      <ul>
        <li>AI Chat</li>
        <li>Mathematics assistance</li>
        <li>Programming assistance</li>
        <li>Image understanding</li>
        <li>Voice input</li>
        <li>Islamic knowledge assistance</li>
        <li>Multiple languages</li>
      </ul>

      <p>Version 1.0</p>
    </div>
  `;
}

// =============================================
// OWNER SETTINGS
// =============================================

function adminPage() {
  heading.textContent = "Owner Settings";

  view.innerHTML = `
    <div class="page-content">
      <h1>Owner Settings</h1>

      <div class="tool-card">
        <p>Application: Aurevion AI</p>
        <p>Frontend: JavaScript</p>
        <p>Backend: API</p>
        <p>AI Provider: Groq</p>
      </div>

      <br>

      <button id="checkServer" class="primary">
        Check Server
      </button>

      <div id="serverStatus"></div>
    </div>
  `;

  document.getElementById("checkServer").onclick = async () => {
    const status = document.getElementById("serverStatus");
    status.textContent = "Checking...";

    try {
      const response = await fetch("/api/status");
      const data = await response.json();

      status.innerHTML = `
        <div class="tool-card">
          <pre>${escapeHTML(JSON.stringify(data, null, 2))}</pre>
        </div>
      `;
    } catch {
      status.textContent = "Server connection failed.";
    }
  };
}

// =============================================
// MOBILE SIDEBAR
// =============================================

const menuButton = document.getElementById("menu");
const sidebar = document.getElementById("sidebar");

let backdrop = document.getElementById("backdrop");

if (!backdrop) {
  backdrop = document.createElement("div");
  backdrop.id = "backdrop";
  backdrop.className = "backdrop";
  document.body.appendChild(backdrop);
}

function closeSidebar() {
  sidebar?.classList.remove("open");
  backdrop?.classList.remove("show");
}

if (menuButton) {
  menuButton.onclick = () => {
    sidebar?.classList.toggle("open");
    backdrop?.classList.toggle("show");
  };
}

backdrop.onclick = closeSidebar;

// =============================================
// THEME
// =============================================

function applyTheme() {
  document.documentElement.setAttribute("data-theme", settings.theme);

  document.body.classList.toggle(
    "light-theme",
    settings.theme === "light"
  );

  document.body.classList.toggle(
    "dark-theme",
    settings.theme === "dark"
  );
}

// =============================================
// INITIALIZATION
// =============================================

loadData();
applyTheme();

currentChatId = chats.length ? chats[0].id : null;

home();

// =============================================
// END AUREVION AI
// =============================================
