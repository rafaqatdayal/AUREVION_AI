# AUREVION AI (v2.0 — Vercel & Local Ready)

A modern, mobile-responsive, full-stack AI assistant web application powered by a secure server-side API proxy.

## Key Features
- **Server-Side API Key Security:** Your `AI_API_KEY` stays strictly on the server (`/api/chat`) and is never exposed to the browser.
- **Vercel Serverless + Local Node Support:** Works seamlessly on Vercel (`vercel.json` + `/api/index.js`) as well as locally (`npm start`).
- **Modern Responsive UI:** Mobile slide-over navigation drawer, markdown & code-block formatting, persistent local chat history, response mode selector (`Quick`, `Detailed`, `Step-by-Step`), and live server status indicator.
- **Stateless Owner Panel:** Protected by HMAC-signed tokens so admin logins work reliably in serverless environments.

---

## 1. Local Setup
1. Install **Node.js 18+**.
2. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
3. Edit `.env` and set:
   - `AI_API_KEY` (your OpenAI, Groq, OpenRouter, or compatible provider key)
   - `AI_BASE_URL` (e.g., `https://api.openai.com/v1` or `https://api.groq.com/openai/v1`)
   - `AI_MODEL` (e.g., `gpt-4o-mini` or `llama-3.3-70b-versatile`)
   - `OWNER_PASSWORD` & `SESSION_SECRET`
4. Install dependencies and run:
   ```bash
   npm install
   npm start
   ```
5. Open `http://localhost:3000`.

---

## 2. Deploy to Vercel
1. Push this folder to a GitHub/GitLab/Bitbucket repository (or deploy directly using the Vercel CLI: `npx vercel`).
2. In your **Vercel Project Dashboard → Settings → Environment Variables**, add:
   - `AI_API_KEY`
   - `AI_BASE_URL`
   - `AI_MODEL`
   - `OWNER_PASSWORD`
   - `SESSION_SECRET`
3. Click **Deploy**. Vercel automatically serves `/public` via its global CDN and routes `/api/*` to `/api/index.js`.
