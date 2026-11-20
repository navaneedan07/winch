# Design System: WINCH — Obsidian & Signal Gold

## 1. Visual Theme & Atmosphere
An institutional, clinical, yet warmly machined financial defense console inspired by Swiss horology, private-banking risk desks, and reserve clearing infrastructure. Surfaces feel like matte anodized carbon and brushed titanium under calibrated studio lighting—calm, legible, and high-authority. Density is balanced (5/10), asymmetry guides visual hierarchy, and kinetic 3D motion serves telemetry clarity rather than decorative spectacle.

## 2. Color Palette & Roles
- **Warm Obsidian Ink** (`#080A0F`) — Primary application canvas background (pure `#000000` is strictly banned)
- **Matte Carbon** (`#0F131B`) — Primary elevated panel, workbench, and card surface
- **Anodized Graphite** (`#161C27`) — Nested controls, secondary chips, and hover surfaces
- **Architectural Hairline** (`rgba(255, 255, 255, 0.08)`) — Crisp 1px structural borders separating telemetry zones
- **Gilded Edge** (`rgba(214, 168, 79, 0.32)`) — Active selection borders and architectural dividers
- **Alabaster Ink** (`#F3F4F6`) — Primary headings, values, and high-contrast copy
- **Muted Pewter** (`#9CA3AF`) — Secondary labels, field captions, and neutral descriptors
- **Signal Gold** (`#D6A84F`) — Primary brand & interactive focus accent (sole brand accent, saturation calibrated below 80%)
- **Surgical Vermilion** (`#E5484D`) — High-risk intervention tier (`HIGH / INTERVENE`) and active threat signal
- **Precision Amber** (`#E5A93C`) — Elevated caution tier (`MEDIUM / WARN`) and explicit `UNKNOWN` / stale telemetry state
- **Institutional Emerald** (`#1F9D73`) — Healthy authorization tier (`LOW / ALLOW`) and bank clearing health

## 3. Typography Rules
- **Editorial Display:** `Instrument Serif` — Used sparingly for hero headlines, editorial threat briefing titles, and the brand signature. Never used inside dense tables or numeric dashboards.
- **Institutional UI Sans:** `Plus Jakarta Sans` — Primary interface sans-serif across controls, navigation, descriptions, and case summaries (`Inter` is strictly banned).
- **Telemetry Monospace:** `IBM Plex Mono` — Mandatory for all currency figures (`INR`), risk indices, latency measurements (`ms`), reason codes, confusion matrix counts, and tabular figures (`font-variant-numeric: tabular-nums`).

## 4. Component Stylings
- **Buttons:** Flat architectural pills and softly rounded rectangular actions (`0.625rem`–`0.75rem` radius). Primary actions carry a solid Signal Gold (`#D6A84F`) surface with `#080A0F` ink and a tactile `-1px` press feedback—no neon outer glow shadows.
- **Cards & Containers:** Matte Carbon (`#0F131B`) containers with `1px` Architectural Hairline borders and restrained top specular edge highlights. Form-heavy panels remain rock-steady without dizzying hover tilt.
- **Inputs & Segmented Controls:** Grounded dark fields (`#080A0F`) with `1px` crisp borders and Signal Gold focus rings. Label always sits cleanly above control.
- **3D Command Stage:** Studio-lit PBR hardware assets using `RoomEnvironment` reflections, brushed titanium, satin gold, and refractive smoked crystal—no flat neon wireframe clichés.

## 5. Layout Principles
- Grid-first responsive architecture capped cleanly at `1600px` centered max-width.
- Clean spatial separation with zero overlapping floating labels over docks or controls.
- Single-column responsive collapse below `1024px` (`lg`) and `768px` (`md`), zero horizontal scroll, minimum `44px` comfortable touch targets on primary triggers.

## 6. Motion & Interaction
- Purposeful physics: `cubic-bezier(0.22, 1, 0.36, 1)` ease curves for UI state transitions; smooth camera damping (`0.06`) in 3D OrbitControls; `prefers-reduced-motion` honored throughout.
- Hardware-accelerated transforms (`transform`, `opacity`) only.

## 7. Anti-Patterns (Strictly Banned)
- No AI purple/cyan neon gradients, outer-glow box shadows, or glowing text.
- No pure black (`#000000`), no `Inter` font, no generic serif fonts, no emojis anywhere in UI chrome.
- No fabricated metrics (`99.99%`, `100.0%` synthetic accuracy claims) or empty AI buzzwords (`Elevate`, `Seamless`, `Next-Gen`).
- No `LABEL // YEAR` decorative metadata syntax.
