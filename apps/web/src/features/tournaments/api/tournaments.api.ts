import { CreateTournamentDto, RegisterTournamentDto, TournamentStatus } from '@playzone/shared';
import { apiFetch } from '@/lib/api';

export interface TournamentSummary {
  id: string;
  title: string;
  description: string | null;
  organizerName: string;
  organizerPhone: string;
  startDate: string;
  endDate: string;
  registrationFee: number;
  maxParticipants: number;
  status: TournamentStatus;
  sport: { id: string; name: string; slug: string };
}

export interface OpenTournament extends TournamentSummary {
  placesLeft: number;
}

export interface AdminTournament extends TournamentSummary {
  registrationCount: number;
  startTime: string | null;
  endTime: string | null;
  courts: string[];
}

export interface Registration {
  id: string;
  teamName: string | null;
  memberNames: string[];
  contactName: string | null;
  contactPhone: string | null;
  checkedIn: boolean;
  checkedInAt: string | null;
}

export interface MyRegistration extends Registration {
  tournament: TournamentSummary;
}

export interface Participant extends Registration {
  user: { fullName: string; phone: string };
}

export interface MatchDayTournament extends TournamentSummary {
  blocks: {
    id: string;
    startTime: string;
    endTime: string;
    facility: { code: string; name: string };
  }[];
  registrations: Participant[];
}

export const tournamentsApi = {
  listOpen: () => apiFetch<OpenTournament[]>('/tournaments'),
  listMine: () => apiFetch<MyRegistration[]>('/tournaments/registrations/me'),
  register: (id: string, dto: RegisterTournamentDto) =>
    apiFetch<Registration>(`/tournaments/${id}/registrations`, {
      method: 'POST',
      body: JSON.stringify(dto),
    }),

  listMatchDay: (date: string) =>
    apiFetch<MatchDayTournament[]>(`/tournaments/match-day?date=${encodeURIComponent(date)}`),
  checkIn: (registrationId: string) =>
    apiFetch<Registration>(`/tournaments/registrations/${registrationId}/check-in`, {
      method: 'POST',
    }),

  listAll: () => apiFetch<AdminTournament[]>('/tournaments/admin'),
  create: (dto: CreateTournamentDto) =>
    apiFetch<unknown>('/tournaments', { method: 'POST', body: JSON.stringify(dto) }),
};
