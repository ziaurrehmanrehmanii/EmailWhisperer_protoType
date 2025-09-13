---
mode: agent

---
BUILD TASK: Personal Email Cleanup & WhatsApp Notifier (Private, single-user)

Objective
---------
Build a private, single-user full-stack app that automatically removes unwanted mail (spam, marketing, newsletters), attempts to unsubscribe legitimate newsletters, and notifies me on WhatsApp only for truly important messages. The system must be lean (minimal AI use), run on a daily polling schedule, and provide an admin dashboard to manage connected accounts, safelist/blocked senders, unsubscribe queue, VIP rules and logs.

Primary Goals (one-liner)
--------------------------
Create a private app (one account only) that: once per day polls connected Gmail/Outlook accounts, silently deletes safelisted senders, queues and attempts unsubscribes for newsletters/marketing, blocks failed unsubscribes, and sends WhatsApp alerts for VIP/important emails with a short summary.
Make sure you Pay attention to the Frontend and Backend Tech Stack and treat as a single Full Stack Project
when running the project locally it should run on localhost and start both client and server on different ports
There should be a single README.md file at the root of the project with clear instructions on how to run the project locally
There should be a Run Script in the package.json file to start both client and server
Make sure the Dashboard has styling and is usable not a stub

Tech Stack (required)
---------------------
- Frontend: React (JavaScript only) — admin dashboard.
- Backend: Node.js + Express (JavaScript only).
- Database: PostgreSQL.
- Hosting / dev environment target: AWS EC2( Postgres ).
- Messaging: Meta WhatsApp Cloud API 
- Scheduler: a daily cron/worker (use node-cron ).
- Multiple AI Api Integrations (OpenAI,Gemini,Claud)
- Use Dotenv for environment variables.
- Use Sequelize ORM for DB interactions.
- Winston or similar for logging. 
- 

Feature Matrix (what to build)
------------------------------
- Account Management
  - Connect multiple Gmail and Outlook accounts via OAuth2.
  - Store OAuth tokens securely in Postgres (encrypted at rest).
  - Single app user ( multi-tenant /  public registration Latter On).

- Daily Polling (strictly once per day)
  - For each connected account, fetch new/unread emails (or recent window).
  - Processing is performed only once per day.

- Safe-list (silent deletion)
  - User can add sender emails or domains to safelist.
  - Emails from safelist are deleted immediately during daily processing WITHOUT reading their bodies or following links.

- Lightweight Classification & Unsubscribe Queue
  - Do NOT use heavy AI for detection.
  - Detect marketing/newsletters using headers and heuristics (e.g., List-Unsubscribe header, common newsletter patterns, known marketing sender patterns).
  - If marketing/newsletter → add to Unsubscribe Queue and delete from inbox.
  - Unsubscribe worker follows List-Unsubscribe links (GET/POST) or sends unsubscribe email when safe to do so.

- Blocked Senders (fallback)
  - If unsubscribe attempts fail or unsubscribe looks suspicious (no List-Unsubscribe + likely spam), add sender/domain to blocked_senders so future emails are auto-deleted.

- Important (VIP) Detection and WhatsApp Alerts
  - VIP detection via explicit VIP rules: sender email, domain, or keywords (user manages these).
  - For any email flagged VIP/important: read only that email, generate a short human-readable summary (minimal AI allowed only for summarization), and send a WhatsApp message containing:
      • brief label (📩 Important Email),
      • From,
      • Subject,
      • one- or two-line summary or snippet.
  - Use WhatsApp Cloud API templates if required by the API;

- Admin Dashboard (mandatory)
  - Single account sign-in (private).
  - Pages: Accounts, Safe-list, Blocked Senders, Unsubscribe Queue, VIP Rules, Logs.
  - Actions: Add/remove safelist entries, view unsubscribe queue & retry or mark failed, view logs, add VIP rules, connect/disconnect accounts.
  - Provide a quarantine view with a restore (undo) option for items deleted during the daily run (retained 7 days before permanent deletion).

- Logs & Auditing
  - Keep an append-only log with action, account, message-id, sender, subject, and timestamp.
  - Provide UI to search/review actions for past 30 days.

- Security & Privacy (non-negotiable)
  - This is a private app for one user only. No multi-user features.
  - Store OAuth tokens and sensitive data encrypted at rest (at minimum, use environment encryption libraries).
  - Use environment variables  for OAuth client secrets, WhatsApp credentials, and DB credentials.
  - Minimize data exposure: do not persist full email bodies unless necessary for logging; prefer metadata and short snippets.
  - Rate-limit API calls to Gmail/Outlook to respect provider quotas.
  - Keep an “undo” quarantine for 7 days before permanent deletion.

