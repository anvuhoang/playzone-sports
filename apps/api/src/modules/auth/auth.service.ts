import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import { ChangePasswordDto, LoginDto, RegisterDto, UpdateProfileDto } from '@playzone/shared';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';

/** Compared against when no account matches, so both cases take about as long. */
const DUMMY_HASH = bcrypt.hashSync('no-account-has-this-password', 10);

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.email }, { phone: dto.phone }] },
    });

    if (existing) {
      throw new ConflictException('Email or phone number is already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const standardTier = await this.prisma.membershipTier.findUnique({
      where: { name: 'Standard' },
    });

    const user = await this.rejectDuplicates(
      this.prisma.user.create({
        data: {
          fullName: dto.fullName,
          email: dto.email,
          phone: dto.phone,
          passwordHash,
          membershipTierId: standardTier?.id,
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          role: true,
          status: true,
          loyaltyPoints: true,
          createdAt: true,
        },
      }),
    );

    return { message: 'Account registered successfully', user };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.identifier }, { phone: dto.identifier }] },
    });

    const matches = await bcrypt.compare(dto.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !matches) {
      throw new UnauthorizedException('Invalid credentials');
    }

    if (user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Account is locked');
    }

    return {
      accessToken: await this.signToken(user),
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        loyaltyPoints: user.loyaltyPoints,
      },
    };
  }

  async getProfile(userId: string) {
    return this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        status: true,
        preferredSport: true,
        loyaltyPoints: true,
        membershipTier: true,
      },
    });
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    return this.rejectDuplicates(
      this.prisma.user.update({
        where: { id: userId },
        data: dto,
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          preferredSport: true,
        },
      }),
    );
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await bcrypt.compare(dto.currentPassword, user.passwordHash))) {
      // 400, not 401: the session is still valid, only the typed password is wrong.
      throw new BadRequestException('Current password is incorrect');
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        passwordHash: await bcrypt.hash(dto.newPassword, 10),
        tokenVersion: { increment: 1 },
      },
    });
    // Every older token stops working, so the caller gets a new one to stay signed in.
    return { message: 'Password changed successfully', accessToken: await this.signToken(updated) };
  }

  private signToken(user: { id: string; email: string; role: string; tokenVersion: number }) {
    return this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
      ver: user.tokenVersion,
    });
  }

  /** Turns a unique-constraint violation on email/phone into 409 instead of 500. */
  private async rejectDuplicates<T>(write: Promise<T>): Promise<T> {
    try {
      return await write;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Email or phone number is already registered');
      }
      throw error;
    }
  }
}
