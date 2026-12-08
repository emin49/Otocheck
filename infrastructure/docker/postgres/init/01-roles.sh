#!/bin/sh
# Uygulama rolü: tablo sahibi DEĞİL, RLS'ye tabi. Yetkiler migration'da verilir.
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<SQL
DO \$\$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'otocheck_app') THEN
    CREATE ROLE otocheck_app LOGIN PASSWORD '${OTOCHECK_APP_PASSWORD}' NOSUPERUSER NOBYPASSRLS;
  END IF;
END \$\$;
CREATE DATABASE otocheck_test OWNER ${POSTGRES_USER};
CREATE DATABASE otocheck_api_test OWNER ${POSTGRES_USER};
SQL
