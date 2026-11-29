const express = require('express');
const path = require('path');

const app = express();

app.use(express.json({ limit: '2mb' }));
app.use(express.static(path.join(__dirname, '../public')));

app.get('/api/status', (req, res) => {
  res.json({
    status: 'online',
    ai: 'Aurevion AI',
    provider: 'Groq',
    owner: 'Rafaqat Daniyal'
  });
});

app.post('/api/chat', async (req, res) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 55000);

  try {
    const apiKey = process.env.AI_API_KEY;
    const model = process.env.AI_MODEL || 'openai/gpt-oss-120b';

    if (!apiKey) {
      return res.status(500).json({
        error: 'AI_API_KEY is missing in Vercel.'
      });
    }

    const messages = Array.isArray(req.body.messages)
      ? req.body.messages
      : [];

    const conversation = messages
      .filter(m =>
        m &&
        ['user', 'assistant'].includes(m.role) &&
        typeof m.content === 'string'
      )
      .map(m => ({
        role: m.role,
        content: m.content.slice(0, 12000)
      }))
      .filter(m => m.content.trim());

    if (!conversation.length) {
      return res.status(400).json({
        error: 'Please enter a message.'
      });
    }

    const systemPrompt = `You are Aurevion AI, developed for its owner Rafaqat Daniyal.

OWNER: Rafaqat Daniyal
AI NAME: Aurevion AI
API PROVIDER: Groq

IDENTITY RULES:
- If asked who owns you, say: My owner is Rafaqat Daniyal.
- If asked who developed you, say: I was developed by Rafaqat Daniyal.
- If asked which API provider you use, say: I use Groq API.
- Do not claim OpenAI created or owns Aurevion AI.
- Do not invent partnerships or company details.
- Distinguish the application owner from the AI model developer.

LANGUAGE AND SUPPORT:
- Support English, Urdu and Roman Urdu.
- Explain difficult topics step by step.
- Help with education, mathematics, science, coding, writing and general knowledge.
- Give accurate and useful answers.
- Never invent facts.
- Follow the user's requested language and format.
- Keep simple answers concise and complex explanations detailed.`;

    const response = await fetch(
      'https://api.groq.com/openai/v1/chat/completions',
      {
        method: 'POST',
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: systemPrompt },
            ...conversation
          ],
          temperature: 0.7,
          max_completion_tokens: 4096
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(response.status).json({
        error: data.error?.message || 'Groq API request failed.'
      });
    }

    const answer = data.choices?.[0]?.message?.content?.trim();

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
      error: 'Server error. Please try again.'
    });

  } finally {
    clearTimeout(timeout);
  }
});

module.exports = app;
