# UI Layout Audit

This document reviews the layout constraints and containment rules for the ASG Senate Legislative Portal to prevent overflows, overlaps, and horizontal clipping on various viewports.

## Layout Containers and Grid System
- **Desktop (1440px / 1280px)**: The application shell utilizes a two-column sidebar layout. The sidebar has a fixed width of `260px`, and the content area spans the remaining width with grid layouts.
- **Tablets (1024px / 768px)**: The workspace columns stack vertically (`grid-template-columns: 1fr`). Sidebars are hidden or toggled on mobile viewports (<860px) and top header user switcher is wrapping.
- **Mobile (390px)**: All grids compress to single column `1fr` representations. Table wrappers (`.table-wrap`) enable horizontal scroll bars specifically inside table boundaries while keeping the body scroll-free.

## Card Containment and Height Rules
- **No Overlapping**: Cards must not contain absolute positioning styles that trigger overlap on sibling panels. 
- **Sticky / Side Panels**: Any sticky components (e.g. detailed roster or agenda timelines) must utilize:
  ```css
  position: sticky;
  top: 88px;
  max-height: calc(100vh - 120px);
  overflow-y: auto;
  ```
- **Agenda Session Controls**: The Session Controls card inside the meeting agenda panel is designed as a compact panel:
  - Max height: `220px`.
  - Content: Teaser summary with direct link to `#/voting/control`.
  - Behavior: Keeps the main agenda container fully readable and clickable.

## Responsiveness Checklist
1. **Viewport 1440px - 1024px**: Main content sidebar is visible, double columns render side-by-side where appropriate, no layout wraps trigger overlapping.
2. **Viewport 1024px - 768px**: Columns stack vertically. Roster details, timeline aside, and bill metadata details reside directly in the standard page scroll layout.
3. **Viewport < 768px - 390px**: Sidebar menu collapses. Tables utilize `.table-wrap` horizontal scrolls. User switcher dropdown scales to fit viewport bounds.

## Avoidance Rules
- **No body overflow-x**: Do not define `overflow-x: hidden` or `overflow-x: scroll` on the document body or main HTML container.
- **Consistent status colors**: Rely exclusively on standard status chip utilities (e.g. `chip-success`, `chip-info`, `chip-warning`, `chip-danger`). No custom inline color overrides.
