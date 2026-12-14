-- =============================================================================
-- GitHub Releases APK hosting support (replaces/augments Supabase apk-releases)
-- =============================================================================
-- Allows app_releases.file_path to store either a legacy Supabase Storage
-- filename (NOTtEodo-<version>.apk) or a direct HTTPS GitHub Releases APK asset
-- URL (https://github.com/<owner>/<repo>/releases/download/<tag>/<file>.apk).
-- Idempotent and safe to run after 20261212100000_announcements_guard.sql.
-- =============================================================================

ALTER TABLE public.app_releases DROP CONSTRAINT IF EXISTS app_releases_file_path_check;

DO $$
DECLARE
    c_name TEXT;
BEGIN
    SELECT con.conname INTO c_name
    FROM pg_constraint con
    JOIN pg_class rel ON rel.oid = con.conrelid
    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
    WHERE nsp.nspname = 'public'
      AND rel.relname = 'app_releases'
      AND con.contype = 'c'
      AND pg_get_constraintdef(con.oid) LIKE '%file_path%';
    IF c_name IS NOT NULL THEN
        EXECUTE format('ALTER TABLE public.app_releases DROP CONSTRAINT %I', c_name);
    END IF;
END $$;

ALTER TABLE public.app_releases
    ADD CONSTRAINT app_releases_file_path_check
    CHECK (
        file_path ~ '^NOTtEodo-[0-9A-Za-z.+-]+\.apk$'
        OR file_path ~ '^https://github\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+/releases/download/[A-Za-z0-9._%+-]+/[A-Za-z0-9._+-]+\.apk$'
    );
