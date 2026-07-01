/**
 * Contact Form — validated, rate-limited contact submission to the
 * serverless relay. See design "Contact Form" and Requirements 7.1, 7.2,
 * 7.3, 7.4, 7.5, 7.6, 7.7.
 *
 * - Req 7.1: name/email/message are required with max lengths 100/254/2000 —
 *   enforced entirely by the pure `validateContact` (imported, not
 *   reimplemented here).
 * - Req 7.2 / 7.3: `handleSubmit` always calls `event.preventDefault()` (so a
 *   controlled submit never navigates away), runs `validateContact` first,
 *   and — when invalid — sets `errors` from `result.errors` and returns
 *   without submitting. Each field renders its own inline
 *   `role="alert"` message keyed off `errors.<field>`.
 * - Req 7.4: on a valid submit (and no active cooldown), `submitting` is set
 *   to `true` — which disables the submit button and swaps its label to
 *   "Sending…" — before `fetch('/api/contact', ...)` is awaited. A
 *   client-side `AbortController` timeout at `SUBMIT_TIMEOUT_MS` (4500ms,
 *   deliberately just under the 5s confirmation budget so a timeout abort
 *   always resolves before the 5s window elapses) guards against a hung
 *   request; the `success` confirmation message is rendered as soon as the
 *   response resolves and parses as `{ ok: true }`.
 * - Req 7.5: any non-2xx response, an `{ ok: false }` body, an aborted
 *   request, or a thrown network error all funnel into the same failure
 *   path — set a descriptive `submitError` message and `submitting =
 *   false`, WITHOUT touching `name`/`email`/`message`/`honeypot` state, so
 *   field values are preserved and the button re-enables for a retry.
 * - Req 7.6: only the success path clears `name`/`email`/`message`/
 *   `honeypot` back to `''`.
 * - Req 7.7: success also sets `lastSubmitMs = Date.now()`, starting the
 *   cooldown; `isCooldownActive(lastSubmitMs, Date.now(), CONTACT_COOLDOWN_MS)`
 *   both disables the submit button while a cooldown is active and — if
 *   somehow invoked during the window anyway — short-circuits
 *   `handleSubmit` with a cooldown message instead of submitting. The
 *   `honeypot` field is a real, focusable-skippable text input
 *   (`tabIndex={-1}`, `autoComplete="off"`) visually moved off-screen via
 *   `.contact-honeypot` (`position: absolute; left: -9999px`, not
 *   `display:none`/`visibility:hidden`) so it stays in the accessibility
 *   tree layout but off the visible/tab-reachable canvas — a bot that fills
 *   every input will fill it, and `validateContact` silently rejects any
 *   submission where it is non-empty.
 */

import { useState } from 'react';
import {
  validateContact,
  isCooldownActive,
  CONTACT_COOLDOWN_MS,
} from '@logic/contact';
import type { ContactInput, ContactResponse } from '@/types';
import { SectionErrorBoundary } from './SectionErrorBoundary';
import './ContactForm.css';

/**
 * Client-side abort budget for the relay request, in ms. Kept comfortably
 * under the 5s confirmation window (Req 7.4) so a hung request is treated
 * as a failure well before the 5s deadline rather than at/after it.
 */
const SUBMIT_TIMEOUT_MS = 4500;

const CONFIRMATION_MESSAGE = 'Message sent! Thanks for reaching out — I will get back to you soon.';
const GENERIC_ERROR_MESSAGE = 'Sorry, your message could not be sent. Please try again.';
const COOLDOWN_MESSAGE = 'Thanks for your message. Please wait a bit before sending another.';

type FieldErrors = Partial<Record<'name' | 'email' | 'message', string>>;

/** Parse a relay response into a `ContactResponse`, treating a non-JSON or non-ok body as a failure. */
async function parseContactResponse(response: Response): Promise<ContactResponse> {
  try {
    const body = (await response.json()) as ContactResponse;
    if (!response.ok || !body.ok) {
      return { ok: false, error: body.error ?? GENERIC_ERROR_MESSAGE };
    }
    return body;
  } catch {
    return { ok: false, error: GENERIC_ERROR_MESSAGE };
  }
}

/**
 * Self-contained Contact Form Section — owns all form state internally, so
 * it takes no props.
 */
