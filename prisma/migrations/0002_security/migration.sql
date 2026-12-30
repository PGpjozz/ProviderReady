-- Row-level security. The app signs in as providerready_app, which owns nothing and cannot bypass these rules.
-- scripts/migrate.mjs gives that role its password from a secret, never from this file.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'providerready_app') THEN
    CREATE ROLE providerready_app NOLOGIN;
  END IF;
END $$;
GRANT USAGE ON SCHEMA public TO providerready_app;

-- Sign-in tables have no provider. The app reads them only through server/auth.ts and narrow lookups.
GRANT SELECT, INSERT, UPDATE, DELETE ON "User", "Session", "Account", "Verification", "RateLimit" TO providerready_app;
-- Row-level security stays on here too, so no other database role (such as a data API role) can read them.
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;
CREATE POLICY app_only ON "User" TO providerready_app USING (true) WITH CHECK (true);
ALTER TABLE "Session" ENABLE ROW LEVEL SECURITY;
CREATE POLICY app_only ON "Session" TO providerready_app USING (true) WITH CHECK (true);
ALTER TABLE "Account" ENABLE ROW LEVEL SECURITY;
CREATE POLICY app_only ON "Account" TO providerready_app USING (true) WITH CHECK (true);
ALTER TABLE "Verification" ENABLE ROW LEVEL SECURITY;
CREATE POLICY app_only ON "Verification" TO providerready_app USING (true) WITH CHECK (true);
ALTER TABLE "RateLimit" ENABLE ROW LEVEL SECURITY;
CREATE POLICY app_only ON "RateLimit" TO providerready_app USING (true) WITH CHECK (true);

GRANT SELECT ON "Provider" TO providerready_app;
GRANT UPDATE ("name", "accreditationNumber", "sdpCode", "templateFileId", "notNeeded") ON "Provider" TO providerready_app;
ALTER TABLE "Provider" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant ON "Provider" TO providerready_app
  USING ("id" = NULLIF(current_setting('app.provider_id', true), '')::uuid)
  WITH CHECK ("id" = NULLIF(current_setting('app.provider_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON "Membership" TO providerready_app;
ALTER TABLE "Membership" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant ON "Membership" TO providerready_app
  USING ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid)
  WITH CHECK ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON "Invite" TO providerready_app;
ALTER TABLE "Invite" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant ON "Invite" TO providerready_app
  USING ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid)
  WITH CHECK ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON "Campus" TO providerready_app;
ALTER TABLE "Campus" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant ON "Campus" TO providerready_app
  USING ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid)
  WITH CHECK ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON "Programme" TO providerready_app;
ALTER TABLE "Programme" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant ON "Programme" TO providerready_app
  USING ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid)
  WITH CHECK ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON "Module" TO providerready_app;
ALTER TABLE "Module" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant ON "Module" TO providerready_app
  USING ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid)
  WITH CHECK ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON "Group" TO providerready_app;
ALTER TABLE "Group" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant ON "Group" TO providerready_app
  USING ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid)
  WITH CHECK ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON "GroupStaff" TO providerready_app;
ALTER TABLE "GroupStaff" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant ON "GroupStaff" TO providerready_app
  USING ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid)
  WITH CHECK ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON "Learner" TO providerready_app;
ALTER TABLE "Learner" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant ON "Learner" TO providerready_app
  USING ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid)
  WITH CHECK ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON "Enrolment" TO providerready_app;
ALTER TABLE "Enrolment" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant ON "Enrolment" TO providerready_app
  USING ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid)
  WITH CHECK ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE ON "Submission" TO providerready_app;
ALTER TABLE "Submission" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant ON "Submission" TO providerready_app
  USING ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid)
  WITH CHECK ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid);

GRANT SELECT, INSERT ON "RegisterSession" TO providerready_app;
ALTER TABLE "RegisterSession" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant ON "RegisterSession" TO providerready_app
  USING ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid)
  WITH CHECK ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON "AttendanceMark" TO providerready_app;
ALTER TABLE "AttendanceMark" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant ON "AttendanceMark" TO providerready_app
  USING ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid)
  WITH CHECK ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE ON "ModuleResult" TO providerready_app;
ALTER TABLE "ModuleResult" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant ON "ModuleResult" TO providerready_app
  USING ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid)
  WITH CHECK ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE, DELETE ON "LogbookEntry" TO providerready_app;
ALTER TABLE "LogbookEntry" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant ON "LogbookEntry" TO providerready_app
  USING ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid)
  WITH CHECK ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid);

GRANT SELECT, INSERT ON "StoredFile" TO providerready_app;
ALTER TABLE "StoredFile" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant ON "StoredFile" TO providerready_app
  USING ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid)
  WITH CHECK ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid);

GRANT SELECT, INSERT, UPDATE ON "Evidence" TO providerready_app;
ALTER TABLE "Evidence" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant ON "Evidence" TO providerready_app
  USING ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid)
  WITH CHECK ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid);

