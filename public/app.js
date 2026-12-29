
// =============================================
// AUREVION AI — NEW COMPLETE APP.JS
// STEP 1 OF 5 — CORE SYSTEM
// Owner: Rafaqat Daniyal
// =============================================

"use strict";

// ---------------------------------------------
// DOM ELEMENTS
// ---------------------------------------------

const view = document.getElementById("view");
const heading = document.getElementById("heading");
const modeSelect = document.getElementById("mode");
const sidebar = document.getElementById("sidebar");

const STORAGE_KEY = "aurevion_chats_v1";
const SETTINGS_KEY = "aurevion_settings_v1";
const IMAGE_USAGE_KEY = "aurevion_image_usage_v1";

const API_URL = "/api/chat";

const MAX_IMAGES_PER_MESSAGE = 3;
const MAX_IMAGES_PER_24_HOURS = 3;
const IMAGE_LIMIT_WINDOW = 24 * 60 * 60 * 1000;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

let chats = [];
let currentChatId = null;
let selectedImages = [];
let isSending = false;
let isVoiceListening = false;
let speechRecognition = null;


// ---------------------------------------------
// ID GENERATOR
// ---------------------------------------------

function makeId() {
    return (
        Date.now().toString(36) +
        Math.random().toString(36).slice(2, 9)
    );
}


// ---------------------------------------------
// SAFE LOCAL STORAGE
// ---------------------------------------------

function readStorage(key, fallback) {
    try {
        const value = localStorage.getItem(key);

        return value ? JSON.parse(value) : fallback;
    } catch (error) {
        console.error("Storage read error:", error);
        return fallback;
    }
}

function writeStorage(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch (error) {
        console.error("Storage write error:", error);
        return false;
    }
}


// ---------------------------------------------
// CHAT STORAGE
// ---------------------------------------------

function loadChats() {
    const saved = readStorage(STORAGE_KEY, []);

    chats = Array.isArray(saved) ? saved : [];

    return chats;
}

function saveChats() {
    return writeStorage(STORAGE_KEY, chats);
}

function loadSettings() {
    return readStorage(SETTINGS_KEY, {
        language: "auto",
        theme: "dark",
        sound: true
    });
}

function saveSettings(settings) {
    return writeStorage(SETTINGS_KEY, settings);
}


// ---------------------------------------------
// CHAT MANAGEMENT
// ---------------------------------------------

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

    return chat;
}

function getCurrentChat() {
    return chats.find(chat => chat.id === currentChatId) || null;
}

function getChatById(id) {
    return chats.find(chat => chat.id === id) || null;
}

function selectChat(id) {
    const chat = getChatById(id);

    if (!chat) return false;

    currentChatId = id;
    return true;
}

function updateChat(chat) {
    if (!chat) return;

    chat.updated = Date.now();
    saveChats();
}

function deleteCurrentChat() {
    if (!currentChatId) return;

    chats = chats.filter(chat => chat.id !== currentChatId);
    currentChatId = null;

    saveChats();

    createChat();
    renderApp();
}

function clearChat() {
    const chat = getCurrentChat();

    if (!chat) return;

    chat.messages = [];
    chat.title = "New Chat";

    updateChat(chat);
    renderApp();
}


// ---------------------------------------------
// NOTIFICATION SYSTEM
// ---------------------------------------------

function notify(message) {
    let notification = document.getElementById("aurevionNotice");

    if (!notification) {
        notification = document.createElement("div");
        notification.id = "aurevionNotice";
        notification.className = "aurevion-notice";

        document.body.appendChild(notification);
    }

    notification.textContent = String(message);
    notification.classList.add("show");

    clearTimeout(notification._timer);

    notification._timer = setTimeout(() => {
        notification.classList.remove("show");
    }, 3000);
}


// ---------------------------------------------
// IMAGE QUOTA — 3 IMAGES / 24 HOURS
// ---------------------------------------------

function getImageUsage() {
    const saved = readStorage(IMAGE_USAGE_KEY, []);

    if (!Array.isArray(saved)) return [];

    const now = Date.now();

    return saved.filter(timestamp =>
        typeof timestamp === "number" &&
        now - timestamp < IMAGE_LIMIT_WINDOW &&
        now >= timestamp
    );
}

