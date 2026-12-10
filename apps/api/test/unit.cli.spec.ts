import { parseStaffRoleArgs } from '../src/cli/staff-role.js';

describe('admin:role komutu argümanları', () => {
  it('geçerli argümanları ayrıştırır', () => {
    expect(parseStaffRoleArgs(['--email', ' a@b.test ', '--role', 'PLATFORM_ADMIN'])).toEqual({
      email: 'a@b.test',
      role: 'PLATFORM_ADMIN',
      revoke: false,
    });
    expect(
      parseStaffRoleArgs(['--email', 'a@b.test', '--role', 'SUPPORT_AGENT', '--revoke']).revoke,
    ).toBe(true);
  });

  it('personel dışı rolü, eksik ve bilinmeyen argümanı reddeder', () => {
    expect(() => parseStaffRoleArgs(['--email', 'a@b.test', '--role', 'DEALER_ADMIN'])).toThrow(
      /Geçersiz rol/,
    );
    expect(() => parseStaffRoleArgs(['--email', 'a@b.test'])).toThrow(/Kullanım/);
    expect(() => parseStaffRoleArgs(['--email', 'a', '--role', 'PLATFORM_ADMIN', '--x'])).toThrow();
  });
});
