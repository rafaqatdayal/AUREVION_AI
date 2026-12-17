// =============================================
// AUREVION AI - COMPLETE FRONTEND
// =============================================

const view = document.getElementById("view");
const heading = document.getElementById("heading");
const modeSelect = document.getElementById("mode");

const STORAGE_KEY = "aurevion_chats_v2";
const SETTINGS_KEY = "aurevion_settings_v2";
const USAGE_KEY = "aurevion_usage_v1";
const PRO_KEY = "aurevion_pro_v1";

const FREE_DAILY_LIMIT = 15;
const PRO_PRICE_RS = 499;
const PAYMENT_INSTRUCTIONS =
  "Send Rs. 499 via Easypaisa / JazzCash / Bank and message owner Rafaqat Daniyal for your Pro Access Code.";

let chats = [];
let settings = {
  theme: "dark",
  language: "English",
  sound: true
};

let usageData = {
  date: getTodayKey(),
  count: 0
};

let proState = {
  active: false,
  code: "",
  plan: "Free"
};

let currentChatId = null;
let selectedImages = [];
let speech = null;
let isSending = false;

// =============================================
// PLAN & DAILY LIMIT HELPERS (5 FREE / MULTI-LANG)
// =============================================

function getTodayKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function getActiveLanguage() {
  const lang = String(settings?.language || "English").toLowerCase();
  if (lang.includes("urdu") || lang.includes("اردو")) return "Urdu";
  if (lang.includes("spanish") || lang.includes("español") || lang.includes("espanol")) return "Spanish";
  return "English";
}

function getUsageStorageKey() {
  const identity =
    typeof authUser !== "undefined" && authUser?.signedIn && authUser?.email
      ? String(authUser.email).trim().toLowerCase()
      : "guest";
  return `${USAGE_KEY}_${identity}`;
}

function syncDailyUsage() {
  const today = getTodayKey();
  if (!usageData || typeof usageData !== "object") {
    usageData = { date: today, count: 0 };
    saveUsage();
    return;
  }
  if (usageData.date !== today) {
    usageData = { date: today, count: 0 };
    saveUsage();
  } else {
    usageData.count = Math.max(0, Number(usageData.count) || 0);
  }
}

function saveUsage() {
  syncDailyUsage();
  const payload = JSON.stringify(usageData);
  localStorage.setItem(getUsageStorageKey(), payload);
  localStorage.setItem(USAGE_KEY, payload);
}

function loadUsageForCurrentUser() {
  const key = getUsageStorageKey();
  try {
    const raw = localStorage.getItem(key) || localStorage.getItem(USAGE_KEY);
    usageData = {
      date: getTodayKey(),
      count: 0,
      ...(raw ? JSON.parse(raw) : {})
    };
  } catch {
    usageData = { date: getTodayKey(), count: 0 };
  }
  syncDailyUsage();
  saveUsage();
}

function saveProState() {
  localStorage.setItem(PRO_KEY, JSON.stringify(proState));
}

function isProUser() {
  return Boolean(proState && proState.active && proState.code);
}

function getRemainingFreeMessages() {
  syncDailyUsage();
  if (isProUser()) return Infinity;
  return Math.max(0, FREE_DAILY_LIMIT - (Number(usageData.count) || 0));
}

function incrementDailyUsage() {
  syncDailyUsage();
  if (isProUser()) return;
  usageData.count = (Number(usageData.count) || 0) + 1;
  saveUsage();
}

function getLimitReachedMessage() {
  const lang = getActiveLanguage();
  if (lang === "Urdu") {
    return `آج کے ${FREE_DAILY_LIMIT} مفت پیغامات پورے ہو گئے ہیں۔ لامحدود چیٹ کے لیے Rs. ${PRO_PRICE_RS} پرو پلان اپ گریڈ کریں۔`;
  }
  if (lang === "Spanish") {
    return `Has alcanzado tu límite de ${FREE_DAILY_LIMIT} mensajes gratis de hoy. Mejora al Plan Pro por Rs. ${PRO_PRICE_RS} para chatear sin límite.`;
  }
  return `You have reached today's ${FREE_DAILY_LIMIT} free messages limit. Upgrade to the Rs. ${PRO_PRICE_RS} Pro Plan for unlimited chat.`;
}

