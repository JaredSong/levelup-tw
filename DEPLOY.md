# Deploy guide — Level Up

The app is a static site (`dist/`) plus Cloudflare Pages Functions for cloud
sync. Everything else, including AI explanations, runs in the learner's browser.

## AI explanations need no server setup

Each learner adds their own OpenAI, Claude or Gemini key in **設定 → AI 解析**.
The browser calls that provider directly, so the key never reaches our server,
never syncs, and is not in backups. The cost goes to the learner's own account
(Gemini's free tier usually covers normal use; Google sets its limits per
project and doesn't guarantee them).

There are no AI environment variables. If an old deploy still has
`AI_ACCESS_TOKEN`, `AI_PROVIDER`, `OPENAI_API_KEY`, `GEMINI_API_KEY`,
`ANTHROPIC_API_KEY`, `*_MODEL` or `OPENAI_BASE_URL` set, delete them in the
Cloudflare dashboard: nothing reads them any more.

AI runs only when the learner taps an AI button, and the buttons appear only
once a key is saved.

Never commit real keys. `.env` is gitignored; on hosts use their dashboard.

---

## Cloudflare Pages (cloud sync)

Use the **Pages** product, not "Create a Worker" — our app is a static site plus
Pages Functions, so `npx wrangler deploy` (the Worker flow) does not apply.

1. Push this repo to GitHub.
2. Cloudflare dashboard → **Workers & Pages → Create → Pages tab → Connect to Git**.
3. Pick the repo, then set:
   - Build command: `npm run build`
   - Build output directory: `dist`
   (`functions/api/*.js` is auto-detected; `public/_redirects` handles SPA routing.)
4. **Cloud sync:** Storage & Databases → KV → create a namespace, then
   Pages project → **Settings → Bindings → Add → KV namespace**, variable name
   **`SYNC`**, choose that namespace.
5. Re-deploy.

### Using cloud sync
In the app: **設定 → 進度代碼與同步** → 建立進度代碼, then enter or scan that
code on the other device. It pulls on open and pushes after each session,
merging both devices' progress, mock history, attempts and notes. The code is
never stored on the server — only its hash is used as the storage key, so a
lost code cannot be recovered.

---

## After deploy

- To try AI: **設定 → AI 解析**, pick a provider, paste a key, tap **測試連線**,
  then answer a question wrong and tap **請 AI 解釋我的選擇**.
- Study data (progress, mock history) is stored per browser. Use
  **設定 → 備份與還原** to export or import a backup file.