function getImageQuota() {
    const used = getImageUsage().length;

    return {
        used,
        remaining: Math.max(
            0,
            MAX_IMAGES_PER_24_HOURS - used
        ),
        limit: MAX_IMAGES_PER_24_HOURS
    };
}

function canUseImageQuota(count = 1) {
    const quota = getImageQuota();

    return count > 0 && count <= quota.remaining;
}

function recordImageUsage(count) {
    if (!canUseImageQuota(count)) {
        notify("Image limit reached. Try again after your quota resets.");
        return false;
    }

    const usage = getImageUsage();

    for (let i = 0; i < count; i++) {
        usage.push(Date.now());
    }

    const saved = writeStorage(IMAGE_USAGE_KEY, usage);

    if (!saved) {
        notify("Could not save image usage.");
        return false;
    }

    return true;
}

function getImageQuotaMessage() {
    const quota = getImageQuota();

    return `${quota.remaining} of ${quota.limit} images remaining in your 24-hour window.`;
}


// ---------------------------------------------
// LANGUAGE AND MODE
// ---------------------------------------------

function getActiveLanguage() {
    const settings = loadSettings();

    return settings.language || "auto";
}

function getActiveMode() {
    return modeSelect ? modeSelect.value : "detailed";
}


// ---------------------------------------------
// TEXT HELPERS
// ---------------------------------------------

function escapeHTML(value) {
    return String(value ?? "").replace(
        /[&<>"']/g,
        character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]
    );
}

function formatTime(timestamp) {
    return new Date(timestamp || Date.now())
        .toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit"
        });
}


// ---------------------------------------------
// INITIALIZE CORE
// ---------------------------------------------

function initializeApplication() {
    loadChats();

    if (!chats.length) {
        createChat();
    } else {
        currentChatId = chats[0].id;
    }

    console.log("AUREVION AI core loaded.");
}

// =============================================
// END OF STEP 1 OF 5
// =============================================

// =============================================
// AUREVION AI — STEP 2 OF 5
// CHAT UI + MESSAGE RENDERING + COMPOSER
// =============================================


// ---------------------------------------------
// MARKDOWN RENDERER
// ---------------------------------------------

function renderMarkdown(text) {
    let safe = escapeHTML(text);

    safe = safe.replace(
        /```([\w-]*)\n?([\s\S]*?)```/g,
        (_, language, code) =>
            `<pre class="code-block"><code>${code}</code></pre>`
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
        /^### (.*)$/gm,
        "<h3>$1</h3>"
    );

    safe = safe.replace(
        /^## (.*)$/gm,
        "<h2>$1</h2>"
    );

    safe = safe.replace(
        /^# (.*)$/gm,
        "<h1>$1</h1>"
    );

    safe = safe.replace(
        /^- (.*)$/gm,
        "<li>$1</li>"
    );

    safe = safe.replace(
        /(<li>.*<\/li>\n?)+/g,
        "<ul>$&</ul>"
    );

    safe = safe.replace(/\n/g, "<br>");

    return safe;
}


// ---------------------------------------------
// IMAGE HTML
// ---------------------------------------------

function renderMessageImages(images) {
    if (!Array.isArray(images) || !images.length) {
        return "";
    }

    return `
        <div class="message-images">
            ${images.map(image => {
                if (
                    typeof image !== "string" ||
                    !/^data:image\/(jpeg|png|webp);base64,/i.test(image)
                ) {
                    return "";
                }

                return `
                    <img
                        src="${image}"
                        alt="Uploaded image"
                        loading="lazy"
                    >
                `;
            }).join("")}
        </div>
    `;
}


// ---------------------------------------------
// MESSAGE ACTIONS
// ---------------------------------------------

function renderMessageActions(message) {
    if (message.role !== "assistant") return "";

    return `
        <div class="message-actions">
            <button
                type="button"
                data-action="copy"
                data-message-id="${escapeHTML(message.id)}"
                title="Copy response"
            >Copy</button>

            <button
                type="button"
                data-action="speak"
                data-message-id="${escapeHTML(message.id)}"
                title="Read response aloud"
            >Speak</button>

            <button
                type="button"
                data-action="regenerate"
                title="Regenerate response"
            >Regenerate</button>
        </div>
    `;
}


