export const MAX_CANONICAL_BODY_CHARACTERS = 10_000;

const PYTHON_EDGE_WHITESPACE =
  /^[\u0009-\u000d\u001c-\u0020\u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+|[\u0009-\u000d\u001c-\u0020\u0085\u00a0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+$/gu;

export type CanonicalBodyValidation = {
  normalizedBody: string;
  characterCount: number;
  error: string | null;
};

export function canonicalContentExcerpt(value: string, maximumCodePoints = 160) {
  return Array.from(value).slice(0, maximumCodePoints).join("");
}

export function normalizeAndValidateCanonicalBody(value: string): CanonicalBodyValidation {
  const normalizedBody = value
    .replace(/\r\n?/gu, "\n")
    .replace(PYTHON_EDGE_WHITESPACE, "");
  const characters = Array.from(normalizedBody);
  const characterCount = characters.length;

  if (characterCount === 0) {
    return {
      normalizedBody,
      characterCount,
      error: "Content body must not be empty",
    };
  }
  if (characterCount > MAX_CANONICAL_BODY_CHARACTERS) {
    return {
      normalizedBody,
      characterCount,
      error: `Content body must contain at most ${MAX_CANONICAL_BODY_CHARACTERS} characters`,
    };
  }
  if (characters.some((character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    return codePoint < 32 && character !== "\t" && character !== "\n";
  })) {
    return {
      normalizedBody,
      characterCount,
      error: "Content body contains an unsupported control character",
    };
  }

  return { normalizedBody, characterCount, error: null };
}
