---
name: "Garment IE Control Room"
description: "Industrial modern, data-focused light design system for garment industrial engineering time study, production monitoring, and approval workflows."
---

## Overview

**Garment IE Control Room** is an industrial-modern, precision-first web application built for garment industrial engineering (IE) teams, line supervisors, and production managers. The interface prioritizes legibility on factory-floor tablets and engineering desktops, combining crisp tabular data density with generous touch targets for live stopwatch and output measurement.

- **Brand Personality:** Analytical, authoritative, disciplined, and responsive.
- **Target Audience:** Industrial Engineers (IE), Production Supervisors, and Factory Operations Managers working in Bahasa Indonesia.
- **Design Style:** Corporate / Industrial Modern — clean light off-white canvas (`#F7F9FB`), crisp white data cards (`#FFFFFF`), deep navy/slate typography (`#0F172A` / `#475569`), cobalt blue primary actions (`#0037B0`), and strict semantic status signaling (teal for success/approved, orange for downtime/warnings, red exclusively for errors/rejections).
- **Anti-Patterns:** No 3D characters, starry backgrounds, decorative gradients, glassmorphism, or floating decorative cards.

## Colors

The palette is anchored in a high-contrast light off-white industrial canvas with deep navy-slate text and cobalt blue primary controls. Semantic colors are strictly reserved for operational states: teal/green for approved/on-target states, orange for machine downtime and revision warnings, and red solely for validation errors or destructive rejections.

```yaml
colors:
  success: "#0F766E"
  on-success: "#FFFFFF"
  success-container: "#CCFBF1"
  on-success-container: "#134E4A"
  warning: "#C2410C"
  on-warning: "#FFFFFF"
  warning-container: "#FFEDD5"
  on-warning-container: "#7C2D12"
  navy-surface: "#0F172A"
  on-navy-surface: "#F8FAFC"
  light:
    primary: "#0037B0"
    on-primary: "#FFFFFF"
    primary-container: "#1D4ED8"
    on-primary-container: "#FFFFFF"
    secondary: "#475569"
    on-secondary: "#FFFFFF"
    secondary-container: "#E2E8F0"
    on-secondary-container: "#1E293B"
    tertiary: "#004E47"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#0F766E"
    on-tertiary-container: "#FFFFFF"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F7F9FB"
    on-background: "#0F172A"
    surface: "#F7F9FB"
    surface-dim: "#D8DADC"
    surface-bright: "#FFFFFF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F1F5F9"
    surface-container: "#E2E8F0"
    surface-container-high: "#CBD5E1"
    surface-container-highest: "#94A3B8"
    on-surface: "#0F172A"
    surface-variant: "#E2E8F0"
    on-surface-variant: "#475569"
    outline: "#64748B"
    outline-variant: "#CBD5E1"
    inverse-surface: "#0F172A"
    inverse-on-surface: "#F8FAFC"
    inverse-primary: "#93C5FD"
  dark:
    primary: "#93C5FD"
    on-primary: "#002682"
    primary-container: "#1D4ED8"
    on-primary-container: "#DBEAFE"
    secondary: "#CBD5E1"
    on-secondary: "#1E293B"
    secondary-container: "#334155"
    on-secondary-container: "#E2E8F0"
    tertiary: "#5EEAD4"
    on-tertiary: "#003732"
    tertiary-container: "#0F766E"
    on-tertiary-container: "#CCFBF1"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#0F172A"
    on-background: "#F1F5F9"
    surface: "#0F172A"
    surface-dim: "#0B1120"
    surface-bright: "#1E293B"
    surface-container-lowest: "#0B1120"
    surface-container-low: "#1E293B"
    surface-container: "#334155"
    surface-container-high: "#475569"
    surface-container-highest: "#64748B"
    on-surface: "#F1F5F9"
    surface-variant: "#334155"
    on-surface-variant: "#CBD5E1"
    outline: "#94A3B8"
    outline-variant: "#334155"
    inverse-surface: "#F1F5F9"
    inverse-on-surface: "#0F172A"
    inverse-primary: "#1D4ED8"
```

## Typography

A three-role technical font system: **Wix Madefor Display** for crisp geometric headings and KPI numerals, **Instrument Sans** for dense tables, forms, and Bahasa Indonesia UI copy, and **Spline Sans Mono** for live stopwatch timers, SMV values, Study IDs, and tabular metrics. All numeric displays use `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Spline Sans Mono"
    fontSize: 56px
    fontWeight: 700
    lineHeight: 64px
    letterSpacing: -1px
  display-lg-mobile:
    fontFamily: "Spline Sans Mono"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.3px
  headline-md:
    fontFamily: "Wix Madefor Display"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.2px
  title-lg:
    fontFamily: "Wix Madefor Display"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
  body-lg:
    fontFamily: "Instrument Sans"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 18px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 14px
  mono-lg:
    fontFamily: "Spline Sans Mono"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 30px
  mono-md:
    fontFamily: "Spline Sans Mono"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
  mono-sm:
    fontFamily: "Spline Sans Mono"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
```

## Layout & Spacing

The application uses a persistent left sidebar (`256px` on desktop, collapsible drawer on tablet/mobile) paired with a sticky topbar (`64px`) and a fluid content grid (`max-width: 1440px`). On tablet (`md:` / `768px`) and mobile (`< 768px`), multi-column grids collapse cleanly, and live measurement controls expand to full-width ergonomic touch zones (`min-height: 56px` for primary measurement buttons).

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 32px
  page-margin: 24px
```

## Elevation & Depth

Hierarchy is established primarily through crisp `1px` structural borders (`outline-variant: #CBD5E1`) and tonal surface separation (`#F7F9FB` canvas vs. `#FFFFFF` cards and `#F1F5F9` table headers/sub-panels). Ambient shadows are minimal (`0 1px 2px rgba(15, 23, 42, 0.05)`), used only for elevated modals, dropdowns, and toast notifications.

## Shapes

Clean, utilitarian geometry with subtle rounding so cards, inputs, and tables feel engineered rather than decorative.

```yaml
rounded:
  sm: 4px
  DEFAULT: 6px
  md: 8px
  lg: 12px
  xl: 16px
  full: 9999px
```

## Motion & Micro-interaction

Fast, deterministic transitions that support rapid tablet tapping on the sewing floor without sluggishness.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Language:** All interface labels, navigation, table headers, badges, empty states, and actions are written in **Bahasa Indonesia** (e.g., *Dasbor Utama*, *Proyek Studi*, *Mulai Pengukuran*, *Persetujuan Supervisor*).
- **Tone:** Direct, operational, and unambiguous. Use standard garment IE terminology (*SMV*, *Cycle Time*, *Rating*, *Basic Time*, *Efisiensi*, *Downtime*, *Line*, *Style*).
- **Action Labels:** Verb-first phrases (*Buat Studi Baru*, *Impor Google Sheet*, *Simpan & Lanjutkan*, *Setujui Laporan*).
- **Numbers & Dates:** `tabular-nums` for all timers (`00:42.85`), SMV (`1.42 menit`), efficiency (`88.4%`), and Indonesian date format (`21 Des 2026`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
