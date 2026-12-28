
// =============================================
// AUREVION AI - COMPLETE FRONTEND
// PART 1/5 - CORE SYSTEM
// Owner: Rafaqat Daniyal
// =============================================

"use strict";

// =============================================
// DOM ELEMENTS
// =============================================

const view = document.getElementById("view");
const heading = document.getElementById("heading");
const modeSelect = document.getElementById("mode");

// =============================================
// CONFIGURATION
// =============================================

const STORAGE_KEY = "aurevion_chats_v2";
const SETTINGS_KEY = "aurevion_settings_v2";
const USAGE_KEY = "aurevion_usage_v1";
const PRO_KEY = "aurevion_pro_v1";

const FREE_DAILY_LIMIT = 15;
const PRO_PRICE_RS = 499;

const MAX_IMAGES = 3;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const API_URL = "/api/chat";

// =============================================
// APPLICATION STATE
// =============================================

let chats = [];

let settings = {
  theme: "dark",
  language: "English",
  sound: true
};

let usageData = {
  date: "",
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
// SAFE UTILITIES
// =============================================

function getElement(id) {
  return document.getElementById(id);
}

function makeId() {
  return Date.now().toString(36) +
    Math.random().toString(36).slice(2);
}

function getTodayKey() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    };

    return entities[char];
  });
}

function formatTime(timestamp) {
  try {
    return new Date(timestamp).toLocaleString();
  } catch {
    return "";
  }
}

function getActiveLanguage() {
  const language = String(settings.language || "English").toLowerCase();

  if (language.includes("roman")) return "Roman Urdu";
  if (language.includes("urdu")) return "Urdu";
  if (language.includes("spanish")) return "Spanish";

  return "English";
}

// =============================================
// STORAGE HELPERS
// =============================================

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);

    return value ? JSON.parse(value) : fallback;
  } catch (error) {
    console.error("Storage read error:", key, error);
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error("Storage write error:", key, error);
    notify("Could not save data on this device.");
    return false;
  }
}

// =============================================
// LOAD APPLICATION DATA
// =============================================

function loadData() {
  const savedChats = readStorage(STORAGE_KEY, []);
  chats = Array.isArray(savedChats) ? savedChats : [];

  const savedSettings = readStorage(SETTINGS_KEY, {});

  settings = {
    ...settings,
    ...(savedSettings && typeof savedSettings === "object"
      ? savedSettings
      : {})
  };

  const savedPro = readStorage(PRO_KEY, {});

  proState = {
    ...proState,
    ...(savedPro && typeof savedPro === "object"
      ? savedPro
      : {})
  };

  loadUsageForCurrentUser();

  chats.forEach(chat => {
    if (!Array.isArray(chat.messages)) {
      chat.messages = [];
    }
  });
}

function saveChats() {
  return writeStorage(STORAGE_KEY, chats);
}

function saveSettings() {
  return writeStorage(SETTINGS_KEY, settings);
}

function saveProState() {
  return writeStorage(PRO_KEY, proState);
}

// =============================================
// USER USAGE SYSTEM
// =============================================

function getUsageStorageKey() {
  let identity = "guest";

  if (
    typeof authUser !== "undefined" &&
    authUser &&
    authUser.signedIn &&
    authUser.email
  ) {
    identity = String(authUser.email).trim().toLowerCase();
  }

  return `${USAGE_KEY}_${identity}`;
}

function syncDailyUsage() {
  const today = getTodayKey();

  if (!usageData || usageData.date !== today) {
    usageData = {
      date: today,
      count: 0
    };
  }

  usageData.count = Math.max(
    0,
    Number(usageData.count) || 0
  );
}

function loadUsageForCurrentUser() {
  const key = getUsageStorageKey();

  const saved =
    readStorage(key, null) ||
    readStorage(USAGE_KEY, null);

  usageData = {
    date: getTodayKey(),
    count: 0,
    ...(saved && typeof saved === "object" ? saved : {})
  };

  syncDailyUsage();
  saveUsage();
}

function saveUsage() {
  syncDailyUsage();

  writeStorage(getUsageStorageKey(), usageData);
  writeStorage(USAGE_KEY, usageData);
}

function incrementDailyUsage() {
  if (isProUser()) return;

  syncDailyUsage();

  usageData.count += 1;
  saveUsage();
}

function isProUser() {
  return Boolean(
    proState &&
    proState.active &&
    proState.code
  );
}

function getRemainingFreeMessages() {
  syncDailyUsage();

  if (isProUser()) {
    return Infinity;
  }

  return Math.max(
    0,
    FREE_DAILY_LIMIT - usageData.count
  );
}

function getLimitReachedMessage() {
  const language = getActiveLanguage();

  if (language === "Urdu") {
    return `آج کے ${FREE_DAILY_LIMIT} مفت پیغامات مکمل ہو گئے ہیں۔ پرو پلان کے لیے Rs. ${PRO_PRICE_RS} ادا کریں۔`;
  }

  if (language === "Roman Urdu") {
    return `Aaj ke ${FREE_DAILY_LIMIT} free messages complete ho gaye hain. Pro Plan Rs. ${PRO_PRICE_RS} mein upgrade karein.`;
  }

  if (language === "Spanish") {
    return `You have reached your daily free message limit. Pro Plan: Rs. ${PRO_PRICE_RS}.`;
  }

  return `You have reached today's ${FREE_DAILY_LIMIT} free messages limit. Upgrade to the Rs. ${PRO_PRICE_RS} Pro Plan.`;
}

