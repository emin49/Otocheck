import { Client } from 'pg';
import { TEST_OWNER_URL } from './db-env.js';

/**
 * Veritabanı kısıt ve trigger testleri (TC-TRX, TC-OFR, TC-DOC, TC-FEE).
 * Kaynak: docs/appendix/constraint-tests.sql (Faz 2). Testler tek bir transaction
 * içinde sırayla çalışır ve sonunda geri alınır; beklenen hatalar SAVEPOINT ile izole edilir.
 */
const SETUP = `
INSERT INTO users(id,email,password_hash,account_type,status,updated_at) VALUES
 ('00000000-0000-7000-8000-000000000001','buyer@test.local','x','INDIVIDUAL','ACTIVE',now()),
 ('00000000-0000-7000-8000-000000000002','seller@test.local','x','INDIVIDUAL','ACTIVE',now()),
 ('00000000-0000-7000-8000-000000000003','dealerb@test.local','x','CORPORATE','ACTIVE',now());
INSERT INTO organizations(id,type,legal_name,display_name,slug,tax_number_encrypted,tax_number_hash,tax_office,city,district,address_line,updated_at) VALUES
 ('00000000-0000-7000-8000-0000000000a1','DEALER','A Oto','A Oto','a-oto','\\x00','hA','Kadıköy','İstanbul','Kadıköy','x',now()),
 ('00000000-0000-7000-8000-0000000000b1','DEALER','B Oto','B Oto','b-oto','\\x00','hB','Çankaya','Ankara','Çankaya','x',now());
INSERT INTO vehicles(id,model_year,mileage_km,fuel_type,transmission,body_type,updated_at) VALUES
 ('00000000-0000-7000-8000-0000000000c1',2020,74000,'DIESEL','AUTOMATIC','SEDAN',now());
INSERT INTO listings(id,vehicle_id,owner_user_id,organization_id,status,price,updated_at) VALUES
 ('00000000-0000-7000-8000-0000000000d1','00000000-0000-7000-8000-0000000000c1','00000000-0000-7000-8000-000000000002',NULL,'ACTIVE',865000,now()),
 ('00000000-0000-7000-8000-0000000000d2','00000000-0000-7000-8000-0000000000c1','00000000-0000-7000-8000-000000000002','00000000-0000-7000-8000-0000000000a1','DRAFT',500000,now());
INSERT INTO transactions(id,reference_code,listing_id,vehicle_id,status,buyer_user_id,seller_user_id,updated_at) VALUES
 ('00000000-0000-7000-8000-0000000000e1','OTC-2026-000001','00000000-0000-7000-8000-0000000000d1','00000000-0000-7000-8000-0000000000c1','NEGOTIATION','00000000-0000-7000-8000-000000000001','00000000-0000-7000-8000-000000000002',now());
INSERT INTO offers(id,transaction_id,kind,made_by_user_id,made_by_side,amount,status,expires_at) VALUES
 ('00000000-0000-7000-8000-0000000000f1','00000000-0000-7000-8000-0000000000e1','INITIAL','00000000-0000-7000-8000-000000000001','BUY_SIDE',800000,'PENDING',now()+interval '3 day');
`;

