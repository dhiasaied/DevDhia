# DevDhia

> **A software studio of 50 people that you explore like a video game.**
> An interactive 3D headquarters, an AI-assisted project intake, and a complete back-office for producing the studio's short-form video series — built with **Angular** and **Symfony**.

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

**DevDhia** presents a development company — 50 people across 11 departments (Web, Mobile, Desktop, Games, Design & Art, QA, Infrastructure, Project Management, Marketing & Sales, Administration and Management) — as a living isometric building rendered in real time with three.js.

Visitors walk through three floors and fifteen rooms, meet every team member through animated characters with name badges, read live figures on the wall screens, and can submit a project request that is analysed by Claude for the sales team. Behind the scenes, a role-based back-office manages the team, the rooms, the incoming requests and a 16-episode video series, with a shot-by-shot script editor, AI writing assistance, a 9:16 reel player and a frame-exact MP4 exporter.

The application content — departments, head-counts, the 50-person casting, the building plan, the screen figures, the episode schedule and the 13-shot pilot script — is seeded from `backend/data/devdhia.json`, derived from the project's video production plan.

---

## Project Objectives

| Objective | How DevDhia addresses it |
|---|---|
| Make a company memorable at first glance | A cinematic, explorable 3D building instead of a static "About us" page. |
| Turn visitors into qualified leads | A public project-request form whose submissions are triaged by AI (departments, team size, duration, risks, questions, priority). |
| Give the team one place to operate | A secured back-office for the team, departments, room screens, requests, users, AI settings and audit trail. |
| Industrialise video content | Episode scripts, quality checklist, AI-assisted writing, in-browser 9:16 preview and automated MP4 export. |
| Be production-ready | Validated APIs, role-based access control, hardened sessions, encrypted secrets, automated tests and container images. |

---

## Features

### Public experience