// ---------------------------------------------
// SINGLE MESSAGE
// ---------------------------------------------

function renderMessage(message) {
    const role = message.role === "user"
        ? "user"
        : "assistant";

    const content = renderMarkdown(message.content || "");

    const errorClass = message.isError ? " error-message" : "";

    return `
        <article
            class="message ${role}${errorClass}"
            data-message-id="${escapeHTML(message.id)}"
        >
            <div class="message-avatar">
                ${role === "user" ? "You" : "AI"}
            </div>

            <div class="message-body">
                <div class="message-content">
                    ${renderMessageImages(message.images)}
                    ${content}
                </div>

                <div class="message-time">
                    ${formatTime(message.time)}
                </div>

                ${renderMessageActions(message)}
            </div>
        </article>
    `;
}


// ---------------------------------------------
// TYPING INDICATOR
// ---------------------------------------------

function renderTypingIndicator() {
    return `
        <div class="message assistant typing-message">
            <div class="message-avatar">AI</div>

            <div class="message-body">
                <div class="typing-indicator">
                    <span></span>
                    <span></span>
                    <span></span>
                </div>
            </div>
        </div>
    `;
}


// ---------------------------------------------
// CHAT HISTORY
// ---------------------------------------------

function renderChatHistory() {
    const container = document.getElementById("history");

    if (!container) return;

    container.innerHTML = chats.map(chat => `
        <button
            type="button"
            class="history-item ${
                chat.id === currentChatId ? "active" : ""
            }"
            data-chat-id="${escapeHTML(chat.id)}"
        >
            <span>${escapeHTML(chat.title || "New Chat")}</span>
        </button>
    `).join("");
}


// ---------------------------------------------
// CHAT MESSAGE LIST
// ---------------------------------------------

function renderMessages() {
    const chat = getCurrentChat();

    if (!chat) return "";

    if (!chat.messages.length) {
        return `
            <div class="welcome-screen">
                <div class="welcome-logo">A</div>
                <h2>Welcome to AUREVION AI</h2>
                <p>How can I help you today?</p>
            </div>
        `;
    }

    return chat.messages.map(renderMessage).join("");
}


// ---------------------------------------------
// IMAGE PREVIEW
// ---------------------------------------------

function renderImagePreview() {
    const container = document.getElementById("uploadPreview");

    if (!container) return;

    container.innerHTML = "";

    selectedImages.forEach((image, index) => {
        const item = document.createElement("div");

        item.className = "upload-preview-item";

        const img = document.createElement("img");
        img.src = image;
        img.alt = "Selected image";

        const remove = document.createElement("button");

        remove.type = "button";
        remove.textContent = "×";
        remove.title = "Remove image";

        remove.addEventListener("click", () => {
            selectedImages.splice(index, 1);
            renderImagePreview();
        });

        item.append(img, remove);
        container.appendChild(item);
    });

    container.hidden = selectedImages.length === 0;

    const quota = document.getElementById("imageQuota");

    if (quota) {
        quota.textContent = getImageQuotaMessage();
    }
}


// ---------------------------------------------
// CHAT COMPOSER
// ---------------------------------------------

function renderComposer() {
    return `
        <div class="composer-wrap">

            <div id="uploadPreview" class="upload-preview" hidden></div>

            <div class="composer">

                <button
                    type="button"
                    id="attach"
                    class="composer-button"
                    title="Attach image"
                >+</button>

                <textarea
                    id="prompt"
                    rows="1"
                    placeholder="Message AUREVION AI..."
                    aria-label="Write your message"
                ></textarea>

                <button
                    type="button"
                    id="voiceButton"
                    class="composer-button"
                    title="Voice input"
                >🎙</button>

                <button
                    type="button"
                    id="send"
                    class="send-button"
                    title="Send message"
                >➤</button>

                <input
                    type="file"
                    id="imageInput"
                    accept="image/jpeg,image/png,image/webp"
                    multiple
                    hidden
                >

            </div>

            <div class="composer-footer">
                <span id="imageQuota">${getImageQuotaMessage()}</span>
                <span> AUREVION AI</span>
            </div>

        </div>
    `;
}


// ---------------------------------------------
// CHAT PAGE
// ---------------------------------------------

