import * as T from 'three'

const walnut = '#663942',
  cedar = '#ab5c39',
  linen = '#ffe5b7',
  blue = '#388499'

/** Cutaways share the river camera and the same batch lifetime as the mill. */
export function reedhavenSet(stage, key) {
  const { block, timber, sphere, leaf, glass, diamond } = stage.parts
  const b = stage.batch(stage.set)
  const surface = (c, x, y, z, w, h, d) => b.add(block, c, x, y, z, w, h, d)
  const prop = (draw) => {
    const root = new T.Group()
    stage.set.add(root)
    const parts = stage.batch(root)
    draw(parts)
    parts.finish()
    return root
  }
  const light = (x, y, z, s) => {
    b.add(timber, '#ffc455', x, y, z, s, 1.33 * s, s, 0, 0, 0, glass)
    for (const sign of [-1, 1])
      b.add(timber, walnut, x, y + sign * s * 0.68, z, s * 1.1, s * 0.22, s * 1.1)
    b.add(timber, walnut, x, y + s, z, 0.04, 0.58 * s, 0.04)
  }
  const room = key === 'reed-arrival'
  const night = key === 'recollection-light'
  const river = night || key === 'ferry-lead'
  const dusk = '#304863',
    day = '#99dbe3'
  const tint = room || night ? dusk : day
  stage.scene.background.set(tint)
  stage.scene.fog.color.set(tint)
  for (let i = -12; i <= 12; i++) {
    surface(i % 2 ? cedar : '#c67d4b', i * 0.43, -0.12, 0, 0.43, 0.24, river ? 3.55 : 10)
    for (const z of [-1.46, 1.46]) b.add(timber, walnut, i * 0.43, 0.001, z, 0.039, 0.018, 0.039)
  }
  let animate
  if (room) {
    // The paper window changes with the morning bell, before Nia lets go of the quilt.
    surface('#c98952', 0, 2, -2, 11, 4, 0.15)
    for (const x of [-3.4, 3.4]) {
      for (let k = 0; k < 4; k++) surface('#9d5c39', x, 0.2 + k * 0.48, -1.88, 2.7, 0.43, 0.16)
      for (const d of [-1, 1]) surface(walnut, x + 1.38 * d, 1.98, -1.78, 0.18, 4, 0.26)
      light(Math.sign(x) * 2.24, 1.9, -1.51, 0.47)
    }
    const sky = prop((m) => {
      m.add(block, '#334d77', 0, 1.99, -1.83, 3.65, 2.61, 0.06, 0, 0, 0, glass)
      m.add(sphere, '#fff3bc', 0.97, 2.31, -1.76, 0.54, 0.54, 0.04, 0, 0, 0, glass)
      for (let j = 0; j < 9; j++)
        m.add(
          diamond,
          '#f9eed0',
          j * 0.39 - 1.48,
          1.77 + 0.9 * Math.sin(j * 8),
          -1.78,
          0.07,
          0.1,
          0.02,
          0,
          0,
          0,
          glass,
        )
    })
    b.add(block, '#ffe1a4', 0, 1.99, -1.9, 3.65, 2.61, 0.07, 0, 0, 0, glass)
    for (let k = -3; k <= 3; k++) surface(walnut, k * 0.61, 1.92, -1.7, 0.07, 2.64, 0.14)
    for (let k = 0; k < 5; k++) surface(walnut, 0, 0.65 + k * 0.65, -1.68, 3.8, 0.07, 0.14)
    surface(walnut, 0, 0.51, -1.64, 4.1, 0.22, 0.47)
    for (const side of [-1, 1]) {
      surface('#90423f', 2.84 * side, 0.25, 0, 0.95, 0.46, 0.83)
      surface('#c37742', 2.84 * side, 0.49, 0, 1, 0.12, 0.91)
      surface('#efb95d', 2.84 * side, 0.29, 0.43, 0.19, 0.12, 0.1)
      b.add(timber, blue, side * 2.84, 0.72, 0, 0.42, 0.38, 0.42)
    }
    surface(walnut, -0.15, 0.21, 0.93, 3.39, 0.39, 1.03)
    surface(linen, -0.15, 0.43, 0.94, 3.37, 0.23, 1.09)
    surface('#fdf0db', -1.41, 0.6, 0.95, 0.65, 0.28, 1)
    const quilt = prop((m) => {
      m.add(block, blue, 0.16, 0.595, 0.95, 2.43, 0.15, 1.12)
      for (let i = 0; i < 5; i++)
        m.add(diamond, '#8cdcca', i * 0.45 - 0.76, 0.673, 0.95, 0.29, 0.02, 0.32)
      for (const s of [-1, 1])
        m.add(block, '#f2b350', 0.16, 0.667, 0.97 + s * 0.45, 2.36, 0.034, 0.047)
    })
    const tear = prop((m) => m.add(block, walnut, 0.37, 0.689, 0.91, 0.085, 0.018, 0.5, 0.32))
    const patch = prop((m) => {
      m.add(block, '#688bde', 0.39, 0.696, 0.95, 0.49, 0.023, 0.59, 0.28)
      for (let j = 0; j < 4; j++)
        m.add(block, linen, 0.29 + 0.083 * j, 0.711, 1.18 - j * 0.024, 0.049, 0.014, 0.019, 0.28)
    })
    const map = prop((m) => {
      m.add(block, linen, 0, 0, 0, 0.72, 0.036, 0.57, 0.21)
      for (let j = 0; j < 4; j++)
        m.add(
          block,
          blue,
          0.13 * Math.sin(j),
          0.019,
          -0.16 + 0.115 * j,
          0.096,
          0.013,
          0.16,
          0.48 * Math.cos(j),
        )
    })
    animate = (line, u) => {
      sky.visible = line < 5
      map.position.set(-0.57, 0.725, 0.93)
      quilt.position.x = line === 5 ? -u * 0.12 : line >= 6 ? -0.12 : 0
      tear.visible = line === 6 || line === 7
      patch.visible = line >= 7
      patch.position.set(0, line === 7 ? 0.3 * (1 - u) : 0, 0)
    }
  } else if (river) {
    surface(night ? '#154461' : '#20869a', 0, -0.51, -6, 36, 0.38, 20)
    for (let j = 0; j < 26; j++) {
      const x = ((j % 9) - 4) * 1.21,
        z = -2.6 - Math.floor(j / 9) * 1.17
      surface(night ? '#467daa' : '#7fd7ce', x, -0.31, z - 0.17 * Math.cos(j), 0.52, 0.017, 0.061)
      if (j % 4 === 0) b.add(leaf, night ? '#203958' : '#3c7767', x, 0.25, z - 7, 5, 6, 6)
    }
    for (const x of [-3.1, -2.16, 2.16, 3.1]) {
      b.add(timber, walnut, x, 0.58, -1.4, 0.22, 2.1, 0.22)
      light(x, 1.98, -1.4, 0.43)
    }
    const lamp = prop((m) => {
      m.add(timber, walnut, 0, 0.19, 0, 0.66, 0.39, 0.66)
      m.add(timber, '#e4ac46', 0, 0.42, 0, 0.71, 0.11, 0.71)
      m.add(timber, '#44bcb2', 0, 0.76, 0, 0.54, 0.64, 0.54, 0, 0, 0, glass)
      for (let i = 0; i < 6; i++)
        m.add(
          timber,
          walnut,
          0.28 * Math.cos((i * Math.PI) / 3),
          0.79,
          0.28 * Math.sin((i * Math.PI) / 3),
          0.034,
          0.74,
          0.034,
        )
      m.add(leaf, '#286276', 0, 1.23, 0, 0.86, 0.41, 0.86)
      m.add(diamond, '#ffd15f', 0, 1.45, 0, 0.12, 0.22, 0.12)
    })
    if (night) {
      for (let i = -3; i <= 3; i++) {
        const x = i * 1.26
        surface(walnut, x, 0.14, -5.65, 1.25, 0.28, 1.49)
        if (i) light(x, 0.68 + Math.abs(i % 2) * 0.38, -5.38, 0.29)
      }
    }
    lamp.visible = night
    lamp.position.set(0, 0, 0.94)
    const moths = prop((m) => {
      for (let j = 0; j < 4; j++)
        for (const sign of [-1, 1])
          m.add(
            sphere,
            '#ffe192',
            Math.sin(j * 2.2) * 0.56 + sign * 0.05,
            1.38 + 0.24 * j,
            0.37 * Math.cos(j * 2.2),
            0.097,
            0.17,
            0.04,
            0,
            0,
            sign * -0.59,
            glass,
          )
    })
    moths.visible = night
    const drift = prop((m) => m.add(sphere, '#b7ca47', 0, 0, 0, 0.71, 0.09, 0.33, 0.1))
    drift.visible = !night
    animate = (line, u, t) => {
      moths.position.set(0, 0.06 * Math.sin(t * 3), 0.94)
      moths.rotation.y = t * 0.73
      lamp.rotation.y = line < 4 ? 0 : line === 4 ? u * 1.6 : 1.6
      drift.position.set(line === 0 ? 0.27 : line === 1 ? 0.27 - 0.65 * u : -0.38, -0.26, -3.04)
    }
  } else {
    // The same breakfast stall has four possible deliveries from the pass.
    for (let i = -8; i <= 8; i++) {
      surface(i % 2 ? '#2c8785' : linen, i * 0.52, 2.63, -1.85, 0.51, 0.15, 2.45)
      surface(i % 2 ? '#256266' : '#ffdfa8', i * 0.52, 2.53, -0.67, 0.51, 0.22, 0.15)
    }
    surface(walnut, 0, 0.45, -1.86, 8, 0.89, 1.3)
    surface('#e6944e', 0, 0.95, -1.86, 8.14, 0.13, 1.38)
    for (const s of [-1, 1]) {
      surface(walnut, 2.06 * s, 1.3, -1.55, 0.15, 2.7, 0.16)
      light(s * 2.35, 2.03, -1.09, 0.46)
      for (let i = 0; i < 3; i++)
        for (let j = 0; j < 3; j++)
          b.add(sphere, linen, s * 1.51 + 0.36 * i, 1.13, -2.15 + j * 0.34, 0.36, 0.27, 0.35)
    }
    for (let i = -3; i <= 3; i++) {
      const x = i * 2.2
      surface(i % 2 ? '#63adac' : '#ddb47a', x, 0.67, -5.1, 2.2, 3.8, 1.3)
      surface(i % 2 ? '#307487' : '#b86047', x, 2.57, -5, 2.34, 0.28, 1.59)
      for (const sign of [-1, 1]) {
        surface(walnut, x + 0.51 * sign, 1.41, -4.43, 0.62, 1.16, 0.08)
        surface('#ffe9a7', x + 0.51 * sign, 1.41, -4.39, 0.5, 1, 0.07)
        surface(walnut, x + 0.51 * sign, 1.42, -4.35, 0.55, 0.06, 0.03)
      }
    }
    const table = prop((m) => {
      m.add(block, cedar, 0, 0.52, 0, 1.42, 0.17, 0.79)
      for (const s of [-1, 1]) {
        m.add(timber, walnut, 0.49 * s, 0.23, 0, 0.13, 0.51, 0.13)
        if (key === 'counterweight') {
          m.add(timber, walnut, 0.51 * s, 0.24, 0.29, 0.49, 0.12, 0.49, 0, Math.PI / 2)
          m.add(timber, '#eea453', 0.51 * s, 0.24, 0.36, 0.18, 0.12, 0.18, 0, Math.PI / 2)
        }
      }
      if (key === 'shipyard') {
        for (const s of [-1, 1]) {
          m.add(timber, linen, s * 0.34, 0.625, 0, 0.48, 0.05, 0.48)
          m.add(sphere, '#ffdf99', s * 0.34, 0.739, 0, 0.42, 0.28, 0.42)
          for (let j = -1; j <= 1; j++)
            m.add(block, '#cf8c49', s * 0.34 + j * 0.066, 0.87, 0, 0.026, 0.022, 0.1, 0.48)
        }
      } else if (key === 'injured') {
        m.add(sphere, '#edc07c', 0, 0.94, 0, 0.71, 0.79, 0.67)
        m.add(leaf, linen, 0, 1.33, 0, 0.34, 0.24, 0.34, 0, Math.PI)
        m.add(timber, walnut, 0, 1.24, 0, 0.27, 0.081, 0.27)
        m.add(diamond, cedar, 0, 0.96, 0.32, 0.21, 0.33, 0.04)
      } else if (key === 'counterweight') {
        m.add(block, linen, 0.09, 0.624, 0, 0.91, 0.02, 0.53, 0.21)
        for (let j = 0; j < 3; j++)
          m.add(
            timber,
            j % 2 ? linen : blue,
            -0.17,
            0.68 + j * 0.085,
            0,
            0.38 + j * 0.078,
            0.1,
            0.38 + j * 0.078,
          )
      }
    })
    const sketch =
      key === 'prototype' &&
      prop((m) => {
        m.add(block, linen, 0, 0, 0, 1.18, 0.045, 0.68)
        for (const side of [-1, 1]) {
          for (let j = 0; j < 10; j++) {
            const a = ((j + 0.5) * Math.PI) / 10
            m.add(
              block,
              walnut,
              -0.12 + 0.39 * Math.cos(a),
              0.032 * side,
              side * (0.13 - 0.34 * Math.sin(a)),
              0.126,
              0.015,
              0.039,
              side * Math.atan2(0.34 * Math.cos(a), 0.39 * Math.sin(a)),
            )
          }
          for (let j = 0; j <= 4; j++) {
            const a = (j * Math.PI) / 4
            m.add(
              block,
              cedar,
              -0.12 + 0.19 * Math.cos(a),
              0.03 * side,
              side * (0.13 - 0.166 * Math.sin(a)),
              0.365,
              0.015,
              0.022,
              a * side,
            )
          }
        }
      })
    animate = (line, u) => {
      table.position.set(key === 'counterweight' && line === 9 ? -1.76 * (1 - u) : 0, 0, 0.98)
      if (sketch) {
        const angle = line < 11 ? 0 : u * Math.PI
        sketch.position.set(0, 0.648 + Math.sin(angle) * 0.44, 0.98)
        sketch.rotation.set(angle, 0.12, 0)
      }
    }
  }
  b.finish()
  return animate
}
