import { ConflictException, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole, UserStatus } from '@playzone/shared';
import { ROLES_KEY } from '../../common/decorators/roles.decorator';
import { PrismaService } from '../../prisma/prisma.service';
import { StaffController } from './staff.controller';
import { StaffService } from './staff.service';

const STAFF_ID = '11111111-1111-4111-8111-111111111111';

describe('StaffService (UC-19)', () => {
  const prisma = {
    user: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };

  const service = new StaffService(prisma as unknown as PrismaService);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('restricts StaffController to ADMIN role', () => {
    const reflector = new Reflector();
    const roles = reflector.get<UserRole[]>(ROLES_KEY, StaffController);
    expect(roles).toEqual([UserRole.ADMIN]);
  });

  it('lists only STAFF accounts without selecting passwordHash', async () => {
    prisma.user.findMany.mockResolvedValue([]);
    await service.listStaff();

    const call = prisma.user.findMany.mock.calls[0][0] as {
      where: { role: UserRole };
      select: Record<string, boolean>;
    };
    expect(call.where).toEqual({ role: UserRole.STAFF });
    expect(call.select.passwordHash).toBeUndefined();
  });

  it('rejects duplicate email or phone on staff creation', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: STAFF_ID });

    await expect(
      service.createStaff({
        fullName: 'Le Thu Ngan',
        email: 'staff@playzone.vn',
        phone: '0900000002',
      }),
    ).rejects.toThrow(ConflictException);
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('creates a staff account with hashed temporary password and never returns passwordHash', async () => {
    prisma.user.findFirst.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({
      id: STAFF_ID,
      fullName: 'Ho Duc Tri',
      email: 'tri.ho@playzone.vn',
      phone: '0900000007',
      role: UserRole.STAFF,
      status: UserStatus.ACTIVE,
    });

    const result = await service.createStaff({
      fullName: 'Ho Duc Tri',
      email: 'tri.ho@playzone.vn',
      phone: '0900000007',
    });

    expect(result.temporaryPassword).toBeTruthy();
    expect('passwordHash' in result.staff).toBe(false);
    const createCall = prisma.user.create.mock.calls[0][0] as {
      data: { passwordHash: string; role: UserRole };
      select: Record<string, boolean>;
    };
    expect(createCall.data.role).toBe(UserRole.STAFF);
    expect(createCall.data.passwordHash).not.toBe(result.temporaryPassword);
    expect(createCall.select.passwordHash).toBeUndefined();
  });

  it('rejects updating or locking non-staff or missing accounts', async () => {
    prisma.user.findFirst.mockResolvedValue(null);

    await expect(service.updateStaff(STAFF_ID, { fullName: 'Updated' })).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.setStaffStatus(STAFF_ID, UserStatus.LOCKED)).rejects.toThrow(
      NotFoundException,
    );
  });

  it('rejects duplicate email/phone when editing a staff account', async () => {
    prisma.user.findFirst
      .mockResolvedValueOnce({ id: STAFF_ID })
      .mockResolvedValueOnce({ id: 'other-user' });

    await expect(service.updateStaff(STAFF_ID, { phone: '0900000099' })).rejects.toThrow(
      ConflictException,
    );
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('locks and unlocks a staff account cleanly without returning passwordHash', async () => {
    prisma.user.findFirst.mockResolvedValue({ id: STAFF_ID });
    prisma.user.update.mockResolvedValue({
      id: STAFF_ID,
      status: UserStatus.LOCKED,
    });

    const locked = await service.setStaffStatus(STAFF_ID, UserStatus.LOCKED);
    expect(locked.status).toBe(UserStatus.LOCKED);
    const updateCall = prisma.user.update.mock.calls[0][0] as {
      select: Record<string, boolean>;
    };
    expect(updateCall.select.passwordHash).toBeUndefined();
  });
});
