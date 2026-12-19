# Contributing to VENDORWISE

1. Never commit `.env` files, API keys, service-role credentials, or private invoice documents.
2. Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` before committing changes.
3. All monetary comparisons must use `decimal.js` via `src/lib/financial/money.ts`.
4. Never fabricate Hindsight memory results or bypass human-approval controls.
