// How far away things beside the road are drawn in full. No three.js, no page but for the question whether this is a phone.
import { phone } from '../env.js';

/** How far away the near shapes of plants and the grass go. The picture's quality sets it. */
export const reach = { near: phone ? 28 : 75, grass: phone ? 0 : 58 };
