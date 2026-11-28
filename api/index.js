
const express = require('express');
const path = require('path');

const app = express();

app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, '../public')));

app.get('/api/status', (req, res) => {
  res.json({ status: 'online', ai: 'Gemini' });
});

app.post('/api/chat', async (req, res) => {
  try {
    const apiKey = process.env.AI_API_KEY;
    const model = process.env.AI_MODEL || 'gemini-2.5-flash';

    if (!apiKey) {
      return res.status(500).json({ error: 'Gemini API key is missing.' });
    }

    const messages = Array.isArray(req.body.messages)
      ? req.body.messages
      : [];

    const contents = messages
      .filter(m => m && ['user', 'assistant'].includes(m.role))
      .map(m => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: String(m.content || '').slice(0, 12000) }]
      }))
      .filter(m => m.parts[0].text.trim());

    if (!contents.length) {
      return res.status(400).json({ error: 'Please enter a message.' });
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: 'You are Aurevion AI, a helpful assistant. Answer clearly and accurately. Support English, Urdu and Roman Urdu. Explain learning, maths, science, coding and general topics step by step when requested.'
            }]
          },
          contents,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 2048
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
      .join('');

    if (!answer) {
      return res.status(500).json({ error: 'Gemini returned no answer.' });
    }

    res.json({ answer });

  } catch (error) {
    res.status(500).json({ error: 'Server error: ' + error.message });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

module.exports = app;
      
