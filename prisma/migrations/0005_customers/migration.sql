-- The people who run ProviderReady, and the training providers who rent it.
-- PlatformAdmin is filled in by hand on the database. The app can only read it.
CREATE TYPE "CustomerStatus" AS ENUM ('TRIAL', 'ACTIVE', 'PAUSED', 'ENDED');
CREATE TABLE "PlatformAdmin" ("userId" UUID NOT NULL PRIMARY KEY REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE);
CREATE TABLE "Customer" (
  "id" UUID NOT NULL PRIMARY KEY, "providerId" UUID UNIQUE, "name" TEXT NOT NULL, "status" "CustomerStatus" NOT NULL DEFAULT 'TRIAL',
  "trialEnds" TEXT, "price" INTEGER, "paidUntil" TEXT, "contactName" TEXT NOT NULL DEFAULT '', "phone" TEXT NOT NULL DEFAULT '', "notes" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ("trialEnds" ~ '^\d{4}-\d{2}-\d{2}$'), CHECK ("paidUntil" ~ '^\d{4}-\d{2}-\d{2}$'), CHECK ("price" >= 0)
);
CREATE TABLE "Payment" (
  "id" UUID NOT NULL PRIMARY KEY, "customerId" UUID NOT NULL REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "date" TEXT NOT NULL CHECK ("date" ~ '^\d{4}-\d{2}-\d{2}$'), "amount" INTEGER NOT NULL CHECK ("amount" > 0), "paidUntil" TEXT NOT NULL CHECK ("paidUntil" ~ '^\d{4}-\d{2}-\d{2}$'), "reference" TEXT NOT NULL DEFAULT '',
  "recordedBy" TEXT NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "Payment_customerId_idx" ON "Payment"("customerId");

GRANT SELECT ON "PlatformAdmin" TO providerready_app;
GRANT SELECT ON "Customer" TO providerready_app;
GRANT UPDATE ("status", "trialEnds", "price", "paidUntil", "contactName", "phone", "notes") ON "Customer" TO providerready_app;
GRANT SELECT, INSERT, DELETE ON "Payment" TO providerready_app;
ALTER TABLE "PlatformAdmin" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Customer" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Payment" ENABLE ROW LEVEL SECURITY;
CREATE POLICY app_only ON "PlatformAdmin" FOR SELECT TO providerready_app USING (true);
CREATE POLICY platform ON "Customer" TO providerready_app
  USING (EXISTS (SELECT 1 FROM "PlatformAdmin" a WHERE a."userId" = nullif(current_setting('app.admin_user', true), '')::uuid))
  WITH CHECK (EXISTS (SELECT 1 FROM "PlatformAdmin" a WHERE a."userId" = nullif(current_setting('app.admin_user', true), '')::uuid));
CREATE POLICY platform ON "Payment" TO providerready_app
  USING (EXISTS (SELECT 1 FROM "PlatformAdmin" a WHERE a."userId" = nullif(current_setting('app.admin_user', true), '')::uuid))
  WITH CHECK (EXISTS (SELECT 1 FROM "PlatformAdmin" a WHERE a."userId" = nullif(current_setting('app.admin_user', true), '')::uuid));

-- Every new real provider becomes a customer. When a provider is deleted, only its name and payments stay.
CREATE FUNCTION customer_follows_provider() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NOT NEW."sample" THEN INSERT INTO public."Customer" ("id", "providerId", "name") VALUES (gen_random_uuid(), NEW."id", NEW."name"); END IF;
    RETURN NEW;
  END IF;
  UPDATE public."Customer" SET "providerId" = NULL, "name" = OLD."name", "status" = 'ENDED', "contactName" = '', "phone" = '', "notes" = '' WHERE "providerId" = OLD."id";
  RETURN OLD;
END $$;
CREATE TRIGGER customer_follows_provider AFTER INSERT OR DELETE ON "Provider" FOR EACH ROW EXECUTE FUNCTION customer_follows_provider();
INSERT INTO "Customer" ("id", "providerId", "name", "createdAt") SELECT gen_random_uuid(), "id", "name", "createdAt" FROM "Provider" WHERE NOT "sample";

-- What a provider may know about its own status. Never the notes.
CREATE FUNCTION provider_access(p_provider uuid) RETURNS TABLE (status text, trial_ends text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT "status"::text, "trialEnds" FROM public."Customer" WHERE "providerId" = p_provider
$$;

-- Counts only. This never returns a learner.
CREATE FUNCTION customer_usage(p_user uuid) RETURNS TABLE (provider uuid, name text, owners jsonb, learners int, groups int, staff int, files int, last_used timestamp)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT p."id", p."name",
    (SELECT coalesce(jsonb_agg(jsonb_build_object('name', u."name", 'email', u."email") ORDER BY m."createdAt"), '[]') FROM public."Membership" m JOIN public."User" u ON u."id" = m."userId" WHERE m."providerId" = p."id" AND m."role" = 'OWNER'),
    (SELECT count(*)::int FROM public."Learner" WHERE "providerId" = p."id"), (SELECT count(*)::int FROM public."Group" WHERE "providerId" = p."id"),
    (SELECT count(DISTINCT "userId")::int FROM public."Membership" WHERE "providerId" = p."id"), (SELECT count(*)::int FROM public."Submission" WHERE "providerId" = p."id"),
    (SELECT max("createdAt") FROM public."AuditEvent" WHERE "providerId" = p."id" AND "userId" IS NOT NULL)
  FROM public."Provider" p WHERE NOT p."sample" AND EXISTS (SELECT 1 FROM public."PlatformAdmin" a WHERE a."userId" = p_user)
$$;

-- Writes a line in the provider's own history when its access changes.
CREATE FUNCTION note_access_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF NEW."status" <> OLD."status" AND NEW."providerId" IS NOT NULL THEN
    INSERT INTO public."AuditEvent" ("id", "providerId", "who", "action", "entityId") VALUES (gen_random_uuid(), NEW."providerId", 'ProviderReady',
      CASE NEW."status" WHEN 'PAUSED' THEN 'Paused this provider’s access' WHEN 'ENDED' THEN 'Ended this provider’s access' WHEN 'ACTIVE' THEN 'Made this provider a paying customer' ELSE 'Put this provider on a free trial' END, '');
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER note_access_change AFTER UPDATE ON "Customer" FOR EACH ROW EXECUTE FUNCTION note_access_change();

-- No reminder emails for a paused or ended provider.
CREATE OR REPLACE FUNCTION provider_ids_for_daily_job() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT p."id" FROM public."Provider" p LEFT JOIN public."Customer" c ON c."providerId" = p."id" WHERE NOT p."sample" AND coalesce(c."status", 'TRIAL') IN ('TRIAL', 'ACTIVE')
$$;
REVOKE ALL ON FUNCTION provider_access(uuid), customer_usage(uuid), customer_follows_provider(), note_access_change() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION provider_access(uuid), customer_usage(uuid) TO providerready_app;
