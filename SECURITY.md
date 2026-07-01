# Security Policy

## Reporting a Vulnerability

If you discover a security vulnerability in this project (e.g. in the contact form relay in `api/contact.ts`, dependency vulnerabilities, or client-side data exposure), please report it privately rather than opening a public issue.

- Use GitHub's [private vulnerability reporting](../../security/advisories/new) for this repository, if enabled, or
- Contact the maintainer directly through the contact details on the deployed portfolio site.

Please include:

- A description of the vulnerability and its potential impact
- Steps to reproduce
- Any relevant logs, screenshots, or proof-of-concept code

We'll acknowledge reports as soon as possible and keep you updated as the issue is triaged and fixed. Please give us reasonable time to address the issue before any public disclosure.

## Supported Versions

This project does not currently maintain multiple release branches; security fixes are applied to the `main` branch.

## Scope Notes

- The contact form relay (`api/contact.ts`) keeps email service credentials server-side; if you find a way to exfiltrate credentials or bypass validation/rate limiting, that's in scope.
- Dependency vulnerabilities flagged by `npm audit` or Dependabot are welcome as reports if they're exploitable in this project's usage.
