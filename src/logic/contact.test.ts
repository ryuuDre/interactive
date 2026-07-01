import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  isCooldownActive,
  MAX_EMAIL_LENGTH,
  MAX_MESSAGE_LENGTH,
  MAX_NAME_LENGTH,
  validateContact,
} from './contact';
import type { ContactInput } from '@/types';

// ---------------------------------------------------------------------------
// Shared arbitraries
// ---------------------------------------------------------------------------

const ALNUM = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/** Non-blank alphanumeric string of a given length range (never whitespace-only). */
function alnumString(minLength: number, maxLength: number): fc.Arbitrary<string> {
  return fc.stringOf(fc.constantFrom(...ALNUM.split('')), { minLength, maxLength });
}

const validNameArb = alnumString(1, MAX_NAME_LENGTH);
const validMessageArb = alnumString(1, MAX_MESSAGE_LENGTH);

/** Well-formed `[local]@[domain].[tld]` email, always well within MAX_EMAIL_LENGTH. */
const validEmailArb: fc.Arbitrary<string> = fc
  .tuple(
    alnumString(1, 20),
    alnumString(1, 20),
    fc.stringOf(fc.constantFrom(...'abcdefghijklmnopqrstuvwxyz'.split('')), {
      minLength: 2,
      maxLength: 6,
    }),
  )
  .map(([local, domain, tld]) => `${local}@${domain}.${tld}`);

/** Whitespace-only string, including the empty string. */
const whitespaceOnlyArb: fc.Arbitrary<string> = fc.stringOf(
  fc.constantFrom(' ', '\t', '\n', '\r'),
  { minLength: 0, maxLength: 10 },
);

const tooLongNameArb = alnumString(MAX_NAME_LENGTH + 1, MAX_NAME_LENGTH + 50);
const tooLongMessageArb = alnumString(MAX_MESSAGE_LENGTH + 1, MAX_MESSAGE_LENGTH + 100);

/** Well-formed pattern-wise, but longer than MAX_EMAIL_LENGTH (isolates the length rule). */
const tooLongEmailArb: fc.Arbitrary<string> = alnumString(
  MAX_EMAIL_LENGTH + 1,
  MAX_EMAIL_LENGTH + 50,
).map((local) => `${local}@example.com`);

/** Non-empty strings that do not match the `[local]@[domain].[tld]` email pattern. */
const malformedEmailArb: fc.Arbitrary<string> = fc.oneof(
  // Missing '@' entirely.
  alnumString(1, 30),
  // Has '@' but no '.' in the domain part.
  fc.tuple(alnumString(1, 10), alnumString(1, 10)).map(([l, d]) => `${l}@${d}`),
  // Contains whitespace.
  fc
    .tuple(alnumString(1, 5), alnumString(1, 5), alnumString(1, 10), fc.constantFrom('a', 'io'))
    .map(([a, b, domain, tld]) => `${a} ${b}@${domain}.${tld}`),
);

/** A known-valid ContactInput: passes every rule. */
const validInputArb: fc.Arbitrary<ContactInput> = fc.record({
  name: validNameArb,
  email: validEmailArb,
  message: validMessageArb,
  honeypot: fc.constant(''),
});

