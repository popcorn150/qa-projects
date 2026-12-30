import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';

export interface CreateClaimDto {
  patientId: string;
  providerId: string;
  serviceDate: string;
  amount: number;
  diagnosisCode: string;
}

export interface CreatePaymentDto {
  amount: number;
}

type ClaimStatus = 'submitted' | 'approved' | 'rejected' | 'paid';
type Role = 'billing-clerk' | 'claims-reviewer' | 'admin';

export interface Claim {
  id: string;
  patientId: string;
  providerId: string;
  serviceDate: string;
  amount: number;
  diagnosisCode: string;
  status: ClaimStatus;
  createdAt: string;
  payments: Payment[];
}

export interface Payment {
  id: string;
  claimId: string;
  amount: number;
  idempotencyKey: string;
  createdAt: string;
}

export interface Bill {
  claimId: string;
  coveredAmount: number;
  patientResponsibility: number;
  paidAmount: number;
  balance: number;
}

@Injectable()
export class AppService {
  private readonly claims = new Map<string, Claim>();
  private readonly allowedRoles: Role[] = [
    'billing-clerk',
    'claims-reviewer',
    'admin',
  ];
  private readonly coverageLimit = 10_000;

  createClaim(role: string | undefined, dto: CreateClaimDto) {
    this.requireRole(role, ['billing-clerk', 'admin']);

    if (
      !dto.patientId ||
      !dto.providerId ||
      !dto.serviceDate ||
      !dto.diagnosisCode
    ) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'patientId, providerId, serviceDate and diagnosisCode are required',
      });
    }

    if (
      typeof dto.amount !== 'number' ||
      !Number.isFinite(dto.amount) ||
      dto.amount <= 0
    ) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'amount must be a positive number',
      });
    }

    if (dto.amount > this.coverageLimit) {
      throw new UnprocessableEntityException({
        code: 'COVERAGE_LIMIT_EXCEEDED',
        message: `Claim amount exceeds the ${this.coverageLimit} coverage limit`,
      });
    }

    const id = `claim-${this.claims.size + 1}`;
    const claim: Claim = {
      id,
      patientId: dto.patientId,
      providerId: dto.providerId,
      serviceDate: dto.serviceDate,
      amount: dto.amount,
      diagnosisCode: dto.diagnosisCode,
      status: 'submitted',
      createdAt: new Date().toISOString(),
      payments: [],
    };
    this.claims.set(id, claim);
    return claim;
  }

  listClaims(role: string | undefined) {
    this.requireRole(role, ['billing-clerk', 'claims-reviewer', 'admin']);
    return [...this.claims.values()];
  }

  getClaim(role: string | undefined, id: string) {
    this.requireRole(role, ['billing-clerk', 'claims-reviewer', 'admin']);
    return this.requireClaim(id);
  }

  updateClaimStatus(role: string | undefined, id: string, status: string) {
    this.requireRole(role, ['claims-reviewer', 'admin']);
    const claim = this.requireClaim(id);
    const allowedStatuses: ClaimStatus[] = ['approved', 'rejected'];

    if (!allowedStatuses.includes(status as ClaimStatus)) {
      throw new BadRequestException({
        code: 'INVALID_STATUS',
        message: 'status must be approved or rejected',
      });
    }
    if (claim.status !== 'submitted') {
      throw new ConflictException({
        code: 'INVALID_STATUS_TRANSITION',
        message: 'Only submitted claims can be approved or rejected',
      });
    }

    claim.status = status as ClaimStatus;
    return claim;
  }

  getBill(role: string | undefined, id: string) {
    this.requireRole(role, ['billing-clerk', 'claims-reviewer', 'admin']);
    const claim = this.requireClaim(id);

    if (claim.status === 'rejected') {
      throw new ConflictException({
        code: 'BILL_NOT_AVAILABLE',
        message: 'Rejected claims do not have a bill',
      });
    }

    const coveredAmount = claim.amount;
    const patientResponsibility = claim.amount * 0.2;
    const paidAmount = claim.payments.reduce(
      (total, payment) => total + payment.amount,
      0,
    );
    const balance = Math.max(
      0,
      Math.round((patientResponsibility - paidAmount) * 100) / 100,
    );

    const bill: Bill = {
      claimId: claim.id,
      coveredAmount,
      patientResponsibility,
      paidAmount,
      balance,
    };
    return bill;
  }

  createPayment(
    role: string | undefined,
    idempotencyKey: string | undefined,
    claimId: string,
    dto: CreatePaymentDto,
  ) {
    this.requireRole(role, ['billing-clerk', 'admin']);

    if (!idempotencyKey) {
      throw new BadRequestException({
        code: 'IDEMPOTENCY_KEY_REQUIRED',
        message: 'idempotency-key header is required',
      });
    }

    const claim = this.requireClaim(claimId);
    if (
      typeof dto.amount !== 'number' ||
      !Number.isFinite(dto.amount) ||
      dto.amount <= 0
    ) {
      throw new BadRequestException({
        code: 'VALIDATION_ERROR',
        message: 'amount must be a positive number',
      });
    }

    const existing = claim.payments.find(
      (payment) => payment.idempotencyKey === idempotencyKey,
    );
    if (existing) {
      if (existing.amount !== dto.amount) {
        throw new ConflictException({
          code: 'DUPLICATE_PAYMENT',
          message: 'This idempotency key was already used for a different amount',
        });
      }
      return existing;
    }

    if (claim.status !== 'approved') {
      throw new ConflictException({
        code: 'CLAIM_NOT_APPROVED',
        message: 'Payments are only allowed for approved claims',
      });
    }

    const paidAmount = claim.payments.reduce(
      (total, payment) => total + payment.amount,
      0,
    );
    const patientResponsibility = claim.amount * 0.2;
    if (paidAmount + dto.amount > patientResponsibility + 0.001) {
      throw new ConflictException({
        code: 'PAYMENT_EXCEEDS_BALANCE',
        message: 'Payment exceeds the patient responsibility balance',
      });
    }

    const payment: Payment = {
      id: `payment-${claim.payments.length + 1}`,
      claimId,
      amount: dto.amount,
      idempotencyKey,
      createdAt: new Date().toISOString(),
    };
    claim.payments.push(payment);
    if (paidAmount + dto.amount >= patientResponsibility - 0.001) {
      claim.status = 'paid';
    }
    return payment;
  }

  private requireClaim(id: string): Claim {
    const claim = this.claims.get(id);
    if (!claim) {
      throw new NotFoundException({
        code: 'CLAIM_NOT_FOUND',
        message: `Claim ${id} was not found`,
      });
    }
    return claim;
  }

  private requireRole(
    role: string | undefined,
    allowedRoles: Role[],
  ): void {
    if (!role) {
      throw new UnauthorizedException({
        code: 'UNAUTHORIZED',
        message: 'x-role header is required',
      });
    }
    if (
      !this.allowedRoles.includes(role as Role) ||
      !allowedRoles.includes(role as Role)
    ) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: `Role ${role} is not permitted for this operation`,
      });
    }
  }
}
