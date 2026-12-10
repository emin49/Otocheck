'use client';

import {
  LISTING_IMAGE_MAX_BYTES,
  LISTING_IMAGE_TYPES,
  LISTING_MAX_IMAGES,
  LISTING_MIN_IMAGES,
} from '@otocheck/shared';
import { Alert, Badge, Button } from '@otocheck/ui';
import { type ChangeEvent, useEffect, useRef, useState } from 'react';
import { api, problemMessage } from '@/lib/api-client';
import type { ManagedImage, ManagedListing } from '@/lib/listing-types';
import { tr } from '@/i18n/tr';

const t = tr.listing;
const POLL_MS = 2_000;
const ACCEPT = LISTING_IMAGE_TYPES.join(',');

interface UploadUrl {
  uploadId: string;
  url: string;
  method: 'PUT';
  headers: Record<string, string>;
}

/**
 * Fotoğraf adımı (FR-023, ADR-017). Dosya tarayıcıdan imzalı adresle doğrudan
 * depolamaya yüklenir, ardından API'ye kaydedilir; worker işleyene kadar
 * "İşleniyor" görünür ve bu bileşen ilanı kısa aralıklarla yeniler.
 */
export function PhotoManager({
  listing,
  editable,
  onChanged,
}: {
  listing: ManagedListing;
  editable: boolean;
  onChanged: (l: ManagedListing) => void;
}) {
  const [progress, setProgress] = useState<{ done: number; total: number }>();
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  // Yenileme (poll) yanıtı, bu arada yapılmış bir değişiklikten (yükleme, silme, sıralama)
  // sonra dönerse eski veriyle durumu ezmemeli: her değişiklik sürümü artırır.
  const changeSeq = useRef(0);
  const onChangedRef = useRef(onChanged);
  useEffect(() => {
    onChangedRef.current = onChanged;
  });
  const applyChange = (l: ManagedListing) => {
    changeSeq.current += 1;
    onChanged(l);
  };

  const images = listing.images;
  const active = images.filter((i) => i.status !== 'FAILED');
  const processing = images.some((i) => i.status === 'PROCESSING' || i.status === 'UPLOADED');

  // İşlenmekte olan görsel varken ilanı yenile (worker sonucu).
  useEffect(() => {
    if (!processing || busy) return;
    let active = true;
    const timer = setTimeout(() => {
      const seq = changeSeq.current;
      void api<ManagedListing>('GET', `/listings/${listing.id}`).then((res) => {
        if (active && res.ok && seq === changeSeq.current) onChangedRef.current(res.data);
      });
    }, POLL_MS);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [processing, busy, listing]);

  async function uploadOne(file: File): Promise<ManagedListing | string> {
    const url = await api<UploadUrl>('POST', `/listings/${listing.id}/images/upload-url`, {
      contentType: file.type,
      sizeBytes: file.size,
    });
    if (!url.ok) return `${file.name}: ${problemMessage(url.problem)}`;
    let put: Response;
    try {
      put = await fetch(url.data.url, {
        method: url.data.method,
        headers: url.data.headers,
        body: file,
        credentials: 'omit',
      });
    } catch {
      return t.photoUploadFailed(file.name);
    }
    if (!put.ok) return t.photoUploadFailed(file.name);
    const reg = await api<ManagedListing>('POST', `/listings/${listing.id}/images`, {
      uploadId: url.data.uploadId,
    });
    return reg.ok ? reg.data : `${file.name}: ${problemMessage(reg.problem)}`;
  }

  async function onFiles(e: ChangeEvent<HTMLInputElement>) {
    const input = e.currentTarget;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (!files.length) return;
    const errs: string[] = [];
    const valid = files.filter((f) => {
      if (!(LISTING_IMAGE_TYPES as readonly string[]).includes(f.type)) {
        errs.push(t.photoFileBadType(f.name));
        return false;
      }
      if (f.size > LISTING_IMAGE_MAX_BYTES) {
        errs.push(t.photoFileTooLarge(f.name));
        return false;
      }
      return true;
    });
    const left = LISTING_MAX_IMAGES - active.length;
    if (valid.length > left) errs.push(t.photoTooMany(left));
    const queue = valid.slice(0, Math.max(0, left));
    setErrors([...errs]);
    if (!queue.length) return;

    setBusy(true);
    setProgress({ done: 0, total: queue.length });
    // Sırayla: sıralama kullanıcının seçtiği düzende kalır.
    for (const [i, file] of queue.entries()) {
      const r = await uploadOne(file);
      if (typeof r === 'string') errs.push(r);
      else applyChange(r);
      setProgress({ done: i + 1, total: queue.length });
    }
    setErrors([...errs]);
    setProgress(undefined);
    setBusy(false);
  }

  async function run(method: string, path: string, body?: unknown) {
    setBusy(true);
    const res = await api<ManagedListing>(method, path, body);
    setBusy(false);
    if (res.ok) {
      setErrors([]);
      applyChange(res.data);
    } else {
      setErrors([problemMessage(res.problem)]);
    }
  }

  const order = (ids: string[], coverImageId?: string) =>
    run('PATCH', `/listings/${listing.id}/images/order`, {
      imageIds: ids,
      ...(coverImageId && { coverImageId }),
    });

  function move(img: ManagedImage, delta: -1 | 1) {
    const ids = active.map((i) => i.id);
    const from = ids.indexOf(img.id);
    const to = from + delta;
    if (from < 0 || to < 0 || to >= ids.length) return;
    [ids[from], ids[to]] = [ids[to]!, ids[from]!];
    void order(ids);
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{t.photosIntro}</p>
      <Alert tone="warning">{t.photosPrivacy}</Alert>

      <div className="flex flex-wrap items-center gap-3">
        <input
          ref={inputRef}
          id="listing-photos"
          type="file"
          accept={ACCEPT}
          multiple
          className="sr-only"
          aria-label={t.photosPick}
          tabIndex={-1}
          onChange={(e) => void onFiles(e)}
          disabled={!editable || busy || active.length >= LISTING_MAX_IMAGES}
        />
        <Button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={!editable || busy || active.length >= LISTING_MAX_IMAGES}
        >
          {t.photosPick}
        </Button>
        <span className="text-sm" aria-live="polite">
          {progress
            ? t.photosUploading(progress.done, progress.total)
            : t.photoCount(listing.readyImageCount, LISTING_MIN_IMAGES)}
        </span>
      </div>

      {errors.length > 0 && (
        <Alert tone="danger">
          <ul className="list-disc pl-5">
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
        </Alert>
      )}

      {images.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.photosEmpty}</p>
      ) : (
        <ul
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4"
          aria-label={t.steps.photos}
        >
          {images.map((img, idx) => {
            const position = active.indexOf(img);
            const label = t.photoAlt(idx + 1);
            return (
              <li
                key={img.id}
                className="flex flex-col overflow-hidden rounded-md border border-border"
                data-status={img.status}
              >
                <div className="relative flex aspect-[4/3] items-center justify-center bg-muted">
                  {img.status === 'READY' && img.urls ? (
                    // Varyantlar API üzerinden, erişim kontrolüyle sunulur; next/image optimizasyonu gereksiz.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={img.urls.thumb}
                      alt={label}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : img.status === 'FAILED' ? (
                    <span className="px-2 text-center text-sm text-danger">
                      {t.photoFailed}:{' '}
                      {(img.rejectReason && t.photoRejectReasons[img.rejectReason]) ??
                        t.photoRejectReasons.processing_error}
                    </span>
                  ) : (
                    <span className="text-sm text-muted-foreground">{t.photoProcessing}</span>
                  )}
                  {img.isCover && (
                    <span className="absolute left-2 top-2">
                      <Badge tone="success">{t.photoCover}</Badge>
                    </span>
                  )}
                </div>
                {editable && (
                  <div className="flex flex-wrap gap-1 p-2">
                    {img.status === 'READY' && !img.isCover && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        aria-label={`${t.photoMakeCover}: ${label}`}
                        onClick={() =>
                          void order(
                            active.map((i) => i.id),
                            img.id,
                          )
                        }
                      >
                        {t.photoMakeCover}
                      </Button>
                    )}
                    {img.status !== 'FAILED' && position > 0 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        aria-label={`${t.photoMoveLeft}: ${label}`}
                        onClick={() => move(img, -1)}
                      >
                        ←
                      </Button>
                    )}
                    {img.status !== 'FAILED' && position >= 0 && position < active.length - 1 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={busy}
                        aria-label={`${t.photoMoveRight}: ${label}`}
                        onClick={() => move(img, 1)}
                      >
                        →
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      disabled={busy}
                      aria-label={`${t.photoDelete}: ${label}`}
                      onClick={() => void run('DELETE', `/listings/${listing.id}/images/${img.id}`)}
                    >
                      {t.photoDelete}
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
