// Synthetic loopback demo. No persistent records or external calendar calls.
import { bookingServer } from "./server.mjs";
import { issueSeat } from "./reception.mjs";
import { randomBytes, generateKeyPairSync, randomUUID } from "node:crypto";
const events = new Map();
const calendar = {
  async create(doctor, id, start) {
    events.set(id, {
      doctor: doctor.id,
      start,
      end: new Date(Date.parse(start) + 1800000).toISOString(),
      etag: '"1"',
      status: "pending",
    });
  },
  async read(doctor, id) {
    return events.get(id);
  },
  async available(doctor, id, start, end) {
    for (const [other, e] of events)
      if (
        other !== id &&
        e.doctor === doctor.id &&
        e.status === "confirmed" &&
        Date.parse(e.start) < Date.parse(end) &&
        Date.parse(e.end) > Date.parse(start)
      )
        throw Object.assign(Error(), { status: 409 });
  },
  async change(doctor, id, etag, action, start) {
    const e = events.get(id);
    if (e.etag !== etag) throw Object.assign(Error(), { status: 412 });
    if (action === "cancel") e.status = "declined";
    else {
      const end = new Date(Date.parse(start) + 1800000).toISOString();
      await this.available(doctor, id, start, end);
      Object.assign(e, { start, end });
    }
    e.etag = randomUUID();
    return e;
  },
  async decide(doctor, id, etag, action) {
    const event = events.get(id);
    if (event.etag !== etag) throw Object.assign(Error(), { status: 412 });
    event.status = action === "confirm" ? "confirmed" : "declined";
    event.etag = '"2"';
    return event;
  },
};
const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const issuerPem = publicKey.export({ format: "pem", type: "spki" });
const { credential: staffToken, seat } = issueSeat(
  "demo",
  "demo-staff",
  "demo-order",
  ["a", "b"],
  privateKey.export({ type: "pkcs8", format: "pem" }),
);
bookingServer(
  {
    clinic: "מרפאת הדגמה · נתונים פיקטיביים בלבד",
    database: ":memory:",
    embedOrigin: "https://example.test",
    doctors: [
      { id: "a", name: "ד״ר הדגמה א׳", calendarId: "a" },
      { id: "b", name: "ד״ר הדגמה ב׳", calendarId: "b" },
    ],
    dataKey: randomBytes(32).toString("base64"),
    issuerPem,
    clinicId: "demo",
    receptionSeats: [seat],
  },
  calendar,
).listen(Number(process.env.DEMO_PORT || 8787), "127.0.0.1", () => {
  console.log(
    "Demo only. http://127.0.0.1:" +
      (process.env.DEMO_PORT || 8787) +
      "/staff/ Temporary staff code:",
    staffToken,
  );
});
