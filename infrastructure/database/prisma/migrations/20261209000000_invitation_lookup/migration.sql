-- Davet kabulü (FR-142): davetli kullanıcı henüz organizasyon üyesi olmadığı için
-- RLS, davet satırını ona göstermez. Bu fonksiyon yalnızca token hash'i bilen
-- (yani e-postadaki gizli bağlantıya sahip) çağırana davetin organizasyon
-- kimliğini döner; davet satırının kendisi ardından normal RLS bağlamında okunur.
-- SECURITY DEFINER: tablo sahibi (RLS'den muaf) yetkisiyle çalışır; dönen veri
-- tek bir UUID ile sınırlıdır.
CREATE OR REPLACE FUNCTION app_invitation_org(p_token_hash text) RETURNS uuid
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT organization_id FROM organization_invitations WHERE token_hash = p_token_hash
$$;
REVOKE ALL ON FUNCTION app_invitation_org(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app_invitation_org(text) TO otocheck_app;
