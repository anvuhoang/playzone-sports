import { ChangePasswordDto, LoginDto, RegisterDto, UpdateProfileDto } from '@playzone/shared';
import { apiFetch } from '@/lib/api';
import type { Session, SessionUser } from '@/lib/session';

export interface Profile extends SessionUser {
  preferredSport: string | null;
  membershipTier: { name: string; discountPercent: number } | null;
}

const post = <T>(path: string, body: unknown) =>
  apiFetch<T>(path, { method: 'POST', body: JSON.stringify(body) });

export const authApi = {
  login: (dto: LoginDto) => post<Session>('/auth/login', dto),
  register: (dto: RegisterDto) => post<{ message: string }>('/auth/register', dto),
  getProfile: () => apiFetch<Profile>('/auth/me'),
  updateProfile: (dto: UpdateProfileDto) =>
    apiFetch<Profile>('/auth/me', { method: 'PATCH', body: JSON.stringify(dto) }),
  changePassword: (dto: ChangePasswordDto) =>
    post<{ message: string; accessToken: string }>('/auth/change-password', dto),
};
