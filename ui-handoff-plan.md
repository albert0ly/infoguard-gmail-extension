# InfoGuard Gmail UI Handoff Plan

## Goal

Adapt the Gmail Chrome extension UI so it visually follows the Outlook add-in design language from [InfoGuardBew](/D:/work/InfoGuardBew), while keeping the Gmail extension architecture and behavior intact.

This handoff is for a separate implementation session. The implementation session should use the plan and assets from [ui-handoff-artifacts/](/D:/work/InfoGuardBew/ui-handoff-artifacts).

## Scope

- Restyle the Gmail extension's injected UI to match the Outlook add-in's visual language
- Reuse approved project assets copied into the handoff artifacts directory
- Keep Gmail-specific interaction model intact
- Do **not** attempt a pixel-identical Outlook taskpane clone
- Do **not** implement theme switching in this task unless explicitly requested later

## Important constraints

1. The Gmail extension should keep its current functional flow:
   - top bar button
   - compose panel
   - secure marker flow
   - send secure flow
   - settings page

2. The Outlook add-in and Gmail extension use different host surfaces:
   - Outlook: fixed taskpane
   - Gmail: injected top bar control + floating compose panel

3. The target outcome is **shared design language**, not identical layout.

4. Avoid copying fonts unless licensing is verified. The source references `Polin`, but the actual font files were not found in the repository.

## Source projects analyzed

### Reference UI project
- [taskpane.html](/D:/work/InfoGuardBew/src/taskpane/taskpane.html)
- [taskpane.css](/D:/work/InfoGuardBew/src/taskpane/taskpane.css)
- [taskpane.ts](/D:/work/InfoGuardBew/src/taskpane/taskpane.ts)

### Target Gmail extension
- [panel.ts](/D:/work/infoguard-gmail-extension/src/content/panel.ts)
- [topbar.ts](/D:/work/infoguard-gmail-extension/src/content/topbar.ts)
- [dom.ts](/D:/work/infoguard-gmail-extension/src/content/dom.ts)
- [main.ts](/D:/work/infoguard-gmail-extension/src/content/main.ts)
- [options.html](/D:/work/infoguard-gmail-extension/public/options.html)
- [options.ts](/D:/work/infoguard-gmail-extension/src/options.ts)
- [manifest.json](/D:/work/infoguard-gmail-extension/public/manifest.json)

## Artifacts prepared for handoff

Artifacts directory:
- [ui-handoff-artifacts/](/D:/work/InfoGuardBew/ui-handoff-artifacts)

### Asset files copied
- [device-database-encryption-1_(1).svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/device-database-encryption-1_(1).svg)
- [help.svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/help.svg)
- [Group_25.svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/Group_25.svg)
- [Path_65.svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/Path_65.svg)
- [Rectangle_23.svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/Rectangle_23.svg)
- [Rectangle_23_secured.svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/Rectangle_23_secured.svg)
- [Union.svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/Union.svg)
- [Synchronize-Arrows-1--Streamline-Ultimate.svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/Synchronize-Arrows-1--Streamline-Ultimate.svg)
- [_._..svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/_._..svg)
- [Group_31.svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/Group_31.svg)
- [Group_31_minus.svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/Group_31_minus.svg)
- [phone--android-phone-mobile-device-smartphone-iphone.svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/phone--android-phone-mobile-device-smartphone-iphone.svg)

### CSS reference copied
- [outlook-taskpane-reference.css](/D:/work/InfoGuardBew/ui-handoff-artifacts/css/outlook-taskpane-reference.css)

## Visual language to port

Extract from [outlook-taskpane-reference.css](/D:/work/InfoGuardBew/ui-handoff-artifacts/css/outlook-taskpane-reference.css):

### Core design tokens
- Accent blue: `#2764EC`
- Hover blue: `rgb(39, 100, 236)`
- Success green: `#30c38a`
- Error: `rgb(204, 30, 66)`
- Main text: `rgb(38, 38, 38)`
- Secondary text: `rgb(110, 110, 110)`
- Border: `rgb(234, 234, 234)`
- Brand gradient: red to blue
- Secured gradient: green to blue
- Small radius: `4px`
- Medium radius: `7px`
- Card shadow: layered shadow from `--ig-shadow-card`

