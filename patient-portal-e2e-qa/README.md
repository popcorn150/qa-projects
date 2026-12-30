# Patient Portal E2E QA

A small fictional patient portal and Playwright QA project.

## Purpose

This project demonstrates browser-based testing for:

- Authentication and invalid credentials
- Staff and administrator permissions
- Fictional patient record creation
- Appointment form validation and duplicate prevention
- Bill payment validation
- Logout behavior
- HTML reports, traces, and screenshots on failure

The application is intentionally minimal and uses fictional healthcare records only.

## Run locally

Requirements:

- Node.js 24 or newer
- npm 12 or newer

```powershell
cd patient-portal-e2e-qa
npm install
npm start
```

Open `http://localhost:4173`.

Demo credentials:

| Username | Password | Role |
| --- | --- | --- |
| `staff` | `demo123` | Staff |
| `admin` | `demo123` | Administrator |

## Run Playwright

```powershell
npx playwright install chromium
npm test
npm run test:headed
npm run test:report
```

Playwright starts and stops the portal automatically. The HTML report is available through `npm run test:report`.

## Test coverage

The suite covers:

- Invalid login credentials
- Staff access restrictions
- Administrator patient creation
- Required appointment fields
- Duplicate appointment rejection
- Successful and over-balance payments
- Logout behavior

## Actual results

Verified on 2026-12-30:

- 7 Playwright Chromium tests passing
- HTML report generated
- Failure traces and screenshots enabled

## Limitations

- In-memory storage resets when the server restarts
- Demo credentials are fixed
- No real identity provider
- No database or production deployment
- One fictional patient and bill are seeded at startup
