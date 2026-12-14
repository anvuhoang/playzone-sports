# Contributing to PlayZone

Welcome to the PlayZone monorepo! Before writing code, please read these three short documents first:

1. **[System Architecture](docs/architecture.md)** — How `@playzone/shared`, `@playzone/api` (3-Layer), and `@playzone/web` (Feature-based) fit together.
2. **[20 Use Cases Matrix](docs/use-cases.md)** — Exact mapping from `UC-01`..`UC-20` to database models, backend modules, and frontend features.
3. **[Business Rules & Formulas](docs/business-rules.md)** — Canonical money, discount stacking, deposit, 24h cancellation/reschedule, loyalty point, and `UTC+7` timezone formulas.
4. **[Team Development Guide](docs/development-guide.md)** — Step-by-step walkthrough for building a feature end-to-end.

---

## Golden Rules

1. **Never push directly to `dev` or `main`.** `dev` is where work is merged; `main` is what gets demoed. Branch from `dev` using `feat/<domain>-<short-desc>` or `fix/<domain>-<short-desc>` and open a Pull Request into `dev`.
2. **Contract First (`packages/shared`).** Add or update shared enums and Zod schemas in `@playzone/shared` before touching API controllers or Frontend forms.
3. **Respect Feature Boundaries on Frontend (`apps/web/src/`).**
   - Keep `src/app/` routes thin (routing & layout composition only).
   - Put domain UI, hooks, and API calls inside `src/features/<domain>/` and export public symbols through `src/features/<domain>/index.ts`.
   - Keep `src/components/ui/` free of domain business logic.
4. **Edit Only Your Domain's Prisma File (`apps/api/prisma/schema/*.prisma`).** Run `pnpm --filter @playzone/api db:validate` and `pnpm db:migrate`, and commit the SQL migration folder alongside your `.prisma` edit.
5. **Protect Critical Slot Mutations with Transactions.** Follow the row-locking pattern in **[Concurrency & Slot Locking](docs/concurrency-locking.md)** for `UC-04`, `UC-06`, `UC-09`, `UC-15`, and `UC-18`.
6. **Verify Locally Before Opening a PR:**
   ```bash
   pnpm lint && pnpm typecheck && pnpm test && pnpm build
   ```
