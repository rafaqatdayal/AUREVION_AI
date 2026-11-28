
const view = document.getElementById('view');
const heading = document.getElementById('heading');

let messages = [];

function home() {
  view.innerHTML = `
    <div class="welcome">
      <img src="/logo.png" alt="Aurevion AI">
      <h1>What can I help with?</h1>
      <p class="muted">Ask about learning, maths, coding, science, writing and more.</p>
      <div class="suggestions">
        <button data-prompt="Explain a difficult topic in simple words.">Explain a topic</button>
        <button data-prompt="Solve this math problem step by step:">Math solver</button>
        <button data-prompt="Help me write and improve a paragraph.">Writing assistant</button>
      </div>
    </div>
    <div id="chat" class="chat"></div>
    <div class="composer">
      <textarea id="prompt" placeholder="Message Aurevion AI…"></textarea>
      <button id="send" class="primary">Send</button>
    </div>
  `;

  renderMessages();

  document.querySelectorAll('[data-prompt]').forEach(button => {
    button.onclick = () => {
      document.getElementById('prompt').value = button.dataset.prompt;
      document.getElementById('prompt').focus();
    };
  });

  document.getElementById('send').onclick = send;

  document.getElementById('prompt').onkeydown = event => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      send();
    }
  };
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

function renderMessages() {
  const chat = document.getElementById('chat');
  if (!chat) return;

  chat.innerHTML = messages.map(message => `
    <div class="msg ${message.role}">
      ${escapeHtml(message.content)}
    </div>
  `).join('');

  chat.scrollTop = chat.scrollHeight;
}

async function send() {
  const prompt = document.getElementById('prompt');
  const text = prompt.value.trim();

  if (!text) return;

  prompt.value = '';

  messages.push({
    role: 'user',
    content: text
  });

  renderMessages();

  const chat = document.getElementById('chat');
  chat.insertAdjacentHTML(
    'beforeend',
    '<div id="loading" class="msg assistant muted">Thinking…</div>'
  );

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messages,
        mode: document.getElementById('mode').value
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

    renderMessages();

  } catch (error) {
    document.getElementById('loading')?.remove();

    messages.push({
      role: 'assistant',
      content: 'Error: ' + error.message
    });

    renderMessages();
  }
}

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
    <p class="muted">Choose a tool to start a focused chat.</p>
    <div class="grid">
      ${toolNames.map(name => `
        <div class="panel tool" data-tool="${name}">
          <h3>${name}</h3>
          <p class="muted">Open a focused assistant prompt</p>
        </div>
      `).join('')}
    </div>
  `;

  document.querySelectorAll('[data-tool]').forEach(button => {
    button.onclick = () => {
      messages.push({
        role: 'user',
        content: 'Act as my ' + button.dataset.tool + '. Help me with:'
      });
      show('chat');
    };
  });
}

function quran() {
  view.innerHTML = `
    <h2>Islamic Knowledge</h2>
    <div class="panel">
      <h3>Quran Reader</h3>
      <p>A verified Quran data source is required for accurate Quran text and translations.</p>
    </div>
    <div class="panel">
      <h3>Islamic Q&A</h3>
      <p>Ask Islamic knowledge questions using AI Chat. Verify references with trusted sources.</p>
      <button id="askIslamic" class="primary">Ask a question</button>
    </div>
  `;

  document.getElementById('askIslamic').onclick = () => {
    messages.push({
      role: 'user',
      content: 'Help me with an Islamic knowledge question:'
    });
    show('chat');
  };
}

function admin() {
  view.innerHTML = `
    <h2>Owner Settings</h2>
    <div class="panel">
      <p>Owner settings are not connected in this Gemini starter version.</p>
    </div>
  `;
}

function show(section) {
  document.querySelectorAll('.nav').forEach(button => {
    button.classList.toggle('active', button.dataset.view === section);
  });

  heading.textContent = {
    chat: 'Aurevion AI',
    tools: 'AI Tools',
    quran: 'Islamic Knowledge',
    admin: 'Owner Settings'
  }[section] || 'Aurevion AI';

  if (section === 'chat') home();
  else if (section === 'tools') tools();
  else if (section === 'quran') quran();
  else if (section === 'admin') admin();
}

document.querySelectorAll('.nav').forEach(button => {
  button.onclick = () => show(button.dataset.view);
});

document.getElementById('newChat').onclick = () => {
  messages = [];
  show('chat');
};

document.getElementById('menu').onclick = () => {
  document.querySelector('.side').classList.toggle('open');
};

show('chat');
    
