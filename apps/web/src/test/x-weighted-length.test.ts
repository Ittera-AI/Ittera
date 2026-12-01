import { describe, expect, it } from "vitest";

import { xWeightedLength } from "@/test/fixtures/x-weighted-length";

describe("B2 X weighted-length fixture", () => {
  it.each([
    ["em dash", "—", 1],
    ["zero-width joiner", "\u200d", 1],
    ["ZWJ emoji composition", "👩‍💻", 2],
    ["CJK", "你好", 4],
    ["URL", "https://example.com/path", 23],
    ["mixed text", "mixed — 👩‍💻 你好 https://example.com/path", 39],
  ])("matches twitter-text-parser 3.0.0 for %s", (_label, value, expected) => {
    expect(xWeightedLength(value as string)).toBe(expected);
  });
});