function openUpgradePrompt(customMessage) {
  const msg = customMessage || getLimitReachedMessage();
  notify(msg);
  showPage("plans");
}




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

  try {
    usageData = {
      date: getTodayKey(),
      count: 0,
      ...JSON.parse(localStorage.getItem(USAGE_KEY))
    };
  } catch {
    usageData = { date: getTodayKey(), count: 0 };
  }
  syncDailyUsage();

  try {
    proState = {
      active: false,
      code: "",
      plan: "Free",
      ...JSON.parse(localStorage.getItem(PRO_KEY))
    };
  } catch {
    proState = { active: false, code: "", plan: "Free" };
  }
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
  }, 3000);
}

// =============================================
// MARKDOWN & EQUATIONS
// =============================================

function formatMathExpression(expr) {
  let out = String(expr || "");

  out = out
    .replace(/\\\[|\\\]|\\\(|\\\)|\$\$/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\\left(?=\s|\[|\(|\{|<|\|)/g, "")
    .replace(/\\right(?=\s|\]|\)|\}|>|\|)/g, "")
    .replace(/\\boxed\{([\s\S]*?)\}/g, `<span class="math-box">$1</span>`)
    .replace(/\\mathbf\{([^}]*)\}/g, "<strong>$1</strong>")
    .replace(/\\mathrm\{([^}]*)\}/g, "$1")
    .replace(/\\text\{([^}]*)\}/g, "$1")
    .replace(/\\vec\{([^}]*)\}/g, "<strong>$1</strong>")
    .replace(/\\hat\{([^}]*)\}/g, "$1")
    .replace(/\\oint/g, "∮")
    .replace(/\\int/g, "∫")
    .replace(/\\partial/g, "∂")
    .replace(/\\nabla/g, "∇")
    .replace(/\\cdot/g, " · ")
    .replace(/\\times/g, " × ")
    .replace(/\\pm/g, " ± ")
    .replace(/\\neq/g, " ≠ ")
    .replace(/\\leq/g, " ≤ ")
    .replace(/\\geq/g, " ≥ ")
    .replace(/\\approx/g, " ≈ ")
    .replace(/\\Rightarrow/g, " ⇒ ")
    .replace(/\\rightarrow|\\to/g, " → ")
    .replace(/\\?frac\{([^{}]*)\}\{([^{}]*)\}/g, "($1 / $2)")
    .replace(/\\?frac\{([^{}]*)\}/g, "($1)")
    .replace(/_\{([^}]*)\}/g, "<sub>$1</sub>")
    .replace(/\^\{([^}]*)\}/g, "<sup>$1</sup>")
    .replace(/_([A-Za-z0-9])/g, "<sub>$1</sub>")
    .replace(/\^([A-Za-z0-9])/g, "<sup>$1</sup>")
    .replace(/;/g, "")
    .replace(/\\/g, "");

  return out.trim();
}

