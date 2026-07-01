/**
 * Serverless contact relay: `POST /api/contact`.
 *
 * Validates the incoming request with the same pure `validateContact` logic
 * used by the client-side Contact Form, then forwards the message to an
 * email service. This keeps the email service credentials (an API key read
 * from an environment variable) entirely server-side — they are never sent
 * to, or readable by, the client (Req 7.5).
 *
 * Written as a framework-agnostic Node-style handler `(req, res)` rather
 * than importing `@vercel/node` types, since no serverless platform is
 * currently configured for this project (no `vercel.json` / `netlify.toml`).
 * This signature is structurally compatible with both Vercel's and
 * Netlify's Node function conventions, so it can be adopted by either
 * without a new dependency.
 *
 * See design.md "Contact Relay Contract" and "Integration layer".
 * Validates: Requirements 7.4, 7.5
 */

import { validateContact } from '../src/logic/contact';
import type { ContactRequest, ContactResponse } from '../src/types';

/**
 * Minimal structural request type covering what this handler needs.
 * Deliberately permissive so it is compatible with the Node request shape
 * used by Vercel, Netlify, and plain `http.IncomingMessage`-based runtimes.
 */
interface RelayRequest {
  method?: string;
  body?: unknown;
}

/**
 * Minimal structural response type covering what this handler needs.
 */
interface RelayResponse {
  status(code: number): RelayResponse;
  json(body: ContactResponse): void;
}

/** Narrow an unknown request body to the `ContactRequest` shape. */
function isContactRequestShape(value: unknown): value is ContactRequest {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.name === 'string' &&
    typeof candidate.email === 'string' &&
    typeof candidate.message === 'string' &&
    typeof candidate.honeypot === 'string'
  );
}

/** Aggregate per-field validation errors into a single readable message. */
function summarizeErrors(errors: Partial<Record<'name' | 'email' | 'message', string>>): string {
  const messages = Object.values(errors).filter((message): message is string => Boolean(message));
  return messages.length > 0 ? messages.join(' ') : 'Invalid submission.';
}

/**
 * Send the validated contact message via the configured email service.
 *
 * Integration point: reads the email service API key from the
 * `EMAIL_SERVICE_API_KEY` environment variable (e.g. a Resend or SendGrid
 * key per design.md's technology table). The key is read only from
 * `process.env` on the server and is never included in any response body,
 * so it cannot leak to the client (Req 7.5).
 *
 * No email service is wired up in this project yet, so when the API key is
 * unset this deliberately returns a 500 ("service not configured") rather
 * than silently simulating success. Silently succeeding would let the
 * Contact Form report a false positive to a real Visitor whose message was
 * never actually sent, which is worse than a visible, honest failure during
 * local development or an incomplete deployment.
 */
async function sendContactEmail(input: ContactRequest): Promise<void> {
  const apiKey = process.env.EMAIL_SERVICE_API_KEY;
  if (!apiKey) {
    throw new EmailServiceNotConfiguredError();
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: process.env.CONTACT_FROM_ADDRESS ?? 'portfolio@example.com',
      to: process.env.CONTACT_TO_ADDRESS ?? 'portfolio@example.com',
      subject: `New portfolio contact message from ${input.name}`,
      reply_to: input.email,
      text: input.message,
    }),
  });

  if (!response.ok) {
    throw new Error(`Email service responded with status ${response.status}`);
  }
}

/** Thrown when the email service integration is not configured. */
class EmailServiceNotConfiguredError extends Error {
  constructor() {
    super('Email service is not configured.');
  }
}

/**
 * `POST /api/contact` handler.
 *
 * - Non-POST methods receive 405.
 * - A malformed or invalid body receives 400 with `{ ok: false, error }`.
 * - An upstream email-service failure receives 500 with `{ ok: false, error }`.
 * - A successful send receives 200 with `{ ok: true }`.
 */
export default async function handler(req: RelayRequest, res: RelayResponse): Promise<void> {
  if (req.method !== 'POST') {
    res.status(405).json({ ok: false, error: 'Method not allowed.' });
    return;
  }

  if (!isContactRequestShape(req.body)) {
    res.status(400).json({ ok: false, error: 'Malformed request body.' });
    return;
  }

  const input = req.body;
  const result = validateContact(input);
  if (!result.valid) {
    res.status(400).json({ ok: false, error: summarizeErrors(result.errors) });
    return;
  }

  try {
    await sendContactEmail(input);
  } catch (error) {
    const message =
      error instanceof EmailServiceNotConfiguredError
        ? 'Email service is not configured.'
        : 'Failed to send message. Please try again later.';
    // Log the underlying cause server-side only; never include it (or the
    // API key) in the client-visible response.
    console.error('[api/contact] email send failed:', error);
    res.status(500).json({ ok: false, error: message });
    return;
  }

  res.status(200).json({ ok: true });
}
