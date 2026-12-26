/** Joints of the fighters. The order is shared with src/render/char/rig.ts and must not change. */
export const JOINTS = ['Hips', 'Abdomen', 'Torso', 'Chest', 'Neck', 'Head',
  'ShoulderL', 'UpperArmL', 'LowerArmL', 'TwistL', 'WristL', 'FingersL', 'TipsL', 'ThumbL', 'ThumbTipL',
  'ShoulderR', 'UpperArmR', 'LowerArmR', 'TwistR', 'WristR', 'FingersR', 'TipsR', 'ThumbR', 'ThumbTipR', 'IndexR', 'IndexTipR',
  'UpperLegL', 'LowerLegL', 'FootL', 'UpperLegR', 'LowerLegR', 'FootR'];
export const PARENT = [-1, 0, 1, 2, 3, 4,
  3, 6, 7, 8, 8, 10, 11, 10, 13,
  3, 15, 16, 17, 17, 19, 20, 19, 22, 19, 24,
  0, 26, 27, 0, 29, 30];
export const J = Object.fromEntries(JOINTS.map((n, i) => [n, i]));
/** Extra matrices after the joints: props that the runtime shows by giving them a real matrix (zero scale hides them). */
export const PROP = { syringe: JOINTS.length, magazine: JOINTS.length + 1, grenade: JOINTS.length + 2 };
