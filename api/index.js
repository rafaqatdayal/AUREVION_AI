
const express = require('express');
const path = require('path');

const app = express();

app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, '../public')));

app.get('/api/status', (req, res) => {
  res.json({ status: 'online', ai: 'Aurevion AI' });
});

app.post('/api/chat', async (req, res) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);

  try {
    const apiKey = process.env.AI_API_KEY;
    const model = process.env.AI_MODEL || 'gemini-3.8-flash';

    if (!apiKey) {
      return res.status(500).json({
        error: 'AI_API_KEY is missing in Vercel.'
      });
    }

    const messages = Array.isArray(req.body.messages)
      ? req.body.messages
      : [];

    const contents = messages
      .filter(m => m && ['user', 'assistant'].includes(m.role))
      .map(m => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{
          text: String(m.content || '').slice(0, 12000)
        }]
      }))
      .filter(m => m.parts[0].text.trim());

    if (!contents.length) {
      return res.status(400).json({
        error: 'Please enter a message.'
      });
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: `You are Aurevion AI, an advanced, friendly and intelligent AI assistant.

Answer like a high-quality AI assistant:
- Understand the user's actual question.
- Give accurate, clear and useful answers.
- Support English, Urdu and Roman Urdu.
- Explain difficult topics step by step when requested.
- Help with mathematics, science, coding, education, writing and general knowledge.
- Use headings and lists when helpful.
- For coding requests, provide complete working code when appropriate.
- Never invent facts. If unsure, say so.
- Keep simple questions concise and complex questions detailed.
- Follow the user's requested language and format.`
            }]
          },
          contents,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 4096,
            topP: 0.95
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data.error?.message || 'Gemini API request failed.'
      });
    }

    const answer = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || '')
      .join('')
      .trim();

    if (!answer) {
      return res.status(500).json({
        error: 'AI returned an empty response. Please try again.'
      });
    }

    return res.json({ answer });

  } catch (error) {
    if (error.name === 'AbortError') {
      return res.status(504).json({
        error: 'AI response timed out. Please try again.'
      });
    }

    return res.status(500).json({
      error: 'Server error: ' + error.message
    });

  } finally {
    clearTimeout(timeout);
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

module.exports = app;
            
