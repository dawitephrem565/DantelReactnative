---
name: Indigo Emerald Modernist
colors:
  surface: '#f9f9ff'
  surface-dim: '#d3daea'
  surface-bright: '#f9f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f0f3ff'
  surface-container: '#e7eefe'
  surface-container-high: '#e2e8f8'
  surface-container-highest: '#dce2f3'
  on-surface: '#151c27'
  on-surface-variant: '#464555'
  inverse-surface: '#2a313d'
  inverse-on-surface: '#ebf1ff'
  outline: '#777587'
  outline-variant: '#c7c4d8'
  surface-tint: '#4d44e3'
  primary: '#3525cd'
  on-primary: '#ffffff'
  primary-container: '#4f46e5'
  on-primary-container: '#dad7ff'
  inverse-primary: '#c3c0ff'
  secondary: '#006c4a'
  on-secondary: '#ffffff'
  secondary-container: '#82f5c1'
  on-secondary-container: '#00714e'
  tertiary: '#3130c0'
  on-tertiary: '#ffffff'
  tertiary-container: '#4b4dd8'
  on-tertiary-container: '#d9d8ff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#e2dfff'
  primary-fixed-dim: '#c3c0ff'
  on-primary-fixed: '#0f0069'
  on-primary-fixed-variant: '#3323cc'
  secondary-fixed: '#85f8c4'
  secondary-fixed-dim: '#68dba9'
  on-secondary-fixed: '#002114'
  on-secondary-fixed-variant: '#005137'
  tertiary-fixed: '#e1e0ff'
  tertiary-fixed-dim: '#c0c1ff'
  on-tertiary-fixed: '#07006c'
  on-tertiary-fixed-variant: '#2f2ebe'
  background: '#f9f9ff'
  on-background: '#151c27'
  surface-variant: '#dce2f3'
typography:
  display-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 56px
    fontWeight: '700'
    lineHeight: 64px
    letterSpacing: -0.02em
  display-lg-mobile:
    fontFamily: Plus Jakarta Sans
    fontSize: 40px
    fontWeight: '700'
    lineHeight: 48px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  title-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 20px
    fontWeight: '500'
    lineHeight: 28px
  title-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '500'
    lineHeight: 24px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-lg:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
  label-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  unit: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  2xl: 48px
  3xl: 64px
  gutter: 24px
  margin-mobile: 16px
  margin-desktop: 32px
---

## Brand & Style

This design system is built on a foundation of **Corporate Modernism**, blending high-utility systematic thinking with a soft, approachable energy. It targets professional SaaS environments, fintech, and productivity platforms where clarity, reliability, and modern efficiency are paramount.

The brand personality is **confident, precise, and fluid**. By utilizing a refined "Indigo" primary and an "Emerald" secondary for transactional success states, the UI communicates a sense of momentum and growth. The aesthetic leans into a "clean-tech" look—utilizing heavy whitespace, purposeful tonal elevation, and highly legible typography to evoke a feeling of organized calm and professional trust.

## Colors

The system adheres to the **60-30-10 rule** to ensure visual balance and focus:
- **60% Neutrals:** Background and Surface colors provide the structural canvas.
- **30% Secondary/Variant:** Surface variants and muted text colors create hierarchy.
- **10% Primary/Accent:** The Indigo and Emerald colors are reserved for call-to-actions, active states, and key brand moments.

In **Light Mode**, the interface is airy and crisp, using subtle greys to define boundaries. In **Dark Mode**, the palette shifts to a deep navy-charcoal, utilizing lighter surface tones to represent increased physical elevation. The Emerald secondary is reserved strictly for transactional elements, success states, and positive financial indicators.

## Typography

This system employs a dual-font strategy to balance personality with utility. 

**Plus Jakarta Sans** is used for all display and heading levels. Its geometric but soft curves provide an optimistic and modern brand voice. Use **Bold** for large display text to create impact, **SemiBold** for standard headlines to ensure clear section breaks, and **Medium** for titles to maintain a sophisticated weight.

**Inter** is the workhorse for the interface. Chosen for its exceptional legibility and neutral tone, it is used for all body copy and UI labels. Use **Regular** for standard reading and **Medium** for labels, buttons, and navigation items to provide a clear interactive affordance.

## Layout & Spacing

The design system follows a **12-column fluid grid** for desktop and a **4-column fluid grid** for mobile. It uses an **8px-based spacing scale** (with a 4px increment for micro-adjustments) to ensure a consistent rhythmic flow.

- **Desktop (1440px+):** 12 columns, 24px gutters, 32px side margins.
- **Tablet (768px - 1439px):** 8 columns, 24px gutters, 24px side margins.
- **Mobile (Up to 767px):** 4 columns, 16px gutters, 16px side margins.

Content should be organized within consistent vertical rhythm containers. Use `spacing.lg` (24px) for most component-to-component gaps and `spacing.md` (16px) for internal padding within cards and containers.

## Elevation & Depth

This design system uses **Tonal Elevation** inspired by Material 3 principles. Depth is communicated primarily through surface color shifts rather than heavy shadows.

- **Level 0 (Background):** The lowest layer.
- **Level 1 (Surface):** The primary container layer.
- **Level 2 (Surface + 1):** Higher elevation (e.g., cards on a background).
- **Level 3 (Surface + 2):** Highest interactive elevation (e.g., modals, floating action buttons).

In **Dark Mode**, as an element's elevation increases, its surface color becomes lighter (moving from `#1F2937` toward `#374151`). This mimics physical light hitting an object closer to the viewer. Shadows, when used, should be ultra-soft, low-opacity (10-15%), and inherit a slight tint of the Primary Indigo to maintain color harmony.

## Shapes

The shape language is defined by **Medium Roundedness (0.5rem / 8px)**, aligning with a professional yet modern software aesthetic.

- **Standard Components:** 8px (Buttons, Input Fields, Checkboxes).
- **Large Containers:** 16px (Cards, Modals, Sections).
- **Extra Large:** 24px (Hero sections, bottom sheets).
- **Full Rounded:** Used specifically for Chips, Tags, and Pill-shaped buttons to differentiate them from primary action containers.

## Components

- **Buttons:** Primary buttons use the Indigo hex with white text. Transactional/Success buttons use Emerald. Use a fixed height of 40px for medium and 48px for large. 8px corner radius.
- **Input Fields:** Use Surface Variant for the background with a 1px border. On focus, the border transitions to the Primary Indigo with a 2px stroke.
- **Cards:** Defined by a 1px border in Light Mode and Tonal Elevation in Dark Mode. Use a 16px corner radius for container-level cards.
- **Chips/Tags:** Always pill-shaped. Use subtle background tints (e.g., 10% opacity of the primary or secondary color) to signify category or status.
- **Lists:** Use `On Surface Variant` for secondary metadata and `On Surface` for primary list titles. Maintain a minimum touch target height of 48px for list items.
- **Navigation:** Top navigation should use a semi-transparent Surface background with a backdrop blur (Glassmorphism) to maintain context while scrolling.