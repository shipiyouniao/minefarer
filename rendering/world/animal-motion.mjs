// The root stays on the walkable surface. All poses are local to its forward (+Z) axis.
export function poseAnimal(m, now, stride, running, attack, hurt, reduced) {
  const { head, ears, feet, wings, tail, body, kind } = m
  const awake = m.activity === 'alert'
  const feeding = m.activity === 'graze' || m.activity === 'feed'
  const t = reduced ? 0 : now * 0.001
  const step = Math.sin(stride * Math.PI * 2)
  const lift = Math.abs(step)
  const breath = Math.sin(t * 3.3)
  const wind = Math.sin(Math.PI * Math.min(1, attack / 0.32))
  const strike = Math.sin(Math.PI * Math.max(0, (attack - 0.32) / 0.68))
  const hit = Math.sin(Math.PI * hurt)
  const airborne = kind === 'owl' || kind === 'moth' || kind === 'ray'
  body.position.set(0, (airborne ? 0.09 : 0.012) * breath, -0.12 * wind - 0.14 * hit)
  body.rotation.set(feeding ? 0.24 + 0.1 * breath : 0, 0, -0.21 * hit)
  head.rotation.set(awake ? -0.24 : feeding ? 0.32 : 0.037 * breath, 0, 0)
  if (!stride && !awake && m.activity !== 'fight') head.rotation.y = 0.14 * Math.sin(t * 1.7)
  for (const [i, ear] of ears.entries()) {
    const flick = Math.max(0, Math.sin(t * 2.9 + i * 1.7) - 0.85)
    ear.rotation.x = (awake ? 0.23 : -1.3 * flick) - 0.24 * lift - 0.67 * wind
    ear.rotation.z = (i ? -1 : 1) * (awake ? 0.18 : 0.055 * breath)
  }
  tail.rotation.y = 0.38 * Math.sin(3.5 * t) + 0.38 * step
  tail.rotation.x = -0.12 * breath - 0.32 * lift + 0.55 * wind
  for (const [j, leg] of feet.entries()) {
    const diagonal = kind === 'fox' ? j === 0 || j === 3 : j % 2 === 0
    const swing = (diagonal ? 1 : -1) * step
    leg.rotation.x = (running ? 0.97 : 0.68) * swing
    leg.rotation.z = kind === 'crab' ? 0.55 * swing : 0
    leg.rotation.y = kind === 'stag' ? 0.5 * swing : 0
    if (kind === 'hare') leg.rotation.x = 0.82 * step + 0.7 * strike
    if (kind === 'fox') leg.rotation.x += (j % 2 ? -0.83 : 0.83) * strike
  }
  for (const [j, wing] of wings.entries()) {
    const side = j ? 1 : -1
    const flap = Math.sin(t * (stride ? 14 : 6))
    wing.rotation.set(0, 0, 0)
    if (kind === 'crab') {
      wing.rotation.z = side * (0.26 + 0.24 * breath + 0.63 * wind - 0.38 * strike)
      wing.rotation.x = 1.49 * strike
      wing.children[1].rotation.z = 0.3 * wind - 0.3 * strike
      wing.children[2].rotation.z = -wing.children[1].rotation.z
    } else if (kind === 'moth') wing.rotation.y = side * (0.68 + 0.55 * flap + 0.48 * wind)
    else if (kind === 'ray') wing.rotation.z = side * (0.4 * flap + 0.5 * wind - 0.7 * strike)
    else
      wing.rotation.z = side * (0.16 + (kind === 'owl' ? 0.57 : 0.08) * (1 + flap) + 0.52 * strike)
  }
  if (kind === 'fox') {
    body.position.y += lift * (running ? 0.064 : 0.031) - 0.055 * wind + 0.18 * strike
    body.position.z += 0.59 * strike
    body.rotation.x += 0.19 * wind - 0.1 * strike
    head.rotation.x += 0.17 * strike - 0.12 * wind
  } else if (kind === 'hare') {
    body.position.y += 0.29 * lift + 0.48 * strike - 0.06 * wind
    body.rotation.x += -0.28 * step + 0.63 * strike
  } else if (kind === 'owl') {
    body.position.y += 0.19 + 0.31 * wind - 0.13 * strike
    body.rotation.x = 0.57 * strike
    head.rotation.y *= 3
  } else if (kind === 'heron') {
    head.rotation.x += -0.48 * wind + 0.88 * strike + 0.1 * step
    body.position.y += 0.054 * lift
  } else if (kind === 'stag') {
    head.rotation.x += 0.57 * wind - 0.35 * strike
    body.position.z += 0.49 * strike
    body.rotation.z += 0.095 * step
  } else if (kind === 'crab') {
    body.position.x += 0.072 * step
    body.position.z += 0.25 * strike
  } else if (kind === 'moth') {
    body.rotation.y = 0.19 * step + 0.69 * strike
    body.position.y += 0.41 * wind
  } else if (kind === 'ray') {
    body.rotation.x = -0.43 * wind + 0.43 * strike
    body.position.z += 0.46 * strike
  }
}
