export const MIN_TEXT_SCALE = 0.75;
export const MAX_TEXT_SCALE = 1.25;
export const isTextScale = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= MIN_TEXT_SCALE &&
  value <= MAX_TEXT_SCALE;
export const textScale = (value: unknown) => (isTextScale(value) ? value : 1);
export const stepTextScale = (value: unknown, step: number) =>
  Math.min(
    MAX_TEXT_SCALE,
    Math.max(MIN_TEXT_SCALE, Math.round((textScale(value) + step) * 100) / 100),
  );
