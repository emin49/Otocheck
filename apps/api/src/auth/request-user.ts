import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthzSnapshot, OrgMembership } from './authz.service.js';

/** PolicyGuard'ın doğruladığı istek kullanıcısı. */
export interface RequestUser extends AuthzSnapshot {
  sessionFamilyId: string;
}

export type AuthedRequest = Request & { user?: RequestUser; orgMembership?: OrgMembership };

export const CurrentUser = createParamDecorator((_: unknown, ctx: ExecutionContext) => {
  const req = ctx.switchToHttp().getRequest<AuthedRequest>();
  return req.user;
});

export interface ClientInfo {
  ip: string | null;
  userAgent: string | null;
}

export function clientInfo(req: Request): ClientInfo {
  const ua = req.headers['user-agent'];
  return { ip: req.ip ?? null, userAgent: typeof ua === 'string' ? ua.slice(0, 512) : null };
}
