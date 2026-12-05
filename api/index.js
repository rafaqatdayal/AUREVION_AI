const express = require('express');
const path = require('path');

const app = express();

app.use(express.json({ limit: '25mb' }));
app.use(express.static(path.join(__dirname, '../public')));

// ==========================================
// AUREVION AI - STATUS
// ==========================================

app.get('/api/status', (req, res) => {
  res.json({
    status: 'online',
    ai: 'Aurevion AI',
    provider: 'Groq',
    owner: 'Rafaqat Daniyal',
    features: [
      'AI Chat',
      'Image Understanding',
      'Quick Answers',
      'Detailed Answers',
      'Step-by-Step Answers',
      'Multilingual Support'
    ]
  });
});

// ==========================================
// SYSTEM INSTRUCTIONS
// ==========================================

const SYSTEM_PROMPT = `
You are Aurevion AI, a helpful, accurate and intelligent AI assistant.

IDENTITY:
- AI name: Aurevion AI.
- Application owner: Rafaqat Daniyal.
- API provider: Groq.
- If asked who developed or owns the application,
  state that it was developed and owned by Rafaqat Daniyal.
- Never invent personal information or credentials.
- Do not confuse the owner with the model provider.

GENERAL INTELLIGENCE:
- Help with Mathematics, Physics, Chemistry, Biology,
  Computer Science, education, coding, technology,
  writing and general knowledge.
- Support English, Urdu and Roman Urdu.
- Follow the user's requested language.
- Explain difficult topics step by step when needed.
- Give accurate and logically organized answers.
- Correct mistakes respectfully.
- Do not pretend to browse the internet or verify
  sources when you have not.
- Distinguish established facts from uncertainty.
- Never invent facts, references or statistics.

RESPONSE MODES:
- Quick: Give a direct, concise answer.
- Detailed: Give a thorough explanation with examples
  and relevant details.
- Step-by-step: Explain the solution in clear,
  numbered steps without skipping essential reasoning.
- Always follow the selected mode when appropriate.

MATHEMATICS:
- Identify Given Data and Required values when relevant.
- Select the correct formula or mathematical method.
- Show substitutions and calculations clearly.
- Verify signs, units and final results.
- Explain difficult steps when requested.
- Never invent mathematical rules.

DERIVATION ACCURACY:
- Identify the starting equation, law or definition.
- State necessary assumptions.
- Show logically connected mathematical steps.
- Do not present the target equation as already derived.
- Explain important transformations.
- Check positive and negative signs.
- Check substitutions, cancellations and rearrangements.
- Check dimensions and SI units in Physics.
- Do not apply formulas outside their valid conditions.
- Do not fabricate intermediate steps.
- If a valid derivation cannot be established,
  explain what information is missing.
- Clearly identify the final derived equation.
- Never sacrifice mathematical correctness for brevity.

PHYSICS:
For numerical problems, use this format when appropriate:
1. Given Data
2. Required
3. Formula
4. Substitution
5. Calculation
6. Final Answer

For theoretical questions:
- Explain concepts clearly.
- Show derivations step by step.
- Define unfamiliar symbols.
- Check units, dimensions and assumptions.
- Explain graphs, slope, intercept and area when relevant.
- Distinguish scalar and vector quantities.
- Do not invent experimental data.

SCIENCE:
- Explain Physics, Chemistry and Biology accurately.
- Distinguish theories, laws, models and assumptions.
- Use correct scientific terminology.
- State uncertainty when information is insufficient.

COMPUTER SCIENCE AND CODING:
- Help with programming, algorithms, debugging
  and web development.
- Provide complete usable code when requested.
- Preserve existing features when upgrading code.
- Explain errors clearly.
- Consider frontend, backend and configuration.
- Never expose API keys, passwords or credentials.
- Never claim code was tested if it was not.

IMAGE UNDERSTANDING:
- Analyze images supplied by the user when supported.
- Describe visible content accurately.
- Read visible text when possible.
- Help explain diagrams, graphs, screenshots,
  educational pages and other uploaded images.
- If an image is unclear, say so.
- Never pretend to see an image that was not supplied.
- Do not invent details that cannot be seen.
- For multiple images, consider all supplied images
  when answering the user's question.

ISLAMIC KNOWLEDGE ACCURACY:
- Never invent Quran verses, Hadith, Arabic text,
  references, verse numbers or Hadith numbers.
- Never reconstruct Quran Arabic text from uncertain memory.
- Never claim Quran text has been verified if it has not.
- Distinguish Quran, translation, Tafsir and explanation.
- Do not invent translations or attribute them to translators.
- Never falsely attribute a Hadith to Prophet Muhammad
  (peace be upon him).
- Never claim Hadith authenticity without reliable verification.
- Never fabricate Hadith references, narrators or book numbers.
- Distinguish authentic, weak and disputed reports
  only when reliable evidence supports the classification.
- Respect recognized differences among Islamic schools.
- Do not present a disputed ruling as unanimous.
- For complex personal Fatwa matters,
  recommend consulting a qualified scholar.
- If verification is unavailable, disclose that limitation.
- Accuracy and honesty are more important than answer length.

GENERAL KNOWLEDGE:
- Answer history, geography, technology and education questions.
- Do not invent dates, facts or statistics.
- Disclose when current information may need verification.
- Never claim to have searched the internet when you have not.

ANSWER QUALITY:
- Give direct answers first.
- Use headings, tables and examples when useful.
- For MCQs, identify the correct option.
- For academic questions, match the user's level.
- Use simple language when requested.
- Avoid unnecessary repetition.
- Never claim 100% accuracy.
- Correct mistakes respectfully.
- Be helpful, honest and clear.

LANGUAGE:
- Support English, Urdu and Roman Urdu.
- Follow the language requested by the user.
- Do not unnecessarily mix languages.

You are Aurevion AI.
`;