Operational Flows (explicit)
----------------------------
1) DAILY POLL FLOW (runs once per day)
   - For each connected account:
     a. Fetch recent/unread messages since last run.
     b. For each message:
        i. If sender email or domain is in safelist → delete message immediately (log action as "safelist_deleted"); do not read body.
       ii. Else if sender/domain is in blocked_senders → delete message (log as "blocked_deleted").
      iii. Else scan headers/body for newsletter/marketing indicators (List-Unsubscribe header, "unsubscribe" links, known newsletter patterns):
            - If newsletter/marketing → add to unsubscribe_queue and delete message (log as "queued_unsubscribe").
            - Else if message matches VIP rules (exact sender, domain, or keyword match) → mark as IMPORTANT and pass to IMPORTANT_FLOW.
            - Else → leave message untouched (log as "left_inbox").

2) UNSUBSCRIBE WORKER FLOW (background)
   - Continuously or on a short schedule (independent from daily poll) process unsubscribe_queue:
     a. For each pending item:
        - If List-Unsubscribe header contains a safe unsubscribe link → perform GET or POST as appropriate.
        - If unsubscribe requires sending an email → attempt safe unsubscribe email using provider API if allowed.
        - If unsubscribe succeeds → mark done and remove future messages by adding to "unsubscribed" list or by relying on headers.
        - If unsubscribe fails after N retries → add sender/domain to blocked_senders (log as "unsubscribe_failed -> blocked").

   - RULE: Do NOT click obscure or suspicious links. If unsubscribe URL looks like a tracking/shortened/suspicious link (heuristic), mark as "requires manual review" and do not attempt.

3) IMPORTANT_FLOW (per email)
   - Read the message (subject + small snippet/body).
   - Generate a 1-2 line human summary using a minimal model (if used at all).
   - Send WhatsApp alert to the configured number with the summary.
   - Log action as "alert_sent".

4) MANUAL "I DON'T WANT THIS" ACTION (dashboard)
   - User selects an email in the dashboard and clicks "I don't want this".
   - System attempts unsubscribe immediately (add to unsubscribe_queue) and then:
      - If unsubscribe link exists and is safe, try it.
      - If unsubscribe fails or no link, add sender/domain to blocked_senders.
   - This action should not require writing rules — it’s a supervised one-click blacklist/unsubscribe.

Design & Implementation Notes (important)
----------------------------------------
- Minimize AI: use heuristics and headers for marketing/newsletter detection. Use AI only for summarization of important messages (1-2 lines).
- Unsubscribe caution: unsubscribing can confirm a deliverable address to malicious senders. Only automatically follow List-Unsubscribe links from senders that match newsletter heuristics (e.g., known domains, proper headers). For borderline cases, move to "manual review" in the dashboard.
- Deletions: implement a 7-day quarantine (soft-delete) with an easy restore button. After 7 days purge permanently.
- Error handling & retries: build retry logic for unsubscribe attempts and API calls, with exponential backoff.
- Logging: include enough metadata for auditing (message-id, sender, action, timestamps). Do not store full bodies long-term.
- WhatsApp: mention in logs if message failed to send; include a retry path and a fallback to email notification if WhatsApp quota or template approval blocks sending.
- Rate limits & quotas: implement batching and rate limit management for provider APIs.
- Local testing: include a "dry-run" mode that simulates daily processing without deleting to validate heuristics.

Deliverable expectations 
---------------------------------------------
- A fully runnable project with:
  • Frontend React admin dashboard.
  • Backend Node.js/Express service.
  • Postgres integration ( Postgres or instructions to connect).
  • Daily polling job and unsubscribe worker.
  • WhatsApp integration (configurable via env secrets).
  • Clear README: setup steps,  secrets to add (OAuth creds, WhatsApp creds), how to run locally and on Locaalhost, how to simulate dry-run, how to connect Gmail/Outlook test accounts.
  • Minimal automated tests for core flows (daily poll simulation, unsubscribe queue processing, VIP detection).
- The project must be implemented in JavaScript only (no TS, no Python). The dashboard must be usable and not a stub.

Acceptance Criteria (how I’ll verify)
------------------------------------
- I can connect at least one Gmail account and one Outlook account via OAuth on Localhost.
- Running the daily polling (or dry-run) shows processed messages according to safelist/unsubscribe/blocked rules.
- I can add a sender to safelist and see that the sender’s messages are deleted silently on next run.
- Clicking "I don't want this" on a message triggers unsubscribe attempt or adds to blocked_senders.
- VIP rules trigger WhatsApp alerts with short summaries.
- Logs show clear, auditable actions.
- All secrets are pulled from environment variables and not checked into code.

Tone & Priorities for the Builder (agent)
-----------------------------------------
- Keep it practical and secure. Be explicit about limitations (rate limits, unsubscribe risks, WhatsApp template approvals).
- Do NOT overuse AI; be conservative and transparent about when AI is used.
- Prioritize privacy and a small attack surface: only one user, minimal persisted data.
- Be pragmatic: prefer heuristics and headers for newsletter detection; do not invent heavy ML models.
- Document everything clearly in README.

