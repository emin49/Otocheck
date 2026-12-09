/** Uç nokta istek sınırı; test ortamında testlerin birbirini engellememesi için yükseltilir. */
export const limit = (n: number) => () => (process.env.APP_ENV === 'test' ? 1_000 : n);
