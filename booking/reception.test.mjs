import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes, randomUUID, generateKeyPairSync } from "node:crypto";
import { bookingServer } from "./server.mjs";
import { issueSeat, accounts } from "./reception.mjs";

test("individual paid seats, scoped access, queue and optimistic writes", async (t) => {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const pem = privateKey.export({ format: "pem", type: "pkcs8" });
  const issuerPem = publicKey.export({ format: "pem", type: "spki" });
  const alice = issueSeat("example", "alice", "order1", ["a"], pem);
  const bob = issueSeat("example", "bob", "order2", ["b"], pem);
  const config = {
    clinic: "Test",
    clinicId: "example",
    database: ":memory:",
    issuerPem,
    receptionSeats: [alice.seat, bob.seat],
    staffToken: randomBytes(32).toString("hex"),
    doctors: ["a", "b"].map((id) => ({ id, name: id, calendarId: id })),
    embedOrigin: "https://example.org",
    dataKey: randomBytes(32).toString("base64"),
  };
  assert.throws(() => accounts({ ...config, clinicId: "another" }, issuerPem));
  assert.throws(() =>
    accounts(
      { ...config, receptionSeats: [alice.seat, alice.seat] },
      issuerPem,
    ),
  );
  assert.throws(() =>
    accounts({ ...config, receptionSeats: ["x" + alice.seat] }, issuerPem),
  );
  let event,
    blocked = true;
  const server = bookingServer(config, {
    async create(d, id, start) {
      event = {
        start,
        end: new Date(Date.parse(start) + 1800000).toISOString(),
        status: "pending",
        etag: '"1"',
      };
    },
    async read() {
      return event;
    },
    async available() {
      if (blocked) throw Object.assign(Error(), { status: 409 });
    },
    async decide() {
      event.status = "confirmed";
      return event;
    },
    async change(d, id, etag, action, start) {
      event.start = start;
      return event;
    },
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => server.close());
  const call = (actor, path, body) =>
    fetch("http://127.0.0.1:" + server.address().port + "/staff/" + path, {
      method: body ? "POST" : "GET",
      headers: {
        authorization: "Bearer " + actor.credential,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });
  assert.equal(
    (await call({ credential: config.staffToken }, "requests")).status,
    401,
  );
  const input = {
    requestId: randomUUID(),
    doctor: "a",
    kind: "visit",
    name: "Example",
    phone: "0500000000",
    email: "demo@example.test",
    start: new Date(Date.now() + 86400000).toISOString(),
  };
  assert.equal((await call(bob, "new", input)).status, 404);
  assert.equal((await call(alice, "new", input)).status, 201);
  assert.deepEqual(await (await call(bob, "requests")).json(), []);
  const [row] = await (await call(alice, "requests")).json();
  const path = "requests/" + row.id;
  const decision = { action: "confirm", contacted: true, etag: row.etag };
  assert.equal((await call(bob, path, decision)).status, 404);
  assert.equal((await call(alice, path, decision)).status, 409);
  blocked = false;
  assert.equal((await call(alice, path, decision)).status, 200);
  const wait = {
    action: "queue",
    state: "waiting",
    revision: 0,
    etag: row.etag,
  };
  assert.equal(
    (await call(alice, path, { ...wait, state: "done" })).status,
    400,
  );
  assert.equal((await call(alice, path, wait)).status, 200);
  assert.equal((await call(alice, path, wait)).status, 412);
  assert.equal(
    (await call(alice, path, { ...decision, action: "cancel" })).status,
    409,
  );
  assert.equal(
    (await (await call(alice, "requests")).json())[0].state,
    "waiting",
  );
});
