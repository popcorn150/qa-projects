import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';

describe('Claims and billing API (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const validClaim = {
    patientId: 'fictional-patient-001',
    providerId: 'fictional-provider-001',
    serviceDate: '2026-12-29',
    amount: 1000,
    diagnosisCode: 'Z00.00',
  };

  async function createClaim() {
    const response = await request(app.getHttpServer())
      .post('/claims')
      .set('x-role', 'billing-clerk')
      .send(validClaim)
      .expect(201);
    return response.body;
  }

  async function approveClaim(id: string) {
    await request(app.getHttpServer())
      .patch(`/claims/${id}/status`)
      .set('x-role', 'claims-reviewer')
      .send({ status: 'approved' })
      .expect(200);
  }

  it('returns service health', async () => {
    await request(app.getHttpServer()).get('/health').expect(200, { status: 'ok' });
  });

  it('provides a root entry point', async () => {
    await request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          name: 'Claims & Billing API QA',
          status: 'ok',
        }),
      );
  });

  it('creates a valid fictional claim', async () => {
    const claim = await createClaim();
    expect(claim).toMatchObject({
      patientId: validClaim.patientId,
      amount: validClaim.amount,
      status: 'submitted',
    });
  });

  it('rejects an unauthenticated claim request', async () => {
    await request(app.getHttpServer())
      .post('/claims')
      .send(validClaim)
      .expect(401)
      .expect(({ body }) => expect(body.code).toBe('UNAUTHORIZED'));
  });

  it('enforces role-based permissions', async () => {
    await request(app.getHttpServer())
      .post('/claims')
      .set('x-role', 'claims-reviewer')
      .send(validClaim)
      .expect(403)
      .expect(({ body }) => expect(body.code).toBe('FORBIDDEN'));
  });

  it('rejects missing required fields', async () => {
    await request(app.getHttpServer())
      .post('/claims')
      .set('x-role', 'billing-clerk')
      .send({ patientId: 'fictional-patient-001' })
      .expect(400)
      .expect(({ body }) =>
        expect(body.code).toBe('VALIDATION_ERROR'),
      );
  });

  it('rejects zero and negative amounts', async () => {
    for (const amount of [0, -25]) {
      await request(app.getHttpServer())
        .post('/claims')
        .set('x-role', 'billing-clerk')
        .send({ ...validClaim, amount })
        .expect(400);
    }
  });

  it('rejects claims above the coverage limit', async () => {
    await request(app.getHttpServer())
      .post('/claims')
      .set('x-role', 'billing-clerk')
      .send({ ...validClaim, amount: 10_001 })
      .expect(422)
      .expect(({ body }) =>
        expect(body.code).toBe('COVERAGE_LIMIT_EXCEEDED'),
      );
  });

  it('allows reviewer status transitions', async () => {
    const claim = await createClaim();
    await approveClaim(claim.id);
    await request(app.getHttpServer())
      .get(`/claims/${claim.id}`)
      .set('x-role', 'claims-reviewer')
      .expect(200)
      .expect(({ body }) => expect(body.status).toBe('approved'));
  });

  it('rejects an invalid status transition', async () => {
    const claim = await createClaim();
    await request(app.getHttpServer())
      .patch(`/claims/${claim.id}/status`)
      .set('x-role', 'claims-reviewer')
      .send({ status: 'paid' })
      .expect(400)
      .expect(({ body }) => expect(body.code).toBe('INVALID_STATUS'));
  });

  it('returns a bill and prevents duplicate payments', async () => {
    const claim = await createClaim();
    await approveClaim(claim.id);

    await request(app.getHttpServer())
      .get(`/claims/${claim.id}/bill`)
      .set('x-role', 'billing-clerk')
      .expect(200)
      .expect(({ body }) => {
        expect(body.coveredAmount).toBe(1000);
        expect(body.patientResponsibility).toBe(200);
        expect(body.balance).toBe(200);
      });

    const firstPayment = await request(app.getHttpServer())
      .post(`/claims/${claim.id}/payments`)
      .set('x-role', 'billing-clerk')
      .set('idempotency-key', 'payment-key-001')
      .send({ amount: 200 })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/claims/${claim.id}/payments`)
      .set('x-role', 'billing-clerk')
      .set('idempotency-key', 'payment-key-001')
      .send({ amount: 200 })
      .expect(201)
      .expect(({ body }) => expect(body.id).toBe(firstPayment.body.id));

    await request(app.getHttpServer())
      .get(`/claims/${claim.id}/bill`)
      .set('x-role', 'billing-clerk')
      .expect(200)
      .expect(({ body }) => {
        expect(body.paidAmount).toBe(200);
        expect(body.balance).toBe(0);
      });
  });

  it('rejects conflicting use of an idempotency key', async () => {
    const claim = await createClaim();
    await approveClaim(claim.id);

    await request(app.getHttpServer())
      .post(`/claims/${claim.id}/payments`)
      .set('x-role', 'billing-clerk')
      .set('idempotency-key', 'payment-key-002')
      .send({ amount: 100 })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/claims/${claim.id}/payments`)
      .set('x-role', 'billing-clerk')
      .set('idempotency-key', 'payment-key-002')
      .send({ amount: 150 })
      .expect(409)
      .expect(({ body }) =>
        expect(body.code).toBe('DUPLICATE_PAYMENT'),
      );
  });

  it('requires an idempotency key for payments', async () => {
    const claim = await createClaim();
    await approveClaim(claim.id);

    await request(app.getHttpServer())
      .post(`/claims/${claim.id}/payments`)
      .set('x-role', 'billing-clerk')
      .send({ amount: 100 })
      .expect(400)
      .expect(({ body }) =>
        expect(body.code).toBe('IDEMPOTENCY_KEY_REQUIRED'),
      );
  });

  it('does not allow payments for a submitted claim', async () => {
    const claim = await createClaim();

    await request(app.getHttpServer())
      .post(`/claims/${claim.id}/payments`)
      .set('x-role', 'billing-clerk')
      .set('idempotency-key', 'payment-key-003')
      .send({ amount: 100 })
      .expect(409)
      .expect(({ body }) =>
        expect(body.code).toBe('CLAIM_NOT_APPROVED'),
      );
  });

  it('returns not found for unknown claims', async () => {
    await request(app.getHttpServer())
      .get('/claims/does-not-exist')
      .set('x-role', 'claims-reviewer')
      .expect(404)
      .expect(({ body }) => expect(body.code).toBe('CLAIM_NOT_FOUND'));
  });
});
