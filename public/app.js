// =====================================================
// AUREVION AI - COMPLETE FRONTEND
// UPGRADED VERSION - STEP 1 OF 5
// Owner: Rafaqat Daniyal
// =====================================================

// ==========================================
// 1. MAIN ELEMENTS
// ==========================================

const view = document.getElementById("view");
const heading = document.getElementById("heading");
const modeSelect = document.getElementById("mode");
const sidebar = document.getElementById("sidebar");
const menuButton = document.getElementById("menu");

const API_URL = "/api/chat";
const STATUS_URL = "/api/status";

// ==========================================
// 2. STORAGE KEYS
// ==========================================

const STORAGE_KEY = "aurevion_chats_v2";
const SETTINGS_KEY = "aurevion_settings_v2";
const USAGE_KEY = "aurevion_usage_v1";
const IMAGE_USAGE_KEY = "aurevion_image_usage_v2";
const PRO_KEY = "aurevion_pro_v1";

// ==========================================
// 3. APPLICATION CONFIGURATION
// ==========================================

const APP_CONFIG = {
  name: "Aurevion AI",
  owner: "Rafaqat Daniyal",
  provider: "Groq",
  version: "2.0",
  maxMessages: 15,
  maxImages: 10,
  imageWindow: 12 * 60 * 60 * 1000,
  maxImageSize: 5 * 1024 * 1024,
  maxHistory: 8,
  maxMessageLength: 3500,
  requestTimeout: 55000
};

const MAX_IMAGES = APP_CONFIG.maxImages;
const MAX_IMAGE_SIZE = APP_CONFIG.maxImageSize;

// ==========================================
// 4. DEFAULT SETTINGS
// ==========================================

const DEFAULT_SETTINGS = {
  theme: "dark",
  language: "English",
  sound: false,
  enterToSend: true,
  responseMode: "quick"
};

let settings = loadSettings();

let chats = loadChats();

let currentChatId = null;

let selectedImages = [];

let isGenerating = false;

let currentPage = "chat";

let lastError = "";

let recognition = null;

let speechEnabled = false;

// ==========================================
// 5. SAFE STORAGE FUNCTIONS
// ==========================================

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);

    if (!value) return fallback;

    return JSON.parse(value);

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

// ==========================================
// 6. LOAD SETTINGS
// ==========================================

function loadSettings() {
  const saved = readStorage(
    SETTINGS_KEY,
    {}
  );

  return {
    ...DEFAULT_SETTINGS,
    ...(saved && typeof saved === "object" ? saved : {})
  };
}

function saveSettings() {
  return writeStorage(
    SETTINGS_KEY,
    settings
  );
}

// ==========================================
// 7. LOAD CHAT HISTORY
// ==========================================

function loadChats() {
  const saved = readStorage(
    STORAGE_KEY,
    []
  );

  if (!Array.isArray(saved)) return [];

  return saved.filter(chat =>
    chat &&
    typeof chat.id === "string" &&
    Array.isArray(chat.messages)
  );
}

function saveChats() {
  const success = writeStorage(
    STORAGE_KEY,
    chats
  );

  if (!success) {
    console.warn("Unable to save chat history.");
  }

  return success;
}

// ==========================================
// 8. GENERATE UNIQUE CHAT ID
// ==========================================

function createId() {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID();
  }

  return (
    Date.now().toString(36) +
    Math.random().toString(36).slice(2)
  );
}

// ==========================================
// 9. CREATE NEW CHAT
// ==========================================

function createNewChat() {
  const chat = {
    id: createId(),
    title: "New Chat",
    messages: [],
    createdAt: Date.now(),
    updatedAt: Date.now()
  };

  chats.unshift(chat);

  currentChatId = chat.id;

  saveChats();

  selectedImages = [];

  return chat;
}

// ==========================================
// 10. GET CURRENT CHAT
// ==========================================

function getCurrentChat() {
  return chats.find(
    chat => chat.id === currentChatId
  ) || null;
}

// ==========================================
// 11. UPDATE CHAT TITLE
// ==========================================

function updateChatTitle(chat) {
  if (!chat || !chat.messages.length) return;

  const firstUserMessage = chat.messages.find(
    message => message.role === "user"
  );

  if (!firstUserMessage) return;

  chat.title = firstUserMessage.content
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 45) || "New Chat";

  chat.updatedAt = Date.now();

  saveChats();
}

// ==========================================
// 12. DELETE CHAT
// ==========================================

function deleteChat(chatId) {
  chats = chats.filter(
    chat => chat.id !== chatId
  );

  if (currentChatId === chatId) {
    currentChatId = null;
  }

  saveChats();
}

// ==========================================
// 13. IMAGE USAGE STORAGE
// ==========================================

function loadImageUsage() {
  const usage = readStorage(
    IMAGE_USAGE_KEY,
    {
      count: 0,
      startedAt: Date.now()
    }
  );

  if (
    !usage ||
    typeof usage.count !== "number" ||
    typeof usage.startedAt !== "number"
  ) {
    return {
      count: 0,
      startedAt: Date.now()
    };
  }

  return usage;
}

function getImageUsage() {
  let usage = loadImageUsage();

  const now = Date.now();

  if (
    now - usage.startedAt >=
    APP_CONFIG.imageWindow
  ) {
    usage = {
      count: 0,
      startedAt: now
    };

    writeStorage(
      IMAGE_USAGE_KEY,
      usage
    );
  }

  return usage;
}

function getRemainingImages() {
  const usage = getImageUsage();

  return Math.max(
    0,
    MAX_IMAGES - usage.count
  );
}

function getImageResetTime() {
  const usage = getImageUsage();

  return Math.max(
    0,
    APP_CONFIG.imageWindow -
    (Date.now() - usage.startedAt)
  );
}

// ==========================================
// 14. IMAGE USAGE DISPLAY
// ==========================================

function getImageUsageText() {
  const remaining = getRemainingImages();

  return `${remaining} of ${MAX_IMAGES} image analyses remaining`;
}

// ==========================================
// 15. IMAGE VALIDATION
// ==========================================

function isSupportedImage(file) {
  if (!file) return false;

  const supportedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  return supportedTypes.includes(file.type);
}

