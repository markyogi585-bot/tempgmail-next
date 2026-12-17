# TempGmail Design System

Generated and persisted using the `ui-ux-pro-max` skill (`--design-system --tokens css`) and refined with Linear / Vercel / Raycast / Stripe / Apple precision tokens.

## Typography (Self-Hosted WOFF2 via `geist`)

| Element | Font | Size | Weight | Notes |
|---|---|---|---|---|
| Brand | Geist Sans | 22px | 700 | `-0.02em` tracking |
| Page Heading | Geist Sans | 30px | 650 | `-0.025em` tracking |
| Section Heading | Geist Sans | 18px | 600 | `-0.015em` tracking |
| Email Address | Geist Mono | 16–18px | 500 | `tabular-nums`, one-tap copy |
| OTP Code | Geist Mono | 32–36px | 600 | `0.12em` tracking, `tabular-nums` |
| Body Text | Geist Sans | 14px | 400 | Line height `1.5` |
| Button Text | Geist Sans | 14px | 550 | `min-height: 40px–44px` |
| Metadata | Geist Sans | 12px | 450 | Secondary text color |

## Color Tokens

### Light Theme
- `--bg`: `#FAFAFA`
- `--surface`: `#FFFFFF`
- `--text-primary`: `#111113`
- `--text-secondary`: `#71717A`
- `--border`: `#E4E4E7`
- `--accent`: `#2563EB`

### Dark Theme (OLED)
- `--bg`: `#09090B`
- `--surface`: `#111113`
- `--surface-elevated`: `#18181B`
- `--text-primary`: `#FAFAFA`
- `--text-secondary`: `#A1A1AA`
- `--border`: `#27272A`
- `--accent`: `#60A5FA`

## Spacing & Radii
- Base grid: `4px` (`4, 8, 12, 16, 20, 24, 32px`)
- Control radius: `8px` (`--radius-sm`)
- Panel radius: `12px` (`--radius-md`)
- Elevation: hairline `1px` borders (`--border`), restrained shadows (`0 1px 2px rgba(0,0,0,0.04)`).
