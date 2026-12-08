import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { DiscoveryModule } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { MissingPolicyError, PolicyAuditor } from '../src/common/auth/policy-auditor.js';
import { Public, RequirePolicy } from '../src/common/auth/policy.decorators.js';

@Controller('ok')
class DecoratedController {
  @Public() @Get('a') a() {}
  @RequirePolicy('listing.create') @Get('b') b() {}
  helper() {}
}

@RequirePolicy('admin.dashboard.read')
@Controller('class-level')
class ClassLevelController {
  @Get() c() {}
}

@Controller('bad')
class UndecoratedController {
  @Get() forgotten() {}
}

@Injectable()
class Dummy {}

async function audit(controllers: (new () => unknown)[]) {
  @Module({ imports: [DiscoveryModule], controllers, providers: [PolicyAuditor, Dummy] })
  class M {}
  const ref = await Test.createTestingModule({ imports: [M] }).compile();
  return ref.get(PolicyAuditor);
}

describe('PolicyAuditor (docs/20 §4.1)', () => {
  it('dekore edilmiş ve sınıf seviyesinde dekore edilmiş uçları kabul eder', async () => {
    const auditor = await audit([DecoratedController, ClassLevelController]);
    expect(auditor.findUndecorated()).toEqual([]);
  });

  it('dekoratörsüz uç noktada açılışı durdurur', async () => {
    const auditor = await audit([DecoratedController, UndecoratedController]);
    expect(() => auditor.onApplicationBootstrap()).toThrow(MissingPolicyError);
    expect(auditor.findUndecorated()).toEqual(['UndecoratedController.forgotten']);
  });
});
