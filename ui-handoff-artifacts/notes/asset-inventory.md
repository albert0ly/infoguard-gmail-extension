# UI Handoff Asset Inventory

## Purpose

This directory contains reusable UI assets copied from the Outlook add-in project for use in the Gmail extension redesign handoff.

## Asset list

### Branding and security
- `device-database-encryption-1_(1).svg`
  - Suggested use: security icon in top bar button, panel header, secure CTA

- `Union.svg`
  - Suggested use: branded modal/header mark

### Header and container references
- `Rectangle_23.svg`
  - Suggested use: reference for default branded header/surface

- `Rectangle_23_secured.svg`
  - Suggested use: reference for secured state styling

- `Path_65.svg`
  - Suggested use: success modal background or branded dialog background

### Row and interaction icons
- `Group_25.svg`
  - Suggested use: recipient row icon or empty state illustration

- `Group_31.svg`
  - Suggested use: expand/add toggle icon if collapsible rows are introduced

- `Group_31_minus.svg`
  - Suggested use: collapse/remove toggle icon if collapsible rows are introduced

- `phone--android-phone-mobile-device-smartphone-iphone.svg`
  - Suggested use: phone field icon

### Top bar action references
- `help.svg`
  - Suggested use: help action icon if needed in Gmail UI

- `Synchronize-Arrows-1--Streamline-Ultimate.svg`
  - Suggested use: refresh action icon

- `_._..svg`
  - Suggested use: overflow/menu action icon

## CSS reference

- `../css/outlook-taskpane-reference.css`
  - Full reference stylesheet copied from the Outlook add-in
  - Use as a design source, not as a drop-in stylesheet

## Notes

- No `Polin` font files were found in the repository, despite references in the Outlook HTML.
- Assistant font files exist elsewhere in the source repo, but were not copied into this handoff package.
- Prefer safe fallback fonts unless font licensing and packaging are confirmed.

