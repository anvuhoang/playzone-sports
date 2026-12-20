import { CreateStaffDto, UpdateStaffDto, UserRole, UserStatus } from '@playzone/shared';
import { apiFetch } from '@/lib/api';

export interface StaffAccountItem {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CreateStaffResponse {
  staff: StaffAccountItem;
  temporaryPassword?: string;
}

export const staffApi = {
  list: () => apiFetch<StaffAccountItem[]>('/staff'),
  create: (dto: CreateStaffDto) =>
    apiFetch<CreateStaffResponse>('/staff', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),
  update: (id: string, dto: UpdateStaffDto) =>
    apiFetch<StaffAccountItem>(`/staff/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
    }),
  lock: (id: string) =>
    apiFetch<StaffAccountItem>(`/staff/${encodeURIComponent(id)}/lock`, {
      method: 'PATCH',
    }),
  unlock: (id: string) =>
    apiFetch<StaffAccountItem>(`/staff/${encodeURIComponent(id)}/unlock`, {
      method: 'PATCH',
    }),
};
