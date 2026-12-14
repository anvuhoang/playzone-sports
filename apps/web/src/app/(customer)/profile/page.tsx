import { ProfileView, RequireRole } from '@/features/auth';

export default function ProfilePage() {
  return (
    <RequireRole>
      <ProfileView />
    </RequireRole>
  );
}
