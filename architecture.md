# ZamLoan Mobile Landing — Architecture & Design

## Product surface
A mobile-first responsive React experience that recreates the supplied ZamLoan landing screen and advances to phone-number entry on Next.

## Design
- **Design Movement:** Reference-matched mobile fintech landing page with restrained editorial spacing and soft commercial photography.
- **Core Principles:** Pixel-conscious mobile proportions, high-contrast coral CTA, quiet white canvas, and supportive green verification accents.
- **Color Philosophy:** Coral carries urgency and action, orange bridges the hero accent, green signals trust and completion, while warm charcoal keeps copy approachable.
- **Layout Paradigm:** Narrow single-column flow with a hero split into copy and image, a sweeping accent boundary, and a vertically paced benefit list.
- **Signature Elements:** Coral-to-orange curved divider, compact custom wordmark, and mint square checkmarks.
- **Interaction Philosophy:** The only primary action is obvious and immediate; the transition to phone entry is simple and preserves context.
- **Animation:** Subtle page fade/slide between views; no decorative motion that competes with the CTA.
- **Typography System:** Arial/Helvetica system sans stack, regular-weight body copy, oversized coral loan amounts, and restrained gray helper text.
- **Brand Essence:** An approachable payroll-loan entry point for mobile users; warm, direct, reassuring.
- **Brand Voice:** Direct and helpful. Examples: “Get a payroll loan for K5,000 to K100,000.” and “Enter your phone number to continue.”
- **Wordmark & Logo:** Lowercase italic wordmark with coral “zam” and green “loan”, plus a green rising stroke.
- **Signature Brand Color:** Coral `#ff6e68`.

## Implementation
- React/Vite frontend in `client/src`.
- `Home.tsx` owns the two-view interaction state to keep the flow lightweight and deterministic.
- Hero imagery is loaded from the generated transparent asset endpoint.
- `public/manus-routes.json` documents the stable root route.