### Main UI motifs
- gradient brand header
- white content surface inside branded boundary
- blue primary CTA
- green secured state treatment
- compact rows with soft borders
- branded success modal
- recipient row iconography

## Component mapping

### 1. Gmail top bar button

Current implementation:
- [topbar.ts](/D:/work/infoguard-gmail-extension/src/content/topbar.ts)

Current behavior:
- blends with Gmail native button style
- uses Google Material icon URL

Target behavior:
- keep insertion logic and resilience
- replace visual styling with InfoGuard branding
- use a local handoff asset icon instead of remote icon where practical

Recommended implementation:
- preserve `findInsertion()` and fallback behavior
- replace the current injected CSS with a branded variant
- avoid trying to mimic Gmail native style after branding is introduced
- use one of the copied security icons as the left icon

### 2. Compose panel shell

Current implementation:
- [panel.ts](/D:/work/infoguard-gmail-extension/src/content/panel.ts)

Current behavior:
- inline CSS string
- simple white panel
- generic header
- generic rows and buttons

Target behavior:
- floating panel remains, but styled as InfoGuard-branded surface
- add branded top bar/header section
- apply structured spacing and component tokens

Recommended implementation:
- extract the CSS string into a more structured tokenized CSS block inside `panel.ts`, or a dedicated bundled stylesheet if preferred
- add CSS variables mirroring the Outlook taskpane tokens
- keep the shadow root approach

### 3. Recipient list rows

Current implementation:
- rendered in [panel.ts](/D:/work/infoguard-gmail-extension/src/content/panel.ts)

Target behavior:
- row icon on the leading side
- email as primary text
- phone input in a compact branded field
- clearer invalid state

Recommended implementation:
- use [Group_25.svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/Group_25.svg) or related icon for recipient rows
- use [phone--android-phone-mobile-device-smartphone-iphone.svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/phone--android-phone-mobile-device-smartphone-iphone.svg) for phone hint/icon if helpful
- optionally add expand/collapse affordance using [Group_31.svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/Group_31.svg) and [Group_31_minus.svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/Group_31_minus.svg) if the implementation session wants collapsible rows

### 4. Actions area

Current implementation:
- buttons in [panel.ts](/D:/work/infoguard-gmail-extension/src/content/panel.ts)

Target behavior:
- blue primary `Make Secure`
- green `Send Secure` when active
- less prominent remove/refresh actions

Recommended implementation:
- preserve current functional button logic
- only change visual hierarchy and spacing
- use the Outlook action treatment as the styling reference, not exact HTML structure

### 5. Secure-send visual state in Gmail compose

Current implementation:
- [dom.ts](/D:/work/infoguard-gmail-extension/src/content/dom.ts)

Current behavior:
- changes Gmail send button to green

Target behavior:
- keep this behavior
- optionally align the green with the Outlook secure theme palette
- do not over-style Gmail native controls beyond current safe mutations

### 6. Settings page

Current implementation:
- [options.html](/D:/work/infoguard-gmail-extension/public/options.html)
- [options.ts](/D:/work/infoguard-gmail-extension/src/options.ts)

Target behavior:
- branded standalone settings page consistent with the new panel

Recommended implementation:
- add a lightweight branded header
- use the same tokens as the compose panel
- keep the existing settings fields and save behavior unchanged

## Suggested implementation order

1. Copy required artifacts from [ui-handoff-artifacts/](/D:/work/InfoGuardBew/ui-handoff-artifacts) into the Gmail extension project
2. Introduce a shared UI token block for Gmail extension injected UI
3. Redesign the compose panel in [panel.ts](/D:/work/infoguard-gmail-extension/src/content/panel.ts)
4. Redesign the top bar button in [topbar.ts](/D:/work/infoguard-gmail-extension/src/content/topbar.ts)
5. Tweak secure-state visuals in [dom.ts](/D:/work/infoguard-gmail-extension/src/content/dom.ts)
6. Restyle the settings page in [options.html](/D:/work/infoguard-gmail-extension/public/options.html)
7. Build and verify end to end