- **Cinematic introduction** — a headline over the 3D building, which shifts aside on wide screens to leave room for the text.
- **Explorable 3D headquarters** — 3 floors and 15 rooms in department colours; 50 animated low-poly characters with job accessories, status dots, name badges (*First name · Role*) and speech bubbles.
- **Room focus** — click a room (or a department in the *Équipe* panel) and the camera glides to it while the floors above are hidden; a side card shows the room's live screen figures and its team.
- **Living details** — scrolling code on desk monitors, a Kanban ticket moving across the board, a blinking phone wall, server-rack LEDs, a rotating client globe, a neon logo, and a coffee machine permanently *EN PANNE*.
- **Retro notification gags** — periodic, auto-dismissed pop-ups (*« Hiba a trouvé 1 bug que personne n'avait vu »*).
- **« Démarrer un projet »** — a project-request form with project-type and budget chips, inline validation, consent checkbox and a reference number (`DD-00001`) on success.

### AI features (Claude, Anthropic)

| Feature | Output | Safeguards |
|---|---|---|
| Project-request triage | Summary, departments involved, proposed team, duration in weeks, complexity, risks, questions to ask, commercial priority | Departments filtered to real ones, team sizes capped at actual head-counts, request text delimited and treated as data; the visitor never sees the analysis |
| Episode script | Shot-by-shot script (timing, room, camera move, image, voice-over, on-screen text) | Validated against shot rules; unknown rooms replaced; applied only after review |
| Caption | Instagram caption + hashtags | Length-limited, hashtags normalised |
| Hooks | 6 hooks with the reason each one stops the scroll | Applied one by one by the editor |

Two editorial variants are supported: **A** (the real company) and **B** (a company run by AI agents). Every generation is stored with its model and token usage.

### Back-office

- **Dashboard** — head-count versus plan per department, live status counts, request pipeline, upcoming publications and hook bank.
- **Project requests** — list with status filter, request details, AI triage, re-run analysis, status workflow (*new → qualified → contacted → won / lost*) and internal notes.
- **Team** — search, filter and full CRUD of the 50 characters (name, badge role, department, team, status, speech bubble).
- **Departments** — name, signature colour, target head-count and description.
- **Room screens** — edit the figures displayed on each room's wall screen (1–6 rows).
- **Episodes** — the 16-episode series with format, status and Monday/Wednesday/Friday schedule.
- **Episode editor** — metadata, caption, shot-by-shot script table, automatic quality checklist (9 checks) and the AI studio.
- **Users & roles**, **AI settings** (model choice, encrypted API key), **audit log** with pagination, and **account** (password change).

### Reel production

- **9:16 reel player** (`/reel/:id`) — 1080×1920 frame with camera moves (*orbit, dolly, track, screen zoom, first person, pull-back*), on-screen text with orange accent words, word-by-word captions placed in the safe zone, and a seamless loop.
- **MP4 export** — `npm run render:reel` drives a headless Chrome frame by frame and encodes H.264 with ffmpeg.

---

## Technologies Used

### Backend

| Technology | Version | Role |
|---|---|---|
| PHP | ≥ 8.2 | Runtime |
| Symfony | 7.4 LTS | Framework (HTTP kernel, Security, Validator, Serializer, RateLimiter, Translation, Console) |
| Doctrine ORM / Migrations | 3.8 / 3.7 bundle | Persistence and portable schema migrations |
| SQLite / PostgreSQL | — / 17 | Development database / production database |
| Anthropic PHP SDK | 1.15 | Claude API client (structured outputs, server-side fallback) |
| Monolog | 4.1 bundle | Logging |
| PHPUnit | 11.5 | Unit and functional API tests |

### Frontend

| Technology | Version | Role |
|---|---|---|
| Angular | 22.3 | Standalone components, signals, zoneless change detection, lazy routes |
| three.js | 0.180 | Custom 3D engine (building, characters, cameras) |
| TypeScript | 6.0 | Language |
| RxJS | 7.8 | HTTP client streams |
| SCSS | — | Design system and component styles |
| Vitest + jsdom | 5.1 / 31 | Unit tests via `ng test` |

### Tooling & delivery

| Technology | Role |
|---|---|
| Playwright 1.65 | End-to-end tests and MP4 frame capture |
| ffmpeg | H.264 encoding of exported reels |
| Docker & Docker Compose | PostgreSQL, PHP-FPM and Nginx images |
| Nginx 1.27 | Serves the Angular build and proxies `/api` to PHP-FPM |

---

## UI/UX Design

**Visual identity.** A night-time palette taken from the production plan:

| Token | Value | Usage |
|---|---|---|
| Night | `#0E1118` | Backgrounds, sky, fog |
| Accent | `#FF7A1A` | Logo, calls to action, accent words |
| Lamp | `#FFD9A8` | Warm interior lighting |
| Screen | `#7FD8FF` | Monitor glow and data |

Typography combines **Space Grotesk** (display and wordmark), **Inter** (interface) and **JetBrains Mono** (figures and data). The *DevDhia* wordmark pairs a white "Dev" with an accent "Dhia" and a glowing dot.

**Interaction principles.**

- The 3D scene is the interface: rooms are clickable, characters reveal their badges on hover, and the camera always eases between viewpoints.
- Each department owns a signature colour, reused for floors, badges, charts and chips, so information is recognisable at a glance.
- Feedback is immediate: inline field errors in French, toasts, confirmation dialogs for destructive actions and loading states.
- AI never acts silently: every proposal is shown first and applied only by an explicit click.

**Accessibility.** Skip link, labelled controls and dialogs (`aria-label`, `aria-modal`, `aria-live`), keyboard support (Escape closes dialogs and returns to the overview), visible focus outlines and `prefers-reduced-motion` support for the intro animations.

---

## Project Architecture

```mermaid
flowchart LR
    subgraph Browser
        A["Angular 22 SPA<br/>three.js engine"]
    end
    subgraph Server
        N["Nginx<br/>static build + /api proxy"]
        S["Symfony 7.4 API<br/>PHP-FPM"]
        D[("PostgreSQL<br/>SQLite in dev")]
    end
    C["Claude API<br/>(Anthropic)"]

    A -- "HTTPS · session cookie · X-DevDhia header" --> N
    N -- "FastCGI /api/*" --> S
    S -- Doctrine --> D
    S -- "Anthropic PHP SDK" --> C
```

**Backend layers**

| Layer | Responsibility |
|---|---|
| `EventSubscriber` | CSRF/Origin guard and write rate limit, security headers, JSON error format, logout response |
| `Security` | JSON login handlers, account lockout, JSON 401/403 entry point |
| `Controller` | Public, auth, studio content, project requests, AI and administration endpoints |
| `Dto` | Typed request payloads with validation constraints |
| `Service` | AI orchestration (`StudioAi`), encryption (`Crypto`), settings, audit trail, shot rules |
| `Entity` / `migrations` | Doctrine model and a portable Schema-API migration |
| `Command` | `app:install` (seed + first admin) and `app:user:create` |

**Frontend layers**

| Layer | Responsibility |
|---|---|
| `core` | API client and interceptor, session (signals), route guards, domain types, quality checklist |
| `scene` | three.js engine, object builders, layout geometry, deterministic camera/caption timeline, canvas textures |
| `pages` | Home, project request, login, reel player, back-office pages |
| `shared` | Toasts, modal, confirmation dialog, logo |

### API overview

| Method | Endpoint | Access |
|---|---|---|
| `GET` | `/api/hq`, `/api/health`, `/api/auth/session` | Public |
| `POST` | `/api/leads` | Public (rate-limited) |
| `POST` | `/api/auth/login`, `/api/auth/logout` | Public |
| `GET` | `/api/auth/me`, `/api/dashboard`, `/api/departments`, `/api/employees`, `/api/rooms`, `/api/episodes`, `/api/episodes/{id}`, `/api/leads`, `/api/leads/{id}` | Viewer |
| `POST` | `/api/auth/password` | Viewer |
| `PUT` | `/api/departments/{id}`, `/api/employees/{id}`, `/api/rooms/{id}/screen`, `/api/episodes/{id}`, `/api/episodes/{id}/shots` | Editor |
| `POST` / `DELETE` | `/api/employees`, `/api/employees/{id}` | Editor |
| `PATCH` / `POST` | `/api/leads/{id}`, `/api/leads/{id}/triage` | Editor |
| `GET` / `POST` | `/api/ai/status`, `/api/ai/history`, `/api/ai/generate` | Editor |
| `GET` / `POST` / `PUT` | `/api/users`, `/api/users/{id}`, `/api/users/{id}/unlock`, `/api/settings`, `/api/audit` | Admin |

---

## Installation

### Prerequisites

| Tool | Notes |
|---|---|
| PHP ≥ 8.2 | Extensions: `pdo_sqlite` (development), `pdo_pgsql` (production), `sodium`, `ctype`, `iconv` (`intl` is optional; the Docker image installs it) |
| Composer 2 | Backend dependencies |
| Node.js ≥ 20 and npm | Frontend, E2E tests and reel export |
| Google Chrome | Used by Playwright for E2E tests and MP4 export |
| ffmpeg | Only for MP4 export |
| Docker + Docker Compose | Only for the containerised stack |

### 1. Backend

```bash
cd backend
composer install
```

Create `backend/.env.local` (never committed) with your secrets:

```bash
# generate the values
php -r "echo bin2hex(random_bytes(24)), PHP_EOL;"         # APP_SECRET
php -r "echo base64_encode(random_bytes(32)), PHP_EOL;"   # APP_ENCRYPTION_KEY
```

```dotenv
APP_SECRET=<generated value>
APP_ENCRYPTION_KEY=<generated value>
```

Create the database and seed the content:

```bash
php bin/console doctrine:migrations:migrate --no-interaction
php bin/console app:install
```

`app:install` seeds the 11 departments, 15 rooms, 50 people and 16 episodes, then creates the first administrator (`ADMIN_EMAIL`). When `ADMIN_PASSWORD` is empty, a **one-time password** is printed — change it after your first login.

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

Start the API and the web application in two terminals:

```bash
# Terminal 1 — Symfony API on http://127.0.0.1:8010
cd backend
php -S 127.0.0.1:8010 -t public
```

```bash
# Terminal 2 — Angular on http://localhost:5196 (proxies /api to :8010)
cd frontend
npm start
```

Then:

1. Open **http://localhost:5196** and click **Explorer le bâtiment**.
2. Submit a request at **/projet**.
3. Sign in at **/connexion** with the administrator account, open **Demandes de projet**, and change your password in **Mon compte**.
4. To enable AI, add an Anthropic API key in **Paramètres IA** (or set `ANTHROPIC_API_KEY`).

### Roles

| Role | Permissions |
|---|---|
| **Viewer** | Read the whole back-office and preview reels |
| **Editor** | Viewer + manage team, departments, screens, episodes, scripts and project requests; use the AI studio |
| **Admin** | Editor + users, AI settings and audit log |

Create additional accounts from the **Utilisateurs** page or the console:

```bash
php bin/console app:user:create someone@example.com --role=editor --name="Someone"
```

### Running the tests

```bash
# Backend — 31 PHPUnit tests (auth, lockout, sessions, CSRF, RBAC, validation, leads, AI, encryption, audit)
cd backend && php bin/phpunit

# Frontend — 10 Vitest tests (data, layout, camera timeline, captions, quality checklist)
cd frontend && npx ng test --watch=false

# End-to-end — 5 Playwright scenarios (API and web must be running)
php backend/bin/console app:user:create e2e@example.com --role=admin --write-env=../.env.e2e
npx playwright test
```

### Exporting a reel

```bash
npm run render:reel -- --episode 1 --fps 30
```

The MP4 (1080×1920, H.264, no audio track) is written to `renders/episode-1.mp4`. Use `--from` / `--to` to render a segment and `--out` to choose the file. The exporter signs in with the credentials stored in `.env.e2e`.

---

## Project Structure

```text
devdhia/
├── backend/                     Symfony 7.4 API
│   ├── config/                  Framework, security, Doctrine, rate limiters, services
│   ├── data/devdhia.json        Seed content (departments, rooms, team, screens, episodes, pilot script)
│   ├── docker/                  PHP configuration and container entrypoint
│   ├── migrations/              Portable Doctrine migration (SQLite & PostgreSQL)
│   ├── public/index.php         Front controller
│   ├── src/
│   │   ├── Command/             app:install, app:user:create
│   │   ├── Controller/          Public, Auth, Studio, Lead, Ai, Admin
│   │   ├── Dto/                 Validated request payloads
│   │   ├── Entity/              User, Department, Room, Employee, Episode, Shot, Lead, Setting, AiGeneration, AuditLog
│   │   ├── EventSubscriber/     API guard, security headers, error handling, logout
│   │   ├── Security/            Login handlers, user checker, JSON entry point
│   │   ├── Service/             Ai/, Crypto, Settings, Audit, ShotRules
│   │   └── Session/             Database-backed session handler
│   ├── tests/                   PHPUnit suite and fake AI client
│   └── Dockerfile
├── frontend/                    Angular 22 application
│   ├── src/app/
│   │   ├── core/                API client, session, guards, domain, checklist
│   │   ├── scene/               three.js engine, builders, layout, timeline, textures
│   │   ├── pages/               home, project, login, reel, not-found, admin/*
│   │   └── shared/              UI components (toasts, modal, confirm, logo)
│   ├── nginx.conf               Production web server configuration
│   ├── proxy.conf.json          Development proxy to the API
│   └── Dockerfile
├── e2e/                         Playwright scenarios
├── scripts/render-reel.mjs      MP4 exporter
├── compose.yaml                 PostgreSQL + API + web stack
├── playwright.config.ts
└── .env.example                 Docker Compose variables
```

---

## Configuration

### Backend (`backend/.env`, overridden by `backend/.env.local` or real environment variables)

| Variable | Default | Description |
|---|---|---|
| `APP_ENV` | `dev` | Symfony environment |
| `APP_SECRET` | — | Framework secret (**required**) |
| `APP_ENCRYPTION_KEY` | — | 32 random bytes, base64 — encrypts secrets at rest (**required**) |
| `DATABASE_URL` | SQLite file in `var/` | Doctrine connection URL |
| `APP_ORIGINS` | `http://localhost:5196` | Comma-separated browser origins allowed to call the API |
| `TRUSTED_PROXIES` | — | Reverse-proxy addresses (client IPs for rate limiting and audit) |
| `AI_MODEL` | `claude-opus-5-5` | Default Claude model (also selectable in *Paramètres IA*) |
| `ANTHROPIC_API_KEY` | — | Optional; a key saved in *Paramètres IA* takes precedence |
| `ADMIN_EMAIL` | `admin@devdhia.local` | First administrator created by `app:install` |
| `ADMIN_PASSWORD` | — | Empty = generated one-time password |

### Frontend

| File | Purpose |
|---|---|
| `frontend/proxy.conf.json` | Development proxy: `/api` → `http://127.0.0.1:8010` |
| `frontend/angular.json` | Dev server port `5196`, production bundle budgets |

### Docker Compose (`.env` from `.env.example`)

`POSTGRES_PASSWORD`, `APP_SECRET`, `APP_ENCRYPTION_KEY`, `APP_ORIGINS`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `AI_MODEL`, `ANTHROPIC_API_KEY`.

### Rate limits

| Limiter | Policy |
|---|---|
| Login | 10 attempts per minute (per IP and per email) |
| Public project requests | 5 per 10 minutes per IP |
| AI generations | 12 per minute per user |
| API writes | 120 per minute per IP |

---

## Screenshots & Preview

No screenshots are committed to the repository. Previews can be generated locally from the running application:

```bash
# Captures the home page, a focused room, the project form, the dashboard,
# the project requests, the episode editor and the reel player
mkdir e2e-shots
E2E_SHOTS=e2e-shots npx playwright test
```

The images are written to `e2e-shots/` (git-ignored). Add selected captures under a committed folder (for example `docs/`) to display them in this README.

---

## Video Presentation

DevDhia produces its own presentation video: the **pilot episode** — *« Ce n'est pas un jeu vidéo »*, a 55-second vertical tour of the building in 13 shots — is stored in the database and can be exported at any time:

```bash
npm run render:reel -- --episode 1 --fps 30 --out renders/devdhia-episode-1.mp4
```

The `renders/` folder is git-ignored. The exported video has no audio track; the voice-over text of every shot is available in the episode editor for recording or synthesis.

---

## Performance & Optimization

- **Lazy loading** — every page is a lazy route; three.js and the 3D engine load only with the pages that need them. Production build measurements: initial bundle **317.7 kB (85.9 kB transferred)**, 3D chunk **558.7 kB (118.5 kB transferred)**.
- **Bundle budgets** enforced at build time (initial warning at 900 kB, error at 1.5 MB).
- **Zoneless Angular** with signals — change detection runs only where state changes; the render loop runs outside Angular.
- **Rendering** — shared geometries and cached materials, one shared scrolling-code texture for every monitor, canvas textures disposed with the scene, pixel ratio capped at 2, character animations skipped on hidden floors.
- **Deterministic timeline** — the reel camera and captions are pure functions of time, which makes frame-exact export possible.
- **Backend** — OPcache without timestamp checks in production, Doctrine query/result cache pools, warmed cache in the container image, `Cache-Control: public, max-age=15` on the public building data.
- **AI cost control** — the stable building context is sent as a cached system block, generations are rate-limited and token usage is recorded.
- **Delivery** — Nginx gzip and one-year immutable caching for hashed assets.

---

## Responsive Design

- The 3D camera adapts to the viewport: on portrait screens it pulls back automatically so the whole building stays in frame.
- On narrow screens (≤ 760–900 px) the team panel moves to a bottom sheet and starts closed, the room card spans the width, and secondary toolbar buttons are hidden.
- Back-office layouts collapse from two columns to one; tables scroll horizontally; forms switch to a single column.
- The reel player scales the 1080×1920 frame to fit any window while keeping its exact pixel geometry.

---

## Security

| Area | Measures |
|---|---|
| **Passwords** | argon2id (libsodium) with transparent rehashing; policy of 12+ characters with upper case, lower case and digit |
| **Brute force** | Account lock after 5 failures for 15 minutes (admin unlock), login throttling per IP and email, identical response and comparable timing for unknown emails |
| **Sessions** | Server-side sessions stored in the database; `DEVDHIA_SID` cookie `HttpOnly`, `SameSite=Strict`, `Secure` over HTTPS; session id regenerated at login; no password hash in the session; password change, deactivation or role change invalidates other sessions |
| **CSRF** | `SameSite=Strict` plus a mandatory `X-DevDhia` header and an Origin allow-list on every state-changing request, enforced before authentication |
| **Authorization** | Role hierarchy (viewer → editor → admin) enforced server-side on every route; self-lockout and last-admin protection |
| **Input validation** | Typed DTOs with Symfony Validator (field-level French messages), strict e-mail validation, route requirements on identifiers, parameterised Doctrine queries |
| **Public form** | Honeypot field, mandatory consent, rate limiting; internal AI analysis never returned to the visitor |
| **AI safety** | Untrusted text delimited in prompts, structured outputs re-validated and clamped server-side, refusals handled |
| **Secrets** | Anthropic key encrypted at rest (XSalsa20-Poly1305) and only ever returned masked |
| **HTTP headers** | Strict Content-Security-Policy, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy`, HSTS over HTTPS, `Cache-Control: no-store` on API responses |
| **Errors** | Uniform JSON errors; internal details logged, never exposed |
| **Audit** | Logins (success, failure, lock, throttle, logout), content changes, AI generations, user and settings management |
| **Containers** | PHP-FPM as `www-data`, read-only filesystem, `no-new-privileges`, `expose_php=Off` |

---

## Future Improvements

- Validate the PostgreSQL and Docker Compose stack end to end in a CI pipeline (development and tests currently run on SQLite).
- Add a voice-over and music track to the MP4 exporter.
- Connect wall-screen figures to live sources (repository activity, issue tracker, uptime monitoring) instead of manual entry.
- E-mail notifications to the sales team when a new project request arrives.
- Shared, persistent rate-limit storage (for example Redis) for multi-instance deployments.
- Internationalisation of the interface beyond French.
- Commit curated screenshots and a demo video to the repository documentation.

---

## Author

**Dhia Saied**

---

## License

No license file is currently included in this repository. Until one is added, all rights are reserved by the author.
