'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { loginSchema, UserRole } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { useT } from '@/i18n/locale-provider';
import { setSession } from '@/lib/session';
import { authApi } from '../api/auth.api';
import { useZodForm } from '../hooks/use-zod-form';

const HOME_BY_ROLE: Record<UserRole, string> = {
  [UserRole.MEMBER]: '/book',
  [UserRole.STAFF]: '/pos',
  [UserRole.ADMIN]: '/dashboard',
};

export function LoginView({ justRegistered = false }: { justRegistered?: boolean }) {
  const router = useRouter();
  const t = useT();
  const form = useZodForm({
    schema: loginSchema,
    submit: authApi.login,
    onSuccess: (session) => {
      setSession(session);
      router.push(HOME_BY_ROLE[session.user.role]);
    },
  });

  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <Card>
        <h1 className="text-2xl font-bold text-slate-900">{t.login.title}</h1>
        <p className="mt-1 text-sm text-slate-600">{t.login.intro}</p>

        <form className="mt-6 space-y-4" onSubmit={form.onSubmit} noValidate>
          {justRegistered && !form.errorMessage && (
            <Alert tone="success">{t.login.registered}</Alert>
          )}
          {form.errorMessage && <Alert tone="error">{form.errorMessage}</Alert>}
          <Field
            label={t.fields.identifier}
            name="identifier"
            autoComplete="username"
            error={form.errors.identifier}
          />
          <Field
            label={t.fields.password}
            name="password"
            type="password"
            autoComplete="current-password"
            error={form.errors.password}
          />
          <Button type="submit" className="w-full" disabled={form.pending}>
            {form.pending ? t.login.pending : t.login.submit}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-slate-600">
          {t.login.noAccount}{' '}
          <Link href="/register" className="font-medium text-emerald-600 hover:underline">
            {t.login.create}
          </Link>
        </p>
      </Card>
    </div>
  );
}