// =============================================
// NOTIFICATION SYSTEM
// =============================================

function notify(message) {
  let box = getElement("aurevionNotice");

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
      zIndex: "999999",
      maxWidth: "90%",
      textAlign: "center",
      fontSize: "14px",
      boxShadow: "0 4px 20px rgba(0,0,0,.3)"
    });

    document.body.appendChild(box);
  }

  box.textContent = String(message);
  box.style.display = "block";

  clearTimeout(box._timer);

  box._timer = setTimeout(() => {
    box.style.display = "none";
  }, 3500);
}

// =============================================
// CHAT MANAGEMENT
// =============================================

function getCurrentChat() {
  return chats.find(chat => chat.id === currentChatId) || null;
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

  if (typeof home === "function") {
    home();
  }

  return chat;
}

function ensureChat() {
  let chat = getCurrentChat();

  if (!chat) {
    chat = createChat();
  }

  return chat;
}

function openChat(id) {
  const chat = chats.find(item => item.id === id);

  if (!chat) return;

  currentChatId = id;
  selectedImages = [];

  if (typeof home === "function") {
    home();
  }
}

function deleteChat(id) {
  if (!confirm("Delete this chat?")) return;

  chats = chats.filter(chat => chat.id !== id);

  if (currentChatId === id) {
    currentChatId = chats[0]?.id || null;
  }

  saveChats();

  if (typeof home === "function") {
    home();
  }
}

function renameChat(id) {
  const chat = chats.find(item => item.id === id);

  if (!chat) return;

  const newName = prompt(
    "Enter new chat name:",
    chat.title
  );

  if (!newName || !newName.trim()) return;

  chat.title = newName.trim();
  chat.updated = Date.now();

  saveChats();

  if (typeof home === "function") {
    home();
  }
}

// =============================================
// UPGRADE PROMPT
// =============================================

function openUpgradePrompt(customMessage) {
  notify(customMessage || getLimitReachedMessage());

  if (typeof showPage === "function") {
    showPage("plans");
  }
}

// =============================================
// BASIC MARKDOWN RENDERER
// =============================================

