---
name: "SAM Company Property CRM"
description: "Quiet-authority enterprise CRM for property leasing, contracts, and approvals."
colors:
  ink-navy: "#22283A"
  ink-navy-deep: "#1F2434"
  paper-warm: "#F7F6F2"
  surface-warm: "#F1F0EA"
  surface-muted: "#EEEDE6"
  text-strong: "#2C3140"
  text-body: "#3A4052"
  text-muted: "#6B7081"
  border-ash: "#D9D9D4"
  divider-ash: "#E6E5DF"
  gold-signet: "#F2C200"
  advisory-blue: "#2E4A7D"
typography:
  display:
    fontFamily: "IBM Plex Sans, Inter, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "32px"
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: "-0.015em"
  headline:
    fontFamily: "IBM Plex Sans, Inter, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "28px"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  title:
    fontFamily: "IBM Plex Sans, Inter, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "18px"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "normal"
  body:
    fontFamily: "IBM Plex Sans, Inter, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "13px"
    fontWeight: 450
    lineHeight: 1.55
    letterSpacing: "normal"
  label:
    fontFamily: "IBM Plex Sans, Inter, system-ui, -apple-system, Segoe UI, sans-serif"
    fontSize: "12px"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "0.02em"
rounded:
  sm: "10px"
  md: "12px"
  pill: "999px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.ink-navy}"
    textColor: "{colors.paper-warm}"
    rounded: "{rounded.sm}"
    padding: "10px 14px"
  button-secondary:
    backgroundColor: "{colors.surface-muted}"
    textColor: "{colors.text-strong}"
    rounded: "{rounded.sm}"
    padding: "10px 14px"
  card-default:
    backgroundColor: "{colors.surface-warm}"
    textColor: "{colors.text-strong}"
    rounded: "{rounded.md}"
    padding: "16px"
  badge-default:
    backgroundColor: "{colors.surface-muted}"
    textColor: "{colors.text-muted}"
    rounded: "{rounded.pill}"
    padding: "6px 10px"
---

# Design System: SAM Company Property CRM

## 1. Overview

**Creative North Star: "Quiet authority for complex operations"**

SAM Company Property CRM should feel like an established real-estate advisory organization translated into software. The interface communicates trust through restraint: warm paper-like surfaces, architectural navigation, typographic hierarchy, and careful use of one signature accent.

This is a product UI. Familiar patterns are features, and consistency is an affordance. Dense operations must remain readable and calm.

**Key Characteristics:**

- Executive credible, not trendy.
- Editorial spacing and rhythm, without wasting space.
- Borders and tonal layering over heavy shadows.
- Status and risk communicated redundantly (label plus shape plus icon), not by color alone.

### Brand-to-Product Translation

What to borrow from premium corporate web references:

- Editorial rhythm and calm pacing.
- High-trust restraint and disciplined hierarchy.
- Premium contrast: dark anchors plus clean warm surfaces plus one signature accent.

What not to bring into operational UI:

- Marketing hero patterns inside dashboards, tables, and forms.
- Oversized display typography that reduces scan speed.
- Decorative CTA blocks and long-form brochure sections.

**The Translation Rule.** Corporate credibility in SaaS comes from shell quality, hierarchy, and interaction consistency, not from marketing composition.

### Current Dashboard Diagnosis (from the provided screenshot)

What works structurally:

- Sidebar module navigation is clear.
- Dashboard header plus utility actions exist.
- KPI grid plus an occupancy decision panel is a strong foundation.
- Secondary panels for dues and approvals match real workflows.

What reads generic today:

- White-on-white surfaces with default shadows.
- All KPI cards have equal weight.
- Sidebar lacks a branded architectural presence.

Before vs after:

- Before: clean but template-like, shadow-based separation, weak hierarchy.
- After: warm canvas, navy architecture, gold signet accent, typography-led hierarchy, refined status language.

## 2. Colors

Palette character: warm paper neutrals with deep ink architecture and a rare gold signet.

