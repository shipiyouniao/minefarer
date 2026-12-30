import * as T from 'three'

// The two chamfers and eight side panels retain the highlight of a rounded stone. The
// bottom is closed so the same geometry also works on rafters, railings and lifted tiles.
export function bevel(height, radius) {
  const shape = new T.BufferGeometry()
  const points = [],
    indices = []
  const h = height / 2
  const loop = (y, inset, r) => {
    const s = 0.5 - inset
    for (const [x, z] of [
      [s - r, s],
      [s, s - r],
      [s, -s + r],
      [s - r, -s],
      [-s + r, -s],
      [-s, -s + r],
      [-s, s - r],
      [-s + r, s],
    ])
      points.push(x, y, z)
  }
  loop(-h, 0, radius)
  loop(h - radius * 0.57, 0, radius)
  loop(h, radius * 0.48, radius * 0.58)
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8
    for (const k of [0, 8]) indices.push(k + i, k + j, k + i + 8, k + i + 8, k + j, k + j + 8)
    if (i > 0 && i < 7) indices.push(16, 16 + i, 17 + i, 0, i + 1, i)
  }
  shape.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  shape.setIndex(indices)
  shape.computeVertexNormals()
  shape.computeBoundingBox()
  return shape
}

// WebGL draws a whole batch at once. A mouse ray, however, only intersects a few of its
// members. Cache their world bounds with the same lifetime as the chunk's matrices.
const pickMesh = new T.Mesh(),
  matrix = new T.Matrix4(),
  hits = []
export function refreshBounds(mesh, slot) {
  const g = mesh.geometry
  if (!g.boundingBox) g.computeBoundingBox()
  const data = mesh.userData
  const list = (data.bounds ??= [])
  const set = (data.box ??= new T.Box3())
  set.makeEmpty()
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, matrix)
    const box = (list[i] ??= new T.Box3())
    box.copy(g.boundingBox).applyMatrix4(matrix)
    set.union(box)
  }
  slot.union(set)
  mesh.raycast = pickBatch
}

// Chunk instances already use absolute world coordinates and an untransformed parent.
// Keep the real mesh hit and instance id, including empty space inside bridges and doors.
function pickBatch(raycaster, results) {
  const data = this.userData
  if (!raycaster.ray.intersectsBox(data.box)) return
  pickMesh.geometry = this.geometry
  pickMesh.material = this.material
  for (let id = 0; id < this.count; id++) {
    if (!raycaster.ray.intersectsBox(data.bounds[id])) continue
    this.getMatrixAt(id, pickMesh.matrixWorld)
    pickMesh.raycast(raycaster, hits)
    for (const h of hits) {
      h.instanceId = id
      h.object = this
      results.push(h)
    }
    hits.length = 0
  }
}
