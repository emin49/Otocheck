-- OTOCHECK — DB kısıt/trigger/RLS duman testleri (Faz 2). schema.prisma + raw-sql-constraints.sql uygulanmış boş bir veritabanında psql ile çalıştırılır.
-- Faz 2 sonucu (PostgreSQL 16.x): 27 PASS / 0 FAIL. Faz 3te Jest entegrasyon testlerine (TC-TRX, TC-OFR, TC-TEN, TC-AUD) taşınacak.
\set ON_ERROR_STOP 1
CREATE OR REPLACE FUNCTION t_expect_fail(name text, q text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE q; RETURN 'FAIL  ' || name || ' (beklenen hata oluşmadı)';
EXCEPTION WHEN OTHERS THEN RETURN 'PASS  ' || name || ' -> ' || SQLERRM; END $$;
CREATE OR REPLACE FUNCTION t_expect_ok(name text, q text) RETURNS text LANGUAGE plpgsql AS $$
BEGIN EXECUTE q; RETURN 'PASS  ' || name;
EXCEPTION WHEN OTHERS THEN RETURN 'FAIL  ' || name || ' -> ' || SQLERRM; END $$;

INSERT INTO users(id,email,password_hash,account_type,status,updated_at) VALUES
 ('00000000-0000-7000-8000-000000000001','buyer@test.local','x','INDIVIDUAL','ACTIVE',now()),
 ('00000000-0000-7000-8000-000000000002','seller@test.local','x','INDIVIDUAL','ACTIVE',now()),
 ('00000000-0000-7000-8000-000000000003','dealerb@test.local','x','CORPORATE','ACTIVE',now());
INSERT INTO organizations(id,type,legal_name,display_name,slug,tax_number_encrypted,tax_number_hash,tax_office,city,district,address_line,updated_at) VALUES
 ('00000000-0000-7000-8000-0000000000a1','DEALER','A Oto','A Oto','a-oto','\x00','hA','Kadıköy','İstanbul','Kadıköy','x',now()),
 ('00000000-0000-7000-8000-0000000000b1','DEALER','B Oto','B Oto','b-oto','\x00','hB','Çankaya','Ankara','Çankaya','x',now());
INSERT INTO vehicles(id,model_year,mileage_km,fuel_type,transmission,body_type,updated_at) VALUES
 ('00000000-0000-7000-8000-0000000000c1',2020,74000,'DIESEL','AUTOMATIC','SEDAN',now());
INSERT INTO listings(id,vehicle_id,owner_user_id,organization_id,status,price,updated_at) VALUES
 ('00000000-0000-7000-8000-0000000000d1','00000000-0000-7000-8000-0000000000c1','00000000-0000-7000-8000-000000000002',NULL,'ACTIVE',865000,now()),
 ('00000000-0000-7000-8000-0000000000d2','00000000-0000-7000-8000-0000000000c1','00000000-0000-7000-8000-000000000002','00000000-0000-7000-8000-0000000000a1','DRAFT',500000,now());
INSERT INTO transactions(id,reference_code,listing_id,vehicle_id,status,buyer_user_id,seller_user_id,updated_at) VALUES
 ('00000000-0000-7000-8000-0000000000e1','OTC-2026-000001','00000000-0000-7000-8000-0000000000d1','00000000-0000-7000-8000-0000000000c1','NEGOTIATION','00000000-0000-7000-8000-000000000001','00000000-0000-7000-8000-000000000002',now());
INSERT INTO offers(id,transaction_id,kind,made_by_user_id,made_by_side,amount,status,expires_at) VALUES
 ('00000000-0000-7000-8000-0000000000f1','00000000-0000-7000-8000-0000000000e1','INITIAL','00000000-0000-7000-8000-000000000001','BUY_SIDE',800000,'PENDING',now()+interval '3 day');

SELECT t_expect_fail('BR-018 teklif tutarı > 0', $q$INSERT INTO offers(id,transaction_id,kind,made_by_user_id,made_by_side,amount,status,expires_at) VALUES (gen_random_uuid(),'00000000-0000-7000-8000-0000000000e1','COUNTER','00000000-0000-7000-8000-000000000002','SELL_SIDE',0,'REJECTED',now())$q$)
UNION ALL SELECT t_expect_fail('BR-019 ikinci PENDING teklif', $q$INSERT INTO offers(id,transaction_id,kind,made_by_user_id,made_by_side,amount,status,expires_at) VALUES (gen_random_uuid(),'00000000-0000-7000-8000-0000000000e1','COUNTER','00000000-0000-7000-8000-000000000002','SELL_SIDE',850000,'PENDING',now())$q$)
UNION ALL SELECT t_expect_fail('BR-005 teklif tutarı değiştirilemez', $q$UPDATE offers SET amount=1 WHERE id='00000000-0000-7000-8000-0000000000f1'$q$)
UNION ALL SELECT t_expect_fail('BR-005 teklif silinemez', $q$DELETE FROM offers WHERE id='00000000-0000-7000-8000-0000000000f1'$q$)
UNION ALL SELECT t_expect_ok('Teklif durumu PENDING->COUNTERED güncellenebilir', $q$UPDATE offers SET status='COUNTERED', responded_at=now() WHERE id='00000000-0000-7000-8000-0000000000f1'$q$)
UNION ALL SELECT t_expect_fail('Sonuçlanmış teklif tekrar güncellenemez', $q$UPDATE offers SET status='ACCEPTED' WHERE id='00000000-0000-7000-8000-0000000000f1'$q$)
UNION ALL SELECT t_expect_fail('BR-013 aynı alıcı-ilan ikinci açık işlem', $q$INSERT INTO transactions(id,reference_code,listing_id,vehicle_id,status,buyer_user_id,updated_at) VALUES (gen_random_uuid(),'OTC-2026-000002','00000000-0000-7000-8000-0000000000d1','00000000-0000-7000-8000-0000000000c1','NEGOTIATION','00000000-0000-7000-8000-000000000001',now())$q$)
UNION ALL SELECT t_expect_fail('INV-T04 fiyat ve kabul edilen teklif tutarlı olmalı', $q$UPDATE transactions SET agreed_price=800000 WHERE id='00000000-0000-7000-8000-0000000000e1'$q$)
UNION ALL SELECT t_expect_fail('İptal gerekçesiz olamaz', $q$UPDATE transactions SET status='CANCELLED', cancelled_at=now() WHERE id='00000000-0000-7000-8000-0000000000e1'$q$)
UNION ALL SELECT t_expect_ok('Gerekçeli iptal', $q$UPDATE transactions SET status='CANCELLED', cancelled_at=now(), cancel_reason='Ekspertiz olumsuz' WHERE id='00000000-0000-7000-8000-0000000000e1'$q$)
UNION ALL SELECT t_expect_fail('INV-T05 terminal işlem değiştirilemez', $q$UPDATE transactions SET status='NEGOTIATION' WHERE id='00000000-0000-7000-8000-0000000000e1'$q$)
UNION ALL SELECT t_expect_ok('BR-013 iptal sonrası yeni işlem açılabilir', $q$INSERT INTO transactions(id,reference_code,listing_id,vehicle_id,status,buyer_user_id,updated_at) VALUES (gen_random_uuid(),'OTC-2026-000003','00000000-0000-7000-8000-0000000000d1','00000000-0000-7000-8000-0000000000c1','NEGOTIATION','00000000-0000-7000-8000-000000000001',now())$q$)
UNION ALL SELECT t_expect_fail('INV-D01 kimlik belgesi PUBLIC olamaz', $q$INSERT INTO documents(id,owner_type,owner_id,uploaded_by,category,sensitivity,updated_at) VALUES (gen_random_uuid(),'USER','00000000-0000-7000-8000-000000000001','00000000-0000-7000-8000-000000000001','KIMLIK','PUBLIC',now())$q$)
UNION ALL SELECT t_expect_fail('ADR-018 olmayan sahibe belge bağlanamaz', $q$INSERT INTO documents(id,owner_type,owner_id,uploaded_by,category,sensitivity,updated_at) VALUES (gen_random_uuid(),'LISTING',gen_random_uuid(),'00000000-0000-7000-8000-000000000001','DIGER','RESTRICTED',now())$q$)
UNION ALL SELECT t_expect_ok('Geçerli belge kaydı', $q$INSERT INTO documents(id,owner_type,owner_id,uploaded_by,category,sensitivity,updated_at) VALUES (gen_random_uuid(),'LISTING','00000000-0000-7000-8000-0000000000d1','00000000-0000-7000-8000-000000000002','SERVIS_KAYDI','PUBLIC',now())$q$)
UNION ALL SELECT t_expect_ok('Tarife 2026', $q$INSERT INTO fee_schedules(id,code,name,valid_from,valid_to,source_reference,created_by) VALUES (gen_random_uuid(),'NOTARY','Noter','2026-01-01','2026-12-31','demo-kaynak','00000000-0000-7000-8000-000000000001')$q$)
UNION ALL SELECT t_expect_fail('AC-132 çakışan tarife dönemi', $q$INSERT INTO fee_schedules(id,code,name,valid_from,valid_to,source_reference,created_by) VALUES (gen_random_uuid(),'NOTARY','Noter','2026-06-01',NULL,'x','00000000-0000-7000-8000-000000000001')$q$)
UNION ALL SELECT t_expect_fail('FR-065 INSUFFICIENT değerlemede fiyat olamaz', $q$INSERT INTO valuations(id,input,estimated_min,estimated_avg,estimated_max,data_quality,sample_size,source_breakdown,algorithm_version,coefficient_set_version) VALUES (gen_random_uuid(),'{}',1,2,3,'INSUFFICIENT',2,'{}','v','v')$q$)
UNION ALL SELECT t_expect_fail('min<=avg<=max', $q$INSERT INTO valuations(id,input,estimated_min,estimated_avg,estimated_max,data_quality,sample_size,source_breakdown,algorithm_version,coefficient_set_version) VALUES (gen_random_uuid(),'{}',5,2,3,'HIGH',40,'{}','v','v')$q$)
UNION ALL SELECT t_expect_fail('BR-011 sağlayıcısız PROVIDER_CONFIRMED', $q$INSERT INTO payment_records(id,transaction_id,amount,method,verification_source) VALUES (gen_random_uuid(),'00000000-0000-7000-8000-0000000000e1',10,'OTHER','PROVIDER_CONFIRMED')$q$)
UNION ALL SELECT t_expect_fail('Silinmemiş kullanıcıda tekil e-posta (büyük/küçük harf)', $q$INSERT INTO users(id,email,password_hash,account_type,updated_at) VALUES (gen_random_uuid(),'BUYER@test.local','x','INDIVIDUAL',now())$q$);

-- RLS: B galerisi üyesi, A galerisinin DRAFT ilanını görmemeli; A üyesi görmeli
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='otc_app_login') THEN CREATE ROLE otc_app_login LOGIN IN ROLE otocheck_app; END IF; END $$;
GRANT USAGE ON SCHEMA public TO otocheck_app;
SET ROLE otc_app_login;
BEGIN; SET LOCAL app.user_id='00000000-0000-7000-8000-000000000003'; SET LOCAL app.org_ids='{00000000-0000-7000-8000-0000000000b1}';
SELECT CASE WHEN count(*)=0 THEN 'PASS  RLS B galerisi A''nın DRAFT ilanını göremez' ELSE 'FAIL  RLS sızıntı' END FROM listings WHERE id='00000000-0000-7000-8000-0000000000d2';
SELECT CASE WHEN count(*)=1 THEN 'PASS  RLS ACTIVE ilan herkese görünür' ELSE 'FAIL  RLS ACTIVE görünmüyor' END FROM listings WHERE id='00000000-0000-7000-8000-0000000000d1';
SELECT t_expect_fail('RLS B galerisi A adına ilan ekleyemez', $q$INSERT INTO listings(id,vehicle_id,owner_user_id,organization_id,updated_at) VALUES (gen_random_uuid(),'00000000-0000-7000-8000-0000000000c1','00000000-0000-7000-8000-000000000003','00000000-0000-7000-8000-0000000000a1',now())$q$);
COMMIT;
BEGIN; SET LOCAL app.user_id='00000000-0000-7000-8000-000000000002'; SET LOCAL app.org_ids='{00000000-0000-7000-8000-0000000000a1}';
SELECT CASE WHEN count(*)=1 THEN 'PASS  RLS A üyesi kendi DRAFT ilanını görür' ELSE 'FAIL  RLS A göremiyor' END FROM listings WHERE id='00000000-0000-7000-8000-0000000000d2';
COMMIT;
SELECT t_expect_fail('NFR-042 audit_logs uygulama rolüyle güncellenemez', $q$UPDATE audit_logs SET action='x'$q$);
SELECT t_expect_fail('NFR-042 audit_logs uygulama rolüyle silinemez', $q$DELETE FROM audit_logs$q$);
RESET ROLE;
