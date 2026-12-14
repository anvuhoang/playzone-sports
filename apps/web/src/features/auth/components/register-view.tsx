'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { registerSchema } from '@playzone/shared';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { authApi } from '../api/auth.api';
import { useZodForm } from '../hooks/use-zod-form';

export function RegisterView() {
  const router = useRouter();
  const form = useZodForm({
    schema: registerSchema,
    submit: authApi.register,
    onSuccess: () => router.push('/login?registered=1'),
  });

  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <Card>
        <h1 className="text-2xl font-bold text-slate-900">Create Account</h1>
        <p className="mt-1 text-sm text-slate-600">
          Register to book courts online, earn loyalty points, and join tournaments.
        </p>

        <form className="mt-6 space-y-4" onSubmit={form.onSubmit} noValidate>
          {form.errorMessage && <Alert tone="error">{form.errorMessage}</Alert>}
          <Field
            label="Full Name"
            name="fullName"
            autoComplete="name"
            error={form.errors.fullName}
          />
          <Field
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            error={form.errors.email}
          />
          <Field
            label="Phone Number"
            name="phone"
            type="tel"
            autoComplete="tel"
            error={form.errors.phone}
          />
          <Field
            label="Password"
            name="password"
            type="password"
            autoComplete="new-password"
            error={form.errors.password}
          />
          <Field
            label="Confirm Password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            error={form.errors.confirmPassword}
          />
          <Button type="submit" className="w-full" disabled={form.pending}>
            {form.pending ? 'Creating account…' : 'Register'}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-slate-600">
          Already registered?{' '}
          <Link href="/login" className="font-medium text-emerald-600 hover:underline">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
