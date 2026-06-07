---
name: Vital Response System
colors:
  surface: '#fdf9f5'
  surface-dim: '#ddd9d6'
  surface-bright: '#fdf9f5'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f7f3ef'
  surface-container: '#f1ede9'
  surface-container-high: '#ebe7e4'
  surface-container-highest: '#e5e2de'
  on-surface: '#1c1c19'
  on-surface-variant: '#5b403d'
  inverse-surface: '#31302e'
  inverse-on-surface: '#f4f0ec'
  outline: '#8f706c'
  outline-variant: '#e4beba'
  surface-tint: '#b91d20'
  primary: '#a20513'
  on-primary: '#ffffff'
  primary-container: '#c62828'
  on-primary-container: '#ffe0dd'
  inverse-primary: '#ffb4ac'
  secondary: '#5d5c74'
  on-secondary: '#ffffff'
  secondary-container: '#e2e0fc'
  on-secondary-container: '#63627a'
  tertiary: '#a20034'
  on-tertiary: '#ffffff'
  tertiary-container: '#c81f49'
  on-tertiary-container: '#ffe0e2'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#ffdad6'
  primary-fixed-dim: '#ffb4ac'
  on-primary-fixed: '#410003'
  on-primary-fixed-variant: '#93000e'
  secondary-fixed: '#e2e0fc'
  secondary-fixed-dim: '#c6c4df'
  on-secondary-fixed: '#1a1a2e'
  on-secondary-fixed-variant: '#45455b'
  tertiary-fixed: '#ffdadc'
  tertiary-fixed-dim: '#ffb2b9'
  on-tertiary-fixed: '#40000f'
  on-tertiary-fixed-variant: '#91002e'
  background: '#fdf9f5'
  on-background: '#1c1c19'
  surface-variant: '#e5e2de'
  success: '#2E7D32'
  warning: '#F57C00'
  danger: '#D32F2F'
  text-heading: '#212121'
  text-body: '#616161'
  mono-infrastructure: '#424242'
typography:
  display-hero:
    fontFamily: Montserrat
    fontSize: 48px
    fontWeight: '800'
    lineHeight: 56px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Montserrat
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 40px
  headline-md:
    fontFamily: Montserrat
    fontSize: 24px
    fontWeight: '700'
    lineHeight: 32px
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-sm:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  data-metric:
    fontFamily: IBM Plex Mono
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 20px
    letterSpacing: 0.05em
  label-caps:
    fontFamily: IBM Plex Mono
    fontSize: 12px
    fontWeight: '700'
    lineHeight: 16px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 8px
  container-max: 1280px
  gutter: 24px
  margin-desktop: 48px
  margin-mobile: 16px
---

## Brand & Style

The design system is engineered for **Deep Humanitarian Urgency**. It balances the clinical precision of an AI-driven platform with the visceral, life-saving mission of blood donation. The target audience includes medical coordinators, emergency responders, and high-stakes volunteers who require immediate clarity and a sense of institutional trust.

The design style is **Corporate Modern with a High-Contrast edge**. It utilizes a structured, grid-heavy layout to imply reliability, while leveraging deep crimson accents to signal critical action. The aesthetic is clean and authoritative, avoiding decorative flourishes in favor of functional density and "data-as-service" clarity. It reflects the technical sophistication of AWS-backed infrastructure while maintaining the warmth of a humanitarian mission.

## Colors

This design system uses a palette rooted in "Life and Logic." 

- **Primary (Deep Crimson):** Reserved for high-priority actions, "Request Blood" CTAs, and emergency status indicators. It represents the literal life force of the mission.
- **Secondary (Dark Navy):** Used for navigation headers, primary structural buttons, and grounding elements to provide a professional, enterprise-grade feel.
- **Background (Warm Off-White):** A soft, humanitarian base that reduces eye strain during long coordination shifts and differentiates the interface from cold, sterile white.
- **Data & Text:** High-contrast charcoal for hierarchy and muted grays for metadata.