### Primary

- **Ink Navy** (`{colors.ink-navy}`): navigation anchors, key headings, primary actions.
- **Gold Signet** (`{colors.gold-signet}`): rare emphasis, focus ring, selected states, and select financial cues.

### Secondary

- **Advisory Blue** (`{colors.advisory-blue}`): contracted status, links, and analytical emphasis that must not compete with gold.

### Neutral

- **Warm Paper** (`{colors.paper-warm}`): page background.
- **Warm Surface** (`{colors.surface-warm}`): primary panels, KPI tiles, table containers.
- **Muted Surface** (`{colors.surface-muted}`): hover surfaces, subtle headers, toolbars.
- **Border Ash** (`{colors.border-ash}`) and **Divider Ash** (`{colors.divider-ash}`): structure and separation.
- **Text**: strong (`{colors.text-strong}`), body (`{colors.text-body}`), muted (`{colors.text-muted}`).

### Semantic Status Colors (enterprise-safe)

Statuses must never rely on color alone. Every status uses a badge with a dot or icon plus text.

Recommended status set (dot, soft fill, border, text):

- Available: dot `#1F8A5B`, soft `#EAF6F0`, border `#BFE3D0`, text `#145A3C`.
- Negotiation: dot `#B8860B`, soft `#FBF5E3`, border `#EAD8A1`, text `#6B5208`.
- Hold: dot `#C27C2C`, soft `#FBF1E6`, border `#EBC9A5`, text `#6B3F12`.
- Contracted: dot `{colors.advisory-blue}`, soft `#EAF0FA`, border `#C6D6F2`, text `#1F3357`.
- Unrentable: dot `#6B7280`, soft `#F1F2F4`, border `#D5D8DE`, text `#3D4452`.
- Pending Approval: dot `#6B4FB3`, soft `#F1EDFB`, border `#D7CDF3`, text `#3F2B7A`.
- Active Lead: dot `#0F766E`, soft `#E6F6F4`, border `#BDE6E1`, text `#0B4B46`.

Financial emphasis:

- Use ink navy typography plus a small gold dot or 1px internal rule.
- Never use gold as body text on light surfaces.

**The Signet Rule.** Gold is a seal. Use it sparingly so it retains authority.

## 3. Typography

**Body Font:** IBM Plex Sans (fallback: Inter, system-ui).

Optional brand serif (use only in brand moments, not operational UI): Source Serif 4 (fallback: Georgia).

Character: corporate, legible, and calm. Typography is the primary hierarchy tool, not decoration.

### Hierarchy

- Display (650, 32px, 1.2): dashboard page title.
- Headline (600, 28px, 1.25): page titles on dense module pages.
- Title (600, 18px, 1.35): section headers and panel titles.
- Body (450, 13px, 1.55): supporting copy and table body.
- Label (600, 12px, 0.02em): table headers, form labels, badges.

Usage rules:

- Use tabular numerals for KPIs, currency, and counts.
- Avoid ultra-light weights in product UI.
- Keep prose to 65 to 75 characters per line. Tables may exceed this.

**The No-Serif-in-Data Rule.** Serif is never used in tables, form labels, navigation, KPI labels, badges, or modal body copy.

## 4. Elevation

This system is flat by default. Depth is conveyed through tonal layering and 1px borders. Shadows are reserved for overlays and optional hover lift on clickable tiles.

Shadow vocabulary:

- Overlay: `0 12px 32px rgba(34,40,58,0.12)` plus 1px border.
- Hover lift (clickable only): `0 6px 18px rgba(34,40,58,0.08)`.

**The Flat-by-Default Rule.** If a surface is not interactive or not layered above others, it does not get a shadow.

## 5. Components

### Global layout and density rules

- Sidebar: 272px desktop, collapsible to 72px icon rail.
- Page padding: 24px desktop, 16px tablet, 12px mobile.
- Content max width: 1280px.
- KPI grid: 12-column grid. Standard KPIs span 3 columns. Primary KPI (contract value) can span 6.
- Default panel padding: 16px. Major panels: 24px.

