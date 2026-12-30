ALTER TABLE "Provider" ADD COLUMN "attendanceTarget" INTEGER NOT NULL DEFAULT 80, ADD COLUMN "sample" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Provider" ADD CONSTRAINT attendance_target CHECK ("attendanceTarget" BETWEEN 1 AND 100);
GRANT UPDATE ("attendanceTarget") ON "Provider" TO providerready_app;

-- A sample academy with made-up people, so a new user can try every screen. Each user has at most one.
CREATE FUNCTION create_sample_provider(p_user uuid) RETURNS TABLE (provider uuid, facilitator uuid, assessor uuid, moderator uuid, fresh boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE new_id uuid; f uuid := gen_random_uuid(); a uuid := gen_random_uuid(); m uuid := gen_random_uuid();
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('sample' || p_user::text));
  SELECT p."id" INTO new_id FROM public."Provider" p JOIN public."Membership" x ON x."providerId" = p."id" WHERE x."userId" = p_user AND x."role" = 'OWNER' AND p."sample" LIMIT 1;
  IF new_id IS NOT NULL THEN RETURN QUERY SELECT new_id, NULL::uuid, NULL::uuid, NULL::uuid, false; RETURN; END IF;
  new_id := gen_random_uuid();
  INSERT INTO public."Provider" ("id", "name", "accreditationNumber", "sdpCode", "sample") VALUES (new_id, 'Sample Academy', 'SAMPLE-001', 'SAMPLE', true);
  -- These people have no password, so nobody can sign in as them.
  INSERT INTO public."User" ("id", "email", "name") VALUES
    (f, 'sample-' || f || '@sample.invalid', 'Fikile (sample)'), (a, 'sample-' || a || '@sample.invalid', 'Anna (sample)'), (m, 'sample-' || m || '@sample.invalid', 'Musa (sample)');
  INSERT INTO public."Membership" ("id", "providerId", "userId", "role") VALUES
    (gen_random_uuid(), new_id, p_user, 'OWNER'), (gen_random_uuid(), new_id, p_user, 'FACILITATOR'), (gen_random_uuid(), new_id, p_user, 'ASSESSOR'), (gen_random_uuid(), new_id, p_user, 'MODERATOR'),
    (gen_random_uuid(), new_id, f, 'FACILITATOR'), (gen_random_uuid(), new_id, a, 'ASSESSOR'), (gen_random_uuid(), new_id, m, 'MODERATOR');
  RETURN QUERY SELECT new_id, f, a, m, true;
END $$;

-- Deletes a sample academy only. It refuses a real provider, whoever asks.
CREATE FUNCTION delete_sample_provider(p_provider uuid, p_user uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE t text; people uuid[];
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public."Provider" p JOIN public."Membership" m ON m."providerId" = p."id" WHERE p."id" = p_provider AND p."sample" AND m."userId" = p_user AND m."role" = 'OWNER') THEN RETURN false; END IF;
  SELECT array_agg(DISTINCT u."id") INTO people FROM public."User" u JOIN public."Membership" m ON m."userId" = u."id" WHERE m."providerId" = p_provider AND u."email" LIKE 'sample-%@sample.invalid';
  FOREACH t IN ARRAY ARRAY['AuditEvent', 'Reminder', 'Evidence', 'AttendanceMark', 'ModuleResult', 'LogbookEntry', 'RegisterSession', 'Submission', 'Enrolment', 'GroupStaff', 'Group', 'Learner', 'Module', 'Programme', 'Campus', 'Invite', 'StoredFile', 'Membership'] LOOP
    EXECUTE format('DELETE FROM public.%I WHERE "providerId" = $1', t) USING p_provider;
  END LOOP;
  DELETE FROM public."Provider" WHERE "id" = p_provider;
  DELETE FROM public."User" u WHERE u."id" = ANY(people) AND NOT EXISTS (SELECT 1 FROM public."Membership" m WHERE m."userId" = u."id");
  RETURN true;
END $$;

-- Sample academies never get reminder emails.
CREATE OR REPLACE FUNCTION provider_ids_for_daily_job() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT "id" FROM public."Provider" WHERE NOT "sample"
$$;

REVOKE ALL ON FUNCTION create_sample_provider(uuid), delete_sample_provider(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION create_sample_provider(uuid), delete_sample_provider(uuid, uuid) TO providerready_app;
