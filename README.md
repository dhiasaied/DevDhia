# DevDhia

> **Fifty builders. One building. Press start.**
> A 50-person software company whose headquarters you can explore in 3D: an interactive building, an AI-assisted project intake, an English AI assistant and a complete, secured back-office — built with **Angular** and **Symfony**.

![Angular](https://img.shields.io/badge/Angular-22.3-DD0031?logo=angular&logoColor=white)
![Symfony](https://img.shields.io/badge/Symfony-7.4_LTS-000000?logo=symfony&logoColor=white)
![PHP](https://img.shields.io/badge/PHP-%E2%89%A5_8.2-777BB4?logo=php&logoColor=white)
![three.js](https://img.shields.io/badge/three.js-0.180-000000?logo=threedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white)
![Claude](https://img.shields.io/badge/AI-Claude_(Anthropic)-D97757)

---

## Table of Contents

- [Overview](#overview)
- [Project Objectives](#project-objectives)
- [Features](#features)
- [Technologies Used](#technologies-used)
- [UI/UX Design](#uiux-design)
- [Project Architecture](#project-architecture)
- [Installation](#installation)
- [Getting Started](#getting-started)
- [Project Structure](#project-structure)
- [Configuration](#configuration)
- [Screenshots & Preview](#screenshots--preview)
- [Video Presentation](#video-presentation)
- [Performance & Optimization](#performance--optimization)
- [Responsive Design](#responsive-design)
- [Security](#security)
- [Future Improvements](#future-improvements)
- [Author](#author)
- [License](#license)

---

## Overview

**DevDhia** presents a software development company — 50 people across 11 departments (Leadership, Project Management, Web, Mobile, Desktop, Games, Design & Art, Quality Assurance, Infrastructure, Marketing & Sales and Administration) — as a living isometric building rendered in real time with three.js.

Visitors explore three floors and fifteen rooms, meet every team member through animated characters with name badges, read live figures on the wall screens, browse the services and case studies, ask questions to an AI assistant, and send a project request that is confirmed by e-mail and analysed by Claude in the background for the sales team.

Behind the scenes, a role-based back-office — protected by two-factor authentication for administrators — manages project requests, the team, the rooms, case studies and testimonials, contact details, AI settings and budgets, traffic statistics and a 16-episode video series with a shot-by-shot script editor, AI writing assistance, a 9:16 reel player and a frame-exact MP4 exporter.

The whole interface is in English. Seed content — departments, head-counts, the 50-person casting, the building plan, the screen figures, the episode schedule and the 13-shot pilot script — lives in `backend/data/devdhia.json`.

---

## Project Objectives

| Objective | How DevDhia addresses it |
|---|---|
| Make a company memorable at first glance | A cinematic, explorable 3D building instead of a static "About us" page. |
| Turn visitors into qualified leads | A CAPTCHA-protected project form with an instant reference number, a confirmation e-mail, an AI assistant that guides visitors to it, and an AI triage for the sales team. |
| Make contacting the team effortless | E-mail, WhatsApp click-to-chat and LinkedIn in the footer, on the Contact page and after every request — editable from the back-office. |
| Give the team one place to operate | A secured back-office for requests, team, rooms, content, users, settings, statistics and the audit trail. |
| Industrialise video content | Episode scripts, an automatic quality checklist, AI-assisted writing, an in-browser 9:16 preview and automated MP4 export. |
| Be production-ready | Validated APIs, RBAC, 2FA, rate limiting, strict headers, GDPR tooling, async jobs, backups, health checks, automated tests and CI. |

---

## Features

### Public website

- **Cinematic introduction** — a headline over the 3D building, which shifts aside on wide screens to leave room for the text.
- **Explorable 3D headquarters** — 3 floors and 15 rooms in department colours; 50 animated low-poly characters with job accessories, status dots, name badges (*Full name · Role*) and speech bubbles.
- **Room focus** — click a room (or a department in the *Team* panel) and the camera glides to it while the floors above are hidden; a side card shows the room's live screen figures and its people.
- **Living details** — scrolling code on desk monitors, a Kanban ticket moving across the board, a blinking phone wall, server-rack LEDs, a rotating client globe, a neon logo and a coffee machine permanently *OUT OF ORDER*; periodic retro notification gags.
- **Start a project** (`/project`) — project-type and budget chips, inline validation, GDPR consent, a Cloudflare Turnstile check, a `DD-00001` reference on screen and by e-mail, and the contact details on the confirmation screen.
- **Services** (`/services`) — what each of the 11 departments builds, from the back-office data.
- **Work** (`/work`, `/work/:slug`) — published case studies (challenge, solution, results) and testimonials published only with the client's recorded consent. Both start empty and are filled from the back-office.
- **Contact** (`/contact`) — e-mail, WhatsApp click-to-chat (`https://wa.me/…` with a pre-filled message) and LinkedIn. The e-mail address is never present in the page HTML: the API sends it split and reversed, and it is assembled only when the visitor clicks *Show e-mail address*.
- **Privacy policy** (`/privacy`) — purposes, legal bases, processors, retention, cookies and data-subject rights; an informational cookie notice (no tracking cookies are set).
- **AI assistant** — a chat widget that answers questions about DevDhia's services and process from the site's own data, identifies itself as an AI, refuses off-topic requests and personal data, and offers *Start a project* / *Contact the team* buttons. Shown only when an API key is configured and the assistant is enabled.
- **SEO** — per-route title, description, robots, canonical, Open Graph and Twitter tags, an Open Graph image, JSON-LD organisation data, and API-generated `sitemap.xml` (including published case studies) and `robots.txt`.
- **Privacy-friendly analytics** — anonymous daily page counts with a salted hash that rotates daily; no cookies; Do-Not-Track and Global Privacy Control respected.

### AI features (Claude, Anthropic)

| Feature | Output | Safeguards |
|---|---|---|
| Project-request triage | Summary, departments involved, proposed team, duration in weeks, complexity, risks, questions to ask, commercial priority | Runs asynchronously with retries; departments filtered to real ones; team sizes capped at actual head-counts; request text delimited and treated as data; never shown to the visitor |
| Public assistant | Short English answers with a call to action | Strict system rules, Turnstile check every 30 minutes, per-IP and daily message limits, links stripped from answers, conversations not stored |
| Episode script | Shot-by-shot script (timing, room, camera move, picture, voice-over, on-screen text) | Validated against shot rules; unknown rooms replaced; applied only after review |
| Caption | Instagram caption + hashtags | Length-limited, hashtags normalised |
| Hooks | 6 hooks with the reason each one stops the scroll | Applied one by one by the editor |

Every Claude call goes through a single client with a configurable timeout, two retries on transient errors, mapped error codes (`ai_timeout`, `ai_rate_limited`, `ai_overloaded`, …), structured logs on a dedicated `ai` channel, and a **daily cost budget** (USD, estimated from token usage) after which AI calls are refused until the next day. Usage and cost are recorded per day and per feature.

### Back-office

- **Dashboard** — head-count versus plan per department, live status counts, request pipeline, upcoming publications and hook bank.
- **Project requests** — status filter, details with consent date and policy version, AI triage and its state (*pending / done / failed / skipped*), re-run analysis, status workflow (*new → qualified → contacted → won / lost*), internal notes, **JSON export** (access/portability) and **permanent deletion** (erasure).
- **Team, Departments, Room screens** — full management of the 50 characters, department colours and targets, and the figures shown on each wall screen.
- **Episodes & episode editor** — the 16-episode series, metadata, caption, shot table, a 9-point automatic quality checklist and the AI studio.
- **Case studies & testimonials** — content for the Work page; publication of a testimonial requires recorded consent.
- **Traffic & AI usage** — 30-day page views, top pages, AI requests, failures, tokens and estimated cost per feature.
- **Settings** — AI model, encrypted API key, daily AI budget, assistant on/off and daily limit, lead retention period, and the public contact details.
- **Users & roles**, paginated **audit log**, and **My account** (password change; TOTP two-factor authentication with QR code and 10 single-use backup codes — mandatory for administrators).

### Operations

- **Transactional e-mail** (Symfony Mailer, sent through Symfony Messenger) — new-request notification to the contact address, confirmation to the client with the reference, and password-reset links (valid 60 minutes, single use).
- **Scheduler** — daily retention purge of project requests (03:15; *won* requests are kept) and daily database backup with rotation (03:30).
- **Health checks** — `/api/health` (public) and `/api/health/details` (database, queue, last backup, mailer, AI, disk), the latter for administrators or a bearer token.
- **Error monitoring** — front-end errors reported to the API (rate-limited), JSON logs in production and deduplicated e-mail alerts for critical errors.

### Reel production

- **9:16 reel player** (`/reel/:id`) — 1080×1920 frame with camera moves (*orbit, dolly, tracking shot, screen zoom, first person, pull back*), on-screen text with orange accent words, word-by-word captions in the safe zone and a seamless loop.
- **MP4 export** — `npm run render:reel` drives a headless Chrome frame by frame and encodes H.264 with ffmpeg.

---

## Technologies Used

### Backend

| Technology | Version | Role |
|---|---|---|
| PHP | ≥ 8.2 | Runtime |
| Symfony | 7.4 LTS | HTTP kernel, Security, Validator, Serializer, RateLimiter, Mailer, Messenger, Scheduler, Console |
| Doctrine ORM / Migrations | 3.8 / 3.7 bundle | Persistence and a portable schema migration |
| SQLite / PostgreSQL | — / 17 | Development and test database / production database |
| Anthropic PHP SDK | 1.25 | Claude API client (structured outputs, server-side fallback) |
| spomky-labs/otphp | 11.6 | TOTP two-factor authentication |
| Monolog | 4.1 bundle | Logging (`ai` and `security` channels) |
| PHPUnit | 11.5 | Unit and functional API tests |

### Frontend

| Technology | Version | Role |
|---|---|---|
| Angular | 22.3 | Standalone components, signals, zoneless change detection, lazy routes |
| three.js | 0.180 | Custom 3D engine (building, characters, cameras) |
| TypeScript | 6.0 | Language |
| RxJS | 7.8 | HTTP client streams |
| SCSS | — | Design system and component styles |
| qrcode | 1.5 | QR code for authenticator-app enrolment |
| Vitest + jsdom | 5.1 | Unit tests via `ng test` |

### Tooling & delivery

| Technology | Role |
|---|---|
| Playwright 1.65 | End-to-end tests and MP4 frame capture |
| @axe-core/playwright 4.14 | Automated WCAG 2.1 AA checks in the E2E suite |
| Cloudflare Turnstile | CAPTCHA on public forms |
| ffmpeg | H.264 encoding of exported reels |
| Docker & Docker Compose | PostgreSQL, PHP-FPM, Messenger worker and Nginx images |
| Nginx 1.27 | Serves the Angular build; proxies `/api`, `/sitemap.xml` and `/robots.txt` to PHP-FPM |
| GitHub Actions | CI: PHPUnit, Vitest, production build, dependency audits, Playwright |

---

## UI/UX Design

**Visual identity.** A night-time palette:

| Token | Value | Usage |
|---|---|---|
| Night | `#0E1118` | Backgrounds, sky, fog |
| Accent | `#FF7A1A` | Logo, calls to action, accent words |
| Lamp | `#FFD9A8` | Warm interior lighting |
| Screen | `#7FD8FF` | Monitor glow, links and data |

Typography uses system font stacks (`Inter`, `Segoe UI`, `system-ui` for the interface; a monospace stack for figures), so no third-party font is requested. The *DevDhia* wordmark pairs a white "Dev" with an accent "Dhia".

**Interaction principles.**

- The 3D scene is the interface: rooms are clickable, and the camera always eases between viewpoints.
- Each department owns a signature colour, reused for floors, badges, charts and chips.
- Feedback is immediate: inline field errors, toasts, confirmation dialogs for destructive actions, and loading states.
- AI never acts silently: proposals are shown first and applied only by an explicit click; the assistant always identifies itself as an AI.

**Accessibility.** Skip links, `lang="en"`, labelled controls with `aria-invalid` / `aria-describedby` on errors, accessible dialogs (`aria-modal`, `aria-live`), keyboard support (Escape closes dialogs and returns to the overview), visible focus outlines, `prefers-reduced-motion` support, and an aria-labelled 3D canvas. The E2E suite runs axe-core WCAG 2.1 A/AA checks on the public pages.

---

## Project Architecture

```mermaid
flowchart LR
    subgraph Browser
        A["Angular 22 SPA<br/>three.js engine"]
    end
    subgraph Server
        N["Nginx<br/>static build + proxy"]
        S["Symfony 7.4 API<br/>PHP-FPM"]
        W["Messenger worker<br/>+ scheduler"]
        D[("PostgreSQL<br/>SQLite in dev")]
    end
    C["Claude API<br/>(Anthropic)"]
    T["Cloudflare<br/>Turnstile"]
    M["SMTP server"]

    A -- "HTTPS · session cookie · X-DevDhia header" --> N
    A -. "CAPTCHA widget" .-> T
    N -- "FastCGI /api/*, sitemap, robots" --> S
    S -- Doctrine --> D
    S -- "token check" --> T
    S -- "assistant, AI studio" --> C
    S -- "queue (Doctrine transport)" --> D
    W -- "AI triage" --> C
    W -- "e-mails" --> M
    W -- "purge, backup" --> D
```

**Backend layers**

| Layer | Responsibility |
|---|---|
| `EventSubscriber` | CSRF/Origin guard, public rate limiting, 2FA at login and admin 2FA enforcement, security headers, JSON errors, logout |
| `Security` | JSON login handlers, TOTP service, account lockout, JSON entry point |
| `Controller` | Public, Auth, Studio, Lead, Content, AI, Admin, Health and SEO endpoints |
| `Dto` | Typed request payloads with validation constraints |
| `Service` | AI (`AnthropicAiClient`, `AiBudget`, `StudioAi`, `Assistant`), `Emails`, `Analytics`, `Turnstile`, `Settings`, `Crypto`, `Audit`, `ShotRules`, `SiteData` |
| `Message` / `MessageHandler` | Asynchronous AI triage of project requests |
| `Entity` / `migrations` | Doctrine model and portable Schema-API migrations |
| `Command` / `Schedule` | `app:install`, `app:user:create`, `app:leads:purge`, `app:backup`, and their daily schedule |

**Frontend layers**

| Layer | Responsibility |
|---|---|
| `core` | API client and interceptor, session, guards, domain types, i18n, SEO, site settings, analytics and error reporting, quality checklist |
| `scene` | three.js engine, object builders, layout geometry, deterministic camera/caption timeline, canvas textures |
| `pages` | Home, services, work, case study, project, contact, privacy, login, password reset, reel player, back-office pages |
| `shared` | Site header and footer, contact links, cookie notice, Turnstile widget, AI assistant, toasts, modal, confirmation dialog, logo |

### API overview

| Method | Endpoint | Access |
|---|---|---|
| `GET` | `/api/public/hq`, `/api/public/site`, `/api/public/work`, `/api/public/work/{slug}`, `/api/public/testimonials`, `/api/health`, `/sitemap.xml`, `/robots.txt` | Public (rate-limited) |
| `POST` | `/api/public/leads`, `/api/public/assistant` | Public (rate-limited, Turnstile) |
| `POST` | `/api/public/analytics`, `/api/public/client-errors` | Public (rate-limited) |
| `GET` / `POST` | `/api/auth/session`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/forgot-password`, `/api/auth/reset-password` | Public |
| `GET` / `POST` | `/api/auth/me`, `/api/auth/password`, `/api/auth/2fa`, `/api/auth/2fa/setup`, `/api/auth/2fa/enable`, `/api/auth/2fa/disable` | Signed in |
| `GET` | `/api/dashboard`, `/api/departments`, `/api/employees`, `/api/rooms`, `/api/episodes`, `/api/episodes/{id}`, `/api/leads`, `/api/leads/{id}`, `/api/case-studies`, `/api/testimonials` | Viewer |
| `PUT` / `POST` / `DELETE` | Departments, employees, room screens, episodes and shots, case studies, testimonials | Editor |
| `PATCH` / `POST` / `GET` / `DELETE` | `/api/leads/{id}`, `/api/leads/{id}/triage`, `/api/leads/{id}/export` | Editor |
| `GET` / `POST` | `/api/ai/status`, `/api/ai/history`, `/api/ai/generate` | Editor |
| `GET` / `POST` / `PUT` | `/api/users`, `/api/users/{id}`, `/api/users/{id}/unlock`, `/api/settings`, `/api/settings/contact`, `/api/insights`, `/api/audit` | Admin (2FA on) |
| `GET` | `/api/health/details` | Admin or `Bearer HEALTH_TOKEN` |

---

## Installation

### Prerequisites

| Tool | Notes |
|---|---|
| PHP ≥ 8.2 | Extensions: `pdo_sqlite` (development), `pdo_pgsql` (production), `sodium`, `ctype`, `iconv` (`intl` optional; the Docker image installs it) |
| Composer 2 | Backend dependencies |
| Node.js 22 (≥ 22.22.3), 24 (≥ 24.15) or ≥ 26, and npm | Versions required by Angular CLI 22; used for the frontend, E2E tests and reel export |
| Google Chrome | Used by Playwright for E2E tests and MP4 export |
| ffmpeg | Only for MP4 export |
| Docker + Docker Compose | Only for the containerised stack |

### 1. Backend

```bash
cd backend
composer install
```

Create `backend/.env.local` (git-ignored) with your secrets:

```bash
php -r "echo bin2hex(random_bytes(24)), PHP_EOL;"         # APP_SECRET
php -r "echo base64_encode(random_bytes(32)), PHP_EOL;"   # APP_ENCRYPTION_KEY
```

```dotenv
APP_SECRET=<generated value>
APP_ENCRYPTION_KEY=<generated value>
# initial public contact details (editable later in Back-office › Settings)
CONTACT_EMAIL=you@example.com
CONTACT_WHATSAPP="+216 00 000 000"
CONTACT_LINKEDIN=https://linkedin.com/in/your-profile
```

Create the database and seed the content:

```bash
php bin/console doctrine:migrations:migrate --no-interaction
php bin/console app:install
```

`app:install` seeds the 11 departments, 15 rooms, 50 people and 16 episodes, stores the contact details and creates the first administrator (`ADMIN_EMAIL`). When `ADMIN_PASSWORD` is empty, a **one-time password** is printed — change it after your first sign-in.

### 2. Frontend

```bash
cd frontend
npm install
```

### 3. Root tooling (E2E tests and reel export)

```bash
npm install
```

---

## Getting Started

Start three processes:

```bash
# Terminal 1 — Symfony API on http://127.0.0.1:8010
cd backend
php -S 127.0.0.1:8010 -t public dev-router.php
```

```bash
# Terminal 2 — Messenger worker: e-mails, AI triage and the daily scheduler
cd backend
php bin/console messenger:consume async scheduler_default -vv
```

```bash
# Terminal 3 — Angular on http://localhost:5196 (proxies /api, /sitemap.xml and /robots.txt to :8010)
cd frontend
npm start
```

In development `MAILER_DSN=file://default` writes every e-mail to `backend/var/mail/*.eml`, and the Cloudflare Turnstile test keys always pass.

Then:

1. Open **http://localhost:5196** and click **Explore the building**.
2. Send a request from **/project** and open the confirmation e-mail in `backend/var/mail/`.
3. Sign in at **/login** with the administrator account. Administrators must first turn on two-factor authentication in **My account**; then open **Project requests**.
4. To enable AI and the public assistant, add an Anthropic API key in **Settings** (or set `ANTHROPIC_API_KEY`).

### Roles

| Role | Permissions |
|---|---|
| **Viewer** | Read the whole back-office and preview reels |
| **Editor** | Viewer + team, departments, screens, episodes, scripts, project requests (including export and erasure), case studies, testimonials and the AI studio |
| **Admin** | Editor + users, settings, traffic & AI usage and the audit log (two-factor authentication required) |

Create additional accounts from the **Users** page or the console:

```bash
php bin/console app:user:create someone@example.com --role=editor --name="Someone"
```

### Running the tests

```bash
# Backend — 54 PHPUnit tests
cd backend && php bin/phpunit

# Frontend — 14 Vitest tests
cd frontend && npx ng test --watch=false

# End-to-end — 9 Playwright scenarios incl. axe-core WCAG 2.1 AA checks (API and web must be running)
cd backend && php bin/console app:user:create e2e@example.com --role=admin --with-2fa --write-env=../.env.e2e
cd .. && npx playwright test

# Dependency audits
cd backend && composer audit
cd frontend && npm audit
```

The same checks run in GitHub Actions (`.github/workflows/ci.yml`) on every push to `main` and on pull requests.

### Exporting a reel

```bash
npm run render:reel -- --episode 1 --fps 30
```

The MP4 (1080×1920, H.264, no audio track) is written to `renders/episode-1.mp4`. Use `--from` / `--to` to render a segment and `--out` to choose the file. The exporter signs in with the credentials in `.env.e2e`, including `DEVDHIA_TOTP_SECRET` for accounts with two-factor authentication.

### Docker Compose

```bash
cp .env.example .env    # fill every value
docker compose up -d --build
```

The stack serves the site on **http://localhost:8080**. Put a TLS reverse proxy in front: session cookies are `Secure`-only in production.

---

## Project Structure

```text
devdhia/
├── .github/workflows/ci.yml     CI pipeline
├── backend/                     Symfony 7.4 API
│   ├── config/                  Framework, security, Doctrine, Messenger, Mailer, rate limiters, services
│   ├── data/devdhia.json        Seed content (departments, rooms, team, screens, episodes, pilot script)
│   ├── docker/                  PHP configuration and container entrypoint
│   ├── migrations/              Portable Doctrine migrations (SQLite & PostgreSQL)
│   ├── public/index.php         Front controller
│   ├── dev-router.php           Router for PHP's built-in development server
│   ├── src/
│   │   ├── Command/             app:install, app:user:create, app:leads:purge, app:backup
│   │   ├── Controller/          Public, Auth, Studio, Lead, Content, Ai, Admin, Health, Seo
│   │   ├── Dto/                 Validated request payloads
│   │   ├── Entity/              User, Department, Room, Employee, Episode, Shot, Lead, CaseStudy, Testimonial,
│   │   │                        Setting, AiGeneration, AiUsage, PageView, AuditLog
│   │   ├── EventSubscriber/     API guard, rate limiting, 2FA, security headers, errors, logout
│   │   ├── Mailer/              file:// development transport
│   │   ├── Message(Handler)/    Asynchronous AI triage
│   │   ├── Security/            Login handlers, TOTP, user checker, JSON entry point
│   │   ├── Service/             Ai/, Emails, Analytics, Turnstile, Settings, Crypto, Audit, ShotRules, SiteData
│   │   ├── Session/             Database-backed session handler
│   │   └── Schedule.php         Daily purge and backup
│   ├── tests/                   PHPUnit suite, fake AI client, Turnstile mock
│   └── Dockerfile
├── frontend/                    Angular 22 application
│   ├── public/                  Favicon and Open Graph image
│   ├── src/app/
│   │   ├── core/                API, session, guards, domain, i18n, SEO, site settings, telemetry, checklist
│   │   ├── scene/               three.js engine, builders, layout, timeline, textures
│   │   ├── pages/               Public pages, auth pages, reel player, admin/*
│   │   └── shared/              Header, footer, contact links, cookie notice, Turnstile, assistant, UI components
│   ├── nginx.conf               Production web server configuration
│   ├── proxy.conf.json          Development proxy to the API
│   └── Dockerfile
├── e2e/                         Playwright scenarios
├── scripts/                     render-reel.mjs (MP4 exporter), totp.mjs (TOTP codes for automation)
├── compose.yaml                 PostgreSQL + API + worker + web stack
├── playwright.config.ts
└── .env.example                 Docker Compose variables
```

---

## Configuration

### Backend (`backend/.env`, overridden by `backend/.env.local` or real environment variables)

Secrets belong only in environment variables or `backend/.env.local`; `.env.local`, `.env` (Compose) and `.env.e2e` are git-ignored.

| Variable | Default | Description |
|---|---|---|
| `APP_ENV` | `dev` | Symfony environment |
| `APP_SECRET` | — | Framework secret (**required**) |
| `APP_ENCRYPTION_KEY` | — | 32 random bytes, base64 — encrypts secrets at rest (**required**) |
| `DATABASE_URL` | SQLite file in `var/` | Doctrine connection URL |
| `APP_URL` | `http://localhost:5196` | Public URL used in e-mail links, the sitemap and robots.txt |
| `APP_ORIGINS` | `http://localhost:5196` | Comma-separated browser origins allowed to call the API |
| `TRUSTED_PROXIES` | — | Reverse-proxy addresses (real client IPs for rate limiting and audit) |
| `MAILER_DSN` / `MAILER_FROM` | `file://default` | Mailer transport (`file://` writes `.eml` files in development) and sender |
| `MESSENGER_TRANSPORT_DSN` | `doctrine://default` | Queue for e-mails and AI triage |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | Cloudflare test keys | CAPTCHA on public forms; verification fails closed |
| `AI_MODEL` | `claude-opus-5-5` | Default Claude model (also selectable in *Settings*) |
| `AI_TIMEOUT_SECONDS` | `60` | Timeout of one Claude call |
| `ANTHROPIC_API_KEY` | — | Optional; a key saved in *Settings* takes precedence |
| `CONTACT_EMAIL` / `CONTACT_WHATSAPP` / `CONTACT_LINKEDIN` | — | Initial contact details seeded by `app:install`, then edited in *Settings* |
| `PRIVACY_VERSION` | `2026-12-02` | Privacy-policy version stored with each consent |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | `admin@devdhia.local` / — | First administrator; empty password = generated one-time password |
| `HEALTH_TOKEN` | — | Bearer token for `/api/health/details` (uptime monitors) |
| `ALERT_EMAIL` | — | Receives critical errors in production (deduplicated) |
| `BACKUP_DIR` / `BACKUP_KEEP_DAYS` | `var/backups` / `14` | Output folder and rotation of `app:backup` |

### Frontend

| File | Purpose |
|---|---|
| `frontend/proxy.conf.json` | Development proxy: `/api`, `/sitemap.xml`, `/robots.txt` → `http://127.0.0.1:8010` |
| `frontend/angular.json` | Dev server port `5196`, production bundle budgets |
| `frontend/nginx.conf` | Production CSP, HSTS and other headers, caching, proxy to PHP-FPM |

### Docker Compose (`.env` from `.env.example`)

Database password, application secrets, public URL and allowed origins, first administrator, SMTP settings, Turnstile keys, health token, AI and contact defaults, backup retention. Services: `db` (PostgreSQL 17), `api` (PHP-FPM, read-only filesystem), `worker` (Messenger + scheduler, `backups` volume) and `web` (Nginx on port 8080).

### Rate limits

| Limiter | Policy |
|---|---|
| Login | 10 attempts per minute (per IP and per e-mail); account lock after 5 failures for 15 minutes |
| Public API reads | 120 per minute per IP |
| Public project requests | 5 per 10 minutes per IP |
| AI assistant | 20 messages per hour per IP, plus a daily total set in *Settings* |
| Password reset | 5 per hour per IP |
| Analytics hits | 60 per minute per IP |
| Client error reports | 10 per minute per IP |
| AI generations | 12 per minute per user |
| Authenticated writes | 120 per minute |

---

## Screenshots & Preview

The repository does not ship screenshots. The E2E suite can capture a full review set of the running application:

```bash
mkdir -p e2e-shots
E2E_SHOTS=e2e-shots npx playwright test
```

This writes PNG captures of the home intro, a focused room, the Contact page, the project form, the confirmation screen, the dashboard, the project requests, the episode editor and the reel player into `e2e-shots/` (git-ignored). The Open Graph preview image used for link sharing is `frontend/public/og-image.png`.

---

## Video Presentation

DevDhia produces its own presentation video: the **pilot episode** — *"Fifty builders. One building. Press start."*, a vertical tour of the building in 13 shots — is stored in the database and can be exported at any time:

```bash
npm run render:reel -- --episode 1 --fps 30 --out renders/devdhia-episode-1.mp4
```

The `renders/` folder is git-ignored. The exported video has no audio track; the voice-over text of every shot is available in the episode editor for recording or synthesis.

---

## Performance & Optimization

- **Lazy loading** — every page is a lazy route; three.js and the 3D engine load only with the pages that need them. Latest production build: initial bundle **401 kB (≈104 kB transferred)**, 3D chunk **559 kB (≈119 kB transferred)**.
- **Bundle budgets** enforced at build time.
- **Zoneless Angular** with signals — change detection runs only where state changes; the render loop runs outside Angular.
- **Rendering** — shared geometries and cached materials, one shared scrolling-code texture for every monitor, textures disposed with the scene, pixel ratio capped at 2, animations skipped on hidden floors.
- **Deterministic timeline** — the reel camera and captions are pure functions of time, enabling frame-exact export.
- **No blocking third parties** — no web fonts or trackers; Turnstile loads only on pages with a protected form.
- **Backend** — OPcache without timestamp checks in production, warmed cache in the container image, short public caching of building and portfolio data, slow work (AI triage, e-mails) moved to the queue.
- **AI cost control** — the stable building context is sent as a cached system block; daily budget, rate limits and per-feature usage tracking.
- **Delivery** — Nginx gzip and one-year immutable caching for hashed assets.

---

## Responsive Design

- The 3D camera adapts to the viewport: on portrait screens it pulls back so the whole building stays in frame.
- On narrow screens (≤ 760 px) the team panel becomes a bottom sheet that starts closed, the room card spans the width, secondary toolbar buttons are hidden, the footer stacks into one column and the cookie notice spans the screen.
- Content pages use fluid type (`clamp()`) and auto-fitting card grids; the assistant panel fits small screens (`min(380px, 100vw − 24px)`, dynamic viewport height).
- Back-office layouts collapse from two columns to one; tables scroll horizontally; forms switch to a single column.
- The reel player scales the 1080×1920 frame to any window while keeping its exact geometry.

---

## Security

| Area | Measures |
|---|---|
| **Passwords** | argon2id (libsodium) with transparent rehashing; 12+ characters with upper case, lower case and digit |
| **Brute force** | Account lock after 5 failures for 15 minutes (admin unlock), login throttling per IP and e-mail, identical response and comparable timing for unknown e-mails |
| **Two-factor authentication** | TOTP (RFC 6238, ±30 s, replay-protected), encrypted secret, hashed single-use backup codes; mandatory for administrators (the API answers `twofa_required` until enabled); failed codes count towards the account lock |
| **Password reset** | Hashed, single-use token valid 60 minutes; the same answer whether or not the account exists; Turnstile and rate limited |
| **Sessions** | Server-side sessions in the database; `HttpOnly`, `SameSite=Strict` cookie, `Secure`-only in production; id regenerated at login; password change, deactivation or role change invalidates other sessions |
| **CSRF** | `SameSite=Strict` plus a mandatory `X-DevDhia` header and an Origin allow-list on every state-changing request |
| **Authorization** | Role hierarchy (viewer → editor → admin) enforced server-side on every route; self-lockout and last-admin protection |
| **Input validation** | Typed DTOs with Symfony Validator, strict e-mail validation, route requirements on identifiers, parameterised Doctrine queries |
| **Public endpoints** | Rate limiting on every public route with `Retry-After`; Cloudflare Turnstile on the project form, password reset and the assistant; honeypot field; consent recorded with the policy version |
| **AI safety** | Untrusted text delimited in prompts, structured outputs re-validated and clamped server-side, refusals handled, assistant guardrails and output sanitising |
| **Secrets** | Only in environment variables (git-ignored files); the Anthropic key can also be stored encrypted at rest (XSalsa20-Poly1305) and is only ever returned masked |
| **HTTP headers** | Strict Content-Security-Policy (Turnstile is the only third-party origin), HSTS with preload over HTTPS, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Cache-Control: no-store` on API responses |
| **Privacy (GDPR)** | Privacy policy, informational cookie notice, cookie-free analytics, contact e-mail hidden from scrapers, JSON export and erasure of requests, automatic retention purge |
| **Dependencies** | `composer audit` and `npm audit` in CI |
| **Errors & monitoring** | Uniform JSON errors with internal details logged only; health checks; critical-error e-mail alerts |
| **Audit** | Logins (success, failure, lock, throttle, 2FA), content changes, AI generations, user and settings management, retention purges |
| **Backups** | Daily `app:backup` (SQLite `VACUUM INTO` or `pg_dump -Fc`) with rotation |
| **Containers** | PHP-FPM as `www-data`, read-only filesystem, `no-new-privileges`, `expose_php=Off` |

---

## Future Improvements

- Build and validate the Docker Compose stack with PostgreSQL in CI (development and tests currently run on SQLite).
- Encrypt backups and copy them off the server.
- Add a voice-over and music track to the MP4 exporter.
- Connect wall-screen figures to live sources (repository activity, issue tracker, uptime monitoring).
- Shared rate-limit storage (for example Redis) for multi-instance deployments.
- Translations beyond English (the `t` pipe and `I18n` service are already in place).
- Commit curated screenshots and a demo video to the repository documentation.

---

## Author

Dhia Eddine Saied - Full Stack Developer and UI/UX Designer

* GitHub: [@dhiasaied](https://github.com/dhiasaied)
* LinkedIn: [saied-dhia](https://www.linkedin.com/in/saied-dhia)
* TikTok: [@devdhia](https://www.tiktok.com/@devdhia)

---

## License

© Dhia Eddine Saied — All Rights Reserved.
