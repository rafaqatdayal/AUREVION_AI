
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
  const timeout = setTimeout(() => controller.abort(), 55000);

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

    const conversation = messages
      .filter(m => m && ['user', 'assistant'].includes(m.role))
      .map(m => {
        const role = m.role === 'assistant' ? 'Assistant' : 'User';
        return role + ': ' + String(m.content || '').slice(0, 12000);
      })
      .filter(Boolean)
      .join('\n\n');

    if (!conversation.trim()) {
      return res.status(400).json({
        error: 'Please enter a message.'
      });
    }

    const input = `You are Aurevion AI, a helpful and intelligent AI assistant.

Support English, Urdu and Roman Urdu.
Explain difficult topics step by step.
Help with education, maths, science, coding and writing.
Give clear and accurate answers.
Never invent facts.

Conversation:
${conversation}`;

    const response = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/interactions',
      {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify({
          model,
          input
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data.error?.message || 'Gemini API request failed.'
      });
    }

    const answer =
      data.output_text ||
      (data.steps || [])
        .filter(step => step.type === 'model_output')
        .flatMap(step => step.content || [])
        .filter(part => part.type === 'text')
        .map(part => part.text || '')
        .join('')
        .trim();

    if (!answer) {
      return res.status(500).json({
        error: 'AI returned an empty response.'
      });
    }

    return res.json({ answer });

  } catch (error) {
    if (error.name === 'AbortError') {
      return res.status(504).json({
        error: 'AI request timed out. Please try again.'
      });
    }

    return res.status(500).json({
      error: 'Server error: ' + error.message
    });

  } finally {
    clearTimeout(timeout);
  }
});

module.exports = app;
            
