/** Where the sun stands, without three.js, for the workers. look.ts makes SUN_DIR of it. */
import { MAP_NAME } from '../../shared/map';
const [x, y, z] = MAP_NAME === 'city' ? [-0.7022, 0.5150, 0.4916] : [-0.8066, 0.4067, 0.4289], k = 1 / Math.sqrt(x * x + y * y + z * z);
export const SUN = { x: x * k, y: y * k, z: z * k } as const;
