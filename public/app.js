
// ============================================
// AUREVION AI - COMPLETE FRONTEND
// ============================================

const view = document.getElementById("view");
const heading = document.getElementById("heading");
const modeSelect = document.getElementById("mode");

const STORAGE_KEY = "aurevion_chats_v2";
const SETTINGS_KEY = "aurevion_settings_v2";

let chats = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
let currentChatId = null;
let isGenerating = false;
let selectedImages = [];
let recognition = null;
let speech = window.speechSynthesis || null;

let settings = JSON.parse(
  localStorage.getItem(SETTINGS_KEY) || "{}"
);

settings.theme ||= "dark";
settings.language ||= "English";
settings.sound ??= true;

// --------------------------------------------
// UTILITIES
// --------------------------------------------

function saveChats() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function makeId() {
  return Date.now().toString(36) +
    Math.random().toString(36).slice(2, 8);
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function getCurrentChat() {
  return chats.find(chat => chat.id === currentChatId);
}

function formatTime(time) {
  return new Date(time).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit"
  });
}

function notify(message) {
  let old = document.getElementById("aurevionNotice");
  if (old) old.remove();

  const box = document.createElement("div");
  box.id = "aurevionNotice";
  box.textContent = message;

  Object.assign(box.style, {
    position: "fixed",
    bottom: "95px",
    left: "50%",
    transform: "translateX(-50%)",
    padding: "11px 18px",
    background: "#252a38",
    color: "white",
    borderRadius: "12px",
    zIndex: "9999",
    fontSize: "14px"
  });

  document.body.appendChild(box);
  setTimeout(() => box.remove(), 2800);
}

// --------------------------------------------
// MARKDOWN AND MATH
// --------------------------------------------

