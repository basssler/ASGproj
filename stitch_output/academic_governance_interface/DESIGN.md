---
name: Academic Governance Interface
colors:
  surface: '#f9f9f9'
  surface-dim: '#dadada'
  surface-bright: '#f9f9f9'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f3f3f3'
  surface-container: '#eeeeee'
  surface-container-high: '#e8e8e8'
  surface-container-highest: '#e2e2e2'
  on-surface: '#1a1c1c'
  on-surface-variant: '#584142'
  inverse-surface: '#2f3131'
  inverse-on-surface: '#f1f1f1'
  outline: '#8b7071'
  outline-variant: '#dfbfbf'
  surface-tint: '#ad2e40'
  primary: '#7c0320'
  on-primary: '#ffffff'
  primary-container: '#9d2235'
  on-primary-container: '#ffb3b5'
  inverse-primary: '#ffb3b5'
  secondary: '#5f5e5e'
  on-secondary: '#ffffff'
  secondary-container: '#e4e2e1'
  on-secondary-container: '#656464'
  tertiary: '#003d6f'
  on-tertiary: '#ffffff'
  tertiary-container: '#155491'
  on-tertiary-container: '#a3c9ff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#ffdada'
  primary-fixed-dim: '#ffb3b5'
  on-primary-fixed: '#40000c'
  on-primary-fixed-variant: '#8c142a'
  secondary-fixed: '#e4e2e1'
  secondary-fixed-dim: '#c8c6c6'
  on-secondary-fixed: '#1b1c1c'
  on-secondary-fixed-variant: '#474747'
  tertiary-fixed: '#d3e4ff'
  tertiary-fixed-dim: '#a3c9ff'
  on-tertiary-fixed: '#001c38'
  on-tertiary-fixed-variant: '#004882'
  background: '#f9f9f9'
  on-background: '#1a1c1c'
  surface-variant: '#e2e2e2'
typography:
  display-lg:
    fontFamily: Public Sans
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 56px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Public Sans
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Public Sans
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  headline-sm:
    fontFamily: Public Sans
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  title-lg:
    fontFamily: Public Sans
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 24px
  body-lg:
    fontFamily: Public Sans
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Public Sans
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: Public Sans
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.05em
  headline-lg-mobile:
    fontFamily: Public Sans
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 36px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  base: 8px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  container-max: 1280px
  gutter: 24px
---

## Brand & Style

The design system is engineered for institutional authority, transparency, and high-utility legislative workflows. It targets student senators, university administrators, and the public, requiring an emotional response rooted in trust, permanence, and civic duty.

The style is **Corporate / Modern**, prioritizing information density without sacrificing clarity. It avoids ephemeral trends in favor of a disciplined, academic aesthetic. The interface utilizes a structured hierarchy, ample white space, and a refined color palette to facilitate the reading of complex legal and procedural documents.

**Key Principles:**
- **Clarity over Expression:** Every UI element serves a functional purpose in the legislative process.
- **Institutional Weight:** Use of deep tones and stable layouts to reflect the importance of student government.
- **Accessibility:** High contrast ratios and clear focus states are mandatory for inclusive governance.

## Colors

The palette is anchored by a deep maroon, evoking traditional academic heritage. This is balanced by a grayscale spectrum that provides a neutral canvas for legislative content.

- **Primary (Maroon):** Used for key branding elements, primary actions, and active navigation states.
- **Secondary (Charcoal):** Reserved for primary text and iconography to ensure maximum legibility.
- **Neutral (Grays):** Light gray (#F2F2F2) is used for page backgrounds to reduce eye strain, while white is used for content containers (cards) to create a clear "layer" of information.
- **Semantic Accents:** Status colors are muted to maintain an institutional feel. They should be used primarily in "Status Chips" or indicator icons to signal the progress of bills and resolutions.

## Typography

The design system utilizes **Public Sans**, an open-source typeface designed for government and institutional use. It provides a neutral, highly readable foundation that scales effectively from small legal footnotes to large bill titles.

- **Headlines:** Use Semi-Bold (600) or Bold (700) weights to establish clear content hierarchy.
- **Body Text:** Standardized at 16px for primary reading experiences to ensure accessibility for all age groups.
- **Labels:** Small, uppercase labels with increased letter spacing are used for metadata, such as bill numbers or committee names, to distinguish them from prose.
- **Line Height:** Generous line heights are maintained to facilitate the scanning of long-form legislative text.

## Layout & Spacing

The layout follows a **Fixed Grid** model on desktop to provide a sense of structure and stability. 

- **Grid System:** A 12-column grid with 24px gutters. Elements should align strictly to this grid to maintain a professional, organized appearance.
- **Spacing Rhythm:** An 8px base unit (linear scale) governs all padding and margins. 
- **Responsive Behavior:** 
    - **Desktop (1024px+):** Fixed central container (1280px max) with wide margins.
    - **Tablet (768px - 1023px):** Fluid margins (24px) with content scaling.
    - **Mobile (<768px):** Single column layout with 16px side margins. Large headlines scale down to `-mobile` variants.
- **Vertical Rhythm:** Use 32px (xl) spacing between major sections and 16px (md) between related elements within a card.

## Elevation & Depth

This design system employs a **Tonal Layering** and **Low-Contrast Outline** strategy to define hierarchy. 

- **Surface Strategy:** The primary background is the neutral Light Gray (#F2F2F2). All primary content is housed in White (#FFFFFF) cards.
- **Outlines:** Containers use a subtle 1px border (#E0E0E0) to define edges clearly without creating visual noise.
- **Shadows:** Use a single, professional shadow level for elevated elements like dropdowns or active cards: `0px 4px 12px rgba(0, 0, 0, 0.05)`. This creates a soft lift that suggests interactivity without the "floating" appearance of consumer-grade apps.
- **Dividers:** Horizontal rules should be 1px thick, using the neutral color at 50% opacity, primarily used within cards to separate metadata from the body.

## Shapes

The shape language is **Rounded (Level 2)**, striking a balance between modern user expectations and institutional tradition.

- **Standard Components:** Buttons, input fields, and small chips use a 0.5rem (8px) radius.
- **Large Components:** Cards and main content containers use a 1rem (16px) radius to soften the large surface areas.
- **Interactive States:** Focus rings should follow the border radius of the element, with a 2px offset for clarity.

## Components

### Buttons
- **Primary:** Solid Deep Maroon (#9D2235) with white text. 8px radius.
- **Secondary:** Outline Charcoal (#333333) with a 1px border.
- **Ghost:** No border, primary color text. Used for less prominent actions like "Cancel" or "View More."

### Status Chips
- **Structure:** 12px Label (Bold/Caps), 4px vertical padding, 12px horizontal padding.
- **Styling:** Use a light tint of the status color as the background (10% opacity) and the full hex for the text to ensure accessibility.

### Input Fields
- **Default:** White background, 1px Gray border, 8px radius. 
- **Active:** 1px Primary Maroon border with a subtle 2px soft glow.
- **Labels:** Must always be visible above the input field in `label-md` style.

### Cards
- **Legislative Card:** White background, 1px border, 16px padding. Includes a header section with a Status Chip and a footer section with "Date Updated" and "Sponsor" metadata separated by a thin divider.

### Professional Outline Icons
- Use a consistent 2px stroke weight for all icons. Icons should be charcoal or maroon, never multicolored, to maintain a unified institutional look.

### Navigation
- **Sidebar:** Clean, vertical navigation with charcoal text. The active state is indicated by a maroon vertical bar on the left and a subtle shift to bold text.