function renderChatPage() {
    if (!view) return;

    view.innerHTML = `
        <section class="chat-page">

            <div class="chat-messages" id="messages">
                ${renderMessages()}
            </div>

            ${isSending ? renderTypingIndicator() : ""}

            ${renderComposer()}

        </section>
    `;

    renderChatHistory();
    setupComposerEvents();
    scrollChatToBottom();
}


// ---------------------------------------------
// SCROLL TO BOTTOM
// ---------------------------------------------

function scrollChatToBottom() {
    const messages = document.getElementById("messages");

    if (messages) {
        messages.scrollTop = messages.scrollHeight;
    }
}


// ---------------------------------------------
// COMPOSER EVENTS
// ---------------------------------------------

function setupComposerEvents() {
    const prompt = document.getElementById("prompt");
    const send = document.getElementById("send");
    const attach = document.getElementById("attach");
    const imageInput = document.getElementById("imageInput");

    if (send) {
        send.addEventListener("click", sendMessage);
    }

    if (prompt) {
        prompt.addEventListener("keydown", event => {
            if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.isComposing
            ) {
                event.preventDefault();
                sendMessage();
            }
        });

        prompt.addEventListener("input", () => {
            prompt.style.height = "auto";

            prompt.style.height =
                Math.min(prompt.scrollHeight, 180) + "px";
        });
    }

    if (attach && imageInput) {
        attach.addEventListener("click", () => {
            if (getImageQuota().remaining <= 0) {
                notify("Your 3-image limit for 24 hours has been reached.");
                return;
            }

            imageInput.click();
        });
    }

    if (imageInput) {
        imageInput.addEventListener("change", handleImageSelection);
    }
}


// ---------------------------------------------
// COPY MESSAGE
// ---------------------------------------------

async function copyMessage(id) {
    const chat = getCurrentChat();

    const message = chat?.messages.find(item => item.id === id);

    if (!message) return;

    try {
        await navigator.clipboard.writeText(message.content || "");
        notify("Response copied.");
    } catch {
        notify("Copy is not available in this browser.");
    }
}


// ---------------------------------------------
// SPEAK MESSAGE
// ---------------------------------------------

function speakMessage(id) {
    const chat = getCurrentChat();

    const message = chat?.messages.find(item => item.id === id);

    if (!message || !("speechSynthesis" in window)) {
        notify("Voice output is not available.");
        return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(
        message.content || ""
    );

    utterance.lang = "en-US";

    window.speechSynthesis.speak(utterance);
}


// ---------------------------------------------
// END OF STEP 2 OF 5
// =============================================

// =============================================
// STEP 3/5 - AI CHAT + IMAGE UNDERSTANDING
// =============================================

function handleImageSelection(event) {
  const files = Array.from(event.target.files || []);
  event.target.value = "";

  if (!files.length) return;

  const quota = getImageQuota();
  const available = Math.min(
    MAX_IMAGES_PER_MESSAGE - selectedImages.length,
    quota.remaining
  );

  if (available <= 0) {
    notify(getImageQuotaMessage(), "warning");
    return;
  }

  const accepted = [];

  for (const file of files) {
    if (accepted.length >= available) break;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      notify("Only JPG, PNG and WEBP images are supported.", "warning");
      continue;
    }

    if (file.size > MAX_IMAGE_SIZE) {
      notify("Each image must be 5 MB or smaller.", "warning");
      continue;
    }

    accepted.push(file);
  }

  if (!accepted.length) return;

  let completed = 0;

  accepted.forEach((file) => {
    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result === "string") {
        selectedImages.push({
          name: file.name,
          type: file.type,
          data: reader.result
        });
      }

      completed++;

      if (completed === accepted.length) {
        selectedImages = selectedImages.slice(0, MAX_IMAGES_PER_MESSAGE);
        renderImagePreview();
      }
    };

    reader.onerror = () => {
      completed++;
      notify("Could not read an image.", "error");

      if (completed === accepted.length) {
        renderImagePreview();
      }
    };

    reader.readAsDataURL(file);
  });
}

function clearSelectedImages() {
  selectedImages = [];
  renderImagePreview();
}

function prepareApiMessages(chat) {
  return (chat?.messages || [])
    .filter(message =>
      ["user", "assistant"].includes(message.role)
    )
    .slice(-20)
    .map(message => ({
      role: message.role,
      content: String(message.content || "")
    }));
}