function validateImage(file) {
  if (!isSupportedImage(file)) {
    return {
      valid: false,
      message: "Please select a JPG, PNG or WebP image."
    };
  }

  if (file.size > MAX_IMAGE_SIZE) {
    return {
      valid: false,
      message: "Image size must not exceed 5 MB."
    };
  }

  return {
    valid: true,
    message: ""
  };
}

// ==========================================
// 16. CONVERT IMAGE TO BASE64
// ==========================================

function imageToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => {
      resolve(reader.result);
    };

    reader.onerror = () => {
      reject(new Error("Unable to read image."));
    };

    reader.readAsDataURL(file);
  });
}

// ==========================================
// 17. HTML ESCAPING
// ==========================================

function escapeHTML(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// ==========================================
// 18. SAFE IMAGE URL
// ==========================================

function safeImageURL(value) {
  if (typeof value !== "string") return "";

  if (
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(value)
  ) {
    return value;
  }

  return "";
}

// ==========================================
// 19. MATHEMATICS SYMBOL SUPPORT
// ==========================================

function normalizeMathSymbols(text) {
  return String(text ?? "")
    .replace(/∆/g, "Δ")
    .replace(/π/g, "π")
    .replace(/√/g, "√")
    .replace(/÷/g, "÷")
    .replace(/×/g, "×")
    .replace(/≤/g, "≤")
    .replace(/≥/g, "≥")
    .replace(/≠/g, "≠")
    .replace(/∞/g, "∞");
}

// ==========================================
// 20. MATH CONTENT DETECTION
// ==========================================

function containsMath(text) {
  const mathPattern =
    /[∆Δπ√÷×±=<>≤≥≠∞∑∫∂^_]|\d+\s*\/\s*\d+/;

  return mathPattern.test(
    String(text ?? "")
  );
}

// ==========================================
// 21. LANGUAGE HELPERS
// ==========================================

function getActiveLanguage() {
  return settings.language || "English";
}

function setLanguage(language) {
  settings.language = language;

  saveSettings();
}

// ==========================================
// 22. RESPONSE MODE
// ==========================================

function getActiveMode() {
  return modeSelect?.value ||
    settings.responseMode ||
    "quick";
}

function setResponseMode(mode) {
  const validModes = [
    "quick",
    "detailed",
    "step"
  ];

  if (!validModes.includes(mode)) return;

  settings.responseMode = mode;

  if (modeSelect) {
    modeSelect.value = mode;
  }

  saveSettings();
}

// ==========================================
// 23. NOTIFICATION SYSTEM
// ==========================================

function showNotification(message, type = "info") {
  const notification = document.createElement("div");

  notification.className =
    `notification aurevion-notification ${type}`;

  notification.textContent = message;

  notification.setAttribute(
    "role",
    "status"
  );

  document.body.appendChild(notification);

  setTimeout(() => {
    notification.remove();
  }, 3500);
}

// ==========================================
// 24. ERROR HANDLING
// ==========================================

function setError(message) {
  lastError = String(message || "Something went wrong.");

  console.error("Aurevion AI:", lastError);

  showNotification(lastError, "error");
}

function clearError() {
  lastError = "";
}

// ==========================================
// 25. APPLICATION INITIALIZATION
// ==========================================

function initializeApplication() {
  if (modeSelect) {
    modeSelect.value =
      settings.responseMode || "quick";
  }

  if (!currentChatId || !getCurrentChat()) {
    if (chats.length > 0) {
      currentChatId = chats[0].id;
    } else {
      createNewChat();
    }
  }

  saveChats();

  console.log(
    "Aurevion AI initialized successfully."
  );
}

// STEP 1 OF 5 COMPLETE
// Continue directly with STEP 2.
// Do not paste this step separately into the browser console.
// =====================================================
// AUREVION AI - COMPLETE FRONTEND
// UPGRADED VERSION - STEP 2 OF 5
// =====================================================

// ==========================================
// 26. MARKDOWN INLINE FORMATTING
// ==========================================

function renderInlineMarkdown(text) {
  let output = escapeHTML(
    normalizeMathSymbols(text)
  );

  // Inline code
  output = output.replace(
    /`([^`]+)`/g,
    "<code>$1</code>"
  );

  // Bold
  output = output.replace(
    /\*\*(.*?)\*\*/g,
    "<strong>$1</strong>"
  );

  // Italic
  output = output.replace(
    /(^|[^*])\*([^*\n]+)\*/g,
    "$1<em>$2</em>"
  );

  // Strikethrough
  output = output.replace(
    /~~(.*?)~~/g,
    "<del>$1</del>"
  );

  return output;
}

// ==========================================
// 27. BASIC LATEX SUPPORT
// ==========================================

function renderMathExpression(text) {
  const safe = escapeHTML(text);

  return safe
    .replace(/\\pi/g, "π")
    .replace(/\\Delta/g, "Δ")
    .replace(/\\sqrt\{([^}]+)\}/g, "√($1)")
    .replace(/\\times/g, "×")
    .replace(/\\div/g, "÷")
    .replace(/\\pm/g, "±")
    .replace(/\\infty/g, "∞")
    .replace(/\\neq/g, "≠")
    .replace(/\\leq/g, "≤")
    .replace(/\\geq/g, "≥")
    .replace(/\\cdot/g, "·");
}

// ==========================================
// 28. BLOCK MATH FORMATTING
// ==========================================

function renderMathBlocks(text) {
  let output = String(text ?? "");

  output = output.replace(
    /\$\$([\s\S]+?)\$\$/g,
    (_, equation) => {
      return `<div class="math-block">${renderMathExpression(equation)}</div>`;
    }
  );

  output = output.replace(
    /\\\[([\s\S]+?)\\\]/g,
    (_, equation) => {
      return `<div class="math-block">${renderMathExpression(equation)}</div>`;
    }
  );

  output = output.replace(
    /\\\(([\s\S]+?)\\\)/g,
    (_, equation) => {
      return `<span class="math-inline">${renderMathExpression(equation)}</span>`;
    }
  );

  return output;
}

// ==========================================
// 29. MARKDOWN RENDERER
// ==========================================

function renderMarkdown(content) {
  if (typeof content !== "string") {
    return "";
  }

  const blocks = [];

  let text = content.replace(
    /```([\w-]*)\n?([\s\S]*?)```/g,
    (_, language, code) => {
      const index = blocks.length;

      blocks.push(
        `<pre><code class="language-${escapeHTML(language)}">${escapeHTML(code)}</code></pre>`
      );

      return `@@CODEBLOCK${index}@@`;
    }
  );

  text = renderMathBlocks(text);

  text = text.replace(
    /^### (.*)$/gm,
    "<h3>$1</h3>"
  );

  text = text.replace(
    /^## (.*)$/gm,
    "<h2>$1</h2>"
  );

  text = text.replace(
    /^# (.*)$/gm,
    "<h1>$1</h1>"
  );

  text = text.replace(
    /^> (.*)$/gm,
    "<blockquote>$1</blockquote>"
  );

  text = text.replace(
    /^\s*[-*] (.*)$/gm,
    "<li>$1</li>"
  );

  text = text.replace(
    /(<li>[\s\S]*?<\/li>)/g,
    "<ul>$1</ul>"
  );

  text = text.replace(
    /^\s*\d+\.\s+(.*)$/gm,
    "<li>$1</li>"
  );

  text = text.replace(
    /(<li>[\s\S]*?<\/li>)(?:\s*<li>)/g,
    "$1<li>"
  );

  const lines = text.split("\n");

  text = lines.map(line => {
    if (
      !line.trim() ||
      /^<h[1-3]>/.test(line) ||
      /^<ul>/.test(line) ||
      /^<li>/.test(line) ||
      /^<blockquote>/.test(line) ||
      /^<div class="math-block">/.test(line) ||
      /^<pre>/.test(line) ||
      /^@@CODEBLOCK/.test(line)
    ) {
      return line;
    }

    return `<p>${renderInlineMarkdown(line)}</p>`;
  }).join("\n");

  blocks.forEach((block, index) => {
    text = text.replace(
      `@@CODEBLOCK${index}@@`,
      block
    );
  });

  return text;
}

// ==========================================
// 30. GET MESSAGE CONTENT
// ==========================================

function getMessageText(message) {
  if (!message) return "";

  return typeof message.content === "string"
    ? message.content
    : "";
}

// ==========================================
// 31. MESSAGE TIME
// ==========================================

function formatMessageTime(timestamp) {
  if (!timestamp) return "";

  try {
    return new Date(timestamp).toLocaleTimeString(
      [],
      {
        hour: "2-digit",
        minute: "2-digit"
      }
    );

  } catch (error) {
    return "";
  }
}

// ==========================================
// 32. MESSAGE ACTION BUTTONS
// ==========================================

function renderMessageActions(message, index) {
  if (message.role !== "assistant") {
    return "";
  }

  return `
    <div class="message-actions">

      <button
        type="button"
        data-action="copy"
        data-index="${index}"
      >
        Copy
      </button>

      <button
        type="button"
        data-action="speak"
        data-index="${index}"
      >
        Speak
      </button>

      <button
        type="button"
        data-action="regenerate"
        data-index="${index}"
      >
        Regenerate
      </button>

    </div>
  `;
}

// ==========================================
// 33. RENDER MESSAGE IMAGES
// ==========================================

function renderMessageImages(images) {
  if (!Array.isArray(images)) return "";

  return images.map(image => {
    const safeURL = safeImageURL(image);

    if (!safeURL) return "";

    return `
      <img
        src="${safeURL}"
        alt="Uploaded image"
        class="responsive-image"
        loading="lazy"
      >
    `;
  }).join("");
}

// ==========================================
// 34. RENDER SINGLE MESSAGE
// ==========================================

function renderSingleMessage(message, index) {
  const role = message.role === "user"
    ? "user"
    : "assistant";

  const content = getMessageText(message);

  const renderedContent = role === "assistant"
    ? renderMarkdown(content)
    : `<p>${escapeHTML(content)}</p>`;

  const images = renderMessageImages(
    message.images
  );

  return `
    <article class="message ${role}">

      <div class="msg-body">

        ${images}

        <div class="message-content">
          ${renderedContent}
        </div>

        ${
          message.createdAt
            ? `<small class="muted">${formatMessageTime(message.createdAt)}</small>`
            : ""
        }

      </div>

      ${renderMessageActions(message, index)}

    </article>
  `;
}

// ==========================================
// 35. RENDER CHAT MESSAGES
// ==========================================

function renderChatMessages() {
  const chat = getCurrentChat();

  if (!chat || !chat.messages.length) {
    return `
      <div class="empty-state">

        <h2>Welcome to Aurevion AI</h2>

        <p>Your intelligent AI assistant.</p>

        <p>Ask questions, solve problems and explore ideas.</p>

      </div>
    `;
  }

  return `
    <div class="chat-messages">

      ${chat.messages.map((message, index) =>
        renderSingleMessage(message, index)
      ).join("")}

    </div>
  `;
}

// ==========================================
// 36. TYPING INDICATOR
// ==========================================

function renderTypingIndicator() {
  return `
    <div
      class="typing-indicator"
      id="typingIndicator"
      role="status"
    >
      Aurevion AI is thinking...
    </div>
  `;
}

// ==========================================
// 37. SCROLL TO BOTTOM
// ==========================================

function scrollChatToBottom() {
  requestAnimationFrame(() => {
    const container = view?.querySelector(
      ".chat-messages"
    );

    if (container) {
      container.scrollTop = container.scrollHeight;
    }

    if (view) {
      view.scrollTop = view.scrollHeight;
    }

    window.scrollTo({
      top: document.body.scrollHeight,
      behavior: "smooth"
    });
  });
}

// ==========================================
// 38. RENDER CHAT HISTORY
// ==========================================

function renderChatHistory() {
  if (!chats.length) {
    return `
      <p class="muted">No previous chats.</p>
    `;
  }

  return `
    <div class="history-list">

      ${chats.map(chat => `
        <button
          type="button"
          class="history-item ${chat.id === currentChatId ? "active" : ""}"
          data-chat-id="${escapeHTML(chat.id)}"
        >
          ${escapeHTML(chat.title || "New Chat")}
        </button>
      `).join("")}

    </div>
  `;
}

// ==========================================
// 39. SELECT CHAT
// ==========================================

function selectChat(chatId) {
  const chat = chats.find(
    item => item.id === chatId
  );

  if (!chat) return;

  currentChatId = chat.id;

  saveChats();

  renderApp();
}

// ==========================================
// 40. ADD MESSAGE
// ==========================================

function addMessage(role, content, images = []) {
  const chat = getCurrentChat();

  if (!chat) {
    throw new Error("No active chat found.");
  }

  const message = {
    id: createId(),
    role,
    content: String(content ?? ""),
    images: Array.isArray(images) ? images : [],
    createdAt: Date.now()
  };

  chat.messages.push(message);

  chat.updatedAt = Date.now();

  if (role === "user") {
    updateChatTitle(chat);
  }

  saveChats();

  return message;
}

// ==========================================
// 41. UPDATE MESSAGE
// ==========================================

function updateMessage(messageId, content) {
  const chat = getCurrentChat();

  if (!chat) return false;

  const message = chat.messages.find(
    item => item.id === messageId
  );

  if (!message) return false;

  message.content = String(content ?? "");

  chat.updatedAt = Date.now();

  saveChats();

  return true;
}

// ==========================================
// 42. DELETE MESSAGE
// ==========================================

function deleteMessage(messageId) {
  const chat = getCurrentChat();

  if (!chat) return false;

  chat.messages = chat.messages.filter(
    message => message.id !== messageId
  );

  saveChats();

  renderApp();

  return true;
}

// ==========================================
// 43. COPY MESSAGE
// ==========================================

async function copyMessage(index) {
  const chat = getCurrentChat();

  const message = chat?.messages[index];

  if (!message) return;

  try {
    await navigator.clipboard.writeText(
      getMessageText(message)
    );

    showNotification(
      "Message copied successfully.",
      "success"
    );

  } catch (error) {
    setError(
      "Unable to copy message. Please try again."
    );
  }
}

// ==========================================
// 44. SPEAK MESSAGE
// ==========================================

function speakMessage(index) {
  const chat = getCurrentChat();

  const message = chat?.messages[index];

  if (!message) return;

  if (!("speechSynthesis" in window)) {
    setError("Speech is not supported on this browser.");
    return;
  }

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(
    getMessageText(message)
  );

  utterance.lang =
    settings.language === "Urdu"
      ? "ur-PK"
      : "en-US";

  utterance.rate = 1;

  window.speechSynthesis.speak(utterance);
}

// ==========================================
// 45. CLEAR CHAT
// ==========================================

function clearCurrentChat() {
  const chat = getCurrentChat();

  if (!chat) return;

  chat.messages = [];

  chat.title = "New Chat";

  chat.updatedAt = Date.now();

  saveChats();

  renderApp();

  showNotification(
    "Chat cleared.",
    "success"
  );
}

// ==========================================
// 46. CHAT TITLE UPDATE
// ==========================================

function refreshChatTitle() {
  const chat = getCurrentChat();

  if (!chat) return;

  updateChatTitle(chat);

  if (heading) {
    heading.textContent = chat.title;
  }
}

// ==========================================
// 47. CHAT HISTORY EMPTY CHECK
// ==========================================

function hasChatMessages() {
  const chat = getCurrentChat();

  return Boolean(
    chat && chat.messages.length > 0
  );
}

// ==========================================
// 48. RENDER CHAT PAGE
// ==========================================

function renderChatPage() {
  if (!view) return;

  view.innerHTML = `
    <div class="page-content">

      <div class="chat-container">

        <div id="chatMessages">

          ${renderChatMessages()}

        </div>

        <div id="chatComposer"></div>

      </div>

      <div class="history-section">

        <h3>Recent Chats</h3>

        ${renderChatHistory()}

      </div>

    </div>
  `;

  scrollChatToBottom();
}

// ==========================================
// STEP 2 OF 5 COMPLETE
// Continue with STEP 3.
// ==========================================
// =============================================
// AUREVION AI - STEP 3 OF 5
// API CONNECTION + MESSAGE SENDING + IMAGE UPLOAD
// =============================================

const STEP3_IMAGE_LIMIT = 3;
const STEP3_IMAGE_SIZE_LIMIT = 5 * 1024 * 1024;

// ---------------------------------------------
// IMAGE FILE TO DATA URL
// ---------------------------------------------

function step3ReadImage(file) {
    return new Promise((resolve, reject) => {
        if (!file || !file.type.startsWith("image/")) {
            reject(new Error("Please select a valid image."));
            return;
        }

        const allowedTypes = [
            "image/jpeg",
            "image/png",
            "image/webp"
        ];

        if (!allowedTypes.includes(file.type)) {
            reject(new Error("Only JPG, PNG and WEBP images are supported."));
            return;
        }

        if (file.size > STEP3_IMAGE_SIZE_LIMIT) {
            reject(new Error("Each image must be smaller than 5 MB."));
            return;
        }

        const reader = new FileReader();

        reader.onload = () => {
            if (typeof reader.result !== "string") {
                reject(new Error("Could not read this image."));
                return;
            }

            resolve(reader.result);
        };

        reader.onerror = () => {
            reject(new Error("Image could not be loaded."));
        };

        reader.readAsDataURL(file);
    });
}


// ---------------------------------------------
// IMAGE PREVIEW
// ---------------------------------------------

function renderImagePreview() {
    const preview = document.getElementById("uploadPreview");
    if (!preview) return;

    preview.innerHTML = "";

    if (!selectedImages.length) {
        preview.hidden = true;
        return;
    }

    preview.hidden = false;

    selectedImages.forEach((image, index) => {
        const item = document.createElement("div");
        item.className = "upload-preview-item";

        const img = document.createElement("img");
        img.src = image;
        img.alt = "Selected image " + (index + 1);

        const removeButton = document.createElement("button");
        removeButton.type = "button";
        removeButton.className = "remove-upload";
        removeButton.textContent = "×";
        removeButton.setAttribute("aria-label", "Remove image");

        removeButton.addEventListener("click", () => {
            selectedImages.splice(index, 1);
            renderImagePreview();
        });

        item.appendChild(img);
        item.appendChild(removeButton);
        preview.appendChild(item);
    });
}


// ---------------------------------------------
// IMAGE UPLOAD HANDLER
// ---------------------------------------------

async function handleImageSelection(event) {
    const files = Array.from(event.target.files || []);

    if (!files.length) return;

    const availableSlots = STEP3_IMAGE_LIMIT - selectedImages.length;

    if (availableSlots <= 0) {
        notify("You can attach up to 3 images per message.");
        event.target.value = "";
        return;
    }

    const filesToRead = files.slice(0, availableSlots);

    if (files.length > availableSlots) {
        notify("Only 3 images can be attached to one message.");
    }

    for (const file of filesToRead) {
        try {
            const imageData = await step3ReadImage(file);
            selectedImages.push(imageData);
        } catch (error) {
            notify(error.message || "Image upload failed.");
        }
    }

    renderImagePreview();
    event.target.value = "";
}


// ---------------------------------------------
// CLEAR SELECTED IMAGES
// ---------------------------------------------

function clearSelectedImages() {
    selectedImages = [];
    renderImagePreview();

    const imageInput = document.getElementById("imageInput");
    if (imageInput) imageInput.value = "";
}


// ---------------------------------------------
// PREPARE CHAT HISTORY FOR THE API
// ---------------------------------------------

function prepareApiMessages(chat) {
    if (!chat || !Array.isArray(chat.messages)) {
        return [];
    }

    return chat.messages
        .filter(message =>
            message &&
            (message.role === "user" || message.role === "assistant") &&
            typeof message.content === "string" &&
            message.content.trim()
        )
        .slice(-20)
        .map(message => ({
            role: message.role,
            content: message.content
        }));
}


// ---------------------------------------------
// REQUEST AI RESPONSE
// ---------------------------------------------

async function requestAI(chat) {
    if (!chat) {
        throw new Error("Chat session was not found.");
    }

    const apiMessages = prepareApiMessages(chat);

    if (!apiMessages.length) {
        throw new Error("Please write a message first.");
    }

    const latestUserMessage = [...chat.messages]
        .reverse()
        .find(message => message && message.role === "user");

    const images = latestUserMessage &&
        Array.isArray(latestUserMessage.images)
        ? latestUserMessage.images.slice(0, STEP3_IMAGE_LIMIT)
        : [];

    const selectedMode = modeSelect
        ? modeSelect.value
        : "detailed";

    const language = typeof getActiveLanguage === "function"
        ? getActiveLanguage()
        : "auto";

    const response = await fetch(API_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            messages: apiMessages,
            images: images,
            mode: selectedMode,
            language: language
        })
    });

    let result;

    try {
        result = await response.json();
    } catch {
        throw new Error("The AI server returned an invalid response.");
    }

    if (!response.ok) {
        if (response.status === 429) {
            throw new Error(
                result.message ||
                "AUREVION AI — Temporary Usage Limit. Please try again later."
            );
        }

        throw new Error(
            result.message ||
            result.error ||
            "AI server error. Please try again."
        );
    }

    if (!result || typeof result.answer !== "string" || !result.answer.trim()) {
        throw new Error("The AI returned an empty response.");
    }

    return result.answer.trim();
}


// ---------------------------------------------
// SEND MESSAGE
// ---------------------------------------------

async function sendMessage() {
    if (isSending) return;

    const input = document.getElementById("messageInput");

    if (!input) {
        notify("Message box was not found.");
        return;
    }

    const text = input.value.trim();

    if (!text && !selectedImages.length) {
        notify("Please write a message or attach an image.");
        return;
    }

    let chat = getCurrentChat();

    if (!chat) {
        chat = createChat();
    }

    if (!Array.isArray(chat.messages)) {
        chat.messages = [];
    }

    const userMessage = {
        id: makeId(),
        role: "user",
        content: text,
        images: [...selectedImages],
        time: Date.now()
    };

    chat.messages.push(userMessage);
    chat.updated = Date.now();

    if (chat.title === "New Chat" && text) {
        chat.title = text.slice(0, 45);
    }

    input.value = "";
    input.style.height = "auto";

    clearSelectedImages();

    isSending = true;
    saveChats();

    if (typeof renderChatPage === "function") {
        renderChatPage();
    }

    try {
        const answer = await requestAI(chat);

        chat.messages.push({
            id: makeId(),
            role: "assistant",
            content: answer,
            images: [],
            time: Date.now()
        });

        chat.updated = Date.now();
        saveChats();

    } catch (error) {
        const errorMessage = error && error.message
            ? error.message
            : "Could not connect to AUREVION AI.";

        chat.messages.push({
            id: makeId(),
            role: "assistant",
            content: errorMessage,
            images: [],
            time: Date.now(),
            isError: true
        });

        chat.updated = Date.now();
        saveChats();

    } finally {
        isSending = false;

        if (typeof renderChatPage === "function") {
            renderChatPage();
        }
    }
}


// ---------------------------------------------
// REGENERATE LAST AI RESPONSE
// ---------------------------------------------

async function regenerateResponse() {
    if (isSending) return;

    const chat = getCurrentChat();

    if (!chat || !Array.isArray(chat.messages)) {
        notify("No conversation found.");
        return;
    }

    const lastUserIndex = chat.messages
        .map(message => message.role)
        .lastIndexOf("user");

    if (lastUserIndex === -1) {
        notify("There is no user message to regenerate.");
        return;
    }

    chat.messages = chat.messages.slice(0, lastUserIndex + 1);

    isSending = true;
    saveChats();

    if (typeof renderChatPage === "function") {
        renderChatPage();
    }

    try {
        const answer = await requestAI(chat);

        chat.messages.push({
            id: makeId(),
            role: "assistant",
            content: answer,
            images: [],
            time: Date.now()
        });

        chat.updated = Date.now();
        saveChats();

    } catch (error) {
        chat.messages.push({
            id: makeId(),
            role: "assistant",
            content: error.message || "Response could not be regenerated.",
            images: [],
            time: Date.now(),
            isError: true
        });

        saveChats();

    } finally {
        isSending = false;

        if (typeof renderChatPage === "function") {
            renderChatPage();
        }
    }
}


// ---------------------------------------------
// CONNECT COMPOSER CONTROLS
// ---------------------------------------------

function setupApiComposer() {
    const input = document.getElementById("messageInput");
    const sendButton = document.getElementById("sendButton");
    const imageInput = document.getElementById("imageInput");
    const attachButton = document.getElementById("attachButton");

    if (sendButton) {
        sendButton.onclick = sendMessage;
    }

    if (input) {
        input.onkeydown = event => {
            if (
                event.key === "Enter" &&
                !event.shiftKey &&
                !event.isComposing
            ) {
                event.preventDefault();
                sendMessage();
            }
        };
    }

    if (attachButton && imageInput) {
        attachButton.onclick = () => imageInput.click();
    }

    if (imageInput) {
        imageInput.onchange = handleImageSelection;
    }

    renderImagePreview();
}


// =============================================
// END OF STEP 3 OF 5
// NEXT: NAVIGATION + TOOLS + SETTINGS
// =============================================
// =============================================
// AUREVION AI - STEP 4 OF 5
// NAVIGATION + TOOLS + SETTINGS + OTHER PAGES
// =============================================

let step4ActiveView = "chat";


// ---------------------------------------------
// UPDATE PAGE HEADING
// ---------------------------------------------

function step4UpdateHeading(page) {
    const headings = {
        chat: "AI Chat",
        tools: "AI Tools",
        quran: "Holy Quran",
        settings: "Settings",
        plans: "Plans",
        account: "Account",
        about: "About AUREVION AI",
        admin: "Admin Panel"
    };

    if (heading) {
        heading.textContent = headings[page] || "AUREVION AI";
    }
}


// ---------------------------------------------
// SET ACTIVE NAVIGATION BUTTON
// ---------------------------------------------

function step4UpdateNavigation(page) {
    document.querySelectorAll("[data-view]").forEach(button => {
        const isActive = button.dataset.view === page;

        button.classList.toggle("active", isActive);
        button.setAttribute("aria-current", isActive ? "page" : "false");
    });
}


// ---------------------------------------------
// TOOLS PAGE
// ---------------------------------------------

function renderToolsPage() {
    view.innerHTML = `
        <section class="page-section">
            <div class="page-heading">
                <h2>AI Tools</h2>
                <p>Explore useful AI-powered features.</p>
            </div>

            <div class="tools-grid">

                <article class="tool-card">
                    <h3>Quick Answers</h3>
                    <p>Get short and direct answers to your questions.</p>
                    <button data-tool="quick">Open Tool</button>
                </article>

                <article class="tool-card">
                    <h3>Detailed Answers</h3>
                    <p>Understand topics with detailed explanations.</p>
                    <button data-tool="detailed">Open Tool</button>
                </article>

                <article class="tool-card">
                    <h3>Step-by-Step Solver</h3>
                    <p>Learn how to solve problems step by step.</p>
                    <button data-tool="step">Open Tool</button>
                </article>

                <article class="tool-card">
                    <h3>Image Understanding</h3>
                    <p>Upload an image and ask questions about it.</p>
                    <button data-tool="image">Open Tool</button>
                </article>

                <article class="tool-card">
                    <h3>Math Helper</h3>
                    <p>Ask mathematical questions and get explanations.</p>
                    <button data-tool="math">Open Tool</button>
                </article>

                <article class="tool-card">
                    <h3>Writing Assistant</h3>
                    <p>Get help with writing, grammar and explanations.</p>
                    <button data-tool="writing">Open Tool</button>
                </article>

            </div>
        </section>
    `;
}


// ---------------------------------------------
// QURAN PAGE
// ---------------------------------------------

function renderQuranPage() {
    view.innerHTML = `
        <section class="page-section">
            <div class="page-heading">
                <h2>Holy Quran</h2>
                <p>Quran learning and Islamic knowledge.</p>
            </div>

            <div class="quran-card">
                <h3>Quran Assistant</h3>

                <p>
                    Ask questions about Quranic teachings,
                    meanings and Islamic knowledge.
                </p>

                <p class="muted-text">
                    For accurate Quranic references, always
                    verify the Surah, Ayah and translation
                    with a trusted Quran source.
                </p>

                <button data-quran-action="ask">
                    Ask a Question
                </button>
            </div>
        </section>
    `;
}


// ---------------------------------------------
// SETTINGS PAGE
// ---------------------------------------------

function step4GetSettings() {
    try {
        const saved = localStorage.getItem(SETTINGS_KEY);

        return saved ? JSON.parse(saved) : {};
    } catch {
        return {};
    }
}


function step4SaveSettings(settings) {
    try {
        localStorage.setItem(
            SETTINGS_KEY,
            JSON.stringify(settings)
        );

        return true;
    } catch {
        notify("Could not save settings.");
        return false;
    }
}


function renderSettingsPage() {
    const settings = step4GetSettings();

    const language = settings.language || "auto";
    const theme = settings.theme || "dark";

    view.innerHTML = `
        <section class="page-section">
            <div class="page-heading">
                <h2>Settings</h2>
                <p>Customize your AUREVION AI experience.</p>
            </div>

            <div class="settings-card">

                <label for="settingLanguage">
                    Response Language
                </label>

                <select id="settingLanguage">
                    <option value="auto">Auto Detect</option>
                    <option value="english">English</option>
                    <option value="urdu">Urdu</option>
                    <option value="roman-urdu">Roman Urdu</option>
                </select>

                <label for="settingTheme">
                    Appearance
                </label>

                <select id="settingTheme">
                    <option value="dark">Dark</option>
                    <option value="light">Light</option>
                </select>

                <button id="saveSettingsButton">
                    Save Settings
                </button>

            </div>
        </section>
    `;

    const languageSelect = document.getElementById("settingLanguage");
    const themeSelect = document.getElementById("settingTheme");

    if (languageSelect) {
        languageSelect.value = language;
    }

    if (themeSelect) {
        themeSelect.value = theme;
    }

    const saveButton = document.getElementById("saveSettingsButton");

    if (saveButton) {
        saveButton.onclick = () => {
            const updatedSettings = {
                ...step4GetSettings(),
                language: languageSelect.value,
                theme: themeSelect.value
            };

            if (step4SaveSettings(updatedSettings)) {
                notify("Settings saved successfully.");

                document.documentElement.dataset.theme =
                    updatedSettings.theme;
            }
        };
    }
}


// ---------------------------------------------
// PLANS PAGE
// ---------------------------------------------

function renderPlansPage() {
    view.innerHTML = `
        <section class="page-section">
            <div class="page-heading">
                <h2>AUREVION AI Plans</h2>
                <p>Information about available service options.</p>
            </div>

            <div class="plans-grid">

                <article class="plan-card">
                    <h3>Free Plan</h3>
                    <p>Access to available AI features.</p>
                    <p>Usage is subject to provider limits.</p>
                    <span class="plan-status">Available</span>
                </article>

                <article class="plan-card">
                    <h3>Future Plans</h3>
                    <p>
                        Additional plans may be introduced
                        in the future.
                    </p>
                    <span class="plan-status">Coming Soon</span>
                </article>

            </div>

            <p class="muted-text">
                No payment or subscription is processed on this page.
            </p>
        </section>
    `;
}


// ---------------------------------------------
// ACCOUNT PAGE
// ---------------------------------------------

function renderAccountPage() {
    view.innerHTML = `
        <section class="page-section">
            <div class="page-heading">
                <h2>Account</h2>
                <p>AUREVION AI account information.</p>
            </div>

            <div class="account-card">
                <h3>Guest User</h3>
                <p>You are currently using AUREVION AI.</p>

                <p class="muted-text">
                    Account registration and secure sign-in
                    are not configured in this version.
                </p>
            </div>
        </section>
    `;
}


// ---------------------------------------------
// ABOUT PAGE
// ---------------------------------------------

function renderAboutPage() {
    view.innerHTML = `
        <section class="page-section">
            <div class="page-heading">
                <h2>About AUREVION AI</h2>
                <p>Your AI assistant for learning and productivity.</p>
            </div>

            <div class="about-card">
                <h3>AUREVION AI</h3>

                <p>
                    AUREVION AI is an AI assistant project
                    created to support learning, problem-solving,
                    writing and everyday questions.
                </p>

                <h3>Features</h3>

                <ul>
                    <li>AI Chat</li>
                    <li>Image Understanding</li>
                    <li>Quick Answers</li>
                    <li>Detailed Answers</li>
                    <li>Step-by-Step Explanations</li>
                    <li>Multilingual Support</li>
                </ul>

                <h3>Project Owner</h3>
                <p>Rafaqat Daniyal</p>
            </div>
        </section>
    `;
}


// ---------------------------------------------
// ADMIN PAGE
// ---------------------------------------------

function renderAdminPage() {
    view.innerHTML = `
        <section class="page-section">
            <div class="page-heading">
                <h2>Admin Panel</h2>
                <p>Project administration information.</p>
            </div>

            <div class="admin-card">
                <h3>Administration</h3>

                <p>
                    Owner: Rafaqat Daniyal
                </p>

                <p>
                    AI Provider: Groq
                </p>

                <p>
                    Backend: API Service
                </p>

                <p class="muted-text">
                    This page is informational only.
                    It does not provide secure administrator
                    authentication or protected admin controls.
                </p>
            </div>
        </section>
    `;
}


// ---------------------------------------------
// OPEN CHAT FROM ANOTHER PAGE
// ---------------------------------------------

function step4OpenChatWithPrompt(prompt, mode) {
    step4ActiveView = "chat";

    if (modeSelect && mode) {
        modeSelect.value = mode;
    }

    if (typeof renderChatPage === "function") {
        renderChatPage();
    }

    const input = document.getElementById("messageInput");

    if (input && prompt) {
        input.value = prompt;
        input.focus();
    }

    step4UpdateHeading("chat");
    step4UpdateNavigation("chat");
}


// ---------------------------------------------
// PAGE NAVIGATION
// ---------------------------------------------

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

    step4ActiveView = page;

    step4UpdateHeading(page);
    step4UpdateNavigation(page);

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

        default:
            renderChatPage();
    }
}


// ---------------------------------------------
// NAVIGATION EVENT LISTENERS
// ---------------------------------------------

function setupStep4Navigation() {
    document.querySelectorAll("[data-view]").forEach(button => {
        button.addEventListener("click", () => {
            const page = button.dataset.view;

            navigateToPage(page);
        });
    });
}


// ---------------------------------------------
// TOOL BUTTON ACTIONS
// ---------------------------------------------

function setupStep4ToolActions() {
    view.addEventListener("click", event => {
        const toolButton = event.target.closest("[data-tool]");

        if (toolButton) {
            const tool = toolButton.dataset.tool;

            const prompts = {
                quick: "Please give me a quick answer: ",
                detailed: "Please explain this topic in detail: ",
                step: "Please solve this step by step: ",
                image: "Please help me understand an image.",
                math: "Please solve this math problem step by step: ",
                writing: "Please help me with writing and grammar: "
            };

            const selectedMode =
                tool === "quick" ? "quick" :
                tool === "step" ? "step" :
                "detailed";

            step4OpenChatWithPrompt(
                prompts[tool] || "",
                selectedMode
            );

            return;
        }

        const quranButton = event.target.closest(
            '[data-quran-action="ask"]'
        );

        if (quranButton) {
            step4OpenChatWithPrompt(
                "Please answer my Islamic knowledge question with reliable Quranic references: ",
                "detailed"
            );
        }
    });
}


// =============================================
// END OF STEP 4 OF 5
// NEXT: APP INITIALIZATION + FINAL CONNECTIONS
// =============================================
// =============================================
// AUREVION AI - STEP 5 OF 5
// FINAL CONNECTIONS + APP INITIALIZATION
// =============================================


// ---------------------------------------------
// MOBILE SIDEBAR
// ---------------------------------------------

function setupMobileMenu() {
    const menuButton = document.getElementById("menu");
    const sidebar = document.getElementById("sidebar");

    if (!menuButton || !sidebar) return;

    menuButton.addEventListener("click", () => {
        sidebar.classList.toggle("open");

        const isOpen = sidebar.classList.contains("open");

        menuButton.setAttribute(
            "aria-expanded",
            String(isOpen)
        );
    });

    document.addEventListener("click", event => {
        if (
            window.innerWidth <= 768 &&
            sidebar.classList.contains("open") &&
            !sidebar.contains(event.target) &&
            !menuButton.contains(event.target)
        ) {
            sidebar.classList.remove("open");
            menuButton.setAttribute("aria-expanded", "false");
        }
    });
}


// ---------------------------------------------
// NEW CHAT BUTTON
// ---------------------------------------------

function setupNewChatButton() {
    const newChatButton = document.getElementById("newChat");

    if (!newChatButton) return;

    newChatButton.addEventListener("click", () => {
        if (isSending) {
            notify("Please wait for the current response.");
            return;
        }

        createChat();
        navigateToPage("chat");

        const sidebar = document.getElementById("sidebar");

        if (sidebar) {
            sidebar.classList.remove("open");
        }
    });
}


// ---------------------------------------------
// CHAT HISTORY CLICK HANDLER
// ---------------------------------------------

function setupChatHistoryActions() {
    if (!view) return;

    view.addEventListener("click", event => {
        const chatButton = event.target.closest("[data-chat-id]");

        if (chatButton) {
            const chatId = chatButton.dataset.chatId;

            if (typeof selectChat === "function") {
                selectChat(chatId);
            }

            navigateToPage("chat");
            return;
        }

        const actionButton = event.target.closest("[data-action]");

        if (!actionButton) return;

        const action = actionButton.dataset.action;
        const messageId = actionButton.dataset.messageId;

        if (action === "regenerate") {
            regenerateResponse();
        } else if (action === "clear-chat") {
            clearChat();
        } else if (action === "copy" && messageId) {
            copyMessage(messageId);
        } else if (action === "speak" && messageId) {
            speakMessage(messageId);
        } else if (action === "delete-chat") {
            deleteCurrentChat();
        }
    });
}


// ---------------------------------------------
// VOICE INPUT
// ---------------------------------------------

let voiceRecognition = null;
let isVoiceListening = false;


function setupVoiceInput() {
    const SpeechRecognition =
        window.SpeechRecognition ||
        window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
        return;
    }

    voiceRecognition = new SpeechRecognition();

    voiceRecognition.continuous = false;
    voiceRecognition.interimResults = true;
    voiceRecognition.lang = "en-US";

    voiceRecognition.onresult = event => {
        const input = document.getElementById("messageInput");

        if (!input) return;

        let transcript = "";

        for (
            let i = event.resultIndex;
            i < event.results.length;
            i++
        ) {
            transcript += event.results[i][0].transcript;
        }

        input.value = transcript.trim();
    };

    voiceRecognition.onerror = () => {
        isVoiceListening = false;
        notify("Voice input is unavailable. Please try again.");
    };

    voiceRecognition.onend = () => {
        isVoiceListening = false;
    };
}


function toggleVoiceInput() {
    if (!voiceRecognition) {
        notify("Voice input is not supported in this browser.");
        return;
    }

    if (isVoiceListening) {
        voiceRecognition.stop();
        isVoiceListening = false;
        return;
    }

    try {
        voiceRecognition.start();
        isVoiceListening = true;
    } catch {
        notify("Could not start voice input.");
    }
}


// ---------------------------------------------
// VOICE BUTTON CONNECTION
// ---------------------------------------------

function setupVoiceButton() {
    document.addEventListener("click", event => {
        const voiceButton = event.target.closest(
            "#voiceButton, [data-action='voice']"
        );

        if (voiceButton) {
            toggleVoiceInput();
        }
    });
}


// ---------------------------------------------
// THEME INITIALIZATION
// ---------------------------------------------

function initializeTheme() {
    try {
        const saved = localStorage.getItem(SETTINGS_KEY);
        const settings = saved ? JSON.parse(saved) : {};

        const theme = settings.theme || "dark";

        document.documentElement.dataset.theme = theme;
    } catch {
        document.documentElement.dataset.theme = "dark";
    }
}


// ---------------------------------------------
// LANGUAGE INITIALIZATION
// ---------------------------------------------

function initializeLanguage() {
    try {
        const saved = localStorage.getItem(SETTINGS_KEY);
        const settings = saved ? JSON.parse(saved) : {};

        if (settings.language && modeSelect) {
            // Language is sent to the backend by requestAI().
            document.documentElement.lang =
                settings.language === "urdu" ? "ur" : "en";
        }
    } catch {
        document.documentElement.lang = "en";
    }
}


// ---------------------------------------------
// WRAP CHAT RENDERING
// Connect composer after dynamic HTML rendering
// ---------------------------------------------

function connectDynamicChatComposer() {
    if (typeof renderChatPage !== "function") return;
    if (renderChatPage._composerConnected) return;

    const originalRenderChatPage = renderChatPage;

    const updatedRenderChatPage = function () {
        originalRenderChatPage.apply(this, arguments);

        if (typeof setupApiComposer === "function") {
            setupApiComposer();
        }
    };

    updatedRenderChatPage._composerConnected = true;

    renderChatPage = updatedRenderChatPage;
}


// ---------------------------------------------
// APPLICATION INITIALIZATION
// ---------------------------------------------

function startAurevionAI() {
    try {
        if (typeof initializeApplication === "function") {
            initializeApplication();
        }

        connectDynamicChatComposer();

        setupStep4Navigation();
        setupStep4ToolActions();

        setupNewChatButton();
        setupMobileMenu();
        setupChatHistoryActions();

        setupVoiceInput();
        setupVoiceButton();

        initializeTheme();
        initializeLanguage();

        navigateToPage("chat");

        if (typeof renderImagePreview === "function") {
            renderImagePreview();
        }

        console.log("AUREVION AI initialized successfully.");

    } catch (error) {
        console.error("AUREVION AI initialization error:", error);

        if (typeof notify === "function") {
            notify("AUREVION AI could not initialize correctly.");
        }
    }
}


// ---------------------------------------------
// START APPLICATION WHEN PAGE IS READY
// ---------------------------------------------

if (document.readyState === "loading") {
    document.addEventListener(
        "DOMContentLoaded",
        startAurevionAI,
        { once: true }
    );
} else {
    startAurevionAI();
}


// =============================================
// END OF STEP 5 OF 5
// AUREVION AI FRONTEND PARTS COMPLETED
// =============================================