type Case = [expect: 'fail' | 'ok', name: string, sql: string];
const CASES: Case[] = [
  [
    'fail',
    'BR-018 teklif tutarı > 0',
    `INSERT INTO offers(id,transaction_id,kind,made_by_user_id,made_by_side,amount,status,expires_at) VALUES (gen_random_uuid(),'00000000-0000-7000-8000-0000000000e1','COUNTER','00000000-0000-7000-8000-000000000002','SELL_SIDE',0,'REJECTED',now())`,
  ],
  [
    'fail',
    'BR-019 ikinci PENDING teklif',
    `INSERT INTO offers(id,transaction_id,kind,made_by_user_id,made_by_side,amount,status,expires_at) VALUES (gen_random_uuid(),'00000000-0000-7000-8000-0000000000e1','COUNTER','00000000-0000-7000-8000-000000000002','SELL_SIDE',850000,'PENDING',now())`,
  ],
  [
    'fail',
    'BR-005 teklif tutarı değiştirilemez',
    `UPDATE offers SET amount=1 WHERE id='00000000-0000-7000-8000-0000000000f1'`,
  ],
  [
    'fail',
    'BR-005 teklif silinemez',
    `DELETE FROM offers WHERE id='00000000-0000-7000-8000-0000000000f1'`,
  ],
  [
    'ok',
    'Teklif durumu PENDING->COUNTERED güncellenebilir',
    `UPDATE offers SET status='COUNTERED', responded_at=now() WHERE id='00000000-0000-7000-8000-0000000000f1'`,
  ],
  [
    'fail',
    'Sonuçlanmış teklif tekrar güncellenemez',
    `UPDATE offers SET status='ACCEPTED' WHERE id='00000000-0000-7000-8000-0000000000f1'`,
  ],
  [
    'fail',
    'BR-013 aynı alıcı-ilan ikinci açık işlem',
    `INSERT INTO transactions(id,reference_code,listing_id,vehicle_id,status,buyer_user_id,updated_at) VALUES (gen_random_uuid(),'OTC-2026-000002','00000000-0000-7000-8000-0000000000d1','00000000-0000-7000-8000-0000000000c1','NEGOTIATION','00000000-0000-7000-8000-000000000001',now())`,
  ],
  [
    'fail',
    'INV-T04 fiyat ve kabul edilen teklif tutarlı olmalı',
    `UPDATE transactions SET agreed_price=800000 WHERE id='00000000-0000-7000-8000-0000000000e1'`,
  ],
  [
    'fail',
    'İptal gerekçesiz olamaz',
    `UPDATE transactions SET status='CANCELLED', cancelled_at=now() WHERE id='00000000-0000-7000-8000-0000000000e1'`,
  ],
  [
    'ok',
    'Gerekçeli iptal',
    `UPDATE transactions SET status='CANCELLED', cancelled_at=now(), cancel_reason='Ekspertiz olumsuz' WHERE id='00000000-0000-7000-8000-0000000000e1'`,
  ],
  [
    'fail',
    'INV-T05 terminal işlem değiştirilemez',
    `UPDATE transactions SET status='NEGOTIATION' WHERE id='00000000-0000-7000-8000-0000000000e1'`,
  ],
  [
    'ok',
    'BR-013 iptal sonrası yeni işlem açılabilir',
    `INSERT INTO transactions(id,reference_code,listing_id,vehicle_id,status,buyer_user_id,updated_at) VALUES (gen_random_uuid(),'OTC-2026-000003','00000000-0000-7000-8000-0000000000d1','00000000-0000-7000-8000-0000000000c1','NEGOTIATION','00000000-0000-7000-8000-000000000001',now())`,
  ],
  [
    'fail',
    'INV-D01 kimlik belgesi PUBLIC olamaz',
    `INSERT INTO documents(id,owner_type,owner_id,uploaded_by,category,sensitivity,updated_at) VALUES (gen_random_uuid(),'USER','00000000-0000-7000-8000-000000000001','00000000-0000-7000-8000-000000000001','KIMLIK','PUBLIC',now())`,
  ],
  [
    'fail',
    'ADR-018 olmayan sahibe belge bağlanamaz',
    `INSERT INTO documents(id,owner_type,owner_id,uploaded_by,category,sensitivity,updated_at) VALUES (gen_random_uuid(),'LISTING',gen_random_uuid(),'00000000-0000-7000-8000-000000000001','DIGER','RESTRICTED',now())`,
  ],
  [
    'ok',
    'Geçerli belge kaydı',
    `INSERT INTO documents(id,owner_type,owner_id,uploaded_by,category,sensitivity,updated_at) VALUES (gen_random_uuid(),'LISTING','00000000-0000-7000-8000-0000000000d1','00000000-0000-7000-8000-000000000002','SERVIS_KAYDI','PUBLIC',now())`,
  ],
  [
    'ok',
    'Tarife 2026',
    `INSERT INTO fee_schedules(id,code,name,valid_from,valid_to,source_reference,created_by) VALUES (gen_random_uuid(),'NOTARY','Noter','2026-01-01','2026-12-31','demo-kaynak','00000000-0000-7000-8000-000000000001')`,
  ],
  [
    'fail',
    'AC-132 çakışan tarife dönemi',
    `INSERT INTO fee_schedules(id,code,name,valid_from,valid_to,source_reference,created_by) VALUES (gen_random_uuid(),'NOTARY','Noter','2026-06-01',NULL,'x','00000000-0000-7000-8000-000000000001')`,
  ],
  [
    'fail',
    'FR-065 INSUFFICIENT değerlemede fiyat olamaz',
    `INSERT INTO valuations(id,input,estimated_min,estimated_avg,estimated_max,data_quality,sample_size,source_breakdown,algorithm_version,coefficient_set_version) VALUES (gen_random_uuid(),'{}',1,2,3,'INSUFFICIENT',2,'{}','v','v')`,
  ],
  [
    'fail',
    'min<=avg<=max',
    `INSERT INTO valuations(id,input,estimated_min,estimated_avg,estimated_max,data_quality,sample_size,source_breakdown,algorithm_version,coefficient_set_version) VALUES (gen_random_uuid(),'{}',5,2,3,'HIGH',40,'{}','v','v')`,
  ],
  [
    'fail',
    'BR-011 sağlayıcısız PROVIDER_CONFIRMED',
    `INSERT INTO payment_records(id,transaction_id,amount,method,verification_source) VALUES (gen_random_uuid(),'00000000-0000-7000-8000-0000000000e1',10,'OTHER','PROVIDER_CONFIRMED')`,
  ],
  [
    'fail',
    'Silinmemiş kullanıcıda tekil e-posta (büyük/küçük harf)',
    `INSERT INTO users(id,email,password_hash,account_type,updated_at) VALUES (gen_random_uuid(),'BUYER@test.local','x','INDIVIDUAL',now())`,
  ],
];

describe("DB kısıtları ve trigger'lar", () => {
  const db = new Client({ connectionString: TEST_OWNER_URL });

  beforeAll(async () => {
    await db.connect();
    await db.query('BEGIN');
    await db.query(SETUP);
  });

  afterAll(async () => {
    await db.query('ROLLBACK');
    await db.end();
  });

  it.each(CASES)('[%s] %s', async (expectation, _name, sql) => {
    await db.query('SAVEPOINT tc');
    if (expectation === 'fail') {
      const err = await db.query(sql).then(
        () => null,
        (e: { code?: string; message: string }) => e,
      );
      expect(err).not.toBeNull();
      // 42xxx = sözdizimi/tanımsız nesne: test SQL'i bozuk demektir, kısıt değil.
      expect(err?.code?.startsWith('42')).toBe(false);
      await db.query('ROLLBACK TO SAVEPOINT tc');
    } else {
      await expect(db.query(sql)).resolves.toBeDefined();
      await db.query('RELEASE SAVEPOINT tc');
    }
  });
});
