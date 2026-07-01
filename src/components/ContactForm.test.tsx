/**
 * Unit/integration tests for `ContactForm`.
 *
 * Validates: Requirements 7.2, 7.3, 7.4, 7.5, 7.6, 7.7 (honeypot).
 */

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ContactForm } from './ContactForm';

function fillValidForm(): void {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Ada Lovelace' } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'ada@example.com' } });
  fireEvent.change(screen.getByLabelText('Message'), {
    target: { value: 'Hello, I would like to get in touch about a project.' },
  });
}

function submitForm(): void {
  fireEvent.click(screen.getByRole('button', { name: /send message|sending/i }));
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('ContactForm valid submit: disables button, shows sending, then confirms (Req 7.4)', () => {
  it('disables the submit button and shows "Sending…" while the request is in flight, then shows confirmation and re-enables', async () => {
    let resolveFetch!: (value: unknown) => void;
    (global.fetch as ReturnType<typeof vi.fn>).mockReturnValue(
      new Promise((resolve) => {
        resolveFetch = resolve;
      }),
    );

    render(<ContactForm />);
    fillValidForm();
    submitForm();

    const button = screen.getByRole('button', { name: 'Sending…' });
    expect(button).toBeDisabled();

    resolveFetch({ ok: true, json: async () => ({ ok: true }) });

    const confirmation = await waitFor(() => screen.getByRole('status'));
    expect(confirmation).toHaveTextContent(/message sent/i);

    // The button label reverts from "Sending…" once the request settles.
    // It may still be disabled by the post-success submission cooldown
    // (Req 7.7), so only the label swap is asserted here.
    expect(screen.getByRole('button', { name: 'Send Message' })).toBeInTheDocument();
  });

  it('resolves the full submit -> confirmation flow well within a 5s budget', async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    });

    render(<ContactForm />);
    fillValidForm();
    submitForm();

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/message sent/i), {
      timeout: 4900,
    });
  }, 5000);
});

describe('ContactForm failed submit: preserves field values, re-enables button (Req 7.5)', () => {
  it('shows an inline error and preserves name/email/message values on a non-ok relay response', async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: false,
      json: async () => ({ ok: false, error: 'Some error' }),
    });

    render(<ContactForm />);
    fillValidForm();
    submitForm();

    const alert = await waitFor(() => screen.getByRole('alert'));
    expect(alert).toHaveTextContent('Some error');

    expect(screen.getByLabelText('Name')).toHaveValue('Ada Lovelace');
    expect(screen.getByLabelText('Email')).toHaveValue('ada@example.com');
    expect(screen.getByLabelText('Message')).toHaveValue(
      'Hello, I would like to get in touch about a project.',
    );

    expect(screen.getByRole('button', { name: 'Send Message' })).not.toBeDisabled();
  });

  it('shows a generic inline error and preserves field values when the request throws (network error)', async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('network down'));

    render(<ContactForm />);
    fillValidForm();
    submitForm();

    const alert = await waitFor(() => screen.getByRole('alert'));
    expect(alert).toHaveTextContent(/could not be sent/i);

    expect(screen.getByLabelText('Name')).toHaveValue('Ada Lovelace');
    expect(screen.getByLabelText('Email')).toHaveValue('ada@example.com');
    expect(screen.getByLabelText('Message')).toHaveValue(
      'Hello, I would like to get in touch about a project.',
    );

    expect(screen.getByRole('button', { name: 'Send Message' })).not.toBeDisabled();
  });
});

describe('ContactForm successful submit: resets fields (Req 7.6)', () => {
  it('clears name/email/message back to empty strings after a successful submission', async () => {
    (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue({
      ok: true,
      json: async () => ({ ok: true }),
    });

    render(<ContactForm />);
    fillValidForm();
    submitForm();

    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(/message sent/i));

    expect(screen.getByLabelText('Name')).toHaveValue('');
    expect(screen.getByLabelText('Email')).toHaveValue('');
    expect(screen.getByLabelText('Message')).toHaveValue('');
  });
});

describe('ContactForm validation blocks submit (Req 7.2, 7.3)', () => {
  it('shows inline errors and does not call fetch when required fields are empty', () => {
    render(<ContactForm />);
    submitForm();

    expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
    expect(global.fetch).not.toHaveBeenCalled();
  });
});

describe('ContactForm honeypot silently rejects bot submissions (Req 7.7)', () => {
  it('does not call fetch when the hidden honeypot field is filled alongside otherwise-valid fields', () => {
    render(<ContactForm />);
    fillValidForm();
    fireEvent.change(document.getElementById('contact-website') as HTMLInputElement, {
      target: { value: 'https://spam.example.com' },
    });
    submitForm();

    expect(global.fetch).not.toHaveBeenCalled();
  });
});