async function requestAI(chat, imageList = []) {
  const payload = {
    messages: prepareApiMessages(chat),
    images: imageList.map(image => image.data),
    mode: modeSelect?.value || "normal",
    language: getActiveLanguage()
  };

  const response = await fetch(API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error("The AI server returned an invalid response.");
  }

  if (!response.ok) {
    throw new Error(
      data?.error ||
      data?.message ||
      (response.status === 429
        ? "Temporary usage limit reached. Please try again later."
        : "AI server error. Please try again.")
    );
  }

  if (!data || typeof data.answer !== "string" || !data.answer.trim()) {
    throw new Error("The AI returned an empty response.");
  }

  return data;
}

async function sendMessage() {
  if (isSending) return;

  const prompt = document.getElementById("prompt");
  const content = prompt?.value.trim() || "";

  if (!content && selectedImages.length === 0) {
    notify("Please write a message or select an image.", "warning");
    return;
  }

  const images = [...selectedImages];

  if (images.length > MAX_IMAGES_PER_MESSAGE) {
    notify("You can attach up to 3 images per message.", "warning");
    return;
  }

  if (images.length > 0 && !canUseImageQuota(images.length)) {
    notify(getImageQuotaMessage(), "warning");
    return;
  }

  if (!currentChatId || !getCurrentChat()) {
    createChat();
  }

  const chat = getCurrentChat();

  if (!chat) {
    notify("Could not create a new chat.", "error");
    return;
  }

  const userMessage = {
    id: makeId(),
    role: "user",
    content,
    images,
    time: Date.now()
  };

  chat.messages.push(userMessage);

  if (
    chat.messages.filter(message => message.role === "user").length === 1
  ) {
    chat.title = content
      ? content.slice(0, 40)
      : "Image Understanding";
  }

  selectedImages = [];
  isSending = true;

  saveChats();
  renderChatPage();

  try {
    const result = await requestAI(chat, images);

    chat.messages.push({
      id: makeId(),
      role: "assistant",
      content: result.answer,
      time: Date.now(),
      model: result.model || ""
    });

    // Count images after a successful AI response.
    if (images.length > 0) {
      recordImageUsage(images.length);
    }

    saveChats();
  } catch (error) {
    chat.messages.push({
      id: makeId(),
      role: "assistant",
      content: "Sorry, I could not complete your request.\n\n" +
        (error.message || "Please try again."),
      time: Date.now(),
      isError: true
    });

    saveChats();
  } finally {
    isSending = false;
    renderChatPage();
  }
}

async function regenerateResponse(messageId) {
  if (isSending) return;

  const chat = getCurrentChat();
  if (!chat || !chat.messages.length) return;

  let index = messageId
    ? chat.messages.findIndex(message => message.id === messageId)
    : chat.messages.length - 1;

  if (index < 0) return;

  if (chat.messages[index].role !== "assistant") {
    notify("No assistant response found to regenerate.", "warning");
    return;
  }

  const previousUser = chat.messages
    .slice(0, index)
    .reverse()
    .find(message => message.role === "user");

  if (!previousUser) return;

  chat.messages = chat.messages.slice(0, index);
  isSending = true;

  saveChats();
  renderChatPage();

  try {
    // Regeneration does not consume image quota again.
    const result = await requestAI(chat, []);

    chat.messages.push({
      id: makeId(),
      role: "assistant",
      content: result.answer,
      time: Date.now(),
      model: result.model || ""
    });

    saveChats();
  } catch (error) {
    chat.messages.push({
      id: makeId(),
      role: "assistant",
      content: "Regeneration failed.\n\n" +
        (error.message || "Please try again."),
      time: Date.now(),
      isError: true
    });

    saveChats();
  } finally {
    isSending = false;
    renderChatPage();
  }
}

// =============================================
// STEP 4/5 - APP PAGES, SETTINGS AND TOOLS
// =============================================

let activePage = "chat";

