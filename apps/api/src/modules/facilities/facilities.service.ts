import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class FacilitiesService {
  constructor(private readonly prisma: PrismaService) {}

  listSports() {
    return this.prisma.sportCategory.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  listFacilities(sportSlug?: string) {
    return this.prisma.facility.findMany({
      // Retired courts and sports (UC-14) are only listed for admins.
      where: { status: { not: 'INACTIVE' }, sport: { isActive: true, slug: sportSlug } },
      include: { sport: true },
      orderBy: { code: 'asc' },
    });
  }
}
