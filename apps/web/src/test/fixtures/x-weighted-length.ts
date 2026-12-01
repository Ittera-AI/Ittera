const TRANSFORMED_URL_LENGTH = 23;
const SINGLE_WEIGHT_RANGES = [
  [0x0000, 0x10ff],
  [0x2000, 0x200d],
  [0x2010, 0x201f],
  [0x2032, 0x2037],
] as const;
const URL_PATTERN = /https?:\/\/[^\s]+/gu;
const EMOJI_SEQUENCE = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20e3/u;
const graphemeSegmenter = new Intl.Segmenter("en", { granularity: "grapheme" });

function codePointWeight(codePoint: number) {
  return SINGLE_WEIGHT_RANGES.some(
    ([start, end]) => codePoint >= start && codePoint <= end,
  ) ? 1 : 2;
}

function weightedTextLength(value: string) {
  let total = 0;
  for (const { segment } of graphemeSegmenter.segment(value)) {
    const codePoints = Array.from(segment);
    if (codePoints.length > 1 && EMOJI_SEQUENCE.test(segment)) {
      total += 2;
      continue;
    }
    for (const character of codePoints) {
      total += codePointWeight(character.codePointAt(0)!);
    }
  }
  return total;
}

export function xWeightedLength(value: string) {
  let total = 0;
  let cursor = 0;
  for (const match of value.matchAll(URL_PATTERN)) {
    const index = match.index ?? cursor;
    total += weightedTextLength(value.slice(cursor, index));
    total += TRANSFORMED_URL_LENGTH;
    cursor = index + match[0].length;
  }
  return total + weightedTextLength(value.slice(cursor));
}