function renderMarkdown(text) {
  let result = escapeHTML(text);

  result = result.replace(
    /```([\w-]*)\n?([\s\S]*?)```/g,
    (_, language, code) =>
      `<pre><code>${code}</code></pre>`
  );

  result = result.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
  result = result.replace(/\*(.*?)\*/g, "<em>$1</em>");
  result = result.replace(/`([^`]+)`/g, "<code>$1</code>");

  result = result.replace(/^### (.*)$/gm, "<h3>$1</h3>");
  result = result.replace(/^## (.*)$/gm, "<h2>$1</h2>");
  result = result.replace(/^# (.*)$/gm, "<h1>$1</h1>");

  result = result.replace(/\n/g, "<br>");

  return result;
}

function renderMath(container) {
  if (window.renderMathInElement) {
    try {
      renderMathInElement(container, {
        delimiters: [
          { left: "$$", right: "$$", display: true },
          { left: "\\[", right: "\\]", display: true },
          { left: "$", right: "$", display: false },
          { left: "\\(", right: "\\)", display: false }
        ],
        throwOnError: false
      });
    } catch (error) {
      console.warn("Math rendering error:", error);
    }
  }
}

// --------------------------------------------
// CHAT MANAGEMENT
// --------------------------------------------

function createChat() {
  const chat = {
    id: makeId(),
    title: "New Chat",
    messages: [],
    createdAt: Date.now()
  };

  chats.unshift(chat);
  currentChatId = chat.id;

  saveChats();
  showPage("chat");
}

function ensureChat() {
  if (!getCurrentChat()) {
    createChat();
  }
}

function renameChat(id) {
  const chat = chats.find(item => item.id === id);
  if (!chat) return;

  const title = prompt("Enter new chat name:", chat.title);

  if (title && title.trim()) {
    chat.title = title.trim();
    saveChats();
    renderHistory();
  }
}

function deleteChat(id) {
  if (!confirm("Delete this conversation?")) return;

  chats = chats.filter(chat => chat.id !== id);

  if (currentChatId === id) {
    currentChatId = chats[0]?.id || null;
  }

  saveChats();

  if (!currentChatId) {
    createChat();
  } else {
    showPage("chat");
  }
}

function renderHistory() {
  const container = document.getElementById("chatHistory");
  if (!container) return;

  container.innerHTML = `
    <h3>Recent Chats</h3>
    ${chats.map(chat => `
      <div class="history-item"
           data-history-id="${escapeHTML(chat.id)}">
        <button class="history-open">
          ${escapeHTML(chat.title)}
        </button>
        <button class="history-rename" title="Rename">✎</button>
        <button class="history-delete" title="Delete">×</button>
      </div>
    `).join("")}
  `;

  container.onclick = event => {
    const item = event.target.closest("[data-history-id]");
    if (!item) return;

    const id = item.dataset.historyId;

    if (event.target.closest(".history-delete")) {
      deleteChat(id);
    } else if (event.target.closest(".history-rename")) {
      renameChat(id);
    } else {
      currentChatId = id;
      showPage("chat");
    }
  };
}

// --------------------------------------------
// CHAT PAGE
// --------------------------------------------

function home() {
  heading.textContent = "Aurevion AI";

  view.innerHTML = `
    <div class="aurevion-layout">

      <aside class="aurevion-history" id="chatHistory">
      </aside>

      <section class="aurevion-chat">

        <div class="welcome" id="welcome">
          <h1>Welcome to Aurevion AI</h1>
          <p>Your intelligent assistant for learning, creating and exploring.</p>

          <div class="suggestions">
            <button data-prompt="Explain a Physics concept step by step.">
              📘 Explain Physics
            </button>
            <button data-prompt="Help me write a Python program.">
              💻 Write Code
            </button>
            <button data-prompt="Explain this topic in simple English.">
              📚 Study Help
            </button>
            <button data-prompt="Give me creative ideas.">
              ✨ Creative Ideas
            </button>
          </div>
        </div>

        <div id="messages" class="messages"></div>

        <div id="imagePreview" class="image-preview"></div>

        <div class="composer-wrap">
          <div class="composer">

            <input
              type="file"
              id="imageInput"
              accept="image/*"
              multiple
              hidden
            >

            <button id="uploadImage" title="Upload photo">＋</button>

            <textarea
              id="prompt"
              placeholder="Message Aurevion AI..."
              rows="1"
            ></textarea>

            <button id="voiceInput" title="Voice input">🎤</button>

            <button id="send" class="primary">➤</button>

          </div>

          <small>AI can make mistakes. Verify important information.</small>
        </div>

      </section>
    </div>
  `;

  renderHistory();
  renderMessages();
  setupComposer();
  setupSuggestions();
}

function setupSuggestions() {
  view.querySelectorAll("[data-prompt]").forEach(button => {
    button.onclick = () => {
      const input = document.getElementById("prompt");
      input.value = button.dataset.prompt;
      input.focus();
    };
  });
}

// --------------------------------------------
// MESSAGE DISPLAY
// --------------------------------------------

function renderMessages() {
  const container = document.getElementById("messages");
  const welcome = document.getElementById("welcome");

  if (!container) return;

  const chat = getCurrentChat();
  const messages = chat?.messages || [];

  if (welcome) {
    welcome.style.display = messages.length ? "none" : "block";
  }

  container.innerHTML = messages.map((message, index) => `
    <div class="message ${message.role === "user" ? "user-message" : "ai-message"}">

      <div class="message-label">
        ${message.role === "user" ? "You" : "Aurevion AI"}
      </div>

      <div class="message-content">
        ${message.images?.length ? message.images.map(src => `
          <img src="${src}" alt="Uploaded image"
               style="max-width:220px;max-height:200px;border-radius:12px;display:block;margin:8px 0">
        `).join("") : ""}

        ${renderMarkdown(message.content || "")}
      </div>

      <div class="message-actions">
        <small>${formatTime(message.time || Date.now())}</small>

        ${message.role === "assistant" ? `
          <button data-copy="${index}">Copy</button>
          <button data-speak="${index}">🔊</button>
          <button data-regenerate="${index}">↻</button>
        ` : `
          <button data-copy="${index}">Copy</button>
        `}
      </div>

    </div>
  `).join("");

  renderMath(container);

  container.scrollTop = container.scrollHeight;

  container.onclick = event => {
    const copyButton = event.target.closest("[data-copy]");
    const speakButton = event.target.closest("[data-speak]");
    const regenerateButton = event.target.closest("[data-regenerate]");

    if (copyButton) {
      const message = messages[Number(copyButton.dataset.copy)];
      navigator.clipboard.writeText(message.content || "")
        .then(() => notify("Copied!"))
        .catch(() => notify("Copy not available"));
    }

    if (speakButton) {
      const message = messages[Number(speakButton.dataset.speak)];
      speakText(message.content || "");
    }

    if (regenerateButton) {
      regenerateLastAnswer();
    }
  };
}

// --------------------------------------------
// IMAGE UPLOAD
// --------------------------------------------

function setupImageUpload() {
  const input = document.getElementById("imageInput");
  const button = document.getElementById("uploadImage");
  const preview = document.getElementById("imagePreview");

  if (!input || !button || !preview) return;

  button.onclick = () => input.click();

  input.onchange = async () => {
    const files = [...input.files];

    for (const file of files) {
      if (!file.type.startsWith("image/")) continue;

      if (file.size > 5 * 1024 * 1024) {
        notify("Each image must be smaller than 5 MB.");
        continue;
      }

      if (selectedImages.length >= 4) {
        notify("Maximum 4 images per message.");
        break;
      }

      const data = await new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      });

      if (data) selectedImages.push(data);
    }

    renderImagePreview();
    input.value = "";
  };
}

function renderImagePreview() {
  const preview = document.getElementById("imagePreview");
  if (!preview) return;

  preview.innerHTML = selectedImages.map((image, index) => `
    <div style="display:inline-block;position:relative;margin:6px">
      <img src="${image}"
           style="width:75px;height:75px;object-fit:cover;border-radius:10px">
      <button data-remove-image="${index}"
              style="position:absolute;top:-6px;right:-6px">×</button>
    </div>
  `).join("");

  preview.querySelectorAll("[data-remove-image]").forEach(button => {
    button.onclick = () => {
      selectedImages.splice(Number(button.dataset.removeImage), 1);
      renderImagePreview();
    };
  });
}

// --------------------------------------------
// VOICE INPUT
// --------------------------------------------

function setupVoice() {
  const button = document.getElementById("voiceInput");
  if (!button) return;

  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    button.onclick = () => notify(
      "Voice recognition is not supported by this browser."
    );
    return;
  }

  button.onclick = () => {
    if (recognition) {
      recognition.stop();
      recognition = null;
      button.textContent = "🎤";
      return;
    }

    recognition = new SpeechRecognition();
    recognition.lang =
      settings.language === "Urdu" ||
      settings.language === "Roman Urdu"
        ? "ur-PK"
        : "en-US";

    recognition.interimResults = true;
    recognition.continuous = false;

    recognition.onstart = () => {
      button.textContent = "🔴";
      notify("Listening...");
    };

    recognition.onresult = event => {
      let result = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        result += event.results[i][0].transcript;
      }

      document.getElementById("prompt").value = result;
    };

    recognition.onerror = () => {
      notify("Voice input could not be completed.");
    };

    recognition.onend = () => {
      button.textContent = "🎤";
      recognition = null;
    };

    recognition.start();
  };
}

// --------------------------------------------
// TEXT TO SPEECH
// --------------------------------------------

function speakText(text) {
  if (!speech) {
    notify("Speech is not supported.");
    return;
  }

  speech.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang =
    settings.language === "Urdu" ||
    settings.language === "Roman Urdu"
      ? "ur-PK"
      : "en-US";

  speech.speak(utterance);
}

// --------------------------------------------
// SEND MESSAGE
// --------------------------------------------

function setupComposer() {
  const input = document.getElementById("prompt");
  const sendButton = document.getElementById("send");

  setupImageUpload();
  setupVoice();

  sendButton.onclick = sendMessage;

  input.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  });
}

async function sendMessage() {
  if (isGenerating) return;

  const input = document.getElementById("prompt");
  if (!input) return;

  const text = input.value.trim();

  if (!text && selectedImages.length === 0) return;

  ensureChat();

  const chat = getCurrentChat();
  const images = [...selectedImages];

  chat.messages.push({
    role: "user",
    content: text,
    images,
    time: Date.now()
  });

  if (chat.messages.length === 1) {
    chat.title = text.slice(0, 35) || "Image conversation";
  }

  input.value = "";
  selectedImages = [];
  renderImagePreview();
  saveChats();
  renderMessages();
  renderHistory();

  await requestAI(chat);
}

async function requestAI(chat) {
  isGenerating = true;

  const sendButton = document.getElementById("send");
  if (sendButton) sendButton.disabled = true;

  const loading = document.createElement("div");
  loading.id = "aiLoading";
  loading.className = "message ai-message";
  loading.textContent = "Aurevion AI is thinking...";
  document.getElementById("messages")?.appendChild(loading);

  try {
    const payloadMessages = chat.messages.map(message => ({
      role: message.role,
      content: message.content || "",
      images: message.images || []
    }));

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

    if (!response.ok) {
      throw new Error("Server error: " + response.status);
    }

    const data = await response.json();

    const answer =
      data.answer ||
      data.response ||
      data.message ||
      data.content ||
      data.choices?.[0]?.message?.content;

    if (!answer) {
      throw new Error("No answer received from AI.");
    }

    chat.messages.push({
      role: "assistant",
      content: answer,
      time: Date.now()
    });

  } catch (error) {
    console.error(error);

    chat.messages.push({
      role: "assistant",
      content:
        "Sorry, I could not get a response. Please check your connection and try again.\n\nError: " +
        error.message,
      time: Date.now()
    });
  } finally {
    isGenerating = false;
    document.getElementById("aiLoading")?.remove();

    saveChats();
    renderMessages();
    renderHistory();

    const button = document.getElementById("send");
    if (button) button.disabled = false;
  }
}

async function regenerateLastAnswer() {
  const chat = getCurrentChat();
  if (!chat || isGenerating) return;

  if (chat.messages.at(-1)?.role === "assistant") {
    chat.messages.pop();
  }

  if (!chat.messages.some(message => message.role === "user")) return;

  saveChats();
  renderMessages();

  await requestAI(chat);
}

// --------------------------------------------
// AI TOOLS
// --------------------------------------------

function toolsPage() {
  heading.textContent = "AI Tools";

  view.innerHTML = `
    <div class="page-content">
      <h1>AI Tools</h1>
      <p>Choose a tool to start.</p>

      <div class="tool-grid">
        <button data-tool="Explain a topic in simple language.">📚 Explain Topic</button>
        <button data-tool="Summarize the following text: ">📝 Summarizer</button>
        <button data-tool="Translate this text into Urdu: ">🌐 Translator</button>
        <button data-tool="Write a professional email about: ">✉️ Email Writer</button>
        <button data-tool="Generate Python code for: ">💻 Code Generator</button>
        <button data-tool="Create a study plan for: ">📅 Study Planner</button>
        <button data-tool="Give creative ideas for: ">✨ Idea Generator</button>
        <button data-tool="Explain this mathematical problem step by step: ">➗ Math Helper</button>
      </div>
    </div>
  `;

  view.querySelectorAll("[data-tool]").forEach(button => {
    button.onclick = () => {
      createChat();
      const input = document.getElementById("prompt");
      input.value = button.dataset.tool;
      input.focus();
    };
  });
}

// --------------------------------------------
// ISLAMIC KNOWLEDGE
// --------------------------------------------

function quranPage() {
  heading.textContent = "Islamic Knowledge";

  view.innerHTML = `
    <div class="page-content">
      <h1>Islamic Knowledge</h1>

      <p>Ask questions about Quran, Hadith and Islamic studies.</p>

      <div class="tool-grid">
        <button data-question="Explain a Quranic topic with verified references.">
          📖 Quran Explanation
        </button>

        <button data-question="Explain an Islamic concept and clearly identify reliable sources.">
          ◈ Islamic Studies
        </button>

        <button data-question="Explain the difference between Hadith and Sunnah.">
          📚 Hadith Learning
        </button>

        <button data-question="Help me understand an Islamic history topic with verified sources.">
          🕌 Islamic History
        </button>
      </div>

      <p><strong>Accuracy rule:</strong> Quran verses, Hadith text, references and authenticity must not be invented. Unverified information must be clearly labelled.</p>
    </div>
  `;

  view.querySelectorAll("[data-question]").forEach(button => {
    button.onclick = () => {
      createChat();
      document.getElementById("prompt").value =
        button.dataset.question;
      document.getElementById("prompt").focus();
    };
  });
}

// --------------------------------------------
// SETTINGS
// --------------------------------------------

function settingsPage() {
  heading.textContent = "Settings";

  view.innerHTML = `
    <div class="page-content">
      <h1>Settings</h1>

      <label>Language</label>
      <select id="languageSelect">
        <option>English</option>
        <option>Urdu</option>
        <option>Roman Urdu</option>
      </select>

      <br><br>

      <label>Theme</label>
      <select id="themeSelect">
        <option value="dark">Dark</option>
        <op
