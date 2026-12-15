import {
  createHash,
  createPrivateKey,
  createPublicKey,
  randomBytes,
  sign,
  verify,
} from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const digest = (value) => createHash("sha256").update(value).digest("hex");
const valid = (s) => typeof s === "string" && /^[a-zA-Z0-9_-]{1,80}$/.test(s);
const product = "clinicflow-reception-v1";

// Issue one named seat per verified payment line. Only the credential digest goes on the server.
export function issueSeat(clinicId, account, order, doctors, privatePem) {
  const key = createPrivateKey(privatePem);
  if (
    key.asymmetricKeyType !== "ed25519" ||
    ![clinicId, account, order].every(valid) ||
    !Array.isArray(doctors) ||
    !doctors.length ||
    !doctors.every(valid)
  )
    throw Error("Invalid seat");
  const credential = randomBytes(32).toString("base64url");
  const data = Buffer.from(
    JSON.stringify({
      product,
      clinicId,
      account,
      order,
      doctors,
      hash: digest(credential),
    }),
  );
  return {
    credential,
    seat:
      data.toString("base64url") +
      "." +
      sign(null, data, key).toString("base64url"),
  };
}

export function accounts(config, pem) {
  const key = createPublicKey(pem);
  const users = new Map(),
    orders = new Set(),
    names = new Set();
  for (const token of config.receptionSeats) {
    const [body, sig] = token.split(".");
    const data = Buffer.from(body, "base64url");
    if (
      key.asymmetricKeyType !== "ed25519" ||
      !verify(null, data, key, Buffer.from(sig, "base64url"))
    )
      throw Error("Invalid seat signature");
    const user = JSON.parse(data);
    if (
      user.product !== product ||
      user.clinicId !== config.clinicId ||
      names.has(user.account) ||
      orders.has(user.order) ||
      !user.doctors.every((id) => config.doctors.some((d) => d.id === id))
    )
      throw Error("Invalid seat assignment");
    orders.add(user.order);
    names.add(user.account);
    users.set(user.hash, user);
  }
  return (header) =>
    /^Bearer [\w-]{43}$/.test(header) && users.get(digest(header.slice(7)));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , clinic, account, order, doctors, key] = process.argv;
  console.log(
    JSON.stringify(
      issueSeat(clinic, account, order, doctors.split(","), readFileSync(key)),
    ),
  );
}