// Feature: interactive-developer-portfolio, Property 9: Contact validation accepts only well-formed input
describe('validateContact', () => {
  it('reports an error for name/email/message independently when empty or whitespace-only', () => {
    fc.assert(
      fc.property(whitespaceOnlyArb, validEmailArb, validMessageArb, (blank, email, message) => {
        const result = validateContact({ name: blank, email, message, honeypot: '' });
        expect(result.errors.name).toBeDefined();
        expect(result.valid).toBe(false);
      }),
      { numRuns: 100 },
    );

    fc.assert(
      fc.property(validNameArb, whitespaceOnlyArb, validMessageArb, (name, blank, message) => {
        const result = validateContact({ name, email: blank, message, honeypot: '' });
        expect(result.errors.email).toBeDefined();
        expect(result.valid).toBe(false);
      }),
      { numRuns: 100 },
    );

    fc.assert(
      fc.property(validNameArb, validEmailArb, whitespaceOnlyArb, (name, email, blank) => {
        const result = validateContact({ name, email, message: blank, honeypot: '' });
        expect(result.errors.message).toBeDefined();
        expect(result.valid).toBe(false);
      }),
      { numRuns: 100 },
    );
  });

  it('reports a length error for name/email/message independently when exceeding their maximum length', () => {
    fc.assert(
      fc.property(tooLongNameArb, validEmailArb, validMessageArb, (name, email, message) => {
        const result = validateContact({ name, email, message, honeypot: '' });
        expect(result.errors.name).toBeDefined();
        expect(result.valid).toBe(false);
      }),
      { numRuns: 100 },
    );

    fc.assert(
      fc.property(validNameArb, tooLongEmailArb, validMessageArb, (name, email, message) => {
        const result = validateContact({ name, email, message, honeypot: '' });
        expect(result.errors.email).toBeDefined();
        expect(result.valid).toBe(false);
      }),
      { numRuns: 100 },
    );

    fc.assert(
      fc.property(validNameArb, validEmailArb, tooLongMessageArb, (name, email, message) => {
        const result = validateContact({ name, email, message, honeypot: '' });
        expect(result.errors.message).toBeDefined();
        expect(result.valid).toBe(false);
      }),
      { numRuns: 100 },
    );
  });

  it('enforces the email pattern: malformed non-empty emails always error, well-formed emails never do', () => {
    fc.assert(
      fc.property(validNameArb, malformedEmailArb, validMessageArb, (name, email, message) => {
        const result = validateContact({ name, email, message, honeypot: '' });
        expect(result.errors.email).toBeDefined();
        expect(result.valid).toBe(false);
      }),
      { numRuns: 100 },
    );

    fc.assert(
      fc.property(validNameArb, validEmailArb, validMessageArb, (name, email, message) => {
        const result = validateContact({ name, email, message, honeypot: '' });
        expect(result.errors.email).toBeUndefined();
      }),
      { numRuns: 100 },
    );
  });

  it('rejects any submission with a non-empty honeypot, regardless of otherwise-valid fields', () => {
    fc.assert(
      fc.property(validInputArb, fc.string({ minLength: 1, maxLength: 20 }), (base, honeypot) => {
        const result = validateContact({ ...base, honeypot });
        expect(result.valid).toBe(false);
      }),
      { numRuns: 100 },
    );
  });

  it('is valid if and only if all fields are non-blank, within length, email is well-formed, and honeypot is empty', () => {
    // Known-valid inputs are always valid with no errors.
    fc.assert(
      fc.property(validInputArb, (input) => {
        const result = validateContact(input);
        expect(result.valid).toBe(true);
        expect(result.errors).toEqual({});
      }),
      { numRuns: 100 },
    );

    // Any single rule violation, applied on top of an otherwise-valid input, makes it invalid.
    const violationArb = fc.oneof(
      whitespaceOnlyArb.map((v) => (input: ContactInput) => ({ ...input, name: v })),
      whitespaceOnlyArb.map((v) => (input: ContactInput) => ({ ...input, email: v })),
      whitespaceOnlyArb.map((v) => (input: ContactInput) => ({ ...input, message: v })),
      tooLongNameArb.map((v) => (input: ContactInput) => ({ ...input, name: v })),
      tooLongEmailArb.map((v) => (input: ContactInput) => ({ ...input, email: v })),
      tooLongMessageArb.map((v) => (input: ContactInput) => ({ ...input, message: v })),
      malformedEmailArb.map((v) => (input: ContactInput) => ({ ...input, email: v })),
      fc
        .string({ minLength: 1, maxLength: 20 })
        .map((v) => (input: ContactInput) => ({ ...input, honeypot: v })),
    );

    fc.assert(
      fc.property(validInputArb, violationArb, (base, applyViolation) => {
        const mutated = applyViolation(base);
        const result = validateContact(mutated);
        expect(result.valid).toBe(false);
      }),
      { numRuns: 100 },
    );
  });
});

// Feature: interactive-developer-portfolio, Property 10: Submission cooldown is enforced for the full window
describe('isCooldownActive', () => {
  it('is active if and only if the elapsed time is strictly less than the cooldown window', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -1_000_000_000, max: 1_000_000_000 }),
        fc.integer({ min: -1_000_000_000, max: 1_000_000_000 }),
        fc.integer({ min: 1, max: 1_000_000_000 }),
        (lastSubmitMs, nowMs, cooldownMs) => {
          const elapsed = nowMs - lastSubmitMs;
          expect(isCooldownActive(lastSubmitMs, nowMs, cooldownMs)).toBe(elapsed < cooldownMs);
        },
      ),
      { numRuns: 100 },
    );
  });

  it('is inactive exactly at the boundary (elapsed === cooldownMs) and active one ms before it', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -1_000_000_000, max: 1_000_000_000 }),
        fc.integer({ min: 1, max: 1_000_000_000 }),
        (lastSubmitMs, cooldownMs) => {
          const atBoundary = lastSubmitMs + cooldownMs;
          const justBefore = atBoundary - 1;
          expect(isCooldownActive(lastSubmitMs, atBoundary, cooldownMs)).toBe(false);
          expect(isCooldownActive(lastSubmitMs, justBefore, cooldownMs)).toBe(true);
        },
      ),
      { numRuns: 100 },
    );
  });
});
