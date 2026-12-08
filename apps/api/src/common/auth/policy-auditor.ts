import { Injectable, type OnApplicationBootstrap } from '@nestjs/common';
import { PATH_METADATA } from '@nestjs/common/constants';
import { DiscoveryService, MetadataScanner, Reflector } from '@nestjs/core';
import { IS_PUBLIC, REQUIRED_POLICY } from './policy.decorators.js';

export class MissingPolicyError extends Error {
  constructor(readonly handlers: string[]) {
    super(
      'Yetki dekoratörü eksik uç noktalar (@Public veya @RequirePolicy zorunlu):\n' +
        handlers.map((h) => `  - ${h}`).join('\n'),
    );
    this.name = 'MissingPolicyError';
  }
}

/**
 * Açılış denetimi (docs/20 §4.1): her controller metodu @Public() veya
 * @RequirePolicy() taşımalıdır; aksi halde uygulama başlamaz.
 */
@Injectable()
export class PolicyAuditor implements OnApplicationBootstrap {
  constructor(
    private readonly discovery: DiscoveryService,
    private readonly scanner: MetadataScanner,
    private readonly reflector: Reflector,
  ) {}

  onApplicationBootstrap(): void {
    const missing = this.findUndecorated();
    if (missing.length) throw new MissingPolicyError(missing);
  }

  findUndecorated(): string[] {
    const missing: string[] = [];
    for (const wrapper of this.discovery.getControllers()) {
      const { instance, metatype } = wrapper;
      if (!instance || !metatype) continue;
      const proto = Object.getPrototypeOf(instance) as Record<string, unknown>;
      for (const name of this.scanner.getAllMethodNames(proto)) {
        const handler = proto[name];
        if (typeof handler !== 'function') continue;
        // Route olmayan yardımcı metotları atla (yalnızca @Get/@Post... metadata'sı olanlar).
        if (Reflect.getMetadata(PATH_METADATA, handler) === undefined) continue;
        const targets: [typeof handler, typeof metatype] = [handler, metatype];
        const ok =
          this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets) ||
          this.reflector.getAllAndOverride<string[]>(REQUIRED_POLICY, targets);
        if (!ok) missing.push(`${metatype.name}.${name}`);
      }
    }
    return missing;
  }
}
