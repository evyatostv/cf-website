# Website booking entitlement

ClinicFlow can issue a license for the website booking add-on after confirming the one-time ₪500 purchase. The signed entitlement binds the add-on to one clinic ID. Use a stable ID containing up to 63 lowercase ASCII letters, digits and hyphens, starting with a letter or digit.

Keep the Ed25519 private key with the issuer, outside the repository and booking server. From the issuer's machine, run:

```sh
node booking/entitlement.mjs issue example-clinic /secure/booking-issuer.pem
```

Configure the booking server with the generated entitlement, the clinic ID and the issuer's public Ed25519 PEM. Keep the public key pinned in trusted deployment configuration. The token contains no patient data. Default Google Calendar sync uses its own configuration.

Local signature verification runs with:

```sh
node --test booking/entitlement.test.mjs
```

The issuer CLI signs a license after the operator confirms payment. An automated issuer would connect the signed entitlement to a verified purchase record. This perpetual license has no remote revocation. Enforcement relies on the operator keeping the booking deployment and public verification key under their control.