function renderToolsPage() {
  view.innerHTML = `
    <section class="page-section">
      <h2>AI Tools</h2>
      <p>Choose a tool to get started.</p>

      <div class="tools-grid">
        <button class="tool-card" data-tool="quick">
          <h3>Quick Answer</h3>
          <p>Get a short and clear answer.</p>
        </button>

        <button class="tool-card" data-tool="detailed">
          <h3>Detailed Answer</h3>
          <p>Understand a topic in more detail.</p>
        </button>

        <button class="tool-card" data-tool="steps">
          <h3>Step-by-Step</h3>
          <p>Learn a process one step at a time.</p>
        </button>

        <button class="tool-card" data-tool="translate">
          <h3>Translation</h3>
          <p>Translate text into another language.</p>
        </button>

        <button class="tool-card" data-tool="summary">
          <h3>Text Summary</h3>
          <p>Make long text easier to understand.</p>
        </button>

        <button class="tool-card" data-tool="writing">
          <h3>Writing Assistant</h3>
          <p>Improve your writing and grammar.</p>
        </button>
      </div>
    </section>
  `;
}

function renderQuranPage() {
  view.innerHTML = `
    <section class="page-section">
      <h2>Islamic Knowledge</h2>
      <p>
        Ask questions about Islamic topics, Quran, Hadith,
        Seerah and Islamic history.
      </p>

      <div class="tool-card">
        <h3>Islamic AI Assistant</h3>
        <p>
          Write your question below. For religious rulings,
          verify answers with reliable Islamic scholars and sources.
        </p>
        <button class="primary-button" data-page-action="islamic">
          Ask Islamic Question
        </button>
      </div>
    </section>
  `;
}

function renderSettingsPage() {
  const settings = loadSettings();

  view.innerHTML = `
    <section class="page-section">
      <h2>Settings</h2>

      <div class="settings-card">
        <label for="settingLanguage">Language</label>
        <select id="settingLanguage">
          <option value="English">English</option>
          <option value="Urdu">Urdu</option>
          <option value="Roman Urdu">Roman Urdu</option>
        </select>
      </div>

      <div class="settings-card">
        <label for="settingTheme">Appearance</label>
        <select id="settingTheme">
          <option value="dark">Dark</option>
          <option value="light">Light</option>
        </select>
      </div>

      <div class="settings-card">
        <label for="settingMode">Default Answer Mode</label>
        <select id="settingMode">
          <option value="normal">Normal</option>
          <option value="quick">Quick</option>
          <option value="detailed">Detailed</option>
          <option value="step-by-step">Step by Step</option>
        </select>
      </div>

      <button class="primary-button" id="saveSettings">
        Save Settings
      </button>

      <p id="settingsStatus" role="status"></p>

      <div class="settings-card">
        <h3>Image Understanding Usage</h3>
        <p id="settingsImageQuota"></p>
        <p>Maximum 3 images in a rolling 24-hour period.</p>
      </div>
    </section>
  `;

  const language = document.getElementById("settingLanguage");
  const theme = document.getElementById("settingTheme");
  const mode = document.getElementById("settingMode");
  const quotaText = document.getElementById("settingsImageQuota");

  if (language) language.value = settings.language || "English";
  if (theme) theme.value = settings.theme || "dark";
  if (mode) mode.value = settings.mode || "normal";

  const quota = getImageQuota();

  if (quotaText) {
    quotaText.textContent =
      `${quota.used} used / ${MAX_IMAGES_PER_24_HOURS} total. ` +
      `${quota.remaining} remaining.`;
  }

  document.getElementById("saveSettings")?.addEventListener("click", () => {
    const updated = {
      ...loadSettings(),
      language: language.value,
      theme: theme.value,
      mode: mode.value
    };

    saveSettings(updated);
    applyTheme(updated.theme);

    if (modeSelect) {
      modeSelect.value = updated.mode;
    }

    const status = document.getElementById("settingsStatus");

    if (status) {
      status.textContent = "Settings saved successfully.";
    }
  });
}

function applyTheme(theme) {
  document.documentElement.setAttribute(
    "data-theme",
    theme === "light" ? "light" : "dark"
  );

  document.body.classList.toggle("light-theme", theme === "light");
}

function renderPlansPage() {
  view.innerHTML = `
    <section class="page-section">
      <h2>Plans</h2>
      <div class="settings-card">
        <h3>Current Access</h3>
        <p>AUREVION AI basic access.</p>
        <p>
          Features depend on the availability of the AI service
          and its provider limits.
        </p>
      </div>
      <p>No paid subscription or payment feature is activated here.</p>
    </section>
  `;
}

