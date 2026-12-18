import { randomBytes } from 'node:crypto';
import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { CreateStaffDto, UpdateStaffDto, UserRole, UserStatus } from '@playzone/shared';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../../prisma/prisma.service';

/** Explicit allow-list: passwordHash is never selected or returned. */
const STAFF_SELECT = {
  id: true,
  fullName: true,
  email: true,
  phone: true,
  role: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class StaffService {
  constructor(private readonly prisma: PrismaService) {}

  listStaff() {
    return this.prisma.user.findMany({
      where: { role: UserRole.STAFF },
      select: STAFF_SELECT,
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });
  }

  async createStaff(dto: CreateStaffDto) {
    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.email }, { phone: dto.phone }] },
      select: { id: true },
    });
    if (existing) {
      throw new ConflictException('Email or phone number is already registered');
    }

    const rawPassword = dto.password ?? this.generateTemporaryPassword();
    const passwordHash = await bcrypt.hash(rawPassword, 10);

    const staff = await this.rejectDuplicates(
      this.prisma.user.create({
        data: {
          fullName: dto.fullName,
          email: dto.email,
          phone: dto.phone,
          passwordHash,
          role: UserRole.STAFF,
          status: UserStatus.ACTIVE,
        },
        select: STAFF_SELECT,
      }),
    );

    return {
      staff,
      temporaryPassword: dto.password ? undefined : rawPassword,
    };
  }

  async updateStaff(id: string, dto: UpdateStaffDto) {
    const target = await this.prisma.user.findFirst({
      where: { id, role: UserRole.STAFF },
      select: { id: true },
    });
    if (!target) throw new NotFoundException('Staff account not found');

    const conflictChecks: Prisma.UserWhereInput[] = [];
    if (dto.email) conflictChecks.push({ email: dto.email });
    if (dto.phone) conflictChecks.push({ phone: dto.phone });

    if (conflictChecks.length > 0) {
      const duplicate = await this.prisma.user.findFirst({
        where: { id: { not: id }, OR: conflictChecks },
        select: { id: true },
      });
      if (duplicate) {
        throw new ConflictException('Email or phone number is already registered');
      }
    }

    return this.rejectDuplicates(
      this.prisma.user.update({
        where: { id },
        data: {
          ...(dto.fullName !== undefined && { fullName: dto.fullName }),
          ...(dto.email !== undefined && { email: dto.email }),
          ...(dto.phone !== undefined && { phone: dto.phone }),
        },
        select: STAFF_SELECT,
      }),
    );
  }

  async setStaffStatus(id: string, status: UserStatus) {
    const target = await this.prisma.user.findFirst({
      where: { id, role: UserRole.STAFF },
      select: { id: true },
    });
    if (!target) throw new NotFoundException('Staff account not found');

    return this.prisma.user.update({
      where: { id },
      data: { status },
      select: STAFF_SELECT,
    });
  }

  private generateTemporaryPassword(): string {
    return `Pz@${randomBytes(6).toString('base64url')}`;
  }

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
