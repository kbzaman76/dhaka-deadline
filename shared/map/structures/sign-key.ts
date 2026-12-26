/** Boards with the same text and about the same shape (width / height) share one painting. */
export const signKey = (t: string, ar: number) => t + '|' + Math.round(Math.log2(Math.max(0.05, ar)) * 4);
