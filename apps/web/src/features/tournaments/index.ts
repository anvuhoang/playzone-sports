import { TournamentStatus } from '@playzone/shared';

export interface TournamentSummary {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  status: TournamentStatus;
}
