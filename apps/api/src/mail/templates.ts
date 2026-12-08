/**
 * Düz metin e-posta şablonları. Bağlantılar web uygulamasına gider; token
 * yalnızca bağlantıda bulunur ve loglanmaz.
 */
export const mailTemplates = {
  verifyEmail: (link: string) => ({
    subject: 'OTOCHECK — e-posta adresinizi doğrulayın',
    text:
      `Merhaba,\n\nHesabınızı etkinleştirmek için aşağıdaki bağlantıyı 24 saat içinde açın:\n\n${link}\n\n` +
      'Bu kaydı siz yapmadıysanız bu e-postayı dikkate almayın.\n',
  }),
  alreadyRegistered: (loginLink: string, resetLink: string) => ({
    subject: 'OTOCHECK — kayıt denemesi',
    text:
      'Merhaba,\n\nBu e-posta adresiyle yeni bir kayıt denendi; ancak adres zaten kayıtlı.\n\n' +
      `Giriş yapmak için: ${loginLink}\nParolanızı unuttuysanız: ${resetLink}\n\n` +
      'Bu denemeyi siz yapmadıysanız işlem yapmanız gerekmez.\n',
  }),
  passwordReset: (link: string) => ({
    subject: 'OTOCHECK — parola sıfırlama',
    text:
      `Merhaba,\n\nParolanızı sıfırlamak için aşağıdaki bağlantıyı 1 saat içinde açın:\n\n${link}\n\n` +
      'Sıfırlama sonrasında tüm cihazlardaki oturumlarınız kapatılır. Bu isteği siz yapmadıysanız dikkate almayın.\n',
  }),
};
