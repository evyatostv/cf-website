import assert from 'node:assert/strict';
import { generateKeyPairSync } from 'node:crypto';
import test from 'node:test';
import { issueEntitlement, verifyEntitlement } from './entitlement.mjs';

const keys = generateKeyPairSync('ed25519', {
  publicKeyEncoding: {type:'spki', format:'pem'},
  privateKeyEncoding: {type:'pkcs8', format:'pem'},
});
const original = issueEntitlement('test-clinic', keys.privateKey);

test('signed clinic entitlement uses the one-time ₪500 add-on price', () => {
  assert.deepEqual(verifyEntitlement(original,'test-clinic',keys.publicKey), {
    version:1, product:'clinicflow-website-booking', clinicId:'test-clinic', priceAgorot:50000, currency:'ILS',
  });
});

test('rejects altered claims, wrong signer, cross-clinic use and malformed tokens', () => {
  const [body, signature] = original.split('.');
  const changed = Buffer.from(Buffer.from(body,'base64url').toString().replace('50000','1')).toString('base64url');
  const unknown = generateKeyPairSync('ed25519', {publicKeyEncoding:{type:'spki',format:'pem'}}).publicKey;
  for (const [token, clinic, key] of [
    [changed + '.' + signature,'test-clinic',keys.publicKey],
    [original,'other-clinic',keys.publicKey],
    [original,'test-clinic',unknown],
    [original + '.', 'test-clinic', keys.publicKey],
    [null, 'test-clinic', keys.publicKey],
  ]) assert.throws(() => verifyEntitlement(token,clinic,key), /Invalid website booking entitlement/);
});
