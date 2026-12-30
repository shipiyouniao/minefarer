/**
 * Return null while the frame is early, or the next fractional deadline after this paint.
 * A whole missed interval restarts the clock, so waking an idle tab never queues catch-up draws.
 */
export function nextFrameTime(now, fps, deadline = 0) {
  if (!fps) return 0
  if (now + 0.3 < deadline) return null
  const step = 1000 / fps
  return deadline > 0 && deadline + step > now ? deadline + step : now + step
}
