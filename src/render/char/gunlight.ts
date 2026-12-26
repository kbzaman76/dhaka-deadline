/** The life clock also shines on the gun in my own hands: the baked gun material with one small lamp. Used by a single mesh, so its uniforms are simply set. */
import * as THREE from 'three';
import { bakedMaterial } from '../objects/mesh';

const lamp = { value: new THREE.Vector3() }, glow = { value: new THREE.Vector3() }, inv = new THREE.Quaternion();
let mat: THREE.MeshStandardMaterial | null = null;
function lit(): THREE.MeshStandardMaterial {
  if (mat) return mat; const src = bakedMaterial(), m = src.clone(); m.name = 'baked-clocklit'; m.customProgramCacheKey = () => src.customProgramCacheKey() + '-clocklit';
  m.onBeforeCompile = (s, r) => {
    src.onBeforeCompile(s, r); s.uniforms.uLamp = lamp; s.uniforms.uGlow = glow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLampN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLampN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uLamp, uGlow; varying vec3 vLampN;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ vec3 l = uLamp - vObj; float d2 = dot(l, l); totalEmissiveRadiance += (diffuseColor.rgb + 0.05) * uGlow * max(0.0, dot(normalize(vLampN), l) / sqrt(d2 + 1e-5) * 0.8 + 0.2) / (0.25 + d2 * 34.0) * (1.0 - smoothstep(0.12, 0.5, d2)); }');
  };
  return (mat = m);
}
/** p: the lamp in the space the gun hangs in; r, g, b times k: its light. */
export function lightGun(gun: THREE.Group, p: THREE.Vector3, r: number, g: number, b: number, k: number) {
  const mesh = gun.children[0] as THREE.Mesh, m = lit(); if (mesh.material !== m) mesh.material = m;
  lamp.value.copy(p).sub(gun.position).applyQuaternion(inv.copy(gun.quaternion).invert()); glow.value.set(r * k, g * k, b * k);
}
