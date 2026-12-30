import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { AppService } from './app.service.js';
import type {
  CreateClaimDto,
  CreatePaymentDto,
} from './app.service.js';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  root() {
    return {
      name: 'Claims & Billing API QA',
      status: 'ok',
      health: '/health',
      claims: '/claims',
    };
  }

  @Get('health')
  health() {
    return { status: 'ok' };
  }

  @Post('claims')
  createClaim(
    @Headers('x-role') role: string,
    @Body() body: CreateClaimDto,
  ) {
    return this.appService.createClaim(role, body);
  }

  @Get('claims')
  listClaims(@Headers('x-role') role: string) {
    return this.appService.listClaims(role);
  }

  @Get('claims/:id')
  getClaim(
    @Headers('x-role') role: string,
    @Param('id') id: string,
  ) {
    return this.appService.getClaim(role, id);
  }

  @Patch('claims/:id/status')
  updateClaimStatus(
    @Headers('x-role') role: string,
    @Param('id') id: string,
    @Body() body: { status: string },
  ) {
    return this.appService.updateClaimStatus(role, id, body.status);
  }

  @Get('claims/:id/bill')
  getBill(
    @Headers('x-role') role: string,
    @Param('id') id: string,
  ) {
    return this.appService.getBill(role, id);
  }

  @Post('claims/:id/payments')
  createPayment(
    @Headers('x-role') role: string,
    @Headers('idempotency-key') idempotencyKey: string,
    @Param('id') claimId: string,
    @Body() body: CreatePaymentDto,
  ) {
    return this.appService.createPayment(
      role,
      idempotencyKey,
      claimId,
      body,
    );
  }
}
