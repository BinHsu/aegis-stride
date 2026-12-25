// Times in ms. Horizontal distances in calibrated shoulder widths,
// vertical distances in standing torso lengths (independent of camera aspect).
export const thresholds = {
  visibility: 0.45, // Ignore uncertain joints. Feet are never required.
  minScale: 0.035, // Reject tiny or side-on silhouettes (normalized frame units).
  maxScale: 0.65, // Upper bound on shoulder width and standing torso height.
  edgeMargin: 0.025, // Reserve space around required joints during calibration.
  // Seated distances are fractions of calibrated shoulder width.
  pumpLift: 0.22, // Alternating wrist height difference
  shoulderDip: 0.25, // Drop shoulders to duck.
  wristRaise: 0.2, // Both wrists above shoulders
  quickRaise: 350, // Maximum time from shoulder level to jump
  highReach: 0.6, // Overhead reach for a big jump
  seatedSpan: 2, // Horizontal wrist separation for gliding
  calibration: 2000,
  drift: 0.13, // Restart calibration on a large hip displacement.
  frameGap: 400, // Stale observations cannot sustain gestures.
  inferenceHz: 24,
  kneeLift: 0.13, // Left/right knee height difference
  debounce: 110, // Reject side flicker.
  cadenceWindow: 1300,
  idle: 820, // Coast after a missing step.
  sprintSteps: 4,
  sprintInterval: 315, // Maximum mean step interval
  pairInterval: 440, // Alternating quick steps
  pairHold: 740,
  jumpHipRise: 0.16,
  bigJumpHipRise: 0.32,
  jumpHold: 560, // Immediate onset, late collision grace
  bigHold: 800,
  duckDrop: 0.23,
  duckRelease: 0.12,
  lean: 0.28,
  recenter: 0.15,
  wingspan: 1.75,
  wingSlack: 0.2, // Allow slightly drooping wrists.
  jetDelay: 280,
  jetGrace: 210,
} as const
