-- Announcements: keep the website's guarantees whichever migration created the table.
--
-- The app's 20261212000000_announcements.sql creates `announcements` itself when it does not
-- exist yet (a fresh database where it runs first), without the call-to-action link allowlist or
-- forced row level security that 20261121000000_website_platform.sql sets. On the live database
-- the website's table already exists, so this is a no-op there; on a fresh one it restores both.
-- Idempotent.

DO $$
BEGIN
    IF to_regclass('public.announcements') IS NOT NULL
       AND NOT EXISTS (
           SELECT 1 FROM pg_constraint
            WHERE conrelid = 'public.announcements'::regclass
              AND contype = 'c'
              AND pg_get_constraintdef(oid) LIKE '%cta_url%'
       ) THEN
        -- Allowlist: https URLs or site-relative paths only (no javascript:, data:, protocol-relative).
        ALTER TABLE public.announcements
            ADD CONSTRAINT announcements_cta_url_check
            CHECK (cta_url IS NULL OR cta_url ~ '^(https://[A-Za-z0-9.-]+(/[^[:space:]]*)?|/([A-Za-z0-9_?&=#.-][A-Za-z0-9/_?&=#.-]*)?)$');
    END IF;
    IF to_regclass('public.announcements') IS NOT NULL THEN
        ALTER TABLE public.announcements FORCE ROW LEVEL SECURITY;
    END IF;
END;
$$;
