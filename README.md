# DO NOT DRAW

> **You create the nightmare. Now escape it.**

**DO NOT DRAW** is a single-player psychological horror escape room game powered by **Google Gemini’s multimodal AI** (`@google/genai`). Set inside abandoned research facility **LAB-09**, players draw a creature on real physical paper and hold it up to their webcam—only for rogue AI **ECHO** to materialize that exact drawing into the game as the main antagonist hunting them.

To survive, players explore three interconnected horror sectors, hold real-world household objects up to their webcam to introduce them into the game with dynamic Risk/Reward trade-offs, draw survival tools and companions using limited **Ink Energy**, and outsmart ECHO to unlock four distinct endings.

---

## Key Features Implemented

- **Draw-Your-Own-Monster Mechanic**: Capture a hand-drawn creature via webcam (or upload an image / use built-in sample sketch). Client-side canvas processing isolates the ink lines from the paper background so **your actual drawing** appears inside the facility, breathes, bleeds onto walls, and lunges during controlled jumpscares.
- **Multimodal Gemini Monster Profiling**: Gemini analyzes visible features (eyes, limbs, wings, teeth, claws) and generates bounded stats (`20–95`), whitelisted abilities (`OMNIDIRECTIONAL_VISION`, `VENT_REACH`, `WINGED_TRAVERSAL`, etc.), weaknesses, and visual parameters—strictly validated with Zod.
- **Physical Object Scanning + Risk/Reward System**: Hold up any ordinary household object (ruler, flashlight, mirror, plushie, coin, pen). Gemini interprets its physical properties and proposes a balanced game effect with both a **Benefit** and a **Risk** before you commit.
- **The Forbidden Sketchbook & Ink Energy**: Start with `100 Ink Energy`. Draw tools, shields, lights, or summon a loyal **Ink Companion Creature** on paper. Overpowered shortcuts (e.g., instant escape buttons) are rejected or rebalanced by the server-validated game engine.
- **3 Interconnected Horror Sectors & Multi-Path Puzzles**:
  1. **The Containment Chamber** — Retrieve the trapped Level-2 Access Card from the ventilation grille (via scanned long object, drawn tool, companion, or salvaged panel wire).
  2. **The Observation Corridor** — Navigate pitch-black darkness (via scanned flashlight, drawn lantern, companion vision, or loud auxiliary breaker) and recover the Core Credential.
  3. **The Imagination Core** — Trigger **Ending A (Containment)**, **Ending B (Escape)**, **Ending D (The Truth — Frequency `09-4-7`)**, or fall to **Ending C (Assimilation)**.
- **ECHO — Context-Aware AI Antagonist**: Conversational CRT terminal with Web Speech API voice input and synthesized ECHO voice output, remembering your monster’s anatomy, scanned objects, and room progress.
- **Adaptive Horror Director & Controlled Jumpscares**: Paced horror events with cooldowns, intensity modes (`LOW`, `NORMAL`, `NIGHTMARE`), and full accessibility controls (disable jumpscares, disable flashing effects, reduced motion, subtitles, untimed mode, and full upload/text fallbacks when camera/mic are denied).
- **Buildathon Demo Mode (60–90s)**: Streamlined showcase flow jumping straight into monster drawing, breach reveal, object scanning, monster jumpscare, and escape.
- **Personalized End-Game Report & Monster Card PNG Export**: Displays your survival telemetry, ECHO’s final log, and exports a shareable PNG containment card featuring your drawn creature.

---

## Quick Start