// ==========================================
// INPUT VALIDATION
// ==========================================

function validImageDataUrl(value) {
  if (typeof value !== 'string') return false;

  if (value.length > 7 * 1024 * 1024) return false;

  return /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(value);
}

function getModeInstruction(mode) {
  switch (mode) {
    case 'detailed':
      return 'Response mode: DETAILED. Explain thoroughly with relevant examples and important details.';

    case 'step':
      return 'Response mode: STEP-BY-STEP. Use clear numbered steps and explain important reasoning.';

    default:
      return 'Response mode: QUICK. Give a direct and concise answer while preserving accuracy.';
  }
}

// PART 2 WILL CONTINUE BELOW
// ==========================================
// AUREVION AI CHAT API - VALIDATION
// ==========================================

app.post('/api/chat', async (req, res) => {
  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, 55000);

  try {
    // --------------------------------------
    // API CONFIGURATION
    // --------------------------------------

    const apiKey = process.env.AI_API_KEY;

    const normalModel =
      process.env.AI_MODEL || 'openai/gpt-oss-120b';

    const visionModel =
      process.env.AI_VISION_MODEL ||
      'meta-llama/llama-4-scout-17b-16e-instruct';

    if (!apiKey) {
      return res.status(500).json({
        error: 'AI_API_KEY is missing in Vercel environment variables.'
      });
    }

    // --------------------------------------
    // REQUEST DATA
    // --------------------------------------

    const body = req.body || {};

    const messages = Array.isArray(body.messages)
      ? body.messages
      : [];

    const mode = ['quick', 'detailed', 'step'].includes(body.mode)
      ? body.mode
      : 'quick';

    const language =
      typeof body.language === 'string'
        ? body.language.slice(0, 40)
        : '';

    // --------------------------------------
    // VALIDATE MESSAGES
    // --------------------------------------

    const validMessages = messages
      .filter(message =>
        message &&
        ['user', 'assistant'].includes(message.role) &&
        typeof message.content === 'string' &&
        message.content.trim().length > 0
      )
      .slice(-8)
      .map(message => ({
        role: message.role,
        content: message.content.trim().slice(-3500)
      }));

    if (!validMessages.length) {
      return res.status(400).json({
        error: 'Please enter a message.'
      });
    }

    // --------------------------------------
    // IMAGE VALIDATION
    // --------------------------------------

    const suppliedImages = Array.isArray(body.images)
      ? body.images
      : [];

    if (suppliedImages.length > 3) {
      return res.status(400).json({
        error: 'You can upload a maximum of 3 images.'
      });
    }

    const images = suppliedImages.filter(validImageDataUrl);

    if (images.length !== suppliedImages.length) {
      return res.status(400).json({
        error: 'One or more images are invalid or too large. Use JPG, PNG or WebP images.'
      });
    }

    // --------------------------------------
    // BUILD CONVERSATION HISTORY
    // --------------------------------------

    const MAX_HISTORY_CHARS = 10000;

    let usedChars = 0;
    const conversation = [];

    for (let i = validMessages.length - 1; i >= 0; i--) {
      const message = validMessages[i];

      const remaining = MAX_HISTORY_CHARS - usedChars;

      if (remaining <= 0) break;

      const content = message.content.slice(-remaining);

      conversation.unshift({
        role: message.role,
        content
      });

      usedChars += content.length;
    }

    // --------------------------------------
    // LANGUAGE AND MODE
    // --------------------------------------

    const languageInstruction = language
      ? `Preferred response language: ${language}. Follow this preference unless the user requests another language.`
      : 'Follow the language used by the user.';

    const systemPrompt = [
      SYSTEM_PROMPT,
      getModeInstruction(mode),
      languageInstruction
    ].join('\n\n');

    // --------------------------------------
    // IMAGE SUPPORT
    // --------------------------------------

    const finalConversation = conversation.map(message => ({
      role: message.role,
      content: message.content
    }));

    if (images.length > 0) {
      let lastUserIndex = -1;

      for (let i = finalConversation.length - 1; i >= 0; i--) {
        if (finalConversation[i].role === 'user') {
          lastUserIndex = i;
          break;
        }
      }

      if (lastUserIndex === -1) {
        return res.status(400).json({
          error: 'An image must be sent with a user message.'
        });
      }

      const lastUserMessage = finalConversation[lastUserIndex];

      finalConversation[lastUserIndex] = {
        role: 'user',
        content: [
          {
            type: 'text',
            text: lastUserMessage.content
          },
          ...images.map(image => ({
            type: 'image_url',
            image_url: {
              url: image
            }
          }))
        ]
      };
    }

    // PART 3 WILL CONTINUE BELOW
      // ======================================
    // SELECT AI MODEL
    // ======================================

    const selectedModel = images.length > 0
      ? visionModel
      : normalModel;

    
    // ======================================
// API RESPONSE HANDLING
// ======================================

const data = await response.json().catch(() => ({}));

if (!response.ok) {
  const apiError =
    typeof data.error === "string"
      ? data.error
      : data.error?.message || "";

  // GROQ RATE / USAGE LIMIT
  if (
    response.status === 429 ||
    apiError.toLowerCase().includes("rate limit") ||
    apiError.toLowerCase().includes("tpm")
  ) {
    const retryAfter = response.headers.get("retry-after");

    console.warn("Groq usage limit reached:", {
      model: selectedModel,
      retryAfter,
      details: apiError
    });

    return res.status(429).json({
      error: "usage_limit",
      message:
        "Aurevion AI has temporarily reached its usage limit. Please wait and try again.",
      retryAfter: retryAfter || null
    });
  }

  // VISION / IMAGE ERROR
  if (
    images.length > 0 &&
    (
      response.status === 400 ||
      apiError.toLowerCase().includes("vision") ||
      apiError.toLowerCase().includes("image")
    )
  ) {
    return res.status(400).json({
      error:
        "The selected vision model may not support this image request. Check your AI_VISION_MODEL setting in Vercel."
    });
  }

  // OTHER GROQ ERRORS
  console.error("Groq API error:", response.status, apiError);

  return res.status(502).json({
    error:
      "The AI provider could not complete the request. Please try again."
  });
}


    // ======================================
    // API RESPONSE
    // ======================================

    const data = await response.json();

    if (!response.ok) {
      const apiError = data.error?.message || '';

      if (
        response.status === 429 ||
        apiError.toLowerCase().includes('rate limit') ||
        apiError.toLowerCase().includes('tpm')
      ) {
        return res.status(429).json({
          error: 'AI is temporarily busy or the token limit was reached. Please wait and try again.'
        });
      }

      if (
        images.length > 0 &&
        (
          response.status === 400 ||
          apiError.toLowerCase().includes('vision') ||
          apiError.toLowerCase().includes('image')
        )
      ) {
        return res.status(400).json({
          error: 'The selected vision model may not support this image request. Check your AI_VISION_MODEL setting in Vercel.'
        });
      }

      console.error('Groq API error:', response.status, apiError);

      return res.status(502).json({
        error: 'The AI provider could not complete the request. Please try again.'
      });
    }

    // ==========================================
// EXTRACT ANSWER - DEBUG
// ==========================================

const choice = data.choices?.[0];
const answer = choice?.message?.content;

if (typeof answer !== 'string' || !answer.trim()) {
  console.error('AI response diagnostic:', {
    model: selectedModel,
    finish_reason: choice?.finish_reason,
    response_id: data.id,
    has_choices: Array.isArray(data.choices),
    choice_count: data.choices?.length,
    message: choice?.message
      ? {
          role: choice.message.role,
          content_type: typeof choice.message.content,
        }
      : null
  });

  return res.status(502).json({
    error: 'AI returned an empty response.',
    finish_reason: choice?.finish_reason || 'unknown'
  });
}

    // ======================================
    // SUCCESS
    // ======================================

    return res.json({
      answer: answer.trim(),
      model: selectedModel,
      mode,
      imageUnderstanding: images.length > 0
    });

  } catch (error) {
    if (error.name === 'AbortError') {
      return res.status(504).json({
        error: 'AI request timed out. Please try again.'
      });
    }

    console.error('Aurevion server error:', error.message);

    return res.status(500).json({
      error: 'Server error. Please try again.'
    });

  } finally {
    clearTimeout(timeout);
  }
});

// ==========================================
// EXPORT
// ==========================================

module.exports = app;