function renderAccountPage() {
  view.innerHTML = `
    <section class="page-section">
      <h2>Account</h2>
      <div class="settings-card">
        <h3>AUREVION AI</h3>
        <p>Personal AI assistant experience.</p>
        <p>Account sign-in is not configured in this version.</p>
      </div>
    </section>
  `;
}

function renderAboutPage() {
  view.innerHTML = `
    <section class="page-section">
      <h2>About AUREVION AI</h2>
      <div class="settings-card">
        <h3>AUREVION AI</h3>
        <p>Your AI assistant for learning, answers and productivity.</p>
        <p><strong>Created by:</strong> Rafaqat Daniyal</p>
        <p>Features include AI Chat, image understanding,
        multilingual support and different answer styles.</p>
      </div>
    </section>
  `;
}

function renderAdminPage() {
  view.innerHTML = `
    <section class="page-section">
      <h2>Admin Information</h2>
      <div class="settings-card">
        <p>
          This page is an informational placeholder.
          Secure admin authentication and private audit logging
          are not configured in this version.
        </p>
      </div>
    </section>
  `;
}

function startTool(toolName) {
  const prompts = {
    quick: "Give me a quick and clear answer about: ",
    detailed: "Explain this topic in detail: ",
    steps: "Explain this step by step: ",
    translate: "Translate the following text. Ask me for the target language if needed: ",
    summary: "Summarize the following text: ",
    writing: "Help me improve this writing: "
  };

  const prompt = prompts[toolName];

  if (!prompt) return;

  navigateToPage("chat");

  const input = document.getElementById("prompt");

  if (input) {
    input.value = prompt;
    input.focus();
  }
}

function navigateToPage(page) {
  const allowedPages = [
    "chat",
    "tools",
    "quran",
    "settings",
    "plans",
    "account",
    "about",
    "admin"
  ];

  if (!allowedPages.includes(page)) {
    page = "chat";
  }

  activePage = page;

  document.querySelectorAll("[data-view]").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.view === page
    );
  });

  const titles = {
    chat: "AUREVION AI",
    tools: "AI Tools",
    quran: "Islamic Knowledge",
    settings: "Settings",
    plans: "Plans",
    account: "Account",
    about: "About",
    admin: "Admin"
  };

  if (heading) {
    heading.textContent = titles[page] || "AUREVION AI";
  }

  switch (page) {
    case "chat":
      renderChatPage();
      break;
    case "tools":
      renderToolsPage();
      break;
    case "quran":
      renderQuranPage();
      break;
    case "settings":
      renderSettingsPage();
      break;
    case "plans":
      renderPlansPage();
      break;
    case "account":
      renderAccountPage();
      break;
    case "about":
      renderAboutPage();
      break;
    case "admin":
      renderAdminPage();
      break;
  }
}

function renderApp() {
  navigateToPage(activePage || "chat");
}

// =============================================
// STEP 5/5 - FINAL APP CONNECTION
// =============================================

let aurevionEventsConnected = false;

// ---------- NAVIGATION ----------

function connectNavigation() {
  document.querySelectorAll("[data-view]").forEach(button => {
    button.addEventListener("click", () => {
      navigateToPage(button.dataset.view);

      if (sidebar) {
        sidebar.classList.remove("open");
      }
    });
  });

  document.getElementById("newChat")?.addEventListener("click", () => {
    createChat();
    navigateToPage("chat");

    if (sidebar) {
      sidebar.classList.remove("open");
    }
  });

  document.getElementById("menu")?.addEventListener("click", () => {
    sidebar?.classList.toggle("open");
  });
}

// ---------- CHAT HISTORY ----------

function connectHistory() {
  const historyContainer =
    document.querySelector(
      "#history, #historyList, [data-chat-history], .history-list"
    );

  if (!historyContainer || historyContainer.dataset.connected) return;

  historyContainer.dataset.connected = "true";

  historyContainer.addEventListener("click", event => {
    const item = event.target.closest("[data-chat-id]");

    if (!item) return;

    selectChat(item.dataset.chatId);
    navigateToPage("chat");
  });
}

// ---------- MESSAGE ACTIONS ----------

