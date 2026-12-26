/** Ground taken up by a match or a pastime, so that passers-by do not sit down in the middle of it. */
const taken: { x: number; z: number; cos: number; sin: number; u: number; v: number }[] = [];

export function claimGround(x: number, z: number, yaw: number, halfU: number, halfV: number): void {
  taken.push({ x, z, cos: Math.cos(yaw), sin: Math.sin(yaw), u: halfU, v: halfV });
}
export const inPlay = (x: number, z: number): boolean => taken.some((t) => {
  const dx = x - t.x, dz = z - t.z;
  return Math.abs(dx * t.cos - dz * t.sin) < t.u && Math.abs(dx * t.sin + dz * t.cos) < t.v;
});