export function ContactForm(): JSX.Element {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [honeypot, setHoneypot] = useState('');

  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [cooldownMessage, setCooldownMessage] = useState<string | null>(null);
  const [lastSubmitMs, setLastSubmitMs] = useState<number>(0);

  const cooldownActive = isCooldownActive(
    lastSubmitMs,
    Date.now(),
    CONTACT_COOLDOWN_MS,
  );

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>): Promise<void> => {
    // Req 7.2: always prevent the native navigation, even before validating.
    event.preventDefault();

    const input: ContactInput = { name, email, message, honeypot };
    const result = validateContact(input);

    setConfirmation(null);
    setSubmitError(null);

    if (!result.valid) {
      // Req 7.2, 7.3: surface per-field inline errors, do not submit.
      setErrors(result.errors);
      return;
    }
    setErrors({});

    // Req 7.7: block resubmission while the cooldown is still active.
    if (isCooldownActive(lastSubmitMs, Date.now(), CONTACT_COOLDOWN_MS)) {
      setCooldownMessage(COOLDOWN_MESSAGE);
      return;
    }
    setCooldownMessage(null);

    setSubmitting(true);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), SUBMIT_TIMEOUT_MS);

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
        signal: controller.signal,
      });
      const parsed = await parseContactResponse(response);

      if (!parsed.ok) {
        // Req 7.5: descriptive error, preserve field values, re-enable button.
        setSubmitError(parsed.error ?? GENERIC_ERROR_MESSAGE);
        setSubmitting(false);
        return;
      }

      // Req 7.6: reset fields on success.
      setName('');
      setEmail('');
      setMessage('');
      setHoneypot('');
      // Req 7.7: start the cooldown window.
      setLastSubmitMs(Date.now());
      setConfirmation(CONFIRMATION_MESSAGE);
      setSubmitting(false);
    } catch {
      // Network error or abort: Req 7.5 failure path, values preserved.
      setSubmitError(GENERIC_ERROR_MESSAGE);
      setSubmitting(false);
    } finally {
      clearTimeout(timeoutId);
    }
  };

  return (
    <section id="contact" className="contact-section" aria-label="Contact the developer">
      <h2 className="contact-heading">Contact</h2>
      <form className="contact-form" onSubmit={handleSubmit} noValidate>
        <div className="contact-field">
          <label htmlFor="contact-name">Name</label>
          <input
            id="contact-name"
            name="name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'contact-name-error' : undefined}
          />
          {errors.name && (
            <p id="contact-name-error" className="contact-field-error" role="alert">
              <span aria-hidden="true">⚠ </span>
              {errors.name}
            </p>
          )}
        </div>

        <div className="contact-field">
          <label htmlFor="contact-email">Email</label>
          <input
            id="contact-email"
            name="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'contact-email-error' : undefined}
          />
          {errors.email && (
            <p id="contact-email-error" className="contact-field-error" role="alert">
              <span aria-hidden="true">⚠ </span>
              {errors.email}
            </p>
          )}
        </div>

        <div className="contact-field">
          <label htmlFor="contact-message">Message</label>
          <textarea
            id="contact-message"
            name="message"
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            aria-invalid={Boolean(errors.message)}
            aria-describedby={errors.message ? 'contact-message-error' : undefined}
          />
          {errors.message && (
            <p id="contact-message-error" className="contact-field-error" role="alert">
              <span aria-hidden="true">⚠ </span>
              {errors.message}
            </p>
          )}
        </div>

        {/* Req 7.7: honeypot anti-spam field. Kept in the DOM and in tab
            order semantics off, but moved off-screen via CSS rather than
            display:none/visibility:hidden so simple bots that fill every
            input still populate it. Real keyboard users tab past it. */}
        <div className="contact-honeypot" aria-hidden="true">
          <label htmlFor="contact-website">Website</label>
          <input
            id="contact-website"
            name="website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(event) => setHoneypot(event.target.value)}
          />
        </div>

        {submitError && (
          <p className="contact-submit-error" role="alert">
            <span aria-hidden="true">⚠ </span>
            {submitError}
          </p>
        )}
        {cooldownMessage && (
          <p className="contact-cooldown-message" role="status">
            {cooldownMessage}
          </p>
        )}
        {confirmation && (
          <p className="contact-confirmation" role="status">
            {confirmation}
          </p>
        )}

        <button
          type="submit"
          className="contact-submit-button"
          disabled={submitting || cooldownActive}
        >
          {submitting ? 'Sending…' : 'Send Message'}
        </button>
      </form>
    </section>
  );
}

/**
 * `ContactForm` pre-wrapped in a {@link SectionErrorBoundary} (Req 9.2) so a
 * render fault in this Section can't blank the rest of the portfolio when
 * assembled into the App shell (task 16.1). This is the default export; any
 * test importing the raw `ContactForm` named export above directly is
 * unaffected by this wrapping.
 */
function ContactFormWithErrorBoundary(): JSX.Element {
  return (
    <SectionErrorBoundary>
      <ContactForm />
    </SectionErrorBoundary>
  );
}

export default ContactFormWithErrorBoundary;