function renderMarkdown(value) {
  let safe = escapeHTML(value);

  safe = safe.replace(
    /```([\s\S]*?)```/g,
    (_, code) => `<pre><code>${code}</code></pre>`
  );

  safe = safe.replace(
    /`([^`\n]+)`/g,
    "<code>$1</code>"
  );

  safe = safe.replace(
    /\*\*(.*?)\*\*/g,
    "<strong>$1</strong>"
  );

  safe = safe.replace(
    /\*(.*?)\*/g,
    "<em>$1</em>"
  );

  safe = safe.replace(
    /^### (.+)$/gm,
    "<h3>$1</h3>"
  );

  safe = safe.replace(
    /^## (.+)$/gm,
    "<h2>$1</h2>"
  );

  safe = safe.replace(
    /^# (.+)$/gm,
    "<h1>$1</h1>"
  );

  safe = safe.replace(
    /^---$/gm,
    "<hr>"
  );

  safe = safe.replace(/\n/g, "<br>");

  return safe;
}

// =============================================
// END OF PART 1/5
// NEXT: CHAT UI + HISTORY + MESSAGE RENDERING
// =============================================

// =============================================
// AUREVION AI - PART 2/5
// CHAT UI + HISTORY + MESSAGE RENDERING
// =============================================

// ---------- MESSAGE HELPERS ----------

function addMessage(role, content, extra = {}) {
    const chat = ensureChat();
    if (!chat) return null;

    const message = {
        id: makeId(),
        role,
        content: String(content || ""),
        timestamp: Date.now(),
        ...extra
    };

    chat.messages.push(message);
    chat.updatedAt = Date.now();

    if (role === "user" && chat.title === "New Chat") {
        chat.title = message.content.slice(0, 35) || "New Chat";
    }

    saveChats();
    return message;
}

function updateMessage(messageId, newContent) {
    const chat = getCurrentChat();
    if (!chat) return;

    const message = chat.messages.find(item => item.id === messageId);
    if (!message) return;

    message.content = String(newContent || "");
    saveChats();
}

function removeMessage(messageId) {
    const chat = getCurrentChat();
    if (!chat) return;

    chat.messages = chat.messages.filter(item => item.id !== messageId);
    saveChats();
    renderApp();
}

// ---------- HISTORY UI ----------

function renderHistory() {
    const history = document.getElementById("history");
    if (!history) return;

    const sortedChats = [...chats].sort(
        (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)
    );

    if (!sortedChats.length) {
        history.innerHTML = `
            <div class="history-empty">
                <p>No conversations yet.</p>
            </div>
        `;
        return;
    }

    history.innerHTML = sortedChats.map(chat => `
        <div class="history-item ${chat.id === currentChatId ? "active" : ""}"
             data-chat-id="${escapeHTML(chat.id)}">

            <button class="history-open"
                    data-open-chat="${escapeHTML(chat.id)}"
                    type="button">
                <span class="history-chat-title">
                    ${escapeHTML(chat.title || "New Chat")}
                </span>
            </button>

            <button class="history-delete"
                    data-delete-chat="${escapeHTML(chat.id)}"
                    type="button"
                    aria-label="Delete conversation">
                ×
            </button>
        </div>
    `).join("");
}

// ---------- WELCOME SCREEN ----------

function renderWelcome() {
    const language = getActiveLanguage();

    const welcomeText = language === "ur"
        ? "AUREVION AI میں خوش آمدید"
        : language === "roman"
        ? "AUREVION AI mein khush aamdeed!"
        : "Welcome to AUREVION AI";

    const subtitle = language === "ur"
        ? "آج آپ کیا سیکھنا یا جاننا چاہتے ہیں؟"
        : language === "roman"
        ? "Aaj aap kya seekhna ya janna chahtay hain?"
        : "What would you like to learn or explore today?";

    return `
        <section class="welcome">
            <div class="welcome-logo">✦</div>
            <h2>${escapeHTML(welcomeText)}</h2>
            <p>${escapeHTML(subtitle)}</p>

            <div class="suggestions">
                <button class="suggestion-btn"
                        data-suggestion="Explain artificial intelligence in simple words.">
                    <span>✦</span>
                    <span>Learn about AI</span>
                </button>

                <button class="suggestion-btn"
                        data-suggestion="Teach me English grammar step by step with examples.">
                    <span>📚</span>
                    <span>Learn English</span>
                </button>

                <button class="suggestion-btn"
                        data-suggestion="Help me write a professional website using HTML, CSS and JavaScript.">
                    <span>💻</span>
                    <span>Website Development</span>
                </button>

                <button class="suggestion-btn"
                        data-suggestion="Explain this topic step by step with simple examples.">
                    <span>💡</span>
                    <span>Step-by-step learning</span>
                </button>
            </div>
        </section>
    `;
}

// ---------- MESSAGE ACTIONS ----------

function renderMessageActions(message) {
    if (message.role !== "assistant") return "";

    return `
        <div class="message-actions">
            <button type="button"
                    class="copy-message"
                    data-copy-message="${escapeHTML(message.id)}"
                    title="Copy response">
                Copy
            </button>

            <button type="button"
                    class="speak-message"
                    data-speak-message="${escapeHTML(message.id)}"
                    title="Read aloud">
                Speak
            </button>
        </div>
    `;
}

// ---------- SINGLE MESSAGE ----------

function renderSingleMessage(message) {
    const isUser = message.role === "user";
    const roleName = isUser ? "You" : "AUREVION AI";

    const imageHTML = Array.isArray(message.images)
        ? message.images.map(imageData => `
            <img class="message-image"
                 src="${imageData}"
                 alt="Uploaded image"
                 loading="lazy">
        `).join("")
        : "";

    const contentHTML = isUser
        ? `<div class="message-text">${escapeHTML(message.content).replace(/\n/g, "<br>")}</div>`
        : `<div class="message-text">${renderMarkdown(message.content)}</div>`;

    return `
        <article class="message ${isUser ? "user-message" : "ai-message"}"
                 data-message-id="${escapeHTML(message.id || "")}">

            <div class="message-avatar">
                ${isUser ? "You" : "✦"}
            </div>

            <div class="message-body">
                <div class="message-label">${roleName}</div>

                ${imageHTML}

                <div class="message-content">
                    ${contentHTML}
                </div>

                ${renderMessageActions(message)}
            </div>
        </article>
    `;
}

// ---------- CHAT MESSAGES ----------

function renderMessages() {
    const chat = getCurrentChat();

    if (!chat || !Array.isArray(chat.messages) || chat.messages.length === 0) {
        return renderWelcome();
    }

    return `
        <section class="messages">
            ${chat.messages.map(renderSingleMessage).join("")}
        </section>
    `;
}

// ---------- IMAGE PREVIEW ----------

function renderImagePreviews() {
    const preview = document.getElementById("imagePreview");
    if (!preview) return;

    if (!selectedImages.length) {
        preview.innerHTML = "";
        preview.style.display = "none";
        return;
    }

    preview.style.display = "flex";

    preview.innerHTML = selectedImages.map((item, index) => `
        <div class="image-preview-item">
            <img src="${item.data}" alt="Selected image">

            <button type="button"
                    data-remove-image="${index}"
                    aria-label="Remove image">
                ×
            </button>
        </div>
    `).join("");
}

// ---------- CHAT COMPOSER ----------

function renderComposer() {
    return `
        <div class="composer-wrap">
            <div id="imagePreview" class="image-preview"></div>

            <div class="composer">
                <input type="file"
                       id="imageInput"
                       accept="image/*"
                       multiple
                       hidden>

                <button type="button"
                        id="attachButton"
                        class="attach-btn"
                        title="Attach images">
                    +
                </button>

                <textarea id="messageInput"
                          rows="1"
                          maxlength="20000"
                          placeholder="Ask AUREVION AI anything..."></textarea>

                <button type="button"
                        id="voiceButton"
                        class="voice-btn"
                        title="Voice input">
                    🎙
                </button>

                <button type="button"
                        id="sendButton"
                        class="send-btn"
                        title="Send message">
                    ➤
                </button>
            </div>

            <p class="composer-note">
                AUREVION AI can make mistakes. Check important information.
            </p>
        </div>
    `;
}

// ---------- MAIN APP RENDER ----------

function renderApp() {
    if (!view) {
        console.error("AUREVION AI: #view element not found.");
        return;
    }

    ensureChat();

    const chat = getCurrentChat();

    if (heading) {
        heading.textContent = chat && chat.messages.length
            ? (chat.title || "Chat")
            : "AUREVION AI";
    }

    view.innerHTML = `
        <div class="aurevion-layout">
            <main class="chat-main">
                <div class="chat-messages-area" id="messagesArea">
                    ${renderMessages()}
                </div>

                ${renderComposer()}
            </main>
        </div>
    `;

    renderHistory();
    renderImagePreviews();

    const messagesArea = document.getElementById("messagesArea");
    if (messagesArea) {
        messagesArea.scrollTop = messagesArea.scrollHeight;
    }
}

// ---------- IMAGE READING ----------

function readImageFile(file) {
    return new Promise((resolve, reject) => {
        if (!file || !file.type.startsWith("image/")) {
            reject(new Error("Please select a valid image."));
            return;
        }

        if (file.size > MAX_IMAGE_SIZE) {
            reject(new Error("Image must be 5 MB or smaller."));
            return;
        }

        const reader = new FileReader();

        reader.onload = () => {
            resolve({
                name: file.name,
                type: file.type,
                data: reader.result
            });
        };

        reader.onerror = () => {
            reject(new Error("Could not read this image."));
        };

        reader.readAsDataURL(file);
    });
}

// ---------- ADD SELECTED IMAGES ----------

async function addSelectedImages(fileList) {
    const files = Array.from(fileList || []);

    if (!files.length) return;

    for (const file of files) {
        if (selectedImages.length >= MAX_IMAGES) {
            notify("You can attach up to 3 images.");
            break;
        }

        try {
            const image = await readImageFile(file);
            selectedImages.push(image);
        } catch (error) {
            notify(error.message || "Image upload failed.");
        }
    }

    renderImagePreviews();
}

// ---------- REMOVE SELECTED IMAGE ----------

function removeSelectedImage(index) {
    if (index < 0 || index >= selectedImages.length) return;

    selectedImages.splice(index, 1);
    renderImagePreviews();
}

// =============================================
// END OF PART 2/5
// NEXT: AI REQUEST + SEND MESSAGE + ERROR HANDLING
// =============================================

// =============================================
// AUREVION AI - PART 3/5
// AI REQUEST + SEND MESSAGE + ERROR HANDLING
// =============================================

// ---------- EXTRACT AI RESPONSE ----------

function extractAIResponse(data) {
    if (!data || typeof data !== "object") {
        throw new Error("Invalid response received from AI server.");
    }

    if (data.error) {
        const errorMessage = typeof data.error === "string"
            ? data.error
            : data.error.message;

        throw new Error(errorMessage || "AI server returned an error.");
    }

    const content =
        data.choices?.[0]?.message?.content ??
        data.reply ??
        data.response ??
        data.answer ??
        data.message;

    if (typeof content === "string" && content.trim()) {
        return content.trim();
    }

    if (Array.isArray(content)) {
        const textContent = content
            .filter(item => item && item.type === "text")
            .map(item => item.text || "")
            .join("\n")
            .trim();

        if (textContent) return textContent;
    }

    throw new Error("AI returned an empty response. Please try again.");
}

// ---------- AI SERVER REQUEST ----------

async function requestAI(messages, images = []) {
    if (!Array.isArray(messages) || messages.length === 0) {
        throw new Error("No messages available to send.");
    }

    const cleanMessages = messages.map(message => ({
        role: message.role,
        content: String(message.content || "")
    }));

    const payload = {
        messages: cleanMessages,
        images: images,
        mode: modeSelect ? modeSelect.value : "normal",
        language: getActiveLanguage()
    };

    let response;

    try {
        response = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        });
    } catch (error) {
        if (error.name === "AbortError") {
            throw new Error("Request timed out. Please try again.");
        }

        throw new Error(
            "Failed to connect to the AI server. Check your internet and backend deployment."
        );
    }

    let data;

    try {
        data = await response.json();
    } catch (error) {
        throw new Error(
            "AI server returned an invalid response. Please check the backend."
        );
    }

    if (!response.ok) {
        const serverMessage =
            data?.error?.message ||
            data?.error ||
            data?.message ||
            "";

        if (response.status === 429) {
            throw new Error(
                "AUREVION AI — Temporary Usage Limit. Please wait and try again later."
            );
        }

        if (response.status === 402) {
            throw new Error(
                "Your current AI usage limit has been reached."
            );
        }

        if (response.status === 401 || response.status === 403) {
            throw new Error(
                "AI server authentication failed. Please check the API key settings."
            );
        }

        throw new Error(
            typeof serverMessage === "string" && serverMessage
                ? serverMessage
                : `AI server error (${response.status}). Please try again.`
        );
    }

    return extractAIResponse(data);
}

// ---------- LOADING INDICATOR ----------

function showTypingIndicator() {
    const area = document.getElementById("messagesArea");
    if (!area) return;

    const existing = document.getElementById("aiTypingIndicator");
    if (existing) existing.remove();

    const indicator = document.createElement("div");

    indicator.id = "aiTypingIndicator";
    indicator.className = "message ai-message typing-message";

    indicator.innerHTML = `
        <div class="message-avatar">✦</div>
        <div class="message-body">
            <div class="message-label">AUREVION AI</div>
            <div class="typing-indicator">
                <span></span>
                <span></span>
                <span></span>
            </div>
            <p>Thinking...</p>
        </div>
    `;

    area.appendChild(indicator);
    area.scrollTop = area.scrollHeight;
}

// ---------- REMOVE LOADING INDICATOR ----------

function hideTypingIndicator() {
    const indicator = document.getElementById("aiTypingIndicator");

    if (indicator) {
        indicator.remove();
    }
}

// ---------- DISABLE COMPOSER ----------

function setComposerDisabled(disabled) {
    const input = document.getElementById("messageInput");
    const sendButton = document.getElementById("sendButton");
    const attachButton = document.getElementById("attachButton");

    if (input) input.disabled = disabled;
    if (sendButton) sendButton.disabled = disabled;
    if (attachButton) attachButton.disabled = disabled;

    if (sendButton) {
        sendButton.textContent = disabled ? "..." : "➤";
    }
}

// ---------- SEND MESSAGE ----------

async function sendMessage(textOverride = null) {
    if (isSending) return;

    const input = document.getElementById("messageInput");

    const messageText = typeof textOverride === "string"
        ? textOverride.trim()
        : (input ? input.value.trim() : "");

    const hasImages = selectedImages.length > 0;

    if (!messageText && !hasImages) {
        notify("Please enter a message or attach an image.");
        return;
    }

    if (!isProUser() && getRemainingFreeMessages() <= 0) {
        notify(getLimitReachedMessage());
        openUpgradePrompt();
        return;
    }

    const attachedImages = selectedImages.map(item => item.data);

    const chat = ensureChat();
    if (!chat) {
        notify("Could not create a conversation.");
        return;
    }

    const userMessage = addMessage(
        "user",
        messageText || "Please explain this image.",
        { images: attachedImages }
    );

    if (!userMessage) {
        notify("Could not save your message.");
        return;
    }

    selectedImages = [];

    isSending = true;

    renderApp();
    setComposerDisabled(true);
    showTypingIndicator();

    try {
        const currentChat = getCurrentChat();

        const messages = currentChat.messages.map(message => ({
            role: message.role,
            content: message.content
        }));

        const lastMessageImages = userMessage.images || [];

        const aiResponse = await requestAI(
            messages,
            lastMessageImages
        );

        addMessage("assistant", aiResponse);

        if (!isProUser()) {
            incrementDailyUsage();
        }

        saveChats();

        hideTypingIndicator();
        renderApp();

    } catch (error) {
        hideTypingIndicator();

        console.error("AUREVION AI request error:", error);

        notify(
            error.message || "Something went wrong. Please try again."
        );

        renderApp();

    } finally {
        isSending = false;
        setComposerDisabled(false);

        const messageInput = document.getElementById("messageInput");

        if (messageInput) {
            messageInput.focus();
        }
    }
}

// =============================================
// END OF PART 3/5
// NEXT: SETTINGS + LANGUAGE + THEME + ACCOUNT UI
// =============================================

// =============================================
// AUREVION AI - PART 4/5
// SETTINGS + LANGUAGE + THEME + ACCOUNT
// =============================================

// ---------- DEFAULT SETTINGS ----------

function getDefaultSettings() {
    return {
        theme: "dark",
        language: "en",
        sound: true,
        enterToSend: true,
        modelMode: "normal"
    };
}

// ---------- UPDATE SETTINGS ----------

function updateSetting(key, value) {
    settings[key] = value;
    saveSettings();

    if (key === "theme") {
        applyTheme();
    }

    if (key === "language") {
        applyLanguage();
    }

    if (key === "modelMode" && modeSelect) {
        modeSelect.value = value;
    }
}

// ---------- THEME ----------

function applyTheme() {
    const theme = settings.theme === "light" ? "light" : "dark";

    document.documentElement.setAttribute("data-theme", theme);
    document.body.classList.toggle("light-theme", theme === "light");
    document.body.classList.toggle("dark-theme", theme === "dark");

    const themeButton = document.getElementById("themeToggle");

    if (themeButton) {
        themeButton.textContent = theme === "dark" ? "☀" : "☾";
    }
}

function toggleTheme() {
    settings.theme = settings.theme === "dark" ? "light" : "dark";

    saveSettings();
    applyTheme();
    notify(`Theme changed to ${settings.theme}.`);
}

// ---------- LANGUAGE ----------

function applyLanguage() {
    const language = settings.language || "en";

    if (document.documentElement) {
        document.documentElement.lang =
            language === "ur" ? "ur" : "en";

        document.documentElement.dir =
            language === "ur" ? "rtl" : "ltr";
    }

    const languageSelect = document.getElementById("languageSelect");

    if (languageSelect) {
        languageSelect.value = language;
    }

    renderApp();
}

function changeLanguage(language) {
    const supportedLanguages = ["en", "ur", "roman"];

    if (!supportedLanguages.includes(language)) {
        notify("Unsupported language.");
        return;
    }

    settings.language = language;
    saveSettings();
    applyLanguage();

    notify("Language updated successfully.");
}

// ---------- SETTINGS PAGE ----------

function renderSettingsPage() {
    const language = settings.language || "en";
    const theme = settings.theme || "dark";

    view.innerHTML = `
        <section class="settings-page">

            <div class="settings-header">
                <h2>Settings</h2>
                <p>Customize your AUREVION AI experience.</p>
            </div>

            <div class="settings-card">
                <h3>Appearance</h3>

                <label for="themeSelect">Theme</label>

                <select id="themeSelect">
                    <option value="dark" ${theme === "dark" ? "selected" : ""}>
                        Dark
                    </option>
                    <option value="light" ${theme === "light" ? "selected" : ""}>
                        Light
                    </option>
                </select>
            </div>

            <div class="settings-card">
                <h3>Language</h3>

                <label for="languageSelect">Response language</label>

                <select id="languageSelect">
                    <option value="en" ${language === "en" ? "selected" : ""}>
                        English
                    </option>

                    <option value="ur" ${language === "ur" ? "selected" : ""}>
                        اردو
                    </option>

                    <option value="roman" ${language === "roman" ? "selected" : ""}>
                        Roman Urdu
                    </option>
                </select>
            </div>

            <div class="settings-card">
                <h3>Chat Preferences</h3>

                <label class="setting-option">
                    <span>Enter to send message</span>
                    <input type="checkbox"
                           id="enterToSend"
                           ${settings.enterToSend !== false ? "checked" : ""}>
                </label>

                <label class="setting-option">
                    <span>Sound notifications</span>
                    <input type="checkbox"
                           id="soundToggle"
                           ${settings.sound !== false ? "checked" : ""}>
                </label>
            </div>

            <div class="settings-card">
                <h3>AI Mode</h3>

                <label for="settingsMode">Response mode</label>

                <select id="settingsMode">
                    <option value="normal">Normal Answer</option>
                    <option value="quick">Quick Answer</option>
                    <option value="detailed">Detailed Answer</option>
                    <option value="step">Step-by-Step Answer</option>
                </select>
            </div>

            <div class="settings-card">
                <h3>About AUREVION AI</h3>
                <p>AI-powered learning and assistance.</p>
                <p>Owner: Rafaqat Daniyal</p>
                <p>AI Provider: Groq</p>
                <p>Version: 1.0</p>
            </div>

            <button type="button"
                    id="backToChat"
                    class="settings-back-btn">
                Back to Chat
            </button>

        </section>
    `;

    const mode = document.getElementById("settingsMode");

    if (mode) {
        mode.value = settings.modelMode || "normal";
    }
}

// ---------- PRO PLAN INFORMATION ----------

function renderPlanPage() {
    const pro = isProUser();
    const remaining = getRemainingFreeMessages();

    view.innerHTML = `
        <section class="plans-page">

            <div class="plans-header">
                <h2>AUREVION AI Plans</h2>
                <p>Choose the plan that suits your needs.</p>
            </div>

            <div class="plan-card">
                <h3>Free Plan</h3>

                <div class="plan-price">Rs. 0</div>

                <p>Daily message limit: ${FREE_DAILY_LIMIT}</p>

                <p>Remaining today: ${remaining}</p>

                <p>AI chat and basic features.</p>

                <span class="plan-status">
                    ${pro ? "Available" : "Current plan"}
                </span>
            </div>

            <div class="plan-card pro-plan">
                <h3>AUREVION PRO</h3>

                <div class="plan-price">
                    Rs. ${PRO_PRICE_RS}
                    <small>/ month</small>
                </div>

                <ul>
                    <li>Higher usage access</li>
                    <li>Enhanced AI experience</li>
                    <li>Image understanding</li>
                    <li>Detailed answers</li>
                </ul>

                <p class="plan-status">
                    ${pro ? "Pro access active" : "Contact owner for subscription"}
                </p>

                <button type="button"
                        id="proContactButton"
                        class="pro-button">
                    Contact Owner
                </button>
            </div>

            <p class="plan-note">
                Pro access and payments must be verified securely by the website owner.
                This page does not process payments.
            </p>

            <button type="button"
                    id="planBackButton"
                    class="settings-back-btn">
                Back to Chat
            </button>

        </section>
    `;
}

// ---------- ACCOUNT PAGE ----------

function renderAccountPage() {
    const pro = isProUser();

    view.innerHTML = `
        <section class="account-page">

            <div class="account-header">
                <div class="account-avatar">✦</div>
                <h2>AUREVION AI Account</h2>
                <p>Manage your app preferences.</p>
            </div>

            <div class="account-card">
                <h3>Account Information</h3>
                <p>Application: AUREVION AI</p>
                <p>Owner: Rafaqat Daniyal</p>
                <p>Provider: Groq</p>
            </div>

            <div class="account-card">
                <h3>Subscription</h3>
                <p>Current access: ${pro ? "Pro" : "Free"}</p>
                <p>Daily free limit: ${FREE_DAILY_LIMIT}</p>
            </div>

            <button type="button"
                    id="accountPlansButton">
                View Plans
            </button>

            <button type="button"
                    id="accountSettingsButton">
                Settings
            </button>

            <button type="button"
                    id="accountChatButton">
                Back to Chat
            </button>

        </section>
    `;
}

// ---------- PAGE NAVIGATION ----------

function showAppPage(page) {
    const validPages = ["chat", "settings", "plans", "account"];

    if (!validPages.includes(page)) {
        page = "chat";
    }

    if (page === "settings") {
        renderSettingsPage();
        return;
    }

    if (page === "plans") {
        renderPlanPage();
        return;
    }

    if (page === "account") {
        renderAccountPage();
        return;
    }

    renderApp();
}

// ---------- END OF PART 4 ----------
// NEXT: EVENTS + VOICE + REGENERATE + APP INITIALIZATION
// =============================================

// =============================================
// AUREVION AI - PART 5/5
// EVENTS + VOICE + REGENERATE + INITIALIZATION
// =============================================

// ---------- COPY MESSAGE ----------

async function copyMessage(messageId) {
    const chat = getCurrentChat();
    if (!chat) return;

    const message = chat.messages.find(item => item.id === messageId);
    if (!message) return;

    try {
        await navigator.clipboard.writeText(message.content);
        notify("Response copied successfully.");
    } catch (error) {
        const textArea = document.createElement("textarea");
        textArea.value = message.content;
        document.body.appendChild(textArea);
        textArea.select();

        try {
            document.execCommand("copy");
            notify("Response copied successfully.");
        } catch (copyError) {
            notify("Could not copy response.");
        }

        textArea.remove();
    }
}

// ---------- SPEAK MESSAGE ----------

function speakMessage(messageId) {
    const chat = getCurrentChat();
    if (!chat) return;

    const message = chat.messages.find(item => item.id === messageId);
    if (!message) return;

    if (!("speechSynthesis" in window)) {
        notify("Speech is not supported by this browser.");
        return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(message.content);

    utterance.lang =
        settings.language === "ur" ? "ur-PK" : "en-US";

    utterance.rate = 1;
    utterance.pitch = 1;

    speech = utterance;
    window.speechSynthesis.speak(utterance);
}

// ---------- STOP SPEAKING ----------

function stopSpeaking() {
    if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
    }
}

// ---------- VOICE INPUT ----------

function startVoiceInput() {
    const SpeechRecognition =
        window.SpeechRecognition ||
        window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
        notify("Voice input is not supported in this browser.");
        return;
    }

    if (speech && typeof speech.stop === "function") {
        try {
            speech.stop();
        } catch (error) {}
    }

    const recognition = new SpeechRecognition();

    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.lang =
        settings.language === "ur"
            ? "ur-PK"
            : settings.language === "roman"
            ? "ur-PK"
            : "en-US";

    recognition.onstart = () => {
        notify("Listening...");
    };

    recognition.onresult = event => {
        const transcript = event.results?.[0]?.[0]?.transcript;

        const input = document.getElementById("messageInput");

        if (input && transcript) {
            input.value = (
                input.value ? input.value + " " : ""
            ) + transcript;

            input.focus();
        }
    };

    recognition.onerror = event => {
        console.error("Voice recognition error:", event.error);
        notify("Voice input could not start. Check microphone permission.");
    };

    recognition.onend = () => {
        console.log("Voice input ended.");
    };

    speech = recognition;

    try {
        recognition.start();
    } catch (error) {
        notify("Voice input is already running.");
    }
}

// ---------- REGENERATE AI RESPONSE ----------

async function regenerateResponse() {
    if (isSending) return;

    const chat = getCurrentChat();

    if (!chat || !chat.messages.length) {
        notify("No response available to regenerate.");
        return;
    }

    const lastMessage = chat.messages[chat.messages.length - 1];

    if (lastMessage.role === "assistant") {
        chat.messages.pop();
    }

    const lastUserMessage = [...chat.messages]
        .reverse()
        .find(message => message.role === "user");

    if (!lastUserMessage) {
        notify("No user message found.");
        return;
    }

    if (!isProUser() && getRemainingFreeMessages() <= 0) {
        notify(getLimitReachedMessage());
        openUpgradePrompt();
        return;
    }

    const images = lastUserMessage.images || [];

    isSending = true;
    saveChats();
    renderApp();
    setComposerDisabled(true);
    showTypingIndicator();

    try {
        const messages = chat.messages.map(message => ({
            role: message.role,
            content: String(message.content || "")
        }));

        const answer = await requestAI(messages, images);

        addMessage("assistant", answer);

        if (!isProUser()) {
            incrementDailyUsage();
        }

        saveChats();
        notify("New response generated.");

    } catch (error) {
        console.error("Regenerate error:", error);
        notify(error.message || "Could not regenerate response.");

    } finally {
        hideTypingIndicator();
        isSending = false;
        renderApp();
        setComposerDisabled(false);
    }
}

// ---------- NEW CHAT ----------

function startNewChat() {
    stopSpeaking();

    selectedImages = [];

    createChat();
    renderApp();

    notify("New chat started.");
}

// ---------- CONTACT OWNER ----------

function contactOwner() {
    notify("Please contact the website owner for subscription information.");
}

// ---------- EVENT HANDLERS ----------

function handleAppClick(event) {
    const target = event.target;

    if (!(target instanceof Element)) return;

    const suggestion = target.closest("[data-suggestion]");

    if (suggestion) {
        sendMessage(suggestion.dataset.suggestion);
        return;
    }

    const openChatButton = target.closest("[data-open-chat]");

    if (openChatButton) {
        openChat(openChatButton.dataset.openChat);
        renderApp();
        return;
    }

    const deleteButton = target.closest("[data-delete-chat]");

    if (deleteButton) {
        const id = deleteButton.dataset.deleteChat;

        if (confirm("Delete this conversation?")) {
            deleteChat(id);
            renderApp();
        }

        return;
    }

    const removeImageButton = target.closest("[data-remove-image]");

    if (removeImageButton) {
        removeSelectedImage(
            Number(removeImageButton.dataset.removeImage)
        );
        return;
    }

    const copyButton = target.closest("[data-copy-message]");

    if (copyButton) {
        copyMessage(copyButton.dataset.copyMessage);
        return;
    }

    const speakButton = target.closest("[data-speak-message]");

    if (speakButton) {
        speakMessage(speakButton.dataset.speakMessage);
        return;
    }

    if (target.closest("#sendButton")) {
        sendMessage();
        return;
    }

    if (target.closest("#attachButton")) {
        document.getElementById("imageInput")?.click();
        return;
    }

    if (target.closest("#voiceButton")) {
        startVoiceInput();
        return;
    }

    if (target.closest("#newChatButton")) {
        startNewChat();
        return;
    }

    if (target.closest("#settingsButton")) {
        showAppPage("settings");
        return;
    }

    if (target.closest("#plansButton")) {
        showAppPage("plans");
        return;
    }

    if (target.closest("#accountButton")) {
        showAppPage("account");
        return;
    }

    if (target.closest("#themeToggle")) {
        toggleTheme();
        return;
    }

    if (target.closest("#backToChat") ||
        target.closest("#planBackButton") ||
        target.closest("#accountChatButton")) {
        showAppPage("chat");
        return;
    }

    if (target.closest("#accountPlansButton")) {
        showAppPage("plans");
        return;
    }

    if (target.closest("#accountSettingsButton")) {
        showAppPage("settings");
        return;
    }

    if (target.closest("#proContactButton")) {
        contactOwner();
        return;
    }
}

// ---------- INPUT EVENTS ----------

function handleAppChange(event) {
    const target = event.target;

    if (!(target instanceof Element)) return;

    if (target.id === "imageInput") {
        addSelectedImages(target.files);
        target.value = "";
        return;
    }

    if (target.id === "themeSelect") {
        updateSetting("theme", target.value);
        return;
    }

    if (target.id === "languageSelect") {
        changeLanguage(target.value);
        return;
    }

    if (target.id === "enterToSend") {
        updateSetting("enterToSend", target.checked);
        return;
    }

    if (target.id === "soundToggle") {
        updateSetting("sound", target.checked);
        return;
    }

    if (target.id === "settingsMode") {
        settings.modelMode = target.value;
        saveSettings();

        if (modeSelect) {
            modeSelect.value = target.value;
        }

        return;
    }
}

// ---------- KEYBOARD EVENTS ----------

function handleAppKeydown(event) {
    const target = event.target;

    if (!target || target.id !== "messageInput") return;

    if (
        event.key === "Enter" &&
        !event.shiftKey &&
        settings.enterToSend !== false
    ) {
        event.preventDefault();
        sendMessage();
    }
}

// ---------- INITIALIZE SETTINGS ----------

function initializeSettings() {
    settings = {
        ...getDefaultSettings(),
        ...(settings || {})
    };

    applyTheme();

    if (modeSelect) {
        modeSelect.value = settings.modelMode || "normal";
    }
}

// ---------- INITIALIZE APP ----------

function initializeAurevionAI() {
    if (window.__aurevionInitialized) return;

    window.__aurevionInitialized = true;

    loadData();

    initializeSettings();

    ensureChat();

    document.addEventListener("click", handleAppClick);
    document.addEventListener("change", handleAppChange);
    document.addEventListener("keydown", handleAppKeydown);

    renderApp();

    console.log("AUREVION AI initialized successfully.");
}

// ---------- START APP ----------

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        initializeAurevionAI,
        { once: true }
    );
} else {
    initializeAurevionAI();
}

// =============================================
// AUREVION AI - ALL 5 PARTS COMPLETED
// =============================================
