// Creates the Three.js geometry wrapper for an already sampled terrain grid.
// Three.js is injected by the caller so this module remains independently testable.
export function createTerrainGeometry(THREE, { pos, colr, uv, idx }) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colr, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(idx);
  geometry.computeVertexNormals();
  return geometry;
}
