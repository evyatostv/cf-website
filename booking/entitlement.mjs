import { createPrivateKey, createPublicKey, sign, verify } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const clinicPattern = /^[a-z0-9][a-z0-9-]{0,62}$/;
const product = 'clinicflow-website-booking';
const productPriceAgorot = 50_000;

export function issueEntitlement(clinicId, privateKeyPem) {
  if (!clinicPattern.test(clinicId)) throw new Error('Invalid clinic identifier');
  const key = createPrivateKey(privateKeyPem);
  if (key.asymmetricKeyType !== 'ed25519') throw new Error('Expected an Ed25519 private key');
  const payload = Buffer.from(JSON.stringify({
    version: 1, product, clinicId, priceAgorot: productPriceAgorot, currency: 'ILS',
  }));
  const signature = sign(null, payload, key);
  return payload.toString('base64url') + '.' + signature.toString('base64url');
}

export function verifyEntitlement(token, clinicId, publicKeyPem) {
  const invalid = () => new Error('Invalid website booking entitlement');
  if (typeof clinicId !== 'string' || !clinicPattern.test(clinicId) ||
      typeof token !== 'string' || token.length > 1024 || !/^[\w-]+\.[\w-]{86}$/.test(token)) throw invalid();
  const [encodedPayload, encodedSignature] = token.split('.');
  const payload = Buffer.from(encodedPayload, 'base64url');
  const signature = Buffer.from(encodedSignature, 'base64url');
  if (payload.toString('base64url') !== encodedPayload || signature.toString('base64url') !== encodedSignature) throw invalid();

  let entitlement;
  try {
    const key = createPublicKey(publicKeyPem);
    if (key.asymmetricKeyType !== 'ed25519' || !verify(null, payload, key, signature)) throw invalid();
    entitlement = JSON.parse(payload.toString('utf8'));
  } catch {
    throw invalid();
  }
  if (entitlement?.version !== 1 || entitlement?.product !== product || entitlement?.clinicId !== clinicId ||
      entitlement?.priceAgorot !== productPriceAgorot || entitlement?.currency !== 'ILS') throw invalid();
  return Object.freeze(entitlement);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [, , operation, clinicId, keyPath] = process.argv;
    if (operation !== 'issue' || !clinicId || !keyPath || process.argv.length !== 5) {
      throw new Error('Usage: node booking/entitlement.mjs issue <clinic-id> <private-ed25519-pem>');
    }
    console.log(issueEntitlement(clinicId, readFileSync(keyPath)));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
