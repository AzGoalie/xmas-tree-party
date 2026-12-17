export interface StripePattern {
  color: string;
  spacing: number;
  thickness: number; // Percentage of the space between stripe centers.
  direction: -1 | 0 | 1;
}

// Each diagonal travels exactly one stripe spacing across the texture.
// Its far edge therefore joins the next stripe at the same height.
export function stripeBands(height: number, pattern: StripePattern) {
  const { spacing, thickness, direction } = pattern;
  const drop = direction * spacing;
  const size = (spacing * thickness) / 100;
  const center = height / 2 - drop / 2 - size / 2;
  const count = Math.ceil(height / (2 * spacing)) + 1;
  return Array.from({ length: 2 * count + 1 }, (_, i) => {
    const left = center + (i - count) * spacing;
    return { left, right: left + drop, size };
  });
}
