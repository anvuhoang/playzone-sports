'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { changePasswordSchema, updateProfileSchema } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { PageHeader } from '@/components/ui/page-header';
import { Spinner } from '@/components/ui/spinner';
import { useT, useTranslateError } from '@/i18n/locale-provider';
import { getSession, setSession } from '@/lib/session';
import { authApi } from '../api/auth.api';
import { useZodForm } from '../hooks/use-zod-form';

/** The sports on offer, saved by their seeded names. */
const SPORTS = [
  ['Badminton', 'badminton'],
  ['Pickleball', 'pickleball'],
  ['Mini-football', 'miniFootball'],
  ['Tennis', 'tennis'],
  ['Basketball', 'basketball'],
  ['Volleyball', 'volleyball'],
  ['Swimming', 'swimming'],
] as const;

export function ProfileView() {
  const queryClient = useQueryClient();
  const t = useT();
  const translateError = useTranslateError();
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
    onSuccess: ({ accessToken }, form) => {
      // The old token was revoked with the old password.
      const session = getSession();
      if (session) setSession({ ...session, accessToken });
      form.reset();
    },
  });

  if (profile.isPending) return <Spinner />;
  if (profile.isError) {
    return <Alert tone="error">{translateError(profile.error.message)}</Alert>;
  }

  const { email, fullName, phone, preferredSport, membershipTier, loyaltyPoints } = profile.data;

  return (
    <>
      <PageHeader
        title={t.profile.title}
        text={
          membershipTier
            ? `${email} · ${(t.booking.tiers as Record<string, string>)[membershipTier.name] ?? membershipTier.name} · ${loyaltyPoints} ${t.profile.points}`
            : email
        }
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-lg font-semibold uppercase">{t.profile.details}</h2>
          <form className="mt-6 space-y-4" onSubmit={details.onSubmit} noValidate>
            {details.errorMessage && <Alert tone="error">{details.errorMessage}</Alert>}
            {details.succeeded && <Alert tone="success">{t.profile.updated}</Alert>}
            <Field
              label={t.fields.fullName}
              name="fullName"
              defaultValue={fullName}
              error={details.errors.fullName}
            />
            <Field
              label={t.fields.phone}
              name="phone"
              type="tel"
              defaultValue={phone}
              error={details.errors.phone}
            />
            <Select
              label={t.fields.preferredSport}
              name="preferredSport"
              defaultValue={preferredSport ?? ''}
              error={details.errors.preferredSport}
              options={[
                { value: '', label: '—' },
                ...SPORTS.map(([value, key]) => ({ value, label: t.sports[key] })),
                // A value typed before this became a list stays selectable.
                ...(preferredSport && !SPORTS.some(([value]) => value === preferredSport)
                  ? [{ value: preferredSport, label: preferredSport }]
                  : []),
              ]}
            />
            <Button type="submit" disabled={details.pending}>
              {t.profile.save}
            </Button>
          </form>
        </Card>

        <Card>
          <h2 className="text-lg font-semibold uppercase">{t.profile.changePassword}</h2>
          <form className="mt-6 space-y-4" onSubmit={password.onSubmit} noValidate>
            {password.errorMessage && <Alert tone="error">{password.errorMessage}</Alert>}
            {password.succeeded && <Alert tone="success">{t.profile.passwordChanged}</Alert>}
            <Field
              label={t.fields.currentPassword}
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              error={password.errors.currentPassword}
            />
            <Field
              label={t.fields.newPassword}
              name="newPassword"
              type="password"
              autoComplete="new-password"
              error={password.errors.newPassword}
            />
            <Field
              label={t.fields.confirmNewPassword}
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              error={password.errors.confirmPassword}
            />
            <Button type="submit" disabled={password.pending}>
              {t.profile.changePassword}
            </Button>
          </form>
        </Card>
      </div>
    </>
  );
}