function connectMessageActions() {
  if (!view || view.dataset.actionsConnected) return;

  view.dataset.actionsConnected = "true";

  view.addEventListener("click", event => {
    const button = event.target.closest("[data-action]");

    if (!button) return;

    const action = button.dataset.action;
    const messageId = button.dataset.messageId;

    if (action === "copy") {
      const chat = getCurrentChat();
      const message = chat?.messages.find(
        item => item.id === messageId
      );

      if (message) {
        copyMessage(message.content);
      }
    }

    if (action === "speak") {
      const chat = getCurrentChat();
      const message = chat?.messages.find(
        item => item.id === messageId
      );

      if (message) {
        speakMessage(message.content);
      }
    }

    if (action === "regenerate") {
      regenerateResponse(messageId);
    }
  });
}

// ---------- TOOL BUTTONS ----------

function connectToolButtons() {
  if (!view || view.dataset.toolsConnected) return;

  view.dataset.toolsConnected = "true";

  view.addEventListener("click", event => {
    const toolButton = event.target.closest("[data-tool]");

    if (toolButton) {
      startTool(toolButton.dataset.tool);
      return;
    }

    const pageAction = event.target.closest("[data-page-action]");

    if (pageAction?.dataset.pageAction === "islamic") {
      startTool("detailed");

      const input = document.getElementById("prompt");

      if (input) {
        input.value =
          "Answer my Islamic question using reliable Quran and Hadith references: ";
        input.focus();
      }
    }
  });
}

// ---------- VOICE INPUT ----------

function startVoiceInput() {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    notify("Voice input is not supported by this browser.", "warning");
    return;
  }

  if (isVoiceListening && speechRecognition) {
    speechRecognition.stop();
    return;
  }

  speechRecognition = new SpeechRecognition();
  speechRecognition.lang = "en-US";
  speechRecognition.continuous = false;
  speechRecognition.interimResults = false;

  speechRecognition.onstart = () => {
    isVoiceListening = true;
    notify("Listening...", "info");
  };

  speechRecognition.onresult = event => {
    const transcript = event.results?.[0]?.[0]?.transcript || "";
    const prompt = document.getElementById("prompt");

    if (prompt && transcript) {
      prompt.value = (
        prompt.value ? prompt.value + " " : ""
      ) + transcript;

      prompt.focus();
    }
  };

  speechRecognition.onerror = () => {
    notify("Voice input could not be completed.", "error");
  };

  speechRecognition.onend = () => {
    isVoiceListening = false;
    speechRecognition = null;
  };

  try {
    speechRecognition.start();
  } catch {
    isVoiceListening = false;
    speechRecognition = null;
    notify("Could not start voice input.", "error");
  }
}

// ---------- GLOBAL EVENT CONNECTION ----------

function connectGlobalEvents() {
  if (aurevionEventsConnected) return;

  aurevionEventsConnected = true;

  connectNavigation();
  connectHistory();
  connectMessageActions();
  connectToolButtons();

  document.addEventListener("click", event => {
    const voiceButton = event.target.closest("#voiceButton");

    if (voiceButton) {
      startVoiceInput();
    }
  });

  // Keep the selected answer mode in settings.
  modeSelect?.addEventListener("change", () => {
    const settings = loadSettings();

    settings.mode = modeSelect.value;
    saveSettings(settings);
  });
}

// ---------- APPLICATION STARTUP ----------

function initializeAurevionFinal() {
  try {
    initializeApplication();

    const settings = loadSettings();

    applyTheme(settings.theme || "dark");

    if (modeSelect) {
      modeSelect.value = settings.mode || "normal";
    }

    if (!currentChatId || !getCurrentChat()) {
      createChat();
    }

    connectGlobalEvents();
    navigateToPage("chat");

    connectHistory();

  } catch (error) {
    console.error("AUREVION AI startup error:", error);

    if (view) {
      view.innerHTML = `
        <section class="page-section">
          <h2>AUREVION AI</h2>
          <p>The application could not start correctly.</p>
          <p>Please check the JavaScript file for errors.</p>
        </section>
      `;
    }
  }
}

// Start after the HTML document is ready.
if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeAurevionFinal,
    { once: true }
  );
} else {
  initializeAurevionFinal();
}
