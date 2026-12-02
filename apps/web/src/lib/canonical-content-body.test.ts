import { describe, expect, it } from "vitest";

import {
  MAX_CANONICAL_BODY_CHARACTERS,
  canonicalContentExcerpt,
  normalizeAndValidateCanonicalBody,
} from "@/lib/canonical-content-body";

describe("canonical body normalization", () => {
  it("creates excerpts at Unicode code-point boundaries", () => {
    const body = `${"a".repeat(159)}😀trailing`;

    expect(canonicalContentExcerpt(body)).toBe(`${"a".repeat(159)}😀`);
    expect(Array.from(canonicalContentExcerpt(body))).toHaveLength(160);
  });

  it.each([
    [MAX_CANONICAL_BODY_CHARACTERS - 1, null],
    [MAX_CANONICAL_BODY_CHARACTERS, null],
    [
      MAX_CANONICAL_BODY_CHARACTERS + 1,
      "Content body must contain at most 10000 characters",
    ],
  ] as const)("counts %i non-BMP code points", (count, expectedError) => {
    const result = normalizeAndValidateCanonicalBody(`\u0085${"😀".repeat(count)}\u3000`);

    expect(result.characterCount).toBe(count);
    expect(result.normalizedBody).toBe("😀".repeat(count));
    expect(result.error).toBe(expectedError);
  });

  it("normalizes newlines and rejects internal C0 controls except tab and newline", () => {
    expect(normalizeAndValidateCanonicalBody("  first\r\nsecond\rthird\t  ")).toEqual({
      normalizedBody: "first\nsecond\nthird",
      characterCount: 18,
      error: null,
    });
    expect(normalizeAndValidateCanonicalBody("valid\u0000body").error).toBe(
      "Content body contains an unsupported control character",
    );
    expect(normalizeAndValidateCanonicalBody("valid\u000bbody").error).toBe(
      "Content body contains an unsupported control character",
    );
  });
});
