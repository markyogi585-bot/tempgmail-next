# TempGmail Motion System

Powered by `motion/react` (`MotionConfig reducedMotion="user"`).

## Timing & Easing
- **Button press feedback**: `90ms` (`scale: 0.98`)
- **Hover transitions**: `140ms` ease-out
- **Component & OTP reveal**: `200ms` (`opacity` + `y: 6 -> 0`)
- **Segmented control indicator**: spring (`stiffness: 480, damping: 36`) using `layoutId`
- **Mobile bottom sheet**: `280ms` (`y: 100% -> 0`)

## Rules
- Animate only `transform` and `opacity` (GPU-composited, 60 FPS).
- Never delay email generation, OTP availability, or message display.
- Global `<MotionConfig reducedMotion="user">` respects OS `prefers-reduced-motion`.
