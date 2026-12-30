import assert from 'node:assert/strict'
import { guardian } from '../rendering/guardians.mjs'
import { poseGuardian } from '../rendering/guardian-motion.mjs'

// Compare all articulated transforms, including the matrix rings and clock hands.
for (const kind of [
  'bastion',
  'brood',
  'echo',
  'clock',
  'magnetic',
  'mirror',
  'keelcrab',
  'tide',
  'matrix',
]) {
  const model = guardian(kind, 'dawn')
  const snapshot = (shot, turn = false, special = false, attack = false) => {
    poseGuardian(
      model,
      { kind, shot },
      0,
      { turn, attack, previous: { special } },
      0.41,
      0.49,
      0,
      false,
      false,
    )
    model.root.updateMatrixWorld()
    const values = []
    model.root.traverse((n) => values.push(...n.matrixWorld.elements))
    assert.ok(values.every(Number.isFinite))
    return values
  }
  const idle = snapshot(null)
  const poses = [
    idle,
    snapshot('arrival'),
    snapshot('victory'),
    snapshot(null, true),
    snapshot(null, true, true),
    snapshot(null, false, false, true),
  ]
  assert.equal(new Set(poses.map((p) => JSON.stringify(p))).size, 6, kind)
  assert.deepEqual(snapshot(null), idle, kind)
}
