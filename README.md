# QA Engineering Portfolio

This repository contains three small QA portfolio projects for a healthcare-focused QA Engineer role. The applications are intentionally minimal: the priority is demonstrating test strategy, automation, reporting, permission coverage, failure recovery, and reproducible setup rather than production-scale features.

All data and scenarios use fictional healthcare records.

## Projects

### 1. [Claims & Billing API QA](./claims-billing-api-qa)

A small NestJS REST API for fictional insurance claims and billing.

Demonstrates:

- API testing with Vitest and Supertest
- Claim validation and coverage limits
- Role-based permissions
- Claim status transitions
- Bill calculations
- Payment idempotency and duplicate prevention
- OpenAPI documentation and Postman requests
- GitHub Actions CI

Verified:

- 2 unit tests passed
- 15 end-to-end tests passed
- Build and lint passed

### 2. [Patient Portal E2E QA](./patient-portal-e2e-qa)

A minimal fictional web portal where staff manage patient records, appointments, and bills.

Demonstrates:

- Browser automation with Playwright
- Login and invalid-credential testing
- Staff and administrator permissions
- Form validation
- Appointment and duplicate-submission checks
- Payment workflow testing
- HTML reports, traces, and failure screenshots
- GitHub Actions CI

Verified:

- 7 Chromium end-to-end tests passed

### 3. [Flutter Offline & Sync QA](./flutter-offline-sync-qa)

A small Flutter app for field workers recording fictional visits while offline and synchronizing them later.

Demonstrates:

- Shared-preferences persistence
- Offline visit creation
- App-restart persistence
- Simulated connectivity states
- Failed sync and retry behavior
- Idempotency-based duplicate prevention
- Flutter widget, unit, and integration test structure
- Android debug build
- GitHub Actions CI

Verified:

- 4 Flutter tests passed
- Flutter analysis passed
- Android debug APK built successfully
- TECNO BG6 running Android 13 was used for real-device installation

## Repository setup

Each project has an independent setup and README.

```powershell
cd claims-billing-api-qa
npm install
npm test
npm run test:e2e

cd ../patient-portal-e2e-qa
npm install
npx playwright install chromium
npm test

cd ../flutter-offline-sync-qa
flutter pub get
flutter test
flutter analyze
```

## Quality principles

- Tests prioritize business-risk coverage over application complexity.
- Negative and permission-violation cases are included.
- Failure behavior and reproducible steps are documented.
- Generated dependencies and build artifacts are excluded through `.gitignore`.
- Run the relevant tests manually before pushing.
- Device or environment limitations are recorded honestly.

`Local tests passed; GitHub Actions execution is currently blocked by an account billing issue.`
