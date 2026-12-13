# Ounira — Design System

## 1. Brand foundations

**Name:** Ounira  
**Tagline:** Closer to what matters.

Ounira should feel human, reassuring, premium and quietly capable. It helps people care for one another and coordinate real responsibilities.

Brand attributes:
- Warm, not sentimental.
- Premium, not luxurious or exclusive.
- Minimal, not empty.
- Trustworthy, not clinical.
- Modern, not trendy.

## 2. Official logo

The supplied family symbol is the official Ounira logo asset.

Rules:
- Do not redraw, reinterpret, stretch, crop, rotate or distort it.
- Preserve the original silhouette, proportions and negative spaces.
- Primary variant: forest-green symbol on white/off-white.
- Reverse variant: white symbol on forest green.
- Monochrome variant: charcoal when necessary.
- Symbol-only for app icon and compact placements.
- A wordmark may pair the symbol with OUNIRA in a refined typeface; do not modify the symbol itself.
- Maintain clear space around the logo.
- Do not add gradients, shadows, outlines or decorative effects to the supplied mark.

Store source assets in a dedicated brand/assets directory and reference them through reusable components. Prefer vector/SVG assets for production where a faithful vector is available. Do not fabricate a vector by approximating the logo.

## 3. Color system

Use semantic tokens rather than raw color values throughout the app.

Suggested starting palette (validate against the actual supplied logo asset):
- Forest green: `#145B35`
- Deep forest: `#104A2D`
- Soft sage: `#E5EEE7`
- Warm off-white: `#F8F8F4`
- White: `#FFFFFF`
- Charcoal: `#202622`
- Secondary text: `#5E6961` (darkened from the first suggestion, `#68736B`, which fell below 4.5:1 on the muted and sage surfaces)
- Border: `#E4E8E3`
- Muted surface: `#F0F3EF`

Status colors must be semantic and accessible:
- Success: green.
- Warning: amber.
- Error: restrained red.
- Informational: blue/teal.

Do not use the brand green for every element. Use it for primary actions, selected states and important brand moments. Check text contrast in all themes and states.

The tokens live in `src/theme/colors.ts`. `src/theme/colors.test.ts` fails if an approved text or control pairing drops below WCAG AA, so add new pairings there. Only a light theme exists for now.

## 4. Typography

Use a highly legible modern sans-serif such as Inter, Geist or Manrope, subject to platform and licensing compatibility.

The app currently uses Manrope (SIL Open Font License) in three weights: regular, medium and semibold. The choice is isolated in `src/theme/typography.ts` and the root layout.

Hierarchy:
- Display/page title: confident, clear, not oversized.
- Section title: medium or semibold.
- Body: comfortable line height.
- Metadata: smaller but readable; never too faint.
- Numeric/date information: use tabular figures where helpful.

Avoid excessive font weights and all-caps labels.

## 5. Layout and spacing

- Use a consistent spacing scale.
- Prefer generous whitespace and clear grouping.
- Align content to predictable grids.
- Keep touch targets comfortable.
- Avoid cards nested inside cards.
- Use borders and subtle surface differences before adding shadows.
- Do not make every container heavily rounded.
- Ensure layouts adapt to small mobile screens and larger text settings.

## 6. Shape, elevation and motion

- Use modest corner radii with a consistent scale.
- Use shadows sparingly and only to communicate elevation.
- Motion should clarify state changes, navigation and feedback.
- Avoid decorative animation loops.
- Respect reduced-motion preferences.

## 7. Component principles

Create reusable components for:
- Buttons: primary, secondary, tertiary, destructive.
- Inputs, selectors and date/time controls.
- Avatars and member lists.
- Family selector.
- Event rows/cards.
- Task rows/cards.
- Attendance controls.
- Status indicators.
- Sheets and dialogs.
- Toasts and inline feedback.
- Empty, loading and error states.

Components must support disabled, loading, pressed, focused and error states where relevant.

## 8. Navigation

Primary destinations:
- Home
- Calendar
- Tasks
- Family
- Map

Use a mobile navigation pattern optimized for one-handed use. Keep the active family context visible and easy to change. Avoid placing destructive actions in primary navigation.

## 9. Content design

Use plain, supportive language. Be specific about actions and consequences.

Good:
- “Who can take Dad to the appointment?”
- “Confirm whether you can attend.”
- “Location sharing ends in 2 hours.”

Avoid:
- Guilt-inducing language.
- Assumptions about family relationships.
- Alarmist copy.
- Ambiguous labels such as “Manage” when a more specific action is possible.

## 10. Accessibility

- Meet WCAG contrast expectations where applicable.
- Do not communicate status through color alone.
- Provide accessible labels for icon-only buttons.
- Support screen readers and dynamic text.
- Respect reduced motion.
- Ensure touch targets are large enough.
- Test keyboard/focus behavior where relevant.

## 11. Design quality checklist

Before considering a screen complete:
- Is the primary action obvious?
- Can the user understand responsibility and status at a glance?
- Are loading, empty, error and permission-denied states handled?
- Does the screen work at small widths and larger text sizes?
- Are spacing, typography, color and icon usage consistent?
- Does the design feel calm rather than crowded?
