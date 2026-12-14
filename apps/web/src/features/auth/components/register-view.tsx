'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { registerSchema } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { useT } from '@/i18n/locale-provider';
import { authApi } from '../api/auth.api';
import { useZodForm } from '../hooks/use-zod-form';

export function RegisterView() {
  const router = useRouter();
  const t = useT();
  const form = useZodForm({
    schema: registerSchema,
    submit: authApi.register,
    onSuccess: () => router.push('/login?registered=1'),
  });

  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <Card>
        <h1 className="text-2xl font-bold text-slate-900">{t.register.title}</h1>
        <p className="mt-1 text-sm text-slate-600">{t.register.intro}</p>

        <form className="mt-6 space-y-4" onSubmit={form.onSubmit} noValidate>
          {form.errorMessage && <Alert tone="error">{form.errorMessage}</Alert>}
          <Field
            label={t.fields.fullName}
            name="fullName"
            autoComplete="name"
            error={form.errors.fullName}
          />
          <Field
            label={t.fields.email}
            name="email"
            type="email"
            autoComplete="email"
            error={form.errors.email}
          />
          <Field
            label={t.fields.phone}
            name="phone"
            type="tel"
            autoComplete="tel"
            error={form.errors.phone}
          />
          <Field
            label={t.fields.password}
            name="password"
            type="password"
            autoComplete="new-password"
            error={form.errors.password}
          />
          <Field
            label={t.fields.confirmPassword}
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            error={form.errors.confirmPassword}
          />
          <Button type="submit" className="w-full" disabled={form.pending}>
            {form.pending ? t.register.pending : t.register.submit}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-slate-600">
          {t.register.haveAccount}{' '}
          <Link href="/login" className="font-medium text-emerald-600 hover:underline">
            {t.register.signIn}
          </Link>
        </p>
      </Card>
    </div>
  );
}