function renderMarkdown(text) {
  let safe = escapeHTML(text);

  safe = safe.replace(/```([\s\S]*?)```/g, (_, code) =>
    `<pre><code>${code}</code></pre>`
  );

  safe = safe.replace(/\$\$([\s\S]*?)\$\$/g, (_, math) =>
    `<div class="math-block">${formatMathExpression(math)}</div>`
  );

  safe = safe.replace(/\\\[([\s\S]*?)\\\]/g, (_, math) =>
    `<div class="math-block">${formatMathExpression(math)}</div>`
  );

  safe = safe.replace(/\\\(([\s\S]*?)\\\)/g, (_, math) =>
    `<span class="math-inline">${formatMathExpression(math)}</span>`
  );

  safe = safe.replace(/^---$/gm, "<hr>");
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

  const remaining = getRemainingFreeMessages();
  const planNote = isProUser()
    ? `Pro Plan Active (Rs. ${PRO_PRICE_RS}) • Unlimited Messages`
    : `Free Plan • ${remaining} of ${FREE_DAILY_LIMIT} messages left today`;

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
            ${escapeHTML(planNote)} • Aurevion AI can make mistakes. Verify important information.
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
      if (!prompt) return;

      prompt.value = btn.dataset.prompt || "";
      prompt.style.height = "auto";
      prompt.style.height = Math.min(prompt.scrollHeight, 150) + "px";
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
  if (!settings.sound) return;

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

  syncDailyUsage();
  if (!isProUser() && usageData.count >= FREE_DAILY_LIMIT) {
    openUpgradePrompt();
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
// REQUEST AI (CHAT & IMAGE SOLVE)
// =============================================

async function requestAI(chat) {
  const container = document.getElementById("messages");

  syncDailyUsage();

  if (typeof getRemainingFreeMessages === "function" && getRemainingFreeMessages() <= 0) {
    openUpgradePrompt();
    return;
  }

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

  const payloadMessages = (chat.messages || []).map(message => {
    const imgs = Array.isArray(message.images) ? message.images : [];
    const hasImages = imgs.length > 0;
    const rawText = String(message.content || "").trim();

    let finalContent = rawText;
    if (message.role === "user" && hasImages) {
      const solveInstruction =
        "Identify everything shown in the image(s) and solve any question, equation, diagram, or problem completely step by step with clear final answers.";
      finalContent = rawText ? `${rawText}\n\n${solveInstruction}` : solveInstruction;
    }

    return {
      role: message.role,
      content: finalContent,
      images: imgs
    };
  });

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        messages: payloadMessages,
        mode: modeSelect?.value || "quick",
        language: settings?.language || "English",
        usedToday: isProUser() ? 0 : (Number(usageData?.count) || 0),
        accessCode: isProUser() ? proState.code : ""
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

    if (response.status === 402 || data.error === "upgrade_required") {
      const loading = container?.querySelector(".loading-message");
      if (loading) loading.remove();

      openUpgradePrompt(
        data.message ||
        `Aaj ki ${FREE_DAILY_LIMIT} free messages ki limit poori ho gayi hai. Rs. ${PRO_PRICE_RS} Pro Plan upgrade karein.`
      );
      return;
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

    incrementDailyUsage();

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
// PLANS (RS. 499 PRO ACTIVATION)
// =============================================

function plansPage() {
  heading.textContent = "Upgrade Plans";
  syncDailyUsage();

  const remaining = getRemainingFreeMessages();
  const statusText = isProUser()
    ? `Active: Pro Plan (Rs. ${PRO_PRICE_RS}) • Code: ${proState.code}`
    : `Current Plan: Free (${usageData.count}/${FREE_DAILY_LIMIT} used today • ${remaining} left)`;

  view.innerHTML = `
    <div class="page-content">
      <h1>Upgrade Plans</h1>
      <p>${escapeHTML(statusText)}</p>

      <div class="tools-grid">
        <div class="tool-card">
          <h2>Free Plan</h2>
          <p>Rs. 0 • ${FREE_DAILY_LIMIT} messages per day</p>
          <p>AI Chat, Image Understanding & Study Modes.</p>
        </div>

        <div class="tool-card">
          <h2>Pro Plan — Rs. ${PRO_PRICE_RS}</h2>
          <p><strong>Unlimited messages</strong> & full access</p>
          <p>Instant activation via Pro Access Code.</p>
          <button id="selectPro499" class="primary">
            Upgrade for Rs. ${PRO_PRICE_RS}
          </button>
        </div>
      </div>

      <br>

      <div class="tool-card" id="proActivationBox">
        <h3>Rs. ${PRO_PRICE_RS} Pro Activation</h3>
        <p>${escapeHTML(PAYMENT_INSTRUCTIONS)}</p>

        <input
          type="text"
          id="proCodeInput"
          placeholder="Enter Pro Access Code (e.g. AUREVION-499)"
          value="${escapeHTML(proState.code || "")}"
        >

        <br><br>

        <button id="activateProBtn" class="primary">
          Verify & Activate Pro
        </button>

        ${isProUser() ? `
          <button id="resetProBtn" class="danger">
            Switch to Free
          </button>
        ` : ""}
      </div>
    </div>
  `;

  document.getElementById("selectPro499").onclick = () => {
    const input = document.getElementById("proCodeInput");
    input?.focus();
    notify(`Rs. ${PRO_PRICE_RS} Pro Plan ke liye payment ke baad access code enter karein.`);
  };

  document.getElementById("activateProBtn").onclick = async () => {
    const codeInput = document.getElementById("proCodeInput");
    const code = (codeInput?.value || "").trim().toUpperCase();

    if (!code) {
      notify("Please enter your Pro access code.");
      return;
    }

    try {
      const res = await fetch("/api/verify-plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code })
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok && data.valid) {
        proState = {
          active: true,
          code,
          plan: data.plan || `Pro (Rs. ${PRO_PRICE_RS})`
        };
        saveProState();
        notify(data.message || "Pro Plan activated!");
        plansPage();
      } else {
        notify(data.message || "Invalid access code.");
      }
    } catch {
      notify("Could not verify code right now. Check server deployment.");
    }
  };

  const resetBtn = document.getElementById("resetProBtn");
  if (resetBtn) {
    resetBtn.onclick = () => {
      proState = { active: false, code: "", plan: "Free" };
      saveProState();
      notify("Switched back to Free Plan.");
      plansPage();
    };
  }
}

// =============================================
// ACCOUNT
// =============================================

function accountPage() {
  heading.textContent = "Account";
  syncDailyUsage();

  const planLabel = isProUser()
    ? `Pro Plan (Rs. ${PRO_PRICE_RS})`
    : `Free Plan (${usageData.count}/${FREE_DAILY_LIMIT} today)`;

  view.innerHTML = `
    <div class="page-content">
      <h1>Account</h1>

      <div class="tool-card">
        <p><strong>Plan:</strong> ${escapeHTML(planLabel)}</p>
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
// AUTH & ACCOUNT SYSTEM (EMAIL + GOOGLE)
// =============================================

const AUTH_KEY = "aurevion_auth_v1";

let authUser = {
  signedIn: false,
  name: "",
  email: "",
  provider: "guest"
};

function safeEscapeHTML(str) {
  if (typeof escapeHTML === "function") {
    return escapeHTML(str);
  }
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeNotify(msg) {
  if (typeof notify === "function") {
    notify(msg);
  } else if (typeof Notify === "function") {
    Notify(msg);
  } else {
    console.log(msg);
  }
}

function saveAuthUser() {
  try {
    localStorage.setItem(AUTH_KEY, JSON.stringify(authUser));
  } catch (err) {
    console.warn("Could not save auth user:", err);
  }
}

function loadAuthUser() {
  try {
    const raw = localStorage.getItem(AUTH_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      authUser = {
        signedIn: Boolean(parsed.signedIn),
        name: String(parsed.name || ""),
        email: String(parsed.email || ""),
        provider: String(parsed.provider || "guest")
      };
    }
  } catch (err) {
    console.warn("Could not load auth user:", err);
  }
}

function getAuthText(key) {
  const lang = typeof getActiveLanguage === "function"
    ? getActiveLanguage()
    : (typeof settings !== "undefined" && settings?.language ? settings.language : "English");

  const dict = {
    English: {
      accountTitle: "Account & Sign In",
      signedInAs: "Signed in",
      guestStatus: "Guest Mode (Local Device)",
      emailLabel: "Email Address",
      nameLabel: "Display Name (Optional)",
      emailBtn: "Continue with Email",
      googleBtn: "Continue with Google",
      signOutBtn: "Sign Out",
      usageLabel: "Daily Messages Used",
      planLabel: "Current Plan",
      invalidEmail: "Please enter a valid email address.",
      signedInNotice: "Signed in successfully.",
      signedOutNotice: "Signed out to Guest mode."
    },
    Urdu: {
      accountTitle: "اکاؤنٹ اور سائن ان",
      signedInAs: "سائن ان شدہ",
      guestStatus: "گیسٹ موڈ (مقامی ڈیوائس)",
      emailLabel: "ای میل ایڈریس",
      nameLabel: "نام (اختیاری)",
      emailBtn: "ای میل کے ساتھ جاری رکھیں",
      googleBtn: "گوگل اکاؤنٹ سے سائن ان کریں",
      signOutBtn: "سائن آؤٹ",
      usageLabel: "آج استعمال شدہ پیغامات",
      planLabel: "موجودہ پلان",
      invalidEmail: "براہِ کرم درست ای میل ایڈریس درج کریں۔",
      signedInNotice: "کامیابی سے سائن ان ہو گیا۔",
      signedOutNotice: "گیسٹ موڈ میں سائن آؤٹ ہو گیا۔"
    },
    Spanish: {
      accountTitle: "Cuenta e Inicio de Sesión",
      signedInAs: "Sesión iniciada",
      guestStatus: "Modo Invitado (Dispositivo Local)",
      emailLabel: "Correo Electrónico",
      nameLabel: "Nombre (Opcional)",
      emailBtn: "Continuar con Correo",
      googleBtn: "Continuar con Google",
      signOutBtn: "Cerrar Sesión",
      usageLabel: "Mensajes Usados Hoy",
      planLabel: "Plan Actual",
      invalidEmail: "Ingresa un correo electrónico válido.",
      signedInNotice: "Sesión iniciada correctamente.",
      signedOutNotice: "Cerraste sesión; ahora estás en modo invitado."
    }
  };

  return dict[lang]?.[key] || dict.English[key] || "";
}

function completeAccountLogin({ email, name, provider }) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  if (!cleanEmail || !cleanEmail.includes("@")) {
    safeNotify(getAuthText("invalidEmail"));
    return false;
  }

  const fallbackName = cleanEmail.split("@")[0].replace(/[._-]+/g, " ");
  const cleanName = String(name || "").trim() || fallbackName || "Aurevion User";

  authUser = {
    signedIn: true,
    name: cleanName,
    email: cleanEmail,
    provider: provider || "email"
  };

  saveAuthUser();
  if (typeof loadUsageForCurrentUser === "function") {
    loadUsageForCurrentUser();
  }

  safeNotify(getAuthText("signedInNotice"));
  accountPage();
  return true;
}

function signOutAccount() {
  authUser = {
    signedIn: false,
    name: "",
    email: "",
    provider: "guest"
  };

  saveAuthUser();
  if (typeof loadUsageForCurrentUser === "function") {
    loadUsageForCurrentUser();
  }

  safeNotify(getAuthText("signedOutNotice"));
  accountPage();
}

// =============================================
// ACCOUNT PAGE (EMAIL + GOOGLE SIGN-IN)
// =============================================

function accountPage() {
  loadAuthUser();
  if (typeof heading !== "undefined" && heading) {
    heading.textContent = getAuthText("accountTitle");
  }
  if (typeof syncDailyUsage === "function") {
    syncDailyUsage();
  }

  const isPro = typeof isProUser === "function" ? isProUser() : false;
  const usedCount = typeof usageData !== "undefined" ? (Number(usageData?.count) || 0) : 0;
  const limitCount = typeof FREE_DAILY_LIMIT !== "undefined" ? FREE_DAILY_LIMIT : 5;
  const planText = isPro ? "Pro (Unlimited)" : `Free (${limitCount}/day)`;
  const usageText = isPro ? `${usedCount} today (Unlimited)` : `${usedCount} / ${limitCount}`;

  if (typeof view === "undefined" || !view) return;

  if (authUser?.signedIn) {
    view.innerHTML = `
      <div class="page-content">
        <div class="account-card">
          <h3>${safeEscapeHTML(authUser.name)}</h3>
          <p><strong>${getAuthText("signedInAs")}:</strong> ${safeEscapeHTML(authUser.email)}</p>
          <p><strong>Provider:</strong> ${safeEscapeHTML(String(authUser.provider || "email").toUpperCase())}</p>
          <p><strong>${getAuthText("planLabel")}:</strong> ${safeEscapeHTML(planText)}</p>
          <p><strong>${getAuthText("usageLabel")}:</strong> ${safeEscapeHTML(usageText)}</p>
          <div style="margin-top: 14px; display: flex; gap: 10px; flex-wrap: wrap;">
            <button id="signOutBtn" class="btn secondary-btn">${getAuthText("signOutBtn")}</button>
            <button id="goPlansFromAccountBtn" class="btn primary-btn">Plans / Upgrade</button>
          </div>
        </div>
      </div>
    `;

    const signOutEl = document.getElementById("signOutBtn");
    if (signOutEl) signOutEl.onclick = () => signOutAccount();

    const plansBtnEl = document.getElementById("goPlansFromAccountBtn");
    if (plansBtnEl) {
      plansBtnEl.onclick = () => {
        if (typeof showPage === "function") showPage("plans");
      };
    }
    return;
  }

  view.innerHTML = `
    <div class="page-content">
      <div class="account-card">
        <p><strong>Status:</strong> ${getAuthText("guestStatus")}</p>
        <p><strong>${getAuthText("planLabel")}:</strong> ${safeEscapeHTML(planText)}</p>
        <p><strong>${getAuthText("usageLabel")}:</strong> ${safeEscapeHTML(usageText)}</p>

        <hr>

        <h4>${getAuthText("emailBtn")}</h4>
        <div style="display: flex; flex-direction: column; gap: 10px; margin-bottom: 14px;">
          <input
            id="authNameInput"
            type="text"
            placeholder="${getAuthText("nameLabel")}"
            value="${safeEscapeHTML(authUser?.name || "")}"
          />
          <input
            id="authEmailInput"
            type="email"
            placeholder="${getAuthText("emailLabel")}"
            value="${safeEscapeHTML(authUser?.email || "")}"
          />
          <button id="emailLoginBtn" class="btn primary-btn">${getAuthText("emailBtn")}</button>
        </div>

        <hr>

        <h4>Google Account</h4>
        <div style="display: flex; flex-direction: column; gap: 10px; margin-top: 8px;">
          <input
            id="googleEmailInput"
            type="email"
            placeholder="Google Gmail (example@gmail.com)"
            value="${safeEscapeHTML(authUser?.provider === "google" ? authUser.email : "")}"
          />
          <button id="googleLoginBtn" class="btn secondary-btn">${getAuthText("googleBtn")}</button>
        </div>
      </div>
    </div>
  `;

  const emailBtn = document.getElementById("emailLoginBtn");
  if (emailBtn) {
    emailBtn.onclick = () => {
      const nameVal = document.getElementById("authNameInput")?.value || "";
      const emailVal = document.getElementById("authEmailInput")?.value || "";
      completeAccountLogin({ name: nameVal, email: emailVal, provider: "email" });
    };
  }

  const googleBtn = document.getElementById("googleLoginBtn");
  if (googleBtn) {
    googleBtn.onclick = () => {
      const gEmailVal = document.getElementById("googleEmailInput")?.value || "";
      const nameVal = document.getElementById("authNameInput")?.value || "";
      completeAccountLogin({ name: nameVal, email: gEmailVal, provider: "google" });
    };
  }
}

// =============================================
// HOOK SHOWPAGE FOR ACCOUNT
// =============================================

function attachAccountShowPageHook() {
  if (typeof showPage === "function" && !showPage._aurevionAccountHooked) {
    const _originalShowPage = showPage;
    const hookedShowPage = function(page) {
      if (page === "account") {
        accountPage();
        return;
      }
      return _originalShowPage.apply(this, arguments);
    };
    hookedShowPage._aurevionAccountHooked = true;
    showPage = hookedShowPage;
  }
}

loadAuthUser();
attachAccountShowPageHook();
setTimeout(attachAccountShowPageHook, 150);
  
// =============================================
// MESSAGE TIMESTAMPS (WHEN SENT / ASKED)
// =============================================

function formatMessageTime(ts) {
  const num = Number(ts);
  if (!num) return "";
  try {
    return new Date(num).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit"
    });
  } catch {
    return "";
  }
}

function attachTimestampsToMessages(chat) {
  const container = document.getElementById("messages");
  if (!container) return;

  const activeChat =
    chat ||
    (typeof getActiveChat === "function" ? getActiveChat() : null) ||
    (typeof currentChat !== "undefined" ? currentChat : null);

  if (!activeChat || !Array.isArray(activeChat.messages)) return;

  const msgEls = container.querySelectorAll(".message:not(.loading-message)");
  msgEls.forEach((el, idx) => {
    const m = activeChat.messages[idx];
    if (!m) return;

    const existing = el.querySelector(".message-time");
    if (existing) existing.remove();

    const formatted = formatMessageTime(m.time || m.timestamp);
    if (!formatted) return;

    const timeBadge = document.createElement("div");
    timeBadge.className = "message-time";
    timeBadge.style.fontSize = "11px";
    timeBadge.style.opacity = "0.7";
    timeBadge.style.marginTop = "4px";
    timeBadge.textContent = formatted;
    el.appendChild(timeBadge);
  });
}

if (typeof home === "function" && !home._aurevionTimestampHooked) {
  const _origHomeForTime = home;
  const hookedHomeForTime = function() {
    const res = _origHomeForTime.apply(this, arguments);
    setTimeout(() => attachTimestampsToMessages(), 0);
    return res;
  };
  hookedHomeForTime._aurevionTimestampHooked = true;
  home = hookedHomeForTime;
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
// =============================================
// SAFE AUTH USER & TOP SIGN IN BUTTON
// =============================================

function getSafeAuthUser() {
  try {
    if (typeof authUser !== "undefined" && authUser && typeof authUser === "object") {
      return authUser;
    }
  } catch (e) {
    // TDZ safe fallback
  }
  if (typeof window !== "undefined" && window.__aurevionAuthUser) {
    return window.__aurevionAuthUser;
  }
  return { signedIn: false, name: "", email: "", provider: "guest" };
}

function ensureTopSignInButton() {
  const host =
    document.querySelector("header") ||
    document.querySelector(".topbar") ||
    document.querySelector(".top-bar") ||
    document.querySelector(".app-header") ||
    document.querySelector(".main-header") ||
    document.body;

  if (!host) return;

  let btn = document.getElementById("aurevionTopSignInBtn");
  if (!btn) {
    btn = document.createElement("button");
    btn.id = "aurevionTopSignInBtn";
    btn.type = "button";
    btn.style.position = "fixed";
    btn.style.top = "12px";
    btn.style.right = "14px";
    btn.style.zIndex = "9999";
    btn.style.padding = "7px 14px";
    btn.style.borderRadius = "8px";
    btn.style.border = "1px solid rgba(255,255,255,0.2)";
    btn.style.background = "#2563eb";
    btn.style.color = "#ffffff";
    btn.style.fontWeight = "600";
    btn.style.fontSize = "13px";
    btn.style.cursor = "pointer";
    btn.style.boxShadow = "0 4px 12px rgba(0,0,0,0.25)";
    document.body.appendChild(btn);
  }

  const currentUser = getSafeAuthUser();
  const isSignedIn = Boolean(currentUser?.signedIn);
  const lang = typeof getActiveLanguage === "function"
    ? getActiveLanguage()
    : (typeof settings !== "undefined" && settings?.language ? settings.language : "English");

  if (isSignedIn) {
    btn.textContent = currentUser.name || currentUser.email || "Account";
  } else if (lang === "Urdu") {
    btn.textContent = "سائن ان";
  } else if (lang === "Spanish") {
    btn.textContent = "Iniciar sesión";
  } else {
    btn.textContent = "Sign In";
  }

  btn.onclick = () => {
    if (typeof accountPage === "function") {
      accountPage();
    } else if (typeof showPage === "function") {
      showPage("account");
    }
  };
}

ensureTopSignInButton();
setTimeout(ensureTopSignInButton, 250);
window.addEventListener("load", ensureTopSignInButton);
    