## File-level work plan for the implementation session

### A. Add assets to Gmail extension

Suggested target folder in Gmail extension:
- `public/ig-assets/`

Copy the handoff assets there and reference them from bundled pages/content UI.

### B. Update top bar button

File:
- [topbar.ts](/D:/work/infoguard-gmail-extension/src/content/topbar.ts)

Tasks:
- replace remote icon dependency
- introduce branded button styling
- keep insertion logic and fallback logic intact
- ensure button remains keyboard accessible

### C. Update compose panel

File:
- [panel.ts](/D:/work/infoguard-gmail-extension/src/content/panel.ts)

Tasks:
- replace basic CSS with tokenized InfoGuard visual system
- add branded header
- restyle recipient rows
- restyle status area
- restyle actions
- keep all send/lookup/save/report logic unchanged

### D. Update settings page

Files:
- [options.html](/D:/work/infoguard-gmail-extension/public/options.html)
- [options.ts](/D:/work/infoguard-gmail-extension/src/options.ts)

Tasks:
- add branded page structure and CSS
- keep form fields and IDs stable
- keep save behavior unchanged

### E. Optional structure improvement

If useful, the implementation session may extract repeated UI constants into a shared file, but this is optional. Avoid broad refactors.

## Behavior that must remain unchanged

- request/response messaging to background script
- recipient lookup logic
- sanitization params loading
- report transaction behavior
- secure marker insertion/removal
- Gmail compose launch flow
- options storage keys and semantics

## Risks and cautions

1. Gmail DOM instability
   - do not change selector behavior unless needed
   - preserve [selectors.ts](/D:/work/infoguard-gmail-extension/src/content/selectors.ts) unless a UI change forces adjustment

2. Do not over-couple to Outlook HTML
   - copy style ideas, not markup structure

3. Font risk
   - `Polin` was referenced in Outlook HTML but not found as a local asset
   - use safe fallback fonts unless licensing and files are confirmed

4. Shadow DOM asset paths
   - ensure copied asset URLs resolve correctly from the built extension output

## Verification checklist for the implementation session

After implementation, verify:

1. `npm run build` succeeds in [infoguard-gmail-extension](/D:/work/infoguard-gmail-extension)
2. Extension loads unpacked in Chrome
3. Gmail top bar button appears and remains stable after Gmail rerenders
4. Clicking the button opens compose and the secure panel
5. Recipient list renders correctly
6. Validation error styling is visible and clear
7. `Make Secure` and `Send Secure` keep working
8. Secure state still updates the Gmail send UI safely
9. Settings page opens and saves correctly

## Recommended artifact usage summary

Use directly:
- [outlook-taskpane-reference.css](/D:/work/InfoGuardBew/ui-handoff-artifacts/css/outlook-taskpane-reference.css) as style reference
- [device-database-encryption-1_(1).svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/device-database-encryption-1_(1).svg) for security branding
- [Group_25.svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/Group_25.svg) for recipient list or empty state
- [Union.svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/Union.svg) for branded dialog/header motif if needed
- [Rectangle_23.svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/Rectangle_23.svg) and [Rectangle_23_secured.svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/Rectangle_23_secured.svg) as visual references for normal/secured branded surfaces

Use only if helpful:
- [Synchronize-Arrows-1--Streamline-Ultimate.svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/Synchronize-Arrows-1--Streamline-Ultimate.svg)
- [_._..svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/_._..svg)
- [Group_31.svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/Group_31.svg)
- [Group_31_minus.svg](/D:/work/InfoGuardBew/ui-handoff-artifacts/assets/Group_31_minus.svg)

## Explicit non-goals for this handoff

- no theme switcher implementation
- no broad refactor of Gmail extension architecture
- no backend/API changes
- no Outlook add-in changes

