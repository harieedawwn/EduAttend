# Handoff (for a fresh manager chat)

## Context
User (Vietnamese, prefers short Vietnamese replies, tables for comparisons, act don't ask) wants EduAttend 1.0.0 built by Claude Code cloud sessions from phase files. Manager (this chat, the-manager skill) planned it on 2026-12-03 from a Gemini conversation + PDF; fact-check results in docs/spec/notes.md.

## Likes / dislikes
- Likes: Apple-clean, calm UI; one recognisable concept; wood sounds; smart silent updates; detailed easy setup guides.
- Dislikes: any icon redesign by the AI (rejected 3 rounds incl. 3D); stitched/masked animations; AI-slop copy, hint text, gradients/glow; **sounds that resemble a wooden drum/woodblock (mõ, trống dân tộc)** — rejected the first synth set. Wants "thẻ giấy đặt lên bàn gỗ trầm" (paper card on a deep wooden desk), now real Kenney CC0 Foley in public/sfx with A/B/C variants per sound.

## State
- Repo has docs, specs, phases P01–P09 (all TODO), tokens, vi.ts, types, D1 schema, splash, sound player, icons, preview.
- Preview artifact: https://claude.ai/artifact/8DYsMwEPaCYZueNRwcDGx7 (icons, splash, sound audition, mini check-in).
- APPROVED: icon = the user's own design (blue tick + red drop), one fitted pen stroke in assets/icon/eduattend; splash animation src/features/splash/markAnim.ts (0.95 s, decisive, red born inside the blue drop). Preview: https://claude.ai/artifact/FBrQjZZXsxUBiDLc6ckZ4G. Don't touch either without the user asking.; sounds all `-a` until the user picks (record picks in docs/DESIGN.md §Sound and `pick` defaults in src/sound/sound.ts).

## Decisions (see notes.md table): no vaul/exceljs/Konsta/KV; per-mark rows + LWW + server seq; P-256 keys in IndexedDB; printed QR cards; web build on Pages; Capgo manual OTA; electron-updater.

## Waiting on the user
Cloudflare secrets, Android keystore secrets (docs/SETUP.md), sound picks.

## Next
Run the executor prompt (in the manager's reply) in Claude Code: P01 ∥ P02, then P03 ∥ P04, P05, P06, P07 ∥ P08, P09.
