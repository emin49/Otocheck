-- OTOCHECK — Prisma şemasıyla ifade edilemeyen kısıtlar, trigger'lar, roller ve RLS.
-- Kaynak: docs/appendix/raw-sql-constraints.sql (Faz 2'de PG16 üzerinde 27/27 testle doğrulandı).


-- ───────────── Tekillik (partial unique) ─────────────

-- Silinmemiş kullanıcılar arasında tekil e-posta (citext → büyük/küçük harf duyarsız)
CREATE UNIQUE INDEX users_email_active_uq ON users (email) WHERE deleted_at IS NULL;

-- BR-013: Bir alıcının aynı ilanda yalnızca bir açık işlemi olabilir
CREATE UNIQUE INDEX transactions_open_per_buyer_listing_uq
  ON transactions (listing_id, buyer_user_id)
  WHERE listing_id IS NOT NULL AND buyer_user_id IS NOT NULL
    AND status NOT IN ('COMPLETED', 'CANCELLED');

-- BR-019 / INV-T03: Bir işlemde aynı anda en fazla bir PENDING teklif
CREATE UNIQUE INDEX offers_one_pending_per_transaction_uq
  ON offers (transaction_id) WHERE status = 'PENDING';

-- FR-082 / INV-T01: İşlemde tek BUYER ve tek SELLER
CREATE UNIQUE INDEX participants_single_buyer_seller_uq
  ON transaction_participants (transaction_id, role)
  WHERE role IN ('BUYER', 'SELLER') AND left_at IS NULL;

-- Tek kapak fotoğrafı
CREATE UNIQUE INDEX listing_images_one_cover_uq ON listing_images (listing_id) WHERE is_cover;

-- INV-O01 yardımcı: bir kullanıcı bir organizasyonda tek aktif üyelik (unique zaten var) — ek kontrol uygulama katmanında

-- ───────────── CHECK kısıtları ─────────────

ALTER TABLE offers ADD CONSTRAINT offers_amount_positive_ck CHECK (amount > 0);                       -- BR-018
ALTER TABLE transactions ADD CONSTRAINT transactions_agreed_price_positive_ck
  CHECK (agreed_price IS NULL OR agreed_price > 0);
ALTER TABLE transactions ADD CONSTRAINT transactions_agreed_price_consistency_ck                     -- INV-T04
  CHECK ((agreed_price IS NULL) = (accepted_offer_id IS NULL));
ALTER TABLE transactions ADD CONSTRAINT transactions_completed_at_ck
  CHECK ((status = 'COMPLETED') = (completed_at IS NOT NULL));
ALTER TABLE transactions ADD CONSTRAINT transactions_cancel_reason_ck
  CHECK (status <> 'CANCELLED' OR (cancelled_at IS NOT NULL AND coalesce(length(trim(cancel_reason)), 0) > 0)); -- NULL'a karşı coalesce şart
ALTER TABLE listings ADD CONSTRAINT listings_price_positive_ck CHECK (price IS NULL OR price > 0);
ALTER TABLE vehicles ADD CONSTRAINT vehicles_mileage_ck CHECK (mileage_km >= 0);
ALTER TABLE vehicles ADD CONSTRAINT vehicles_model_year_ck CHECK (model_year BETWEEN 1950 AND 2100);
ALTER TABLE valuations ADD CONSTRAINT valuations_range_ck
  CHECK (
    (data_quality = 'INSUFFICIENT' AND estimated_min IS NULL AND estimated_avg IS NULL AND estimated_max IS NULL)
    OR (data_quality <> 'INSUFFICIENT' AND estimated_min <= estimated_avg AND estimated_avg <= estimated_max)
  );                                                                                                  -- FR-065
ALTER TABLE payment_records ADD CONSTRAINT payment_records_amount_ck CHECK (amount > 0);
ALTER TABLE payment_records ADD CONSTRAINT payment_records_provider_ck                                -- BR-011
  CHECK (verification_source = 'USER_DECLARED' OR (provider IS NOT NULL AND provider_reference IS NOT NULL));
ALTER TABLE fee_schedules ADD CONSTRAINT fee_schedules_dates_ck CHECK (valid_to IS NULL OR valid_to >= valid_from);
ALTER TABLE documents ADD CONSTRAINT documents_sensitive_not_public_ck                               -- INV-D01
  CHECK (NOT (sensitivity = 'PUBLIC' AND category IN ('KIMLIK', 'RUHSAT', 'YETKI_BELGESI', 'VERGI_LEVHASI', 'IMZA_SIRKULERI')));
ALTER TABLE listings ADD CONSTRAINT listings_currency_ck CHECK (currency = 'TRY');                    -- AS-004

-- ───────────── EXCLUDE: çakışan tarife dönemleri (AC-132) ─────────────
ALTER TABLE fee_schedules ADD CONSTRAINT fee_schedules_no_overlap_ex
  EXCLUDE USING gist (code WITH =, daterange(valid_from, valid_to, '[]') WITH &&);

-- ───────────── Arama indeksleri (ADR-006) ─────────────
-- unaccent IMMUTABLE değildir; indeks için sarmalayıcı fonksiyon
CREATE OR REPLACE FUNCTION f_unaccent(text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  AS $$ SELECT public.unaccent('public.unaccent'::regdictionary, $1) $$;
CREATE INDEX listings_title_trgm_idx ON listings USING gin (f_unaccent(lower(coalesce(title, ''))) gin_trgm_ops);

-- ───────────── Değiştirilemezlik trigger'ları ─────────────

-- BR-005 / INV-T08: teklifte yalnızca durum alanları güncellenebilir
CREATE OR REPLACE FUNCTION offers_immutable_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.amount IS DISTINCT FROM OLD.amount
     OR NEW.transaction_id IS DISTINCT FROM OLD.transaction_id
     OR NEW.parent_offer_id IS DISTINCT FROM OLD.parent_offer_id
     OR NEW.made_by_user_id IS DISTINCT FROM OLD.made_by_user_id
     OR NEW.made_by_side IS DISTINCT FROM OLD.made_by_side
     OR NEW.kind IS DISTINCT FROM OLD.kind
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'OFFER_IMMUTABLE' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.status <> 'PENDING' THEN
    RAISE EXCEPTION 'OFFER_NOT_PENDING' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER offers_immutable_trg BEFORE UPDATE ON offers FOR EACH ROW EXECUTE FUNCTION offers_immutable_guard();
CREATE TRIGGER offers_no_delete_trg BEFORE DELETE ON offers FOR EACH ROW EXECUTE FUNCTION offers_immutable_guard();

-- INV-T05: terminal işlem değiştirilemez (yalnızca updated_at dokunuşuna izin yok)
CREATE OR REPLACE FUNCTION transactions_terminal_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.status IN ('COMPLETED', 'CANCELLED') THEN
    RAISE EXCEPTION 'TRANSACTION_TERMINAL' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER transactions_terminal_trg BEFORE UPDATE ON transactions FOR EACH ROW EXECUTE FUNCTION transactions_terminal_guard();

-- INV-D03: belge sürümleri değiştirilemez (scan_status/scanned_at hariç)
CREATE OR REPLACE FUNCTION document_versions_guard() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'DOCUMENT_VERSION_IMMUTABLE' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.storage_key IS DISTINCT FROM OLD.storage_key OR NEW.sha256 IS DISTINCT FROM OLD.sha256
     OR NEW.version_no IS DISTINCT FROM OLD.version_no OR NEW.document_id IS DISTINCT FROM OLD.document_id THEN
    RAISE EXCEPTION 'DOCUMENT_VERSION_IMMUTABLE' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER document_versions_guard_trg BEFORE UPDATE OR DELETE ON document_versions
  FOR EACH ROW EXECUTE FUNCTION document_versions_guard();
-- Not: KVKK imha işi, karantina/imha için ayrı bir bakım rolüyle ve trigger'ı oturum düzeyinde atlayan
-- güvenli bir prosedürle çalışacaktır (Faz 3 tasarımı; audit'li).

-- ───────────── Polimorfik belge sahipliği bütünlüğü (ADR-018) ─────────────
CREATE OR REPLACE FUNCTION documents_owner_guard() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE ok boolean;
BEGIN
  ok := CASE NEW.owner_type
    WHEN 'USER'         THEN EXISTS (SELECT 1 FROM users WHERE id = NEW.owner_id)
    WHEN 'ORGANIZATION' THEN EXISTS (SELECT 1 FROM organizations WHERE id = NEW.owner_id)
    WHEN 'LISTING'      THEN EXISTS (SELECT 1 FROM listings WHERE id = NEW.owner_id)
    WHEN 'TRANSACTION'  THEN EXISTS (SELECT 1 FROM transactions WHERE id = NEW.owner_id)
    WHEN 'INSPECTION'   THEN EXISTS (SELECT 1 FROM inspection_appointments WHERE id = NEW.owner_id)
  END;
  IF NOT ok THEN RAISE EXCEPTION 'DOCUMENT_OWNER_NOT_FOUND' USING ERRCODE = 'foreign_key_violation'; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER documents_owner_trg BEFORE INSERT OR UPDATE OF owner_type, owner_id ON documents
  FOR EACH ROW EXECUTE FUNCTION documents_owner_guard();

-- ───────────── Roller ve ayrıcalıklar (NFR-042, ADR-004) ─────────────
-- otocheck_migrator : şema sahibi (migration)
-- otocheck_app      : uygulama; RLS'ye tabi, BYPASSRLS değil
-- otocheck_admin_svc: admin modülü; tenant bypass ayarına izinli (audit'li)
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'otocheck_app') THEN CREATE ROLE otocheck_app NOLOGIN; END IF;
END $$;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO otocheck_app;
REVOKE UPDATE, DELETE, TRUNCATE ON audit_logs, document_access_logs, transaction_status_history,
  listing_status_history, listing_price_history, consents FROM otocheck_app;                         -- append-only

-- ───────────── Row Level Security (ADR-004 — prototip, Faz 3'te ölçülecek) ─────────────
-- İstek başına (transaction içinde): SET LOCAL app.user_id = '<uuid>'; SET LOCAL app.org_ids = '{<uuid>,...}';
CREATE OR REPLACE FUNCTION app_org_ids() RETURNS uuid[] LANGUAGE sql STABLE AS $$
  SELECT coalesce(nullif(current_setting('app.org_ids', true), ''), '{}')::uuid[]
$$;
CREATE OR REPLACE FUNCTION app_tenant_bypass() RETURNS boolean LANGUAGE sql STABLE AS $$
  SELECT coalesce(current_setting('app.bypass_tenant', true), '') = 'admin'
$$;

ALTER TABLE organization_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY organization_members_tenant ON organization_members TO otocheck_app
  USING (app_tenant_bypass() OR organization_id = ANY (app_org_ids())
         OR user_id = nullif(current_setting('app.user_id', true), '')::uuid);

ALTER TABLE organization_invitations ENABLE ROW LEVEL SECURITY;
CREATE POLICY organization_invitations_tenant ON organization_invitations TO otocheck_app
  USING (app_tenant_bypass() OR organization_id = ANY (app_org_ids()));
-- Not: davet kabulü (token ile) admin servis rolü/özel fonksiyonla yapılır.

-- Galeri ilanları: herkese açık durumlar herkes tarafından okunabilir; diğerleri yalnızca sahibi/org
ALTER TABLE listings ENABLE ROW LEVEL SECURITY;
CREATE POLICY listings_read ON listings FOR SELECT TO otocheck_app
  USING (
    app_tenant_bypass()
    OR (status IN ('ACTIVE', 'RESERVED', 'SOLD') AND deleted_at IS NULL)
    OR owner_user_id = nullif(current_setting('app.user_id', true), '')::uuid
    OR organization_id = ANY (app_org_ids())
  );
CREATE POLICY listings_write ON listings FOR ALL TO otocheck_app
  USING (
    app_tenant_bypass()
    OR (organization_id IS NULL AND owner_user_id = nullif(current_setting('app.user_id', true), '')::uuid)
    OR organization_id = ANY (app_org_ids())
  );

-- ───────────── Ek ayrıcalıklar (Faz 3) ─────────────
GRANT USAGE ON SCHEMA public TO otocheck_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO otocheck_app;
-- Sonraki migration'larda oluşturulan tablolar otomatik CRUD yetkisi alır.
-- Append-only yeni tablolar için migration içinde açık REVOKE ZORUNLUDUR
-- (test/integration/privileges.integration.spec.ts bunu denetler).
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO otocheck_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO otocheck_app;
