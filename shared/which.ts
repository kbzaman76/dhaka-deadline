/** Which map this program plays: 'city' is Dhaka and what you get without asking, 'island' the first map. Set globalThis.DEADLINE_MAP (or the env var of that name) before this module loads. */
const g = globalThis as { DEADLINE_MAP?: string; process?: { env?: Record<string, string | undefined> } };
export const MAP_NAME = (g.DEADLINE_MAP ?? g.process?.env?.DEADLINE_MAP ?? 'city') as 'city' | 'island';
