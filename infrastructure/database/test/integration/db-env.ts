/** Entegrasyon testleri ayrı `otocheck_test` veritabanını kullanır; geliştirme verisine dokunmaz. */
export const TEST_OWNER_URL =
  process.env.TEST_DATABASE_MIGRATION_URL ??
  'postgresql://otocheck_owner:local_dev_only@localhost:5432/otocheck_test';
export const TEST_APP_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://otocheck_app:local_dev_only_app@localhost:5432/otocheck_test';
