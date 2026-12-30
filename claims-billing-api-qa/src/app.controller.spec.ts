import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

describe('AppController', () => {
  let controller: AppController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    controller = module.get<AppController>(AppController);
  });

  it('reports health', () => {
    expect(controller.health()).toEqual({ status: 'ok' });
  });

  it('provides API entry information', () => {
    expect(controller.root()).toMatchObject({
      name: 'Claims & Billing API QA',
      status: 'ok',
    });
  });
});
