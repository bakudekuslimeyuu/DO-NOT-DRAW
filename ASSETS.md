# DO NOT DRAW — Asset & License Registry

All 3D textures, shaders, geometry, signage decals, and spatial audio cues used in **DO NOT DRAW** are 100% original or procedurally generated at runtime, ensuring zero copyright conflicts and instant browser load times.

## 3D PBR Textures & Decals (`src/engine3d/textures.ts`)
- **Riveted Steel Wall Panels (`createSteelWallPBR`)**: Procedural BaseColor, Tangent-Space Normal Map, and Roughness Map. License: Original / CC0.
- **Industrial Lab Floor Tiles (`createLabFloorPBR`)**: Procedural BaseColor, Normal Map, and Roughness Map. License: Original / CC0.
- **Red Hazard Floor Zone (`createHazardFloorTexture`)**: Procedural worn paint + yellow `KEEP CLEAR // AIRLOCK` caution striping. License: Original / CC0.
- **Industrial Warning Decals (`createSignDecalTexture`)**: Procedural `AIRLOCK // PRESSURISATION HAZARD` and `SURFACE EXIT // EMERGENCY EVACUATION` signage. License: Original / CC0.
- **Dark Lab PMREM Reflection Environment (`createDarkLabEnvironment`)**: Procedural reflection cards for PBR steel highlights. License: Original / CC0.

## Custom GLSL Shaders
- **In-World Live CRT Terminal Shader (`src/engine3d/crtScreen.ts`)**: Barrel curvature, phosphor scanlines, voltage flicker, and dynamic CanvasTexture typing. License: Original.
- **Player-Drawn Monster 3D Shader (`src/engine3d/monster3d.ts`)**: Darkened ink, UV edge jitter, breathing scale pulse, glowing eye accent, and glitch displacement. License: Original.
- **Cinema Post-Processing Shader (`src/components/Room3DViewport.tsx`)**: Chromatic aberration, film grain, vignette, and VHS/CRT tear pass paired with Three.js `UnrealBloomPass` and ACES Filmic tone mapping. License: Original.

## 2D Backdrop Art (`public/assets/rooms/`)
- `title_corridor.png` (and backup room concept renders): AI-generated original concept artwork created specifically for this project.

## Audio (`src/audio/soundEngine.ts`)
- **Spatial & Procedural Horror Audio**: 100% synthesized in real time via Web Audio API (`OscillatorNode`, `BiquadFilterNode`, `PannerNode` HRTF spatialization) and browser Web Speech API (`speechSynthesis`). License: Original.

## Typography & Icons
- **Lucide React** (`lucide-react`): ISC License.
- **Google Fonts** (`Bebas Neue`, `Oswald`, `Share Tech Mono`, `JetBrains Mono`): SIL Open Font License 1.1.
