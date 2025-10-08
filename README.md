# Math Tutor MVP (React + Node)

Dual-agent math tutor: fast Vocal hints + authoritative Deep Worker solution, orchestrated on a Node backend with SSE updates. Optional Validator assistant gating. Frontend offers text or voice input (browser mic) and live status.

## Requirements
- Node 18+
- OpenAI API key
- Assistant IDs for Vocal, Deep Worker, Orchestrator, Validator

## Setup
1. Copy `server/.env.example` to `server/.env` and fill in values.
2. In two terminals, start backend and frontend.

### Backend
- Directory: `server/`
- Endpoints:
  - `POST /api/transcribe` — multipart audio -> text (OpenAI transcription)
  - `POST /api/session` — create logical session, returns `threadId`
  - `POST /api/submit` — start orchestration for a `threadId` and `text`
  - `GET  /api/events/:threadId` — Server-Sent Events stream with lifecycle: `draft`, `outline`, `canonicalReady`, `validation`, `final`

### Frontend
- Directory: `client/`
- Vite + React app. Choose text or voice input, then submit and watch updates.

## Run (two terminals)
Backend
```powershell
cd server; npm install; npm run dev
```
Frontend
```powershell
cd client; npm install; npm run dev
```

Open http://localhost:5173.
