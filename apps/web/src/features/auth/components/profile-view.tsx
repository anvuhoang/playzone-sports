'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { changePasswordSchema, updateProfileSchema } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Spinner } from '@/components/ui/spinner';
import { getSession, setSession } from '@/lib/session';
import { authApi } from '../api/auth.api';
import { useZodForm } from '../hooks/use-zod-form';

export function ProfileView() {
  const queryClient = useQueryClient();
  const userId = getSession()?.user.id;
  const profile = useQuery({ queryKey: ['auth', 'me', userId], queryFn: authApi.getProfile });

  const details = useZodForm({
    schema: updateProfileSchema,
    submit: authApi.updateProfile,
    onSuccess: (updated) => {
      const session = getSession();
      if (session) {
        const { fullName, phone } = updated;
        setSession({ ...session, user: { ...session.user, fullName, phone } });
      }
      void queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
    },
  });

  const password = useZodForm({
    schema: changePasswordSchema,
    submit: authApi.changePassword,
    onSuccess: (_result, form) => form.reset(),
  });

  if (profile.isPending) return <Spinner />;
  if (profile.isError) {
    return (
      <div className="mx-auto max-w-md px-6 py-16">
        <Alert tone="error">{profile.error.message}</Alert>
      </div>
    );
  }

  const { email, fullName, phone, preferredSport, membershipTier, loyaltyPoints } = profile.data;

  return (
    <div className="mx-auto grid max-w-4xl gap-6 px-6 py-10 md:grid-cols-2">
      <Card>
        <h1 className="text-xl font-bold text-slate-900">My Profile</h1>
        <p className="mt-1 text-sm text-slate-600">
          {email}
          {membershipTier && ` · ${membershipTier.name} · ${loyaltyPoints} points`}
        </p>
        <form className="mt-6 space-y-4" onSubmit={details.onSubmit} noValidate>
          {details.errorMessage && <Alert tone="error">{details.errorMessage}</Alert>}
          {details.succeeded && <Alert tone="success">Profile updated.</Alert>}
          <Field
            label="Full Name"
            name="fullName"
            defaultValue={fullName}
            error={details.errors.fullName}
          />
          <Field
            label="Phone Number"
            name="phone"
            type="tel"
            defaultValue={phone}
            error={details.errors.phone}
          />
          <Field
            label="Preferred Sport"
            name="preferredSport"
            defaultValue={preferredSport ?? ''}
            error={details.errors.preferredSport}
          />
          <Button type="submit" disabled={details.pending}>
            Save
          </Button>
        </form>
      </Card>

      <Card>
        <h2 className="text-xl font-bold text-slate-900">Change Password</h2>
        <form className="mt-6 space-y-4" onSubmit={password.onSubmit} noValidate>
          {password.errorMessage && <Alert tone="error">{password.errorMessage}</Alert>}
          {password.succeeded && <Alert tone="success">Password changed.</Alert>}
          <Field
            label="Current Password"
            name="currentPassword"
            type="password"
            autoComplete="current-password"
            error={password.errors.currentPassword}
          />
          <Field
            label="New Password"
            name="newPassword"
            type="password"
            autoComplete="new-password"
            error={password.errors.newPassword}
          />
          <Field
            label="Confirm New Password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            error={password.errors.confirmPassword}
          />
          <Button type="submit" disabled={password.pending}>
            Change Password
          </Button>
        </form>
      </Card>
    </div>
  );
}