### Sidebar

Visual direction: deep navy architecture with warm text.

- Brand area: typographic lockup, "SAM" plus "Property CRM" plus a quiet descriptor.
- Nav items: 40px height, 10px radius pill inside the rail.
- Active state: warm text plus small gold dot or internal underline.

### Page header

Structure: title block left, actions right.

- Include environment badge and refresh action in the same system.
- Add last updated microcopy for executive credibility.

### Buttons

- Primary: ink navy fill, warm text.
- Secondary: muted surface with border.
- Focus: gold ring with offset.

### Inputs, search, filters

- Warm surface, 1px border.
- Search has left icon, clear button on content.
- Filters are a single bar panel, not many stacked cards.

### KPI cards

- Default KPI: warm surface with border, minimal icon container.
- Primary KPI (Total Contract Value): larger span and stronger typography.

### Occupancy panel

- Decision panel: title, meta line (contracted units), then progress bar.
- Progress fill uses advisory blue (contracted). Track is muted warm surface.
- Status tiles use soft status fill plus dot plus label, left aligned.

### Tables

- Table-first approach across modules.
- Header row uses warm muted surface.
- Row hover uses subtle warm tint.
- Status values are badges, not colored text.

### Empty states

- Left-aligned, operational tone.
- Small mono icon in muted circle, title, one next action.

### Dashboard-specific redesign guidance

Concrete changes based on the current screenshot:

- Replace white cards plus shadow with warm surfaces plus borders.
- Promote Total Contract Value into a primary KPI tile.
- Rebuild occupancy tiles as status badges-in-panels rather than centered mini cards.
- Treat Sprint badge as an environment badge in the action area.

### App-wide scaling rules

Patterns by module:

- Properties, Units, Leads, Reservations, Clients, Contracts: header, filter bar, table panel.
- Floor Plans: split view (plan left, unit list right), controls in one utility bar.
- Approvals: two-pane queue plus detail panel, explicit stage badge.

### Motion and interaction

Motion is quiet, fast, and professional.

- 120 to 160ms hover transitions, background tint only.
- 150ms sidebar active transitions.
- 250ms progress fill transitions.
- Respect reduced motion.

### Implementation checklist and order

Prioritized phases:

1. Tokens and global shell.
2. Sidebar and page header.
3. Dashboard KPI and occupancy.
4. Shared components (badges, tables, dialogs).
5. Apply to all modules.
6. Responsive and accessibility validation.

Practical upgrade order:

1. CSS variables and Tailwind mappings.
2. Focus ring and button variants.
3. Status badge component.
4. Sidebar shell and nav item states.
5. PageHeader component.
6. KPI card component.
7. Panel and EmptyState primitives.
8. Table base styles.

Technical brief (Next.js, React, Tailwind):

- Preserve existing routes, data fetching, and business logic.
- Refactor appearance by swapping wrappers and classnames, not behavior.
- Standardize tokens in `globals.css` and map them into Tailwind utilities.
- Build primitives (Panel, PageHeader, StatusBadge, KpiCard, DataTable) and compose screens.

## 6. Do's and Don'ts

### Do:

- Do use warm paper backgrounds and ink navigation to project executive credibility.
- Do communicate status with text plus dot or icon, not with color alone.
- Do keep gold rare and intentional.
- Do prefer tables and structured panels over endless card grids.
- Do keep interactions predictable and consistent across modules.

### Don't:

- Don't ship a generic white admin template feel.
- Don't use flashy gradients, neon accent colors, or gimmicky UI trends.
- Don't use border-left or border-right color stripes greater than 1px as an accent.
- Don't use glassmorphism or excessive shadows.
- Don't use display fonts or serif typography inside operational UI elements.
- Don't use gold text on light surfaces.
- Don't reuse, recreate, adapt, or reference Savills logo or brand assets.