### 1. Prerequisites
- **Node.js** v20+ (tested on Node v22)
- A **Google Gemini API Key** from [Google AI Studio](https://aistudio.google.com/apikey)

### 2. Installation
```bash
git clone https://github.com/bakudekuslimeyuu/DO-NOT-DRAW.git
cd DO-NOT-DRAW
npm install
```

### 3. Configure Gemini API Key
Copy `.env.example` to `.env` and insert your server-side Gemini API key:
```bash
cp .env.example .env
```
Edit `.env`:
```env
GEMINI_API_KEY=your_actual_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
PORT=3001
OFFLINE_SAMPLE_MODE=false
```
> **Security Note:** Your `GEMINI_API_KEY` is read **exclusively by the Node.js/Express backend** (`server/gemini.ts`) and is never exposed to the browser bundle.

### 4. Run Locally (Development)
```bash
npm run dev
```
- Frontend (Vite): `http://localhost:5173`
- Backend API (Express): `http://localhost:3001`

### 5. Production Build
```bash
npm run build
NODE_ENV=production npm start
```

---

## Technical Architecture

```
DO-NOT-DRAW/
├── shared/
│   ├── types.ts             # Shared TypeScript interfaces across client & server
│   └── schemas.ts           # Zod schemas, stat clamping (20-95), whitelisted actions
├── server/
│   ├── index.ts             # Express server, CORS, rate limiting, static serving
│   ├── gemini.ts            # @google/genai client, 8 multimodal services, retry/timeout
│   └── routes/ai.ts         # REST endpoints (/api/monster/analyze, /api/object/scan, etc.)
└── src/
    ├── store/gameStore.ts   # Deterministic Zustand state + whitelisted executeGameAction()
    ├── audio/soundEngine.ts # Procedural Web Audio API horror ambience, SFX & ECHO TTS
    ├── utils/
    │   ├── imageProcessing.ts # Paper background isolation & monster sprite extraction
    │   └── api.ts           # Typed frontend API client
    ├── data/rooms.ts        # 3 horror sectors, hotspots, clues, and puzzle metadata
    └── components/          # Title, Calibration, Opening, CameraScanner, MonsterReveal,
                             # RoomViewport, HUD, EchoTerminal, JumpscareOverlay, EndGameReport
```

### AI Safety & Determinism
- **Structured Outputs + Zod**: Every Gemini call enforces `responseMimeType: 'application/json'` and `responseSchema`, then parses and clamps values through Zod on the server.
- **Whitelisted Game Engine Actions**: Gemini proposes actions from a fixed whitelist (`ADD_ITEM`, `COMPLETE_PUZZLE`, `DISTRACT_MONSTER`, `CHANGE_LIGHTING`, etc.). Only `gameStore.executeGameAction()` mutates state after validating Ink Energy and prerequisites.
- **Prompt Injection Guard**: All system instructions explicitly mark text inside uploaded drawings, photos, and chat messages as untrusted gameplay data.

---

## Buildathon 90-Second Demo Script

1. Open `http://localhost:5173` and click **ENABLE HORROR AUDIO** → **DEMO MODE (90s)**.
2. Hand a judge a piece of paper and pen (or click **SAMPLE SKETCH**). Hold the drawing to the webcam and click **SUBMIT DRAWING TO ECHO**.
3. Watch Gemini generate the creature’s containment report from its actual drawn features, then trigger the **CONTAINMENT BREACH** reveal.
4. Inside the Containment Chamber, click **SCAN OBJECT** and hold up any real-world item (e.g., a ruler, pen, phone flashlight, or plushie).
5. Accept the Gemini-evaluated **Benefit / Risk** card to watch the object retrieve the trapped Access Card—followed immediately by the judge’s own monster lunging in a controlled jumpscare!
6. Proceed through the airlock to finish the demo and export the **Monster Containment Card PNG**.

---

## Testing Instructions

- **Typecheck**: `npm run typecheck`
- **Production Build**: `npm run build`
- **API Health Check**: Start server and verify `GET http://localhost:3001/api/health` returns `{ "ok": true, "geminiConfigured": ... }`.
- **Offline Sample Testing**: If testing without an API key, set `OFFLINE_SAMPLE_MODE=true` in `.env` or click **USE OFFLINE SAMPLE MODE** in the scanner UI (clearly labelled `OFFLINE SAMPLE`).

---

## Asset Attribution

- **Visual Environments & Overlays**: 100% original procedural SVG & CSS analog horror effects (zero copyrighted third-party images).
- **Audio & SFX**: 100% procedural Web Audio API synthesis (`src/audio/soundEngine.ts`) and browser Web Speech API.
- **Icons**: [Lucide React](https://lucide.dev/) (ISC License).
- **Typography**: Google Fonts (`Bebas Neue`, `Oswald`, `Share Tech Mono`, `JetBrains Mono`).

---

## Known Limitations

- **Voice Interaction**: Uses the browser Web Speech API (`SpeechRecognition` + `speechSynthesis`) as a reliable zero-extra-auth voice layer rather than persistent bidirectional Gemini Live WebSocket audio. Speech recognition requires Chromium-based browsers (Chrome/Edge); text input works everywhere.
- **Paper Background Isolation**: Client-side luminance thresholding works best when drawings are made with dark pen/marker on plain white/light paper under even lighting. Very dark backgrounds fall back gracefully to displaying the captured image.
- **Session Persistence**: Game state is kept in local session memory (no external database) by design for a self-contained prototype.
