import { useSyncExternalStore } from 'react';

const noopSubscribe = () => () => undefined;

/**
 * İstemci hidrasyonu tamamlandı mı? Hidrasyondan önce form gönderilirse tarayıcı
 * varsayılan gönderimi yapar; gönder butonları bu yüzden hidrasyona kadar pasiftir
 * (formlar ayrıca method="post" taşır — parola asla URL'ye düşmez).
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}
