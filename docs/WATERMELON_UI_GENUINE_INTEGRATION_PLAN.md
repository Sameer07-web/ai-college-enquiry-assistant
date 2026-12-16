# Watermelon UI Genuine Integration Plan

## 1. Clarification
`WatermelonPrimitives.tsx` currently contains custom React + Framer Motion components (`WatermelonSpotlightCard`, `WatermelonAnimatedTabs`) **inspired by** Watermelon UI, not official components installed from `https://ui.watermelon.sh/`.

## 2. Official Watermelon UI Integration Method
- **Registry:** `https://registry.watermelon.sh/r/<component>.json` (or `-base.json` for theme-token variants).
- **CLI:** `npx shadcn@latest init` (creates `components.json`) followed by `npx shadcn@latest add https://registry.watermelon.sh/r/<component>.json`, or direct copy-paste from `https://ui.watermelon.sh/components` and `https://ui.watermelon.sh/blocks`.
- **Compatibility:** React 19 + Tailwind CSS v4 compatible (MIT-licensed); animated variants use `motion/react` (or can be mapped to our existing `framer-motion ^15.0.2`).

## 3. Official Components Shortlist for Safe Integration
| Landing Area | Official Watermelon UI Component / Block | Official URL | Replaces / Integrates Into |
| :--- | :--- | :--- | :--- |
| **Tabs (AI Preview)** | *Continuous Tabs* / *Fluid Tabs* / *Discrete Tabs* | `https://ui.watermelon.sh/components` | Replaces `WatermelonAnimatedTabs` in `WatermelonPrimitives.tsx` |
| **Bento Grid** | *Bento Grid 01* | `https://ui.watermelon.sh/blocks` | Integrates into `HomePage.tsx` Features / Architecture section |
| **Cards** | *Expandable Profile Cards* / *Card Split Accordion* | `https://ui.watermelon.sh/components` | Replaces `WatermelonSpotlightCard` in `HomePage.tsx` |
| **Hero / CTA** | *Hero Sections* | `https://ui.watermelon.sh/blocks` | Selective layout adaptation in `HomePage.tsx` |
| **Buttons** | *Button & Button Groups* / *Schedule Buttons* | `https://ui.watermelon.sh/components` | Selective adaptation alongside `frontend/src/components/ui/Button.tsx` |

## 4. Files That Would Need Modification
- `frontend/components.json` (if using `shadcn` CLI)
- `frontend/src/components/ui/WatermelonPrimitives.tsx` (replace custom implementations with official Watermelon UI source)
- `frontend/src/app/pages/HomePage.tsx` (wire official component props)