GRANT SELECT, INSERT ON "Reminder" TO providerready_app;
ALTER TABLE "Reminder" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant ON "Reminder" TO providerready_app
  USING ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid)
  WITH CHECK ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid);

GRANT SELECT, INSERT ON "AuditEvent" TO providerready_app;
ALTER TABLE "AuditEvent" ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant ON "AuditEvent" TO providerready_app
  USING ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid)
  WITH CHECK ("providerId" = NULLIF(current_setting('app.provider_id', true), '')::uuid);

-- A signed-in person can list their own memberships before a provider is chosen.
CREATE POLICY own_memberships ON "Membership" FOR SELECT TO providerready_app
  USING ("userId" = NULLIF(current_setting('app.user_id', true), '')::uuid);

-- One ID number per provider.
CREATE UNIQUE INDEX one_national_id ON "Learner" ("providerId", "nationalId") WHERE "nationalId" <> '';
CREATE UNIQUE INDEX one_alternate_id ON "Learner" ("providerId", "altId") WHERE "altId" <> '';

-- Dates are text, so the database checks their shape.
ALTER TABLE "Group" ADD CONSTRAINT group_dates CHECK ("startDate" ~ '^\d{4}-\d\d-\d\d$' AND "endDate" ~ '^\d{4}-\d\d-\d\d$' AND "dueDate" ~ '^\d{4}-\d\d-\d\d$');
ALTER TABLE "RegisterSession" ADD CONSTRAINT session_date CHECK ("date" ~ '^\d{4}-\d\d-\d\d$');
ALTER TABLE "ModuleResult" ADD CONSTRAINT result_date CHECK ("assessedOn" ~ '^\d{4}-\d\d-\d\d$');
ALTER TABLE "LogbookEntry" ADD CONSTRAINT logbook_values CHECK ("date" ~ '^\d{4}-\d\d-\d\d$' AND "hours" > 0 AND "hours" <= 24);
-- The person who assessed a result can never moderate it.
ALTER TABLE "ModuleResult" ADD CONSTRAINT different_moderator CHECK ("moderatorId" IS NULL OR "moderatorId" <> "assessorId");

-- Narrow doors for work that has no provider chosen yet.
CREATE FUNCTION create_provider(p_name text, p_accreditation text, p_sdp text, p_user uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE new_id uuid := gen_random_uuid();
BEGIN
  INSERT INTO public."Provider" ("id", "name", "accreditationNumber", "sdpCode") VALUES (new_id, p_name, p_accreditation, p_sdp);
  INSERT INTO public."Membership" ("id", "providerId", "userId", "role") VALUES (gen_random_uuid(), new_id, p_user, 'OWNER');
  RETURN new_id;
END $$;

CREATE FUNCTION my_providers(p_user uuid) RETURNS TABLE (id uuid, name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT DISTINCT p."id", p."name" FROM public."Provider" p JOIN public."Membership" m ON m."providerId" = p."id" WHERE m."userId" = p_user ORDER BY p."name"
$$;

CREATE FUNCTION invite_info(p_hash text) RETURNS TABLE (provider_name text, invited_name text, invited_role text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT p."name", i."name", i."role"::text FROM public."Invite" i JOIN public."Provider" p ON p."id" = i."providerId"
  WHERE i."tokenHash" = p_hash AND i."acceptedAt" IS NULL AND i."expiresAt" > now()
$$;

CREATE FUNCTION accept_invite(p_hash text, p_user uuid) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE inv public."Invite";
BEGIN
  UPDATE public."Invite" SET "acceptedAt" = now()
    WHERE "tokenHash" = p_hash AND "acceptedAt" IS NULL AND "expiresAt" > now() RETURNING * INTO inv;
  IF inv."id" IS NULL THEN RETURN NULL; END IF;
  INSERT INTO public."Membership" ("id", "providerId", "userId", "role")
    VALUES (gen_random_uuid(), inv."providerId", p_user, inv."role") ON CONFLICT DO NOTHING;
  RETURN inv."providerId";
END $$;

CREATE FUNCTION logbook_provider_for_token(p_hash text) RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT "providerId" FROM public."LogbookEntry"
  WHERE "tokenHash" = p_hash AND "tokenExpiresAt" > now() AND "status" = 'SENT_TO_MENTOR' LIMIT 1
$$;

CREATE FUNCTION provider_ids_for_daily_job() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT "id" FROM public."Provider"
$$;

REVOKE ALL ON FUNCTION create_provider(text, text, text, uuid), my_providers(uuid), invite_info(text), accept_invite(text, uuid), logbook_provider_for_token(text), provider_ids_for_daily_job() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION create_provider(text, text, text, uuid), my_providers(uuid), invite_info(text), accept_invite(text, uuid), logbook_provider_for_token(text), provider_ids_for_daily_job() TO providerready_app;
