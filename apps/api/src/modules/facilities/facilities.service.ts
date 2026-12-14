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
      where: sportSlug ? { sport: { slug: sportSlug } } : undefined,
      include: { sport: true },
      orderBy: { code: 'asc' },
    });
  }
}
