import {
  CreateFacilityDto,
  CreateMaintenanceDto,
  CreateSportDto,
  UpdateFacilityDto,
  UpdateSportDto,
} from '@playzone/shared';
import { apiFetch } from '@/lib/api';
import { FacilityItem, SportCategoryItem } from './facilities.api';

export interface AdminSportItem extends SportCategoryItem {
  description: string | null;
  isActive: boolean;
  _count: { facilities: number };
}

export interface AdminCourtItem extends FacilityItem {
  sport: SportCategoryItem & { isActive: boolean };
}

export interface MaintenanceItem {
  id: string;
  blockDate: string;
  startTime: string;
  endTime: string;
  note: string | null;
  facility: { id: string; code: string; name: string };
}

const send = <T>(method: string, path: string, body?: unknown) =>
  apiFetch<T>(`/facilities/admin/${path}`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

export const facilitiesAdminApi = {
  listSports: () => apiFetch<AdminSportItem[]>('/facilities/admin/sports'),
  createSport: (dto: CreateSportDto) => send<unknown>('POST', 'sports', dto),
  updateSport: (id: string, dto: UpdateSportDto) => send<unknown>('PATCH', `sports/${id}`, dto),

  listCourts: () => apiFetch<AdminCourtItem[]>('/facilities/admin/courts'),
  createCourt: (dto: CreateFacilityDto) => send<unknown>('POST', 'courts', dto),
  updateCourt: (id: string, dto: UpdateFacilityDto) => send<unknown>('PATCH', `courts/${id}`, dto),

  listMaintenance: () => apiFetch<MaintenanceItem[]>('/facilities/admin/maintenance'),
  createMaintenance: (dto: CreateMaintenanceDto) => send<unknown>('POST', 'maintenance', dto),
  removeMaintenance: (id: string) => send<unknown>('DELETE', `maintenance/${id}`),
};
