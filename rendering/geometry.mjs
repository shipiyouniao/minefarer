export const markGlyph = { safe: '●', note: '✓', triggered: '✹', mine: '!' }
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n))
export const directionAngle = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b))
