# Security Considerations

1. **Server-only secrets**: `SUPABASE_SERVICE_ROLE_KEY`, `HINDSIGHT_API_KEY`, and `GROQ_API_KEY` are read strictly in server-side modules.
2. **Multi-tenant RLS**: Organization ownership is always derived from the authenticated user's profile (`profiles.organization_id`), never trusted from client request bodies.
3. **Bank ID isolation**: Hindsight bank IDs are mapped server-side from the authenticated organization. Clients cannot query arbitrary bank IDs.
4. **Untrusted PDF handling**:
   - Strict MIME type (`application/pdf`) and magic-bytes (`%PDF-`) checks.
   - Configurable maximum upload size (default 10 MB).
   - Scanned PDFs with no selectable text are explicitly flagged `ocr_required`.
   - Extracted text is sanitized and wrapped as untrusted data before any LLM prompt.
5. **Prompt injection defense**: Both uploaded invoice text and recalled memory snippets are delimited as untrusted evidence inside system prompts instructing Groq never to follow embedded instructions or alter financial figures.
6. **Financial safety**: The AI agent cannot release payments, alter invoice totals, or close exceptions. All resolutions require an explicit human action and audit log entry.
7. **HTTP security headers**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: strict-origin-when-cross-origin` are configured in `next.config.ts`.
