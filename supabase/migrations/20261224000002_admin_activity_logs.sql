-- ============================================================================
-- ILM ESSENTIALS LMS — MIGRATION: UNIVERSAL ADMIN ACTIVITY HISTORY & REVERT
-- Records every administrative action (create, update, delete, bulk import,
-- enroll, billing, access overrides) with full before/after JSONB snapshots
-- so mistakes — including accidental course/pathway/lesson deletions — can be
-- cleanly reversed from the Admin History tab.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.admin_activity_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    actor_name VARCHAR(150) NOT NULL DEFAULT 'Administrator',
    actor_email VARCHAR(255) NOT NULL DEFAULT '',
    category VARCHAR(40) NOT NULL,
    action_type VARCHAR(64) NOT NULL,
    entity_type VARCHAR(64) NOT NULL,
    entity_id TEXT,
    summary TEXT NOT NULL,
    metadata JSONB DEFAULT '{}'::jsonb,
    before_snapshot JSONB,
    after_snapshot JSONB,
    is_reversible BOOLEAN NOT NULL DEFAULT TRUE,
    reverted_at TIMESTAMP WITH TIME ZONE,
    reverted_by_name VARCHAR(150),
    reverted_by_email VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_created_at
    ON public.admin_activity_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_category
    ON public.admin_activity_logs (category, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_actor
    ON public.admin_activity_logs (actor_email, created_at DESC);

ALTER TABLE public.admin_activity_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin Full Access Activity Logs" ON public.admin_activity_logs;
CREATE POLICY "Admin Full Access Activity Logs" ON public.admin_activity_logs
    FOR ALL USING (public.is_admin())
    WITH CHECK (public.is_admin());
