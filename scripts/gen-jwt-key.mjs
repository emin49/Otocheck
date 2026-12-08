// Ed25519 JWT imza anahtarı üretir ve .env'e yazılacak satırı ekrana basar.
// Anahtarı asla depoya eklemeyin; üretimde gizli bilgi yöneticisi kullanılır.
import { generateKeyPairSync } from 'node:crypto';

const { privateKey } = generateKeyPairSync('ed25519');
const pem = privateKey.export({ type: 'pkcs8', format: 'pem' });
console.log(`JWT_PRIVATE_KEY=${Buffer.from(pem).toString('base64')}`);
