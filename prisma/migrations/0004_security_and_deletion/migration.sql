ALTER TABLE "User" ADD COLUMN "twoFactorEnabled" BOOLEAN NOT NULL DEFAULT false, ADD COLUMN "termsVersion" TEXT, ADD COLUMN "termsAcceptedAt" TIMESTAMP(3);
CREATE TABLE "TwoFactor" (
  "id" UUID NOT NULL, "userId" UUID NOT NULL, "secret" TEXT NOT NULL, "backupCodes" TEXT NOT NULL, "verified" BOOLEAN NOT NULL DEFAULT true,
  "failedVerificationCount" INTEGER NOT NULL DEFAULT 0, "lockedUntil" TIMESTAMP(3), CONSTRAINT "TwoFactor_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "TwoFactor_userId_idx" ON "TwoFactor"("userId");
CREATE INDEX "TwoFactor_secret_idx" ON "TwoFactor"("secret");
ALTER TABLE "TwoFactor" ADD CONSTRAINT "TwoFactor_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
GRANT SELECT, INSERT, UPDATE, DELETE ON "TwoFactor" TO providerready_app;
ALTER TABLE "TwoFactor" ENABLE ROW LEVEL SECURITY;
CREATE POLICY app_only ON "TwoFactor" TO providerready_app USING (true) WITH CHECK (true);

-- Deletes a real provider and all its records. Only an owner can, and never a sample (that has its own function).
CREATE FUNCTION delete_provider(p_provider uuid, p_user uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE t text;
BEGIN
  PERFORM 1 FROM public."Provider" WHERE "id" = p_provider FOR UPDATE;
  IF NOT EXISTS (SELECT 1 FROM public."Provider" p JOIN public."Membership" m ON m."providerId" = p."id" WHERE p."id" = p_provider AND NOT p."sample" AND m."userId" = p_user AND m."role" = 'OWNER') THEN RETURN false; END IF;
  FOREACH t IN ARRAY ARRAY['AuditEvent', 'Reminder', 'Evidence', 'AttendanceMark', 'ModuleResult', 'LogbookEntry', 'RegisterSession', 'Submission', 'Enrolment', 'GroupStaff', 'Group', 'Learner', 'Module', 'Programme', 'Campus', 'Invite', 'StoredFile', 'Membership'] LOOP
    EXECUTE format('DELETE FROM public.%I WHERE "providerId" = $1', t) USING p_provider;
  END LOOP;
  DELETE FROM public."Provider" WHERE "id" = p_provider;
  RETURN true;
END $$;

-- Deletes a person's account. Refuses while they are the only owner of a real provider.
CREATE FUNCTION delete_account(p_user uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
DECLARE s uuid;
BEGIN
  -- Lock the owner rows first, so two owners can't both leave at the same moment.
  PERFORM 1 FROM public."Membership" WHERE "role" = 'OWNER' AND "providerId" IN (SELECT "providerId" FROM public."Membership" WHERE "userId" = p_user AND "role" = 'OWNER') ORDER BY "id" FOR UPDATE;
  IF EXISTS (SELECT 1 FROM public."Membership" m JOIN public."Provider" p ON p."id" = m."providerId" WHERE m."userId" = p_user AND m."role" = 'OWNER' AND NOT p."sample"
    AND NOT EXISTS (SELECT 1 FROM public."Membership" o WHERE o."providerId" = m."providerId" AND o."role" = 'OWNER' AND o."userId" <> p_user)) THEN RETURN false; END IF;
  FOR s IN SELECT p."id" FROM public."Provider" p JOIN public."Membership" m ON m."providerId" = p."id" WHERE m."userId" = p_user AND m."role" = 'OWNER' AND p."sample" LOOP
    PERFORM public.delete_sample_provider(s, p_user);
  END LOOP;
  DELETE FROM public."GroupStaff" WHERE "userId" = p_user;
  DELETE FROM public."Membership" WHERE "userId" = p_user;
  DELETE FROM public."User" WHERE "id" = p_user;
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION delete_provider(uuid, uuid), delete_account(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION delete_provider(uuid, uuid), delete_account(uuid) TO providerready_app;
