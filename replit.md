# Overview

This is a pnpm workspace monorepo utilizing TypeScript for multiple game projects. The primary focus is on developing and enhancing a 3D endless runner game called "Relic Rush" and a 2D canvas-based racer game called "Sovereign Racer." The project aims to deliver engaging gaming experiences with features like crafting, character abilities, various game modes, and in-game economies.

## User Preferences

I prefer detailed explanations.
I want iterative development.
Ask before making major changes.
I want to use pnpm for package management.
I want to use TypeScript.
I want to use Express 5 for the API framework.
I want to use PostgreSQL with Drizzle ORM for the database.
I want to use Zod for validation.
I want to use Orval for API codegen.
I want to use esbuild for building.
Do not make changes to the folder `artifacts/pulse-game`.
Do not make changes to the file `public/audio/track.wav`.

## System Architecture

The project is structured as a pnpm monorepo. Each package manages its own dependencies. Node.js v24 and TypeScript v5.9 are used across the workspace.

**UI/UX Decisions:**
*   **Relic Rush:** Features a branded dark amber + cyan appearance for Clerk authentication, matching the game's theme with a specific logo, fonts, colors, and card styling. Tutorial voiceovers are optional but text is always present for accessibility.
*   **Sovereign Racer:** Utilizes an Obsidian/Gold palette (#1A1A2E, #0D0D0D, #C9A84C, #FFD700).

**Technical Implementations:**
*   **Relic Rush (3D Endless Runner):**
    *   **Core Gameplay:** Built with React Three Fiber and Canvas. Includes lane switching, biomes, characters, power-ups, and a crafting system.
    *   **Mine System:** Deterministically spawned stone-arch mine entrances lead to sub-tunnels for ore collection. Mine length is controlled to ensure rejoining the main path within the same difficulty tier.
    *   **Crafting & Gear:** Three ore materials (silver/gold/diamond) are collected to craft 4 passive gears and 3 stackable boosts. Gears can be refined with ore to increase their effects.
    *   **Character Abilities:** Each character has a passive ability that scales with the number of owned characters. Abilities can also be manually triggered via a HUD button with a cooldown.
    *   **Aerial Mechanics:** Jump pads and aerial entities (UFOs, airplanes, friendly creatures like frogs, eagles, snakes) provide aerial boosts and rewards.
    *   **Obstacles & Hazards:** Cursed relics trigger a ghost shroud effect, while ghost-shield relics absorb hits. Hard difficulty introduces a sniper beam. Snakes, if ignored, apply a reflex slow.
    *   **Game Modes:** Supports Solo, Race (against 5 bots with a guaranteed minimum rank), and a Multiplayer stub. Team modes (2v2v2, 3v3) with friend/random fill options are also implemented.
    *   **Progression & Rewards:** Daily login streaks provide escalating rewards. Daily missions with varied goals offer manual claimable rewards. A "Wheel of Relics" offers timed free spins or paid spins for various rewards.
    *   **Monetization Stub:** A 20-tier IAP-style storefront for "Starter Packs" provides coins and gems (local stub only, no actual payment processing).
    *   **Camera:** Toggle between First-Person View (FPV) and Third-Person View (TPV).
    *   **Developer Mode:** A local stub allowing for maxed currency, owned items, and boost stockpiles.
*   **Sovereign Racer (2D Canvas Racer):**
    *   **Physics:** Hill Climb-style vehicle physics with spring suspension and auto-righting.
    *   **Gameplay:** 3-lane switching, static storm wall as a threat.
    *   **Audio:** Web Audio API with 432Hz ambient, 21kHz ultrasonic oscillator, and a WAV track with BPM-synced landing sounds.
    *   **Monetization Stub:** Founder's Sovereign Pack modal (local stub for a $9.99 purchase).

**System Design Choices:**
*   **Persistence:** LocalStorage is extensively used for saving game state, preferences (difficulty, time mode, camera mode, tutorial seen, daily streak, mission progress, gear levels, referral codes, founder pack status), and cooldowns (Wheel of Relics).
*   **API & Database:** An Express 5 API server with PostgreSQL and Drizzle ORM handles backend operations. Zod is used for schema validation.
*   **Authentication:** Clerk is integrated for white-label Google authentication, supporting multi-host custom domains. Authentication is optional for game access, supporting future cloud save and leaderboard features.
*   **Build Process:** esbuild is used for CJS bundling.
*   **State Management:** Game state is managed via stores (e.g., `gameStore.ts`).

## External Dependencies

*   **Monorepo Tool:** pnpm workspaces
*   **API Framework:** Express 5
*   **Database:** PostgreSQL
*   **ORM:** Drizzle ORM
*   **Validation:** Zod (`zod/v4`), `drizzle-zod`
*   **API Codegen:** Orval (from OpenAPI spec)
*   **Build Tool:** esbuild (CJS bundle)
*   **Authentication:** Clerk
*   **Frontend Framework:** React Three Fiber (R3F) for 3D games
*   **Styling Framework:** Tailwind CSS (v4)
*   **Routing:** Wouter (for Relic Rush)
*   **Web Audio API:** Utilized in Sovereign Racer for sound effects and music.