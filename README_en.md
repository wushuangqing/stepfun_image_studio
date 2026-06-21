<div align="center">

# StepFun Image Studio

**AI Image Generation & Editing Studio powered by [StepFun](https://platform.stepfun.com) API**

A lightweight, privacy-first web application for generating and editing images with AI.
No account registration required — just bring your own API Key.

[English](README.md) · [中文](README_zh.md)

![Python](https://img.shields.io/badge/Python-3.10+-3776ab?logo=python&logoColor=white)
![Flask](https://img.shields.io/badge/Flask-3.0+-000000?logo=flask&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-green)
![PWA](https://img.shields.io/badge/PWA-Ready-blue)

</div>

---

## 🖼️ Screenshots

### Text-to-Image

![Text-to-Image Interface](docs/screenshots/text2img-preview.png)

### Image Editing

![Image Editing Interface](docs/screenshots/image-edit-preview.png)

---

## Features

### Text-to-Image

- **10 categories** with **55 templates** and 52 AI-generated preview images
- **AI prompt enhancement** — expand short descriptions into professional prompts
- **Smart category detection** — auto-matches best category as you type (300+ CN/EN keywords)
- **Batch generation** — generate 1–4 images at once with auto-incrementing seeds
- **Text rendering mode** — optimized for images containing Chinese/English text
- **Negative prompts** — exclude unwanted elements

### Image Editing

- **13 style presets**: Enhance, Beauty, Business Portrait, Artistic Avatar, Cyberpunk, Chinese Traditional, Colorize, Restore, Vintage, Background Replace, Remove Background, Blur Background
- Upload images or pick from generation history
- Same parameter controls as text-to-image (steps, cfg_scale, seed, etc.)

### Productivity

- **Background task queue** — non-blocking UI, cancel/retry, 3-minute timeout, upstream error code display
- **Generation history** — persisted in IndexedDB, with detail view, prompt reuse, download, and send-to-edit
- **Batch operations** — select and delete multiple history records at once
- **Command palette** (`Ctrl+K`) — VS Code-style command launcher with search
- **Keyboard shortcuts** — `Ctrl+Enter` generate, `Ctrl+E` enhance, `Ctrl+D` download, `Esc` close
- **Dark/Light theme** — follows system preference, manual toggle available
- **PWA support** — installable as a desktop app, offline caching for static assets

### Design System — "Obsidian Forge"

- Three-column layout: sidebar controls | center preview | right history panel
- Fonts: DM Sans (UI) + JetBrains Mono (values/labels)
- Color: deep blue-black `#08090c` + amber accent `#ff7b4f` + cyan secondary `#4ecdc4`
- Backdrop blur on action bars and navigation
- Responsive breakpoints at 960px, 720px, 480px

---

## Quick Start

```bash
# 1. Clone
git clone https://github.com/your-username/stepfun-image-studio.git
cd stepfun-image-studio

# 2. Install dependencies
pip install -r requirements.txt

# 3. Run
python app.py
```

Open **http://localhost:5000** in your browser.

On first use, click the **Settings** gear icon (top-right) to configure:
- **API Key** — get one at [platform.stepfun.com/interface-key](https://platform.stepfun.com/interface-key)
- **BASE_URL** — subscription billing: `https://api.stepfun.com/step_plan/v1` (default) or pay-per-use: `https://api.stepfun.com/v1/`

> The API Key is stored only in your browser's `localStorage`. It is never sent to any server except StepFun.

---

## Environment Variables

All configuration is optional. The app works out of the box with sensible defaults.

| Variable | Default | Description |
|----------|---------|-------------|
| `STEP_API_BASE_URL` | `https://api.stepfun.com/step_plan/v1` | StepFun API base URL |
| `FLASK_DEBUG` | `false` | Enable Flask debug mode |
| `FLASK_HOST` | `0.0.0.0` | Server bind host |
| `FLASK_PORT` | `5000` | Server bind port |

> A `.env` file is only needed for the `generate_templates.py` script (used during development to batch-generate template preview images).

---

## Project Structure

```
├── app.py                      # Flask application entry point
├── config.py                   # Settings dataclass (frozen, env-overridable)
├── errors.py                   # Unified error handling (AppError hierarchy)
├── requirements.txt            # Python dependencies (4 packages)
├── generate_templates.py       # Dev script: batch-generate template preview images
│
├── routes/
│   └── api.py                  # API routes (7 endpoints, pure proxy layer)
│
├── services/
│   ├── stepfun_client.py       # StepFun API client (OpenAI SDK + httpx)
│   ├── image_service.py        # Image generation & editing logic
│   ├── prompt_service.py       # Prompt enhancement + categories + templates
│   └── file_service.py         # MIME detection + image listing
│
├── utils/
│   └── validators.py           # Input validation (cfg_scale, steps, seed, model, size)
│
├── static/
│   ├── manifest.json           # PWA manifest
│   ├── sw.js                   # Service Worker (cache-first for static, network-only for API)
│   ├── icons/                  # SVG icons (logo, favicon, PWA icon)
│   ├── templates/              # 52 AI-generated template preview images + manifest.json
│   ├── css/
│   │   └── style.css           # Complete stylesheet (2400+ lines, Obsidian Forge design system)
│   └── js/
│       ├── api.js              # Fetch wrapper with X-API-Key/X-Base-URL injection
│       ├── main.js             # Entry point, boots all features, registers SW
│       ├── core/               # Core modules (state, db, modal, util)
│       └── features/           # 20 feature modules
│
├── templates/
│   └── index.html              # Single-page application HTML
│
└── docs/
    └── PROJECT_SUMMARY.md      # Internal project documentation
```

---

## API Endpoints

The backend is a pure proxy layer — it stores zero user data. All requests are forwarded to StepFun using the user's own API Key.

| Route | Method | Auth | Description |
|-------|--------|------|-------------|
| `/api/enhance-prompt` | POST | Yes | AI prompt optimization. Body: `{prompt, mode?, category?}` |
| `/api/text2img` | POST | Yes | Text-to-image. Returns `{image_base64, seed}` |
| `/api/edit` | POST | Yes | Image editing. Returns `{image_base64, seed}` |
| `/api/prompt-categories` | GET | No | Returns 10 category definitions + 55 templates |
| `/api/images` | GET | No | Lists locally saved images. Query: `?limit=30&offset=0&prefix=` |
| `/api/images/<filename>` | GET | No | Serves a generated image file |
| `/api/account` | GET | Yes | StepFun account balance info |

Auth is via custom headers: `X-API-Key` and `X-Base-URL`.

**Error responses** include upstream HTTP status codes when available:
```json
{
  "error": "Request failed",
  "code": "upstream_api_error",
  "upstream_status": 429
}
```

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Python 3.10+ / Flask 3.0+ / waitress (WSGI) |
| API Client | OpenAI Python SDK / httpx |
| Frontend | Vanilla ES6 Modules (no framework, no bundler) |
| Storage | IndexedDB (history) / localStorage (settings) |
| Design | CSS Custom Properties, "Obsidian Forge" theme |
| Installable | PWA with Service Worker |

**Dependencies** — only 4 Python packages:
```
Flask>=3.0
openai>=1.0
httpx>=0.27
waitress>=3.0
```

---

## Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl/Cmd + Enter` | Generate image |
| `Ctrl/Cmd + E` | Enhance prompt |
| `Ctrl/Cmd + D` | Download current image |
| `Ctrl/Cmd + K` | Open command palette |
| `Esc` | Close modal / blur textarea |

---

## Privacy

- API Key is stored only in browser `localStorage` — never sent to any server except StepFun
- Generated images and history are stored in browser IndexedDB as base64
- The backend stores zero user data
- All API requests go directly through the user's own API key to StepFun

---

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## License

MIT
