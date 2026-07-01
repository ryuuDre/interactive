/**
 * Pure logic for the Contact Form: field validation and submission cooldown.
 *
 * Framework-agnostic (no DOM / network) so it can be unit- and
 * property-tested in isolation. See design "Contact Form" and Requirements
 * 7.1, 7.2, 7.3, 7.7.
 *
 * Validates: Requirements 7.1, 7.2, 7.3, 7.7
 * Design: Property 9 (contact validation) and Property 10 (submission cooldown).
 */

import type { ContactInput, ValidationResult } from '@/types';

/** Maximum allowed length for the name field, in characters (Req 7.1). */
export const MAX_NAME_LENGTH = 100;
/** Maximum allowed length for the email field, in characters (Req 7.1). */
export const MAX_EMAIL_LENGTH = 254;
/** Maximum allowed length for the message field, in characters (Req 7.1). */
export const MAX_MESSAGE_LENGTH = 2000;

/**
 * Minimum submission cooldown window, in milliseconds (Req 7.7).
 *
 * The cooldown must be at least 30 seconds; this is the canonical window used
 * by the Contact Form.
 */
export const CONTACT_COOLDOWN_MS = 30_000;

/**
 * Email pattern enforcing the `[local]@[domain].[tld]` shape (Req 7.3):
 * a non-empty local part, an `@`, a non-empty domain, a `.`, and a non-empty
 * top-level domain, with no whitespace or extra `@` characters in any segment.
 */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Returns true when the trimmed string is empty (empty or whitespace-only). */
function isBlank(value: string): boolean {
  return value.trim().length === 0;
}

/**
 * Validate raw contact form input.
 *
 * Rules:
 * - `name`, `email`, and `message` are required; each is an error when empty or
 *   whitespace-only (Req 7.2).
 * - Each field has a maximum length — name 100, email 254, message 2000 — and
 *   is an error when exceeded (Req 7.1).
 * - `email` must match the `[local]@[domain].[tld]` pattern (Req 7.3). The
 *   required (empty) check takes precedence over the pattern check.
 * - A non-empty `honeypot` marks the submission invalid as a silent anti-spam
 *   rejection (Req 7.7) but does not surface a per-field error message.
 *
 * `valid` is `true` if and only if all required fields are present and within
 * length, the email is well-formed, and the honeypot is empty.
 *
 * @param input - The raw contact form input including the honeypot field.
 * @returns A {@link ValidationResult} with per-field error messages and the
 *   overall validity flag.
 */
export function validateContact(input: ContactInput): ValidationResult {
  const errors: ValidationResult['errors'] = {};

  // Name: required, then length.
  if (isBlank(input.name)) {
    errors.name = 'Name is required.';
  } else if (input.name.length > MAX_NAME_LENGTH) {
    errors.name = `Name must be at most ${MAX_NAME_LENGTH} characters.`;
  }

  // Email: required, then length, then pattern.
  if (isBlank(input.email)) {
    errors.email = 'Email is required.';
  } else if (input.email.length > MAX_EMAIL_LENGTH) {
    errors.email = `Email must be at most ${MAX_EMAIL_LENGTH} characters.`;
  } else if (!EMAIL_PATTERN.test(input.email)) {
    errors.email = 'Enter a valid email address.';
  }

  // Message: required, then length.
  if (isBlank(input.message)) {
    errors.message = 'Message is required.';
  } else if (input.message.length > MAX_MESSAGE_LENGTH) {
    errors.message = `Message must be at most ${MAX_MESSAGE_LENGTH} characters.`;
  }

  // Honeypot: a non-empty value silently invalidates the submission without a
  // visible per-field error.
  const honeypotFilled = input.honeypot.length > 0;

  const valid = Object.keys(errors).length === 0 && !honeypotFilled;

  return { valid, errors };
}

/**
 * Determine whether the submission cooldown is still active.
 *
 * @param lastSubmitMs - Timestamp of the last successful submission, in ms.
 * @param nowMs - Current time, in ms.
 * @param cooldownMs - Cooldown window length, in ms (at least
 *   {@link CONTACT_COOLDOWN_MS}).
 * @returns `true` if and only if the elapsed time (`nowMs - lastSubmitMs`) is
 *   strictly less than `cooldownMs`.
 */
export function isCooldownActive(
  lastSubmitMs: number,
  nowMs: number,
  cooldownMs: number,
): boolean {
  return nowMs - lastSubmitMs < cooldownMs;
}
