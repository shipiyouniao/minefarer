import { placeActor } from './cast.mjs'

// The Intake Steps end against the east bank. Keep their landing tiles clear.
// A prop and its labels keep the tile's pick ID even when drawn beyond its edge.
export function landmarkX(t) {
  return t.icon === 'mill-drum' || t.icon === 'dark-beacon' || t.icon === 'lit-beacon'
    ? t.x + 1.1
    : t.x
}
export function landmarkZ(t) {
  return t.icon === 'open-ferry' ? t.z - 1 : t.z
}

// Low-poly props share the world's instance pools, materials and pick IDs.
export function props({ cube, block, leaf, timber, diamond, sphere, glass, rock }) {
  return (b, t, y) => {
    const { icon } = t
    const x = landmarkX(t),
      z = landmarkZ(t)
    if (icon === 'open-ferry') y = -0.34
    if (t.rays) {
      const tint = t.lit ? '#9ffff0' : '#ffce4c'
      for (let j = 0; j < 4; j++) {
        if (!(t.rays & (1 << j))) continue
        const dx = [0, 1, 0, -1][j],
          dz = [-1, 0, 1, 0][j]
        for (const [w, color, rise] of [
          [0.155, '#965621', 0.052],
          [0.085, tint, 0.061],
          [0.035, '#ffffe6', 0.072],
        ]) {
          b.add(
            cube,
            color,
            x + 0.25 * dx,
            y + rise,
            z + 0.25 * dz,
            dx ? 0.51 : w,
            0.016,
            dz ? 0.51 : w,
            0,
            0,
            0,
            rise > 0.054 ? glass : undefined,
          )
        }
      }
    }
    if (!icon || icon === 'treasure' || icon === 'exit') return
    const put = (g, c, a, h, d, w, l, k, yaw = 0, tilt = 0, lit = false) =>
      b.add(g, c, x + a, y + h, z + d, w, l, k, yaw, 0, tilt, lit ? glass : undefined)
    const wood = '#884523',
      brass = '#edae50',
      light = '#ffefa3',
      slate = '#263d53'
    const timberPost = (a, d, h) => put(timber, wood, a, h / 2, d, 0.088, h, 0.088)
    b.pickAs(t.i)
    switch (icon) {
      case 'mill-drum': {
        put(block, wood, 0, 0.1, 0, 0.89, 0.22, 0.68)
        for (const s of [-1, 1]) put(block, brass, s * 0.39, 0.39, 0, 0.1, 0.62, 0.17)
        for (let j = 0; j < 10; j++) {
          const a = (Math.PI * j) / 5
          put(
            block,
            j % 2 ? wood : brass,
            0.425 * Math.cos(a),
            0.61 + 0.425 * Math.sin(a),
            0,
            0.12,
            0.28,
            0.39,
            0,
            a,
          )
          if (j % 2)
            put(
              block,
              slate,
              0.213 * Math.cos(a),
              0.61 + 0.213 * Math.sin(a),
              0,
              0.4,
              0.056,
              0.19,
              0,
              a,
            )
        }
        put(diamond, light, 0, 0.61, 0.12, 0.31, 0.39, 0.35, 0, 0, true)
        break
      }
      case 'dark-beacon':
      case 'lit-beacon': {
        const lit = icon === 'lit-beacon'
        put(rock, slate, 0, 0.1, 0, 0.78, 0.43, 0.78)
        for (let j = 0; j < 5; j++) {
          const size = 0.55 - j * 0.048
          put(timber, j % 2 ? '#a44539' : '#fff1cf', 0, 0.225 + 0.18 * j, 0, size, 0.19, size)
        }
        put(timber, slate, 0, 1.11, 0, 0.55, 0.13, 0.55)
        put(timber, lit ? light : '#1c4453', 0, 1.29, 0, 0.31, 0.29, 0.31, 0, 0, lit)
        put(leaf, slate, 0, 1.54, 0, 0.58, 0.29, 0.58)
        put(diamond, brass, 0, 1.72, 0, 0.11, 0.18, 0.11)
        break
      }
      case 'open-ferry': {
        put(block, wood, 0, 0.12, 0, 0.6, 0.23, 0.89)
        for (const s of [-1, 1]) put(block, '#237e82', 0.28 * s, 0.28, 0, 0.07, 0.25, 0.91)
        timberPost(0, 0, 1.06)
        put(block, '#fff2bd', 0.16, 0.75, 0, 0.32, 0.51, 0.06, -0.21, -0.12)
        break
      }
      case 'moored':
      case 'moored-free': {
        const waiting = icon === 'moored'
        put(block, wood, 0, 0.08, 0, 0.72, 0.16, 0.52)
        for (const a of [-0.21, 0.21]) {
          put(timber, slate, a, 0.29, 0, 0.2, 0.5, 0.2)
          put(timber, brass, a, 0.55, 0, 0.26, 0.09, 0.26)
          if (waiting)
            for (const h of [0.24, 0.33, 0.42]) put(block, '#f6ddad', 0, h, 0, 0.69, 0.082, 0.23)
        }
        put(diamond, waiting ? '#ffac35' : '#51e3c4', 0, 0.86, 0, 0.31, 0.43, 0.31, 0, 0, true)
        return
      }
      case 'sun':
      case 'splitter':
      case 'amber':
      case 'reflector': {
        const bright = '#ffce54',
          jade = '#a3f1ed',
          base = '#324862'
        put(timber, base, 0, 0.084, 0, 0.63, 0.102, 0.63)
        put(timber, brass, 0, 0.154, 0, 0.49, 0.072, 0.49)
        if (icon === 'reflector') {
          const a = t.heading ? -Math.PI / 4 : Math.PI / 4
          put(block, base, 0, 0.376, 0, 0.89, 0.41, 0.172, a)
          put(block, jade, 0, 0.396, 0, 0.737, 0.274, 0.194, a, 0, true)
          put(block, '#defaff', 0, 0.59, 0, 0.802, 0.058, 0.128, a, 0, true)
          for (const u of [-1, 1])
            put(
              timber,
              brass,
              0.39 * u * Math.cos(a),
              0.34,
              -0.39 * u * Math.sin(a),
              0.135,
              0.527,
              0.135,
            )
        } else if (icon === 'splitter') {
          put(diamond, '#9673d5', 0, 0.471, 0, 0.669, 0.726, 0.669, Math.PI / 4)
          put(diamond, '#cfbafe', 0, 0.69, 0, 0.39, 0.33, 0.39, Math.PI / 4, 0, true)
        } else if (icon === 'amber') {
          put(diamond, t.lit ? bright : '#7f5034', 0, 0.54, 0, 0.48, 0.79, 0.48, 0, 0, t.lit)
          if (t.lit) put(sphere, light, 0, 0.93, 0, 0.192, 0.192, 0.192, 0, 0, true)
        } else {
          put(sphere, bright, 0, 0.455, 0, 0.49, 0.49, 0.49, 0, 0, true)
          for (let a = 0; a < Math.PI; a += Math.PI / 4)
            put(block, light, 0, 0.45, 0, 0.74, 0.067, 0.07, a, 0, true)
        }
        break
      }
      case 'angling': {
        const dx = Math.abs(t.heading) === 1 ? t.heading : 0,
          dz = dx ? 0 : Math.sign(t.heading)
        const pin = (g, c, a, h, d, w, l, k) =>
          put(g, c, dx * a - dz * d, h, dz * a + dx * d, w, l, k, dx ? 0 : Math.PI / 2)
        for (let j = 0; j < 5; j++)
          pin(block, j % 2 ? wood : '#bc7c41', 0.4 + j * 0.17, 0.12, 0, 0.16, 0.08, 0.9)
        for (const j of [-0.38, 0.38]) {
          pin(timber, wood, 0.93, 0.29, j, 0.12, 0.69, 0.12)
          pin(timber, brass, 0.93, 0.56, j, 0.125, 0.08, 0.125)
        }
        pin(cube, slate, 0.39, 0.66, -0.31, 0.055, 1.12, 0.055)
        pin(cube, brass, 0.78, 1.19, -0.31, 0.86, 0.07, 0.07)
        pin(cube, light, 1.17, 0.91, -0.31, 0.012, 0.61, 0.012)
        pin(sphere, '#f25538', 1.17, 0.62, -0.31, 0.19, 0.28, 0.19)
        pin(timber, light, 1.17, 0.61, -0.31, 0.195, 0.08, 0.195)
        break
      }
      case 'nest':
      case 'egg':
      case 'spider':
      case 'web': {
        if (icon === 'web' || icon === 'nest') {
          for (let i = 0; i < 5; i++)
            put(cube, '#f6dec2', 0, 0.122, 0, 0.036, 0.036, 0.974, i * 0.628)
          for (let i = 0; i < 8; i++)
            put(
              cube,
              '#f6dec2',
              0.273 * Math.sin(i * 0.785),
              0.133,
              0.273 * Math.cos(i * 0.785),
              0.241,
              0.034,
              0.042,
              i * 0.785,
            )
        }
        if (icon === 'spider') {
          put(sphere, '#38194e', 0, 0.285, 0, 0.481, 0.327, 0.42)
          for (const k of [-1, 1]) {
            put(sphere, '#fd965f', k * 0.087, 0.342, 0.193, 0.072, 0.073, 0.058, 0, 0, true)
            for (let i = -1; i < 2; i++)
              put(cube, '#672c83', k * 0.229, 0.188, i * 0.138, 0.3, 0.062, 0.061, 0, -0.64 * k)
          }
        }
        if (icon === 'egg' || icon === 'nest')
          for (const i of icon === 'egg' ? [0] : [-1, 0, 1])
            put(
              sphere,
              icon === 'egg' ? '#ffb49e' : '#b285cb',
              i * 0.17,
              0.228,
              0,
              0.254,
              0.41,
              0.257,
              0,
              -0.44 * i,
            )
        break
      }
      case 'hourglass':
        for (const k of [-1, 1]) {
          put(timber, brass, 0, 0.46 + k * 0.333, 0, 0.471, 0.082, 0.474)
          put(
            leaf,
            '#66d1ff',
            0,
            0.46 + k * 0.161,
            0,
            0.368,
            0.313,
            0.365,
            0,
            k > 0 ? Math.PI : 0,
            true,
          )
          put(timber, wood, 0.238 * k, 0.46, 0, 0.034, 0.673, 0.035)
        }
        break
      case 'sigil':
      case 'whirlpool':
      case 'crystal':
      case 'magnet':
      case 'grounded':
        put(block, slate, 0, 0.121, 0, 0.566, 0.215, 0.556)
        put(timber, brass, 0, 0.219, 0, 0.514, 0.068, 0.513)
        if (icon === 'magnet' || icon === 'grounded') {
          for (const k of [-1, 1])
            put(block, k === 1 ? '#ec403f' : '#3298ff', k * 0.136, 0.441, 0, 0.174, 0.415, 0.18)
          put(block, icon === 'grounded' ? '#87ffd5' : brass, 0, 0.279, 0, 0.44, 0.156, 0.192)
        } else {
          put(
            diamond,
            icon === 'sigil' ? '#ee95ff' : icon === 'whirlpool' ? '#62d9ff' : '#49f6c1',
            0,
            0.558,
            0,
            0.44,
            0.669,
            0.456,
            0,
            0,
            true,
          )
          for (const k of [-1, 1])
            put(leaf, brass, k * 0.224, 0.392, 0, 0.16, 0.381, 0.172, 0, k * 0.534)
        }
        break
      case 'drive':
      case 'reverse': {
        const direction = icon === 'drive' ? 1 : -1
        put(block, wood, 0, 0.088, 0, 0.73, 0.18, 0.52)
        for (const s of [-1, 1]) put(block, brass, s * 0.225, 0.33, 0, 0.1, 0.52, 0.34)
        put(timber, wood, 0, 0.42, 0, 0.36, 0.56, 0.36, 0, Math.PI * 0.5)
        put(block, slate, direction * 0.37, 0.53, 0, 0.11, 0.36, 0.11)
        put(
          sphere,
          direction > 0 ? '#42fdc4' : '#ff9121',
          direction * 0.37,
          0.73,
          0,
          0.189,
          0.185,
          0.182,
        )
        break
      }
      case 'plate':
        put(block, brass, 0, 0.06, 0, 0.7, 0.12, 0.71)
        put(block, t.lit ? '#79ffc1' : '#d94827', 0, 0.14, 0, 0.56, 0.08, 0.59)
        break
      case 'port':
        for (const x of [-0.387, 0.387])
          for (const z of [-0.34, 0.34]) {
            put(timber, wood, x, 0.13, z, 0.113, 0.55, 0.113)
            put(timber, brass, x, 0.319, z, 0.129, 0.079, 0.129)
          }
        break
      case 'bank':
        put(block, '#b58453', 0, -0.248, 0, 1, 0.411, 1)
        put(block, t.i % 3 ? '#b0a566' : '#b6ac73', 0, -0.057, 0, 0.996, 0.08, 0.996)
        break
      case 'masonry':
        for (let j = 0; j < 3; j++) {
          const c = j === 2 ? '#afa699' : '#736776'
          put(block, c, 0, 0.13 + j * 0.24, 0, 0.97, 0.23, 0.97)
          put(block, '#bcb49f', j % 2 ? -0.18 : 0.18, 0.13 + j * 0.24, 0.483, 0.025, 0.23, 0.03)
        }
        break
      case 'doorstep':
        for (let j = 0; j < 4; j++)
          put(block, slate, 0, 0.03 + 0.05 * j, 0.3 - 0.2 * j, 0.71, 0.1 + 0.075 * j, 0.188)
        break
      case 'arch':
      case 'seal':
        for (const k of [-1, 1]) {
          put(timber, wood, k * 0.35, 0.42, 0, 0.14, 0.87, 0.14)
          put(sphere, brass, k * 0.35, 0.86, 0, 0.18, 0.18, 0.18)
        }
        if (icon === 'seal') {
          put(block, slate, 0, 0.43, 0, 0.66, 0.81, 0.14)
          put(block, brass, 0, 0.77, 0, 0.82, 0.128, 0.17)
          put(diamond, '#ff714e', 0, 0.45, 0, 0.31, 0.36, 0.28, 0, 0, true)
        }
        break
      case 'relay':
      case 'receiver':
      case 'spent':
      case 'switch': {
        const on = icon !== 'spent' && t.lit
        put(block, slate, 0, 0.11, 0, 0.63, 0.23, 0.63)
        put(block, brass, 0, 0.24, 0, 0.55, 0.08, 0.55)
        if (icon === 'switch') {
          put(timber, wood, 0, 0.49, 0, 0.105, 0.68, 0.105, 0, -0.52)
          put(sphere, on ? '#9affdf' : '#ff9836', 0.155, 0.77, 0, 0.23, 0.23, 0.23, 0, 0, true)
        } else {
          for (const k of [-1, 1]) put(timber, brass, k * 0.215, 0.418, 0, 0.077, 0.44, 0.072)
          put(
            diamond,
            icon === 'spent' ? slate : on ? '#73f9fc' : '#fa914e',
            0,
            0.64,
            0,
            0.38,
            0.68,
            0.38,
            0,
            0,
            icon !== 'spent',
          )
        }
        break
      }
      case 'record':
        put(block, wood, 0, 0.175, 0, 0.51, 0.29, 0.624)
        put(block, '#faf2c4', 0, 0.335, 0, 0.5, 0.05, 0.63)
        put(block, brass, 0, 0.364, 0, 0.059, 0.049, 0.63)
        break
      case 'watch':
        placeActor(b.add, 'watch', x, y, z)
        break
      case 'debris':
        for (let n = 0; n < 6; n++)
          put(
            rock,
            n % 2 ? '#988276' : '#675b5b',
            Math.sin(n * 7) * 0.32,
            0.15 + n * 0.115,
            Math.cos(n * 2) * 0.22,
            0.64,
            0.55,
            0.64,
            n,
          )
        put(block, wood, 0, 0.55, 0.39, 1, 0.16, 0.12, 0, 0.18)
        for (let j = -1; j <= 1; j++)
          put(block, brass, j * 0.3, 0.55 + j * 0.05, 0.46, 0.12, 0.15, 0.02, 0, -0.18)
        break
      case 'barrier':
        for (let j = -2; j <= 2; j++)
          put(block, j % 2 ? wood : '#b66538', j * 0.19, 0.41, 0, 0.17, 0.91, 0.16)
        for (let s of [-1, 1]) put(block, slate, 0, 0.41 + s * 0.24, 0.02, 1, 0.12, 0.24)
        put(diamond, brass, 0, 0.43, 0.17, 0.25, 0.36, 0.15)
        break
      case 'guide':
      case 'nia':
      case 'toma':
      case 'professions':
        placeActor(b.add, icon === 'guide' ? 'lumi' : icon, x, y, z)
        break
      case 'shop':
      case 'equipment':
      case 'missions':
      case 'achievements': {
        const roof = {
          shop: '#cc5345',
          equipment: '#377390',
          missions: '#347966',
          achievements: '#76528c',
        }[icon]
        for (let s of [-1, 1]) timberPost(s * 0.36, -0.19, 1)
        put(block, wood, 0, 0.22, 0.06, 0.89, 0.44, 0.54)
        put(block, brass, 0, 0.42, 0.06, 0.94, 0.08, 0.58)
        for (let j = -2; j <= 2; j++) {
          const hue = Math.abs(j) % 2 ? '#f7dfa0' : roof
          put(block, hue, j * 0.19, 0.99, 0.025, 0.186, 0.12, 0.74)
          put(block, hue, j * 0.19, 0.92, 0.35, 0.186, 0.21, 0.095)
        }
        if (icon === 'missions') {
          put(block, wood, 0, 0.64, -0.15, 0.83, 0.5, 0.1)
          for (let j = -1; j <= 1; j++)
            put(block, '#f8dfa7', j * 0.21, 0.66, -0.084, 0.17, 0.285, 0.03, 0, j * 0.21)
        } else if (icon === 'equipment') {
          put(timber, wood, 0, 0.61, 0.12, 0.06, 0.48, 0.06, 0, -0.72)
          put(block, '#687486', 0.13, 0.77, 0.12, 0.31, 0.14, 0.19, 0, -0.72)
        } else if (icon === 'achievements') {
          put(block, slate, 0, 0.5, 0.11, 0.26, 0.095, 0.24)
          put(diamond, brass, 0, 0.677, 0.1, 0.34, 0.335, 0.33)
        } else {
          for (let j = -1; j <= 1; j++)
            put(
              sphere,
              ['#ed753a', '#95b752', '#e44433'][j + 1],
              j * 0.21,
              0.56,
              0.1,
              0.215,
              0.19,
              0.2,
            )
        }
        break
      }
      case 'winch':
      case 'winch-off': {
        put(block, slate, 0, 0.095, 0, 0.66, 0.19, 0.64)
        for (let s of [-1, 1]) put(block, wood, s * 0.235, 0.34, 0, 0.12, 0.51, 0.264)
        put(timber, brass, 0, 0.47, 0, 0.3, 0.8, 0.3, 0, Math.PI / 2)
        put(sphere, icon === 'winch-off' ? '#6adcc2' : '#fc7729', 0.32, 0.73, 0, 0.18, 0.18, 0.18)
        break
      }
      case 'road':
      case 'recollection':
      case 'stage':
        put(rock, slate, 0, 0.1, 0, 0.68, 0.35, 0.67)
        timberPost(0, 0, 0.89)
        put(block, brass, 0, 0.77, 0, 0.48, 0.1, 0.48)
        put(block, icon === 'stage' ? '#9cf3ff' : light, 0, 0.985, 0, 0.31, 0.39, 0.31, 0, 0, true)
        put(leaf, icon === 'recollection' ? '#85457b' : slate, 0, 1.25, 0, 0.7, 0.32, 0.7)
        put(diamond, brass, 0, 1.46, 0, 0.14, 0.21, 0.14)
        break
    }
    b.pickAs(null)
  }
}
