import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { PrismaService } from '../../prisma/prisma.service';

export interface AuthenticatedUser {
  sub: string;
  email: string;
  role: string;
  /** The account's tokenVersion when the token was issued. */
  ver?: number;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const token = this.extractTokenFromHeader(request);
    if (!token) {
      throw new UnauthorizedException('Missing authentication token');
    }

    let payload: AuthenticatedUser;
    try {
      payload = await this.jwtService.verifyAsync<AuthenticatedUser>(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired authentication token');
    }

    // Read the account on every request so locking it (UC-19) takes effect immediately,
    // not when the token expires. The role also comes from the database.
    const account = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { status: true, role: true, tokenVersion: true },
    });
    if (!account || account.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account is locked or no longer exists');
    }
    if ((payload.ver ?? 0) !== account.tokenVersion) {
      throw new UnauthorizedException('Session has ended, please sign in again');
    }

    (request as Request & { user: AuthenticatedUser }).user = { ...payload, role: account.role };
    return true;
  }

  private extractTokenFromHeader(request: Request): string | undefined {
    const [type, token] = request.headers.authorization?.split(' ') ?? [];
    return type === 'Bearer' ? token : undefined;
  }
}
