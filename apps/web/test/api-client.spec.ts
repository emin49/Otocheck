import { fieldErrors, safeReturnTo } from '../src/lib/api-client';

describe('safeReturnTo (açık yönlendirme önlemi)', () => {
  it.each([
    ['/hesap', '/hesap'],
    ['/ilanlar?sayfa=2', '/ilanlar?sayfa=2'],
    ['//kotu.example', '/hesap'],
    ['/\\kotu.example', '/hesap'],
    ['https://kotu.example', '/hesap'],
    ['javascript:alert(1)', '/hesap'],
    [undefined, '/hesap'],
  ])('%s → %s', (input, expected) => {
    expect(safeReturnTo(input)).toBe(expected);
  });
});

describe('fieldErrors', () => {
  it('alan başına ilk hatayı alır', () => {
    expect(
      fieldErrors({
        type: 'x',
        title: 't',
        status: 400,
        code: 'VALIDATION_FAILED',
        errors: [
          { field: 'email', code: 'A', message: 'ilk' },
          { field: 'email', code: 'B', message: 'ikinci' },
        ],
      }),
    ).toEqual({ email: 'ilk' });
  });
});
