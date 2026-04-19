# 🖥️ Photobooth Kiosk (Electron)

Electron-based kiosk app — runs as a fullscreen `.exe` on the booth PC.

---

## Stack
- **Electron 33** — desktop shell
- **Vanilla JS** — no framework, fast & lightweight
- **WebRTC** — webcam capture
- **Canvas API** — collage builder + filters
- **axios / fetch** — Laravel API communication

---

## Quick Start (Dev)

```bash
npm install
npm start
```

> Make sure the Laravel web server is running first:
> `php artisan serve` inside `photobooth-web/`

---

## Build `.exe`

```bash
npm run build
```
Output in `dist/` — NSIS installer for Windows x64.

---

## Config

On first launch, default config is written to Electron's app data store.  
Edit via `config:set` IPC or directly in the store file.

| Key | Default | Description |
|-----|---------|-------------|
| `apiBase` | `http://localhost:8000/api/v1` | Laravel API URL |
| `apiKey` | `""` | Must match `PHOTOBOOTH_API_KEY` in Laravel `.env` |
| `defaultPrice` | `100` | Price shown on payment screen |
| `totalShots` | `4` | Overridden by template selection |
| `countdownSecs` | `10` | Countdown before each shot |
| `retakeMultiplier` | `2` | retake limit = shots × this |
| `kioskMode` | `true` | Fullscreen + kiosk lock |

---

## User Journey

```
Start → Template Select → Payment → Setup (filter/beautify)
     → Capture (countdown × N shots) → Preview → Upload → Finish (QR)
```

---

## Keyboard Shortcuts (Dev / Admin)

| Shortcut | Action |
|----------|--------|
| `Ctrl+Shift+I` | Toggle DevTools |
| `Ctrl+Shift+Esc` | Exit kiosk/fullscreen mode |

---

## API Flow (Kiosk → Laravel)

1. `POST /api/v1/sessions` — create session, get `session_id` + QR URL
2. `POST /api/v1/sessions/{id}/payment` — record payment
3. `POST /api/v1/sessions/{id}/payment/confirm` — confirm (pay now)
4. `POST /api/v1/sessions/{id}/photos` × N — upload each shot
5. `POST /api/v1/sessions/{id}/photos` (collage) — upload collage
6. `POST /api/v1/sessions/{id}/complete` — finalize + trigger email
