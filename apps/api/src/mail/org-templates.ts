export const orgMailTemplates = {
  invitation: (orgName: string, link: string) => ({
    subject: `OTOCHECK — ${orgName} sizi ekibine davet etti`,
    text:
      `Merhaba,\n\n${orgName} galerisi sizi OTOCHECK üzerindeki ekibine davet etti.\n\n` +
      `Daveti kabul etmek için bu e-posta adresiyle giriş yapıp aşağıdaki bağlantıyı 7 gün içinde açın:\n\n${link}\n\n` +
      'Bu daveti beklemiyorsanız e-postayı dikkate almayın.\n',
  }),
};
