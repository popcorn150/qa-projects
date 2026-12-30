# Claims & Billing API QA

A small NestJS REST API and automated QA project for fictional insurance claims and billing workflows.

## Purpose

This project demonstrates:

- API requirements analysis
- Positive and negative test design
- Role-based permission testing
- Claim status-transition testing
- Coverage-limit and billing validation
- Payment idempotency testing
- Automated regression testing with Vitest and Supertest
- CI and reproducible setup

## Scope

The API supports:

- Creating, listing, and retrieving fictional claims
- Approving or rejecting submitted claims
- Calculating a bill from a claim
- Recording patient payments
- Preventing duplicate or conflicting payments

This is a QA portfolio project. It uses fictional healthcare records and in-memory storage; it is not a production insurance system.

## Roles

Send `x-role` on requests:

| Role | Allowed operations |
| --- | --- |
| `billing-clerk` | Create claims, read claims, calculate bills, record payments |
| `claims-reviewer` | Read claims and approve or reject submitted claims |
| `admin` | All supported operations |

Without a role, protected requests return `401`. A valid but unauthorized role returns `403`.

## Business Rules

- Claim amounts must be positive and cannot exceed `10,000`.
- Required claim fields are `patientId`, `providerId`, `serviceDate`, `diagnosisCode`, and `amount`.
- Claims begin in `submitted`.
- A submitted claim can change only to `approved` or `rejected`.
- Rejected claims do not produce bills.
- Only approved claims can receive payments.
- Patient responsibility is 20% of the claim amount.
- Payments require an `idempotency-key` header.
- Reusing an idempotency key with the same amount returns the existing payment.
- Reusing a key with a different amount returns a duplicate-payment conflict.

## Setup

Requirements:

- Node.js 24 or newer
- npm 12 or newer

```powershell
cd claims-billing-api-qa
npm install
npm run start
```

The API listens at `http://localhost:3000`.

## Test Commands

```powershell
npm run test
npm run test:e2e
npm run test:cov
npm run build
npm run lint
```

## Automated Test Scenarios

The end-to-end suite covers:

- API root entry point
- Service health
- Valid claim creation
- Missing authentication
- Role enforcement
- Missing fields
- Zero and negative amounts
- Coverage-limit failures
- Claim status transitions
- Invalid status transitions
- Bill calculations
- Payment idempotency
- Conflicting idempotency-key reuse
- Missing payment idempotency key
- Submitted-claim payment rejection
- Unknown claim lookup

## Actual Results

Verified on 2026-12-29:

- `npm run build`: passed
- `npm run test:e2e`: 15 tests passed
- `npm run test`: 2 tests passed
- `npm run lint`: passed

The service is currently in-memory, so claims and payments reset whenever the process restarts.

## API Contract

See [openapi.yaml](openapi.yaml) for endpoint documentation.

## Postman

The collection in [postman/Claims-Billing-API.postman_collection.json](postman/Claims-Billing-API.postman_collection.json) provides example requests.

## Limitations

- No persistent database
- No real identity provider
- Role authentication is header-based mock authorization
- No real insurance eligibility or adjudication rules
- Patient responsibility is a fixed 20% for the portfolio scenario
