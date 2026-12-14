import { LoginDto, RegisterDto, UserRole } from '@playzone/shared';
import { apiFetch } from '@/lib/api';

export interface AuthSession {
  accessToken: string;
  user: {
    id: string;
    fullName: string;
    email: string;
    phone: string;
    role: UserRole;
    loyaltyPoints: number;
  };
}

export const authApi = {
  login: (dto: LoginDto) =>
    apiFetch<AuthSession>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),
  register: (dto: RegisterDto) =>
    apiFetch<{ message: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),
};
