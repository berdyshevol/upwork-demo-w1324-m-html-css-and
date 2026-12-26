export interface Moment {
  label: string;
  /** Age at which the moment happens, in years. */
  age: number;
  /** Clock duration of the moment, in years. */
  years: number;
}

export interface Finding {
  title: string;
  a: Moment;
  b: Moment;
  text: string;
}

/**
 * Felt length under the proportional model: an interval feels as long as
 * its share of the life lived so far (duration / age).
 */
export function feltLength(m: Moment): number {
  return m.years / Math.max(m.age, 0.5);
}

export const FINDINGS: Finding[] = [
  {
    title: "A month at five weighs the same as a year at sixty",
    a: { label: "One month at age 5", age: 5, years: 1 / 12 },
    b: { label: "One year at age 60", age: 60, years: 1 },
    text:
      "At five, a month is 1/60 of everything you have ever lived. At sixty, a whole year is also 1/60. Measured against the life behind it, the two feel the same length.",
  },
  {
    title: "Half your felt life is over by eighteen",
    a: { label: "Ages 1 to 18", age: 1, years: 17 },
    b: { label: "Ages 18 to 90", age: 18, years: 72 },
    text:
      "If each moment feels as long as its share of the life so far, felt time grows with the logarithm of age. ln(18) ≈ 2.9 against ln(90/18) ≈ 1.6: the first eighteen years carry almost two thirds of a ninety-year life's felt length.",
  },
  {
    title: "Why a childhood summer felt endless",
    a: { label: "One summer at age 8", age: 8, years: 0.25 },
    b: { label: "One year at age 40", age: 40, years: 1 },
    text:
      "Three months at eight are 1/32 of your life; a full year at forty is only 1/40. That summer holiday genuinely felt longer than the entire year you are living now — no wonder it seemed to never end.",
  },
];
