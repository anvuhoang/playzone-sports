## Summary

<!-- Briefly describe what this PR implements or fixes -->

## Related Use Case(s)

<!-- Check or list the Use Cases from Chapter 3 covered by this PR, e.g. UC-04, UC-11 -->

- [ ] Customer (`UC-01`..`UC-08`):
- [ ] Staff POS (`UC-09`..`UC-13`):
- [ ] Admin (`UC-14`..`UC-20`):
- [ ] Infra / Shared / Refactor

## Checklist

- [ ] Shared DTOs / Zod schemas updated in `packages/shared` (if API contract changed)
- [ ] `pnpm lint` and `pnpm typecheck` pass with 0 errors
- [ ] `pnpm test` and `pnpm build` pass locally
- [ ] Status of my use cases updated in `docs/use-cases.md`
- [ ] Concurrency-sensitive mutations (slot locking, booking, bulk-blocking) use `prisma.$transaction`
- [ ] Screenshots attached (if UI changed — useful for Chapter 4 report!)
