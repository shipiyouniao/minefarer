// All channels are absolute poses in the model's local coordinates. No interpolation
// state survives a skipped entrance, a mirror switch, or a second strike mid-reaction.
const { sin, cos, PI } = Math
const ramp = (v, from, to) => {
  const a = Math.max(0, Math.min(1, (v - from) / (to - from)))
  return a * a * (3 - 2 * a)
}
const pulse = (x, a, b, c) => ramp(x, a, b) * (1 - ramp(x, b, c))

// Wind-up, contact and recoil have deliberately different lengths. The joints use
// the original shoulder, leg and claw pivots of the miniature, not the mesh origin.
export function poseGuardian(model, b, i, fx, u, q, time, top, reduced) {
  const { figure, joints, orbits } = model
  const intro = b.shot === 'arrival',
    exit = b.shot === 'victory'
  const t = reduced ? 0 : time
  const a = intro && !reduced ? 1 - ramp(q, 0.06, 0.82) : 0
  const d = exit && !reduced ? ramp(q, 0.06, 0.96) : 0
  const arrive = sin(PI * a),
    fall = sin(d * PI)
  const active = fx?.turn && !b.shot && !reduced
  const charged = active && fx.previous.special
  const wind = active ? pulse(u, 0, 0.29, 0.48) : 0
  const hit = active ? pulse(u, 0.32, 0.53, 0.96) : 0
  const throwArm = hit - wind * 0.67
  const big = charged ? pulse(u, 0.06, 0.52, 1) : 0
  const hurt = fx?.attack && !reduced ? pulse(u, 0.19, 0.36, 0.89) : 0
  const shake = hurt * sin(24 * u)
  const idle = sin(t * 2.35)
  const energy = active ? sin(u * PI) : 0
  let x = 0,
    y = 0.03 + 0.029 * idle,
    z = 0,
    pitch = 0,
    yaw = 0,
    roll = 0,
    spin = 0
  let shoulders = 0,
    swing = 0,
    lift = 0
  switch (b.kind) {
    case 'bastion':
      // A stone sentry comes down feet first, sets both fists, then pounds the slab.
      y +=
        2.6 * ramp(a, 0.27, 1) -
        0.105 * pulse(a, 0, 0.21, 0.37) +
        0.35 * wind -
        0.13 * hit -
        0.41 * d
      pitch = 0.17 * arrive + 0.39 * hit - 0.33 * wind - 0.32 * hurt + 1.45 * d
      roll = 0.032 * idle + 0.12 * shake
      shoulders = -0.21 - 0.84 * wind - 0.45 * arrive + 0.39 * hit
      swing = 0.32 * throwArm * (1 - big) + 0.8 * fall
      lift = 0.9 * wind + 0.75 * big
      break
    case 'brood':
      // Scuttle out of a burrow, raise the front legs, then fold them below the body.
      x = 1.6 * a + 0.14 * arrive * sin(a * 19) + shake * 0.074
      y += 0.13 * arrive + 0.22 * wind + 0.16 * big - 0.17 * d
      z = -1.4 * a + 0.39 * hit - 0.17 * wind - 0.24 * hurt
      yaw = -0.9 * a + 0.22 * sin(energy * PI) + 0.35 * hurt
      pitch = 0.39 * throwArm + 0.49 * big - 0.26 * hurt
      roll = 2.98 * d + 0.15 * shake
      break
    case 'mirror': {
      const side = b.phase === 'dusk' ? -1 : 1
      x = side * (1.32 * a + 0.27 * energy - 0.23 * hurt)
      y += 0.58 * arrive + 0.13 * energy + 0.34 * fall
      z = 0.39 * hit - 1.32 * d
      yaw =
        side *
        (a * PI * 1.8 - throwArm * 1.1 + 2 * PI * ramp(charged ? u : 0, 0.2, 0.74) + d * PI * 2.1)
      roll = side * (0.22 * wind - 0.26 * hit + 0.28 * hurt + 0.65 * d)
      swing = side * (0.82 * throwArm + arrive + 0.89 * fall)
      shoulders = -0.38 - 0.63 * wind - 0.39 * big - 0.4 * hurt
      break
    }
    case 'magnetic':
      // Draw the poles together before releasing. A real charge also uses the published path.
      pitch = 0.65 * throwArm - 0.39 * hurt
      x = shake * 0.16 + sin(26 * d) * fall * 0.12
      y += 0.23 * arrive + 0.28 * wind - 0.1 * hit + 0.64 * fall
      yaw = PI * a + 0.23 * shake
      roll = -0.24 * arrive - 0.08 * throwArm + 1.72 * d
      z = -0.24 * wind + 0.24 * hit
      shoulders = -0.34 - 1.15 * energy - 0.37 * arrive + 0.56 * d
      lift = 0.77 * hit - 0.66 * wind + 1.06 * big + 1.14 * fall
      break
    case 'echo': {
      // Each shell follows exactly the same path and timing relative to its own stone.
      const angle = (i * 2 * PI) / 3
      x = cos(angle) * 1.86 * a
      z = sin(angle) * 1.86 * a - 0.18 * hurt
      y += 0.13 * idle + 0.47 * arrive + 0.12 * wind + 0.31 * big + 0.55 * d
      pitch = 0.23 * throwArm - 0.32 * hurt
      yaw = 0.16 * idle + PI * 2 * (a - d)
      roll = 0.28 * shake + sin(3 * PI * d) * fall * 0.3
      shoulders = -0.89 * hit - 0.27 * arrive
      lift = arrive + big + 1.22 * wind + 0.36 * hit + 1.3 * fall
      break
    }
    case 'clock':
      y += 1.72 * a + 0.13 * sin(1.62 * t) + 0.27 * wind + 0.46 * big + 0.17 * hurt + 0.53 * d
      yaw = 0.14 * sin(t * 1.4) + PI * 2 * ramp(a, 0, 0.93) - PI * 2 * d
      pitch = -0.26 * wind + 0.23 * hit - 0.21 * hurt
      roll = 0.18 * shake + 0.22 * wind - 0.13 * hit - 0.81 * d
      spin = 6 * PI * (a - d) + (charged ? 4 : 1) * PI * energy - hurt * 2
      shoulders = 0.72 * (arrive + wind) + 0.32 * hit + 0.96 * big - 0.59 * d
      swing = 0.55 * throwArm
      break
    case 'matrix':
      y += 0.117 * idle + 0.46 * arrive + 0.25 * energy - 0.2 * hurt + 0.62 * fall
      yaw = PI * (a * 0.5 + 0.24 * throwArm + 0.68 * d)
      roll = 0.18 * hurt + 0.14 * shake + (PI / 2) * (a + d)
      spin = PI * (4 * a + energy + 1.5 * big + 3 * d)
      shoulders = 0.82 * throwArm + 0.46 * big - 1.1 * d - 0.56 * hurt
      break
    case 'tide':
      x = 0.09 * sin(t) + 0.34 * throwArm
      y +=
        0.17 * idle - 0.98 * a + 0.85 * arrive + 0.36 * wind + 0.53 * big - 0.13 * hurt - 1.32 * d
      roll = 0.15 * idle - 0.21 * throwArm + 0.2 * shake - 0.31 * d
      pitch = 0.33 * hit - 0.34 * wind
      yaw = -PI * 2 * a + PI * d + 0.29 * hurt
      shoulders = arrive * 0.6 + 1.03 * wind + 0.72 * big - 0.91 * d
      swing = 0.66 * throwArm
      spin = 4.1 * (a + big + d)
      break
    case 'keelcrab':
      x = -1.91 * a + 0.16 * arrive * sin(q * 29) + 0.17 * shake
      y += 0.28 * arrive + 0.22 * wind - 0.1 * hit - 0.89 * d
      z = 0.21 * hit - 0.18 * hurt
      roll = 0.04 * idle + 0.18 * shake + 1.24 * d
      pitch = 0.26 * throwArm - 0.24 * hurt
      yaw = 0.64 * a + 0.2 * wind
      shoulders = 0.32 * arrive + 0.74 * wind + 0.39 * big - 0.55 * hit + 0.61 * hurt - 1.18 * d
      swing = 0.49 * energy + 0.16 * sin(27 * q) * arrive
      break
  }
  figure.position.set(x, y, z)
  figure.rotation.set((top && !b.shot ? 0.79 : 0.05) + pitch, yaw, roll, 'YXZ')
  for (const [k, { group, axis, sign }] of joints.entries()) {
    group.rotation.set(0, 0, 0)
    if (b.kind === 'brood') {
      const stride = sin(t * 4.36 + k * 2.1 + q * 21)
      group.rotation.x = sign * stride * (0.15 + 0.32 * arrive + 0.23 * energy)
      group.rotation.z =
        Math.sign(group.position.x) *
        ((k % 4 < 2 ? 0.87 : 0.29) * (wind + big) - 0.77 * d + 0.36 * hurt)
    } else if (axis === 'x') {
      group.rotation.x = shoulders + swing * sign + 0.062 * idle
      group.rotation.z = sign * (lift + 0.069 * idle)
    } else {
      group.rotation.z = shoulders * sign + swing + sign * 0.097 * idle
      group.rotation.x = -0.46 * hit + 0.42 * hurt
    }
  }
  for (const [k, { p, spin: s }] of orbits.entries()) {
    p.rotation.z = s * t + Math.sign(s) * spin
    if (b.kind === 'matrix')
      p.rotation.y = 0.32 * k + (1 + k) * 0.34 * (arrive + big - hurt) + d * (2 - k)
  }
}
