// A secondary click marks a tile, but crossing the drag threshold consumes the click
// even when the pointer returns to its starting position.
export class CameraGesture {
  constructor(event, i, leftPan = true) {
    this.start = { x: event.clientX, y: event.clientY }
    this.i = i
    this.button = event.button
    this.pan =
      event.pointerType !== 'touch' &&
      (event.button === (leftPan ? 0 : 2) || event.button === 1 || !!event.shiftKey)
    this.clickable = event.button === 2 || (event.button === 0 && !event.shiftKey)
    this.used = false
  }
  nearStart(x, y) {
    return Math.hypot(x - this.start.x, y - this.start.y) < 6
  }
  move(world, previous, point) {
    if (!this.used && this.nearStart(point.x, point.y)) return
    const from = this.used ? previous : this.start
    this.used = true
    if (this.pan) world.pan(from, point)
    else world.orbit(point.x - from.x, point.y - from.y)
  }
  isTap(event) {
    return (
      !this.used &&
      this.button === event.button &&
      this.clickable &&
      this.nearStart(event.clientX, event.clientY)
    )
  }
}