Infrastructure logos (AWS, Bedrock, DynamoDB) should be rendered in **monochrome secondary** (Dark Navy) at 60% opacity to acknowledge the tech stack without distracting from the humanitarian content.

## Typography

The typographic scale is designed for rapid information processing. 

- **Headlines:** Use **Montserrat** for all major headings. The heavy weight (700-800) communicates urgency and institutional strength.
- **Body:** **Inter** provides maximum legibility for long lists of donor records and coordination logs. 
- **Data:** All technical metrics, Donor IDs, and risk percentages must use **IBM Plex Mono**. This monospaced choice ensures that numerical data aligns vertically in tables, facilitating quick comparison of vital statistics.

For mobile, `display-hero` scales down to 32px to ensure critical alerts remain above the fold.

## Layout & Spacing

The layout follows a **Fixed Grid** model for desktop to maintain a contained, dashboard-like feel, and a **Fluid Grid** for mobile to maximize screen real estate during field use.

- **Grid:** A 12-column system is used for desktop. Components like donor cards typically span 4 columns (3 per row), while the "Urgent Requests" feed spans 8 columns.
- **Rhythm:** An 8px base unit (1rem = 16px) governs all padding and margins. 
- **Breakpoints:**
  - **Mobile (<600px):** Single column, 16px side margins.
  - **Tablet (600px - 1024px):** 6-column grid, 24px margins.
  - **Desktop (>1024px):** 12-column grid, max-width 1280px.

## Elevation & Depth

Hierarchy is established through **Tonal Layers** supplemented by **Soft Ambient Shadows**. 

- **Surface Level (0dp):** The Warm Off-White background (#FFFBF7).
- **Card Level (1dp):** White (#FFFFFF) cards with a subtle 1px border (#E0E0E0) and a soft, diffused shadow (0px 4px 12px rgba(26, 26, 46, 0.05)).
- **Overlay Level (2dp):** Modals and dropdowns use a slightly deeper shadow (0px 8px 24px rgba(26, 26, 46, 0.12)) to pull attention forward during critical data entry.

Avoid heavy black shadows; instead, use a tint of the Secondary Navy (#1A1A2E) in the shadow color to maintain a cohesive, sophisticated look.

## Shapes

The design system utilizes **Rounded** geometry (8px / 0.5rem) to soften the intense subject matter, making the platform feel approachable and modern rather than clinical or harsh. 

- **Buttons & Inputs:** Consistent 8px radius.
- **Cards:** 16px radius for large container surfaces.
- **Status Pills:** Fully rounded (pill-shaped) to distinguish them from interactive buttons.

## Components

- **Buttons:** 
  - *Primary:* Navy (#1A1A2E) background, white text. Bold and grounding.
  - *Urgent/CTA:* Deep Crimson (#C62828) background. Used sparingly for "Broadcast Alert" or "Confirm Donation."
- **Status Pills:** Used for "Donor Risk" and "Blood Type." High-saturation backgrounds (Success Green, Warning Amber, Danger Crimson) with white text.
- **Progress Bars:** Thin, 4px height bars indicating "Stock Levels" or "Request Fulfillment." Use a grey track with a Primary Crimson fill.
- **Input Fields:** Outlined style with 1px border. Label sits on the border or just above it. Use IBM Plex Mono for fields requiring numeric entry (e.g., Units, ID).
- **Cards:** White background, 16px rounded corners, soft shadow. Should include a header section for Donor Name and a secondary section for "Risk Metrics" using the monospaced font.
- **Icons:** Use **Material-style outlined icons**. Icons should be 24px, rendered in Secondary Navy for navigation and Primary Crimson for health-related alerts.
- **Logos:** AWS, Bedrock, and DynamoDB logos appear in the footer or "Powered By" section in monochrome Navy at reduced opacity.