# DO NOT DRAW

> **You create the nightmare. Now escape it.**

**DO NOT DRAW** is a single-player psychological horror escape room powered by Google Gemini. Sketch a creature in LAB-09 and watch ECHO bring it to life as the antagonist hunting you.

To survive, explore three interconnected sectors, improvise with lab equipment, and draw tools or companions with limited Ink Energy.

---

## Key Features Implemented

- **Draw-Your-Own-Monster Mechanic**: Draw in the on-screen sketchpad or use the built-in sample. The game isolates your ink strokes so the drawing can appear inside the facility.
- **Multimodal Gemini Monster Profiling**: Gemini analyzes visible features (eyes, limbs, wings, teeth, claws) and generates bounded stats (`20–95`), whitelisted abilities (`OMNIDIRECTIONAL_VISION`, `VENT_REACH`, `WINGED_TRAVERSAL`, etc.), weaknesses, and visual parameters—strictly validated with Zod.
- **Physical Object Scanning + Risk/Reward System**: Hold up any ordinary household object (ruler, flashlight, mirror, plushie, coin, pen). Gemini interprets its physical properties and proposes a balanced game effect with both a **Benefit** and a **Risk** before you commit.
- **The Forbidden Sketchbook & Ink Energy**: Start with `100 Ink Energy`. Draw tools, shields, lights, or summon a loyal **Ink Companion Creature** on the sketchpad. Overpowered shortcuts (e.g., instant escape buttons) are rejected or rebalanced by the server-validated game engine.
- **Three Missions**
  1. **The Containment Chamber** — Find the key in the vent and unlock the airlock.
  2. **The Observation Corridor** — Collect a fuel can from the Supply Locker and start the Backup Generator.
  3. **The Imagination Core** — Solve a short number pattern and enter the code at the exit.
- **ECHO — Context-Aware AI Antagonist**: Conversational CRT terminal with Web Speech API voice input and synthesized ECHO voice output, remembering your monster’s anatomy, scanned objects, and room progress.
- **Adaptive Horror Director & Controlled Jumpscares**: Paced horror events with cooldowns, intensity modes (`LOW`, `NORMAL`, `NIGHTMARE`), and full accessibility controls (disable jumpscares, disable flashing effects, reduced motion, subtitles, untimed mode, and optional voice input and text chat).
- **Buildathon Demo Mode (60–90s)**: Streamlined showcase flow jumping straight into monster drawing, breach reveal, the key, fuel, and keypad missions, and escape.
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
2. Draw a creature in the sketchpad or click **Use sample sketch**.
3. Watch Gemini generate the creature’s containment report from its actual drawn features, then trigger the **CONTAINMENT BREACH** reveal.
4. Take the key from the Ventilation Shaft and open the Containment Airlock.
5. Pick up fuel from the Supply Locker and start the Backup Generator.
6. Solve the Logic Terminal pattern and enter the code at the exit.

---

## Testing Instructions

- **Typecheck**: `npm run typecheck`
- **Production Build**: `npm run build`
- **API Health Check**: Start server and verify `GET http://localhost:3001/api/health` returns `{ "ok": true, "geminiConfigured": ... }`.
- **Offline Sample Testing**: The sketchpad allows the server to use sample responses when Gemini is not configured.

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
