"use strict";

const login = document.querySelector("#login");
const tokenInput = document.querySelector("#token");
const desk = document.querySelector("#desk");
const list = document.querySelector("#requests");
const notice = document.querySelector("#notice");
const statuses = {
  scheduled: "מאושר",
  waiting: "בחדר ההמתנה",
  treatment: "בטיפול",
  done: "הסתיים",
  absent: "לא הגיע",
  pending: "ממתינה",
  confirmed: "אושרה",
  declined: "נדחתה",
  syncing: "מסתנכרנת",
  unavailable: "לא זמינה ביומן",
};
const dateTime = new Intl.DateTimeFormat("he-IL", {
  timeZone: "Asia/Jerusalem",
  dateStyle: "long",
  timeStyle: "short",
});
const find = (id) => document.getElementById(id);
const form = find("create");
let records = [],
  retry = null;
function israelTime(value) {
  const matches = [2, 3]
    .map((offset) => new Date(Date.parse(value + ":00Z") - offset * 3600000))
    .filter(
      (d) =>
        Number.isFinite(+d) &&
        +d > Date.now() &&
        dateValue(localParts(d)) +
          "T" +
          localParts(d).hour +
          ":" +
          localParts(d).minute ===
          value,
    );
  return matches.length === 1 ? matches[0].toISOString() : null;
}
let token = "";
let generation = 0;
let working = false;
let previousTimes = new Map();

function element(tag, value) {
  const node = document.createElement(tag);
  node.textContent = value;
  return node;
}

function signOut() {
  records = [];
  retry = null;
  form.reset();
  find("search").value = "";
  find("filter").value = "";
  find("new").open = false;
  find("account").textContent = "";
  generation++;
  token = "";
  working = false;
  previousTimes = new Map();
  login.hidden = false;
  desk.hidden = true;
  list.replaceChildren();
  notice.textContent = "";
  tokenInput.focus();
}

async function send(path, body) {
  return fetch(path, {
    method: body ? "POST" : "GET",
    headers: {
      Authorization: "Bearer " + token,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    credentials: "omit",
    cache: "no-store",
    redirect: "error",
    body: body ? JSON.stringify(body) : undefined,
  });
}

function render(requests) {
  records = requests;
  const query = find("search").value.trim().toLowerCase(),
    filter = find("filter").value;
  requests = requests
    .filter(
      (r) =>
        (!filter || r.state === filter || r.status === filter) &&
        (r.name + " " + r.phone).toLowerCase().includes(query),
    )
    .sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  find("count").textContent =
    requests.length === 1 ? "תור אחד" : requests.length + " תורים";
  const cards = document.createDocumentFragment();
  const latestTimes = new Map();
  for (const row of requests) {
    const card = element("article", "");
    const label =
      statuses[(row.status === "confirmed" && row.state) || row.status] ||
      "לא זמינה";
    const start = new Date(row.start);
    const end = new Date(row.end);
    const time =
      Number.isFinite(+start) && Number.isFinite(+end)
        ? dateTime.formatRange(start, end)
        : "שעה לא זמינה";
    const fingerprint = row.start + "/" + row.end;
    const oldTime = previousTimes.get(row.id);
    const changed =
      oldTime && (oldTime.changed || oldTime.fingerprint !== fingerprint);
    latestTimes.set(row.id, { fingerprint, changed });
    const title = element("h2", row.name);
    title.dir = "auto";
    const badge = element("span", label);
    badge.className = "status";
    title.append(" ", badge);
    card.append(
      title,
      element(
        "p",
        [row.kind === "checkup" ? "בדיקה" : "ביקור", row.doctorName, time].join(
          " · ",
        ),
      ),
    );
    if (changed) {
      const warning = element(
        "p",
        "שעת הבקשה השתנתה ביומן. יש לתאם את השעה החדשה עם המטופל.",
      );
      warning.className = "warning";
      card.append(warning);
    }
    const contact = element("p", "");
    for (const detail of [
      row.phone,
      row.email,
      row.age == null ? "" : "גיל " + row.age,
    ]) {
      if (!detail) continue;
      const part = element("bdi", detail);
      contact.append(part, " ");
    }
    contact.className = "contact";
    card.append(contact);
    if (row.status === "pending" && row.etag && /^[a-f0-9]{32}$/.test(row.id)) {
      const actions = element("div", "");
      actions.className = "actions";
      const label = element("label", "");
      const consent = document.createElement("input");
      consent.type = "checkbox";
      label.append(consent, " המטופל אישר איתי בטלפון את מועד התור");
      const confirm = element("button", "אישור התור");
      const decline = element("button", "דחיית הבקשה");
      decline.className = "secondary";
      confirm.disabled = true;
      consent.onchange = () => {
        confirm.disabled = !consent.checked;
      };
      confirm.onclick = () => {
        if (consent.checked) void decide(row, "confirm");
      };
      decline.onclick = () => {
        void decide(row, "decline");
      };
      actions.append(label, confirm, decline);
      card.append(actions);
    }
    if (
      row.named &&
      ["confirmed", "pending"].includes(row.status) &&
      row.etag
    ) {
      const actions = element("div", "");
      actions.className = "actions";
      const add = (text, fn) => {
        const button = element("button", text);
        button.onclick = fn;
        actions.append(button);
      };
      const state = row.state || "scheduled";
      if (row.status === "confirmed") {
        const next = {
          scheduled: ["waiting", "absent"],
          waiting: ["treatment", "scheduled"],
          treatment: ["done", "waiting"],
          done: ["treatment"],
          absent: ["scheduled"],
        };
        for (const target of next[state] || [])
          add(statuses[target], () =>
            decide(row, "queue", {
              state: target,
              revision: row.revision || 0,
            }),
          );
        if (state === "scheduled")
          add("ביטול תור", () => {
            if (confirm("לבטל את התור ביומן?")) void decide(row, "cancel");
          });
      }
      if (state === "scheduled") {
        const when = document.createElement("input");
        when.type = "datetime-local";
        when.setAttribute("aria-label", "מועד חדש לפי שעון ישראל");
        actions.append(when);
        add("שינוי מועד", () => {
          const start = israelTime(when.value);
          if (start) void decide(row, "reschedule", { start });
          else notice.textContent = "בחרו מועד עתידי תקין לפי שעון ישראל.";
        });
      }
      card.append(actions);
    }
    cards.append(card);
  }
  list.replaceChildren(
    requests.length ? cards : element("p", "אין בקשות להצגה."),
  );
  previousTimes = latestTimes;
}

async function operate(operation) {
  if (working || !token) return;
  working = true;
  const current = generation;
  notice.textContent = "מתבצעת טעינה…";
  list.inert = true;
  try {
    await operation(current);
  } catch {
    if (generation === current)
      notice.textContent = "החיבור נכשל. רעננו לפני ניסיון חוזר.";
  } finally {
    if (generation === current) {
      working = false;
      list.inert = false;
    }
  }
}

async function load(current) {
  const response = await send("/staff/requests");
  if (generation !== current) return;
  if (response.status === 401 || response.status === 403) {
    signOut();
    notice.textContent = "אין הרשאה. בדקו את מפתח הגישה.";
    return;
  }
  if (!response.ok) throw new Error("Failed to load");
  const requests = await response.json();
  if (generation !== current) return;
  if (!Array.isArray(requests)) throw new Error("Invalid response");
  render(requests);
  login.hidden = true;
  desk.hidden = false;
  notice.textContent = "";
}

function decide(row, action, extra = {}) {
  return operate(async (current) => {
    const response = await send("/staff/requests/" + row.id, {
      ...extra,
      action,
      etag: row.etag,
      contacted: action === "confirm",
    });
    if (generation !== current) return;
    if (response.status === 409 || response.status === 412) {
      await load(current);
      if (generation === current)
        notice.textContent =
          "המועד תפוס או שפרטי הבקשה השתנו. בדקו את היומן לפני ניסיון נוסף.";
      return;
    }
    if (!response.ok) throw new Error("Decision failed");
    await load(current);
    if (generation === current) notice.textContent = "השינוי נשמר.";
  });
}

login.onsubmit = (event) => {
  event.preventDefault();
  if (working) return;
  token = tokenInput.value.trim();
  tokenInput.value = "";
  void operate(async (current) => {
    const response = await send("/staff/profile");
    if (current !== generation) return;
    if (!response.ok) {
      signOut();
      notice.textContent = "בדקו את קוד הגישה האישי.";
      return;
    }
    const profile = await response.json();
    if (current !== generation) return;
    find("new").hidden = !profile.named;
    find("account").textContent = profile.account + " · שעון ישראל";
    form.elements.doctor.replaceChildren(
      ...profile.doctors.map((d) => new Option(d.name, d.id)),
    );
    await load(current);
  });
};
document.querySelector("#refresh").onclick = () => {
  void operate(load);
};
document.querySelector("#logout").onclick = signOut;

const clinicTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jerusalem",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function localParts(date) {
  return Object.fromEntries(
    clinicTime.formatToParts(date).map(({ type, value }) => [type, value]),
  );
}

function dateValue(parts) {
  return parts.year + "-" + parts.month + "-" + parts.day;
}

form.onsubmit = (event) => {
  event.preventDefault();
  const { when, ...data } = Object.fromEntries(new FormData(form));
  data.start = israelTime(when);
  if (!data.start) {
    notice.textContent = "מועד לא תקין";
    return;
  }
  const signature = JSON.stringify(data);
  if (retry?.signature !== signature)
    retry = { signature, id: crypto.randomUUID() };
  void operate(async (current) => {
    const response = await send("/staff/new", { ...data, requestId: retry.id });
    if (current !== generation) return;
    if (!response.ok) throw Error();
    retry = null;
    form.reset();
    find("new").open = false;
    await load(current);
  });
};
find("search").oninput = find("filter").onchange = () => render(records);
let lastActivity = Date.now();
for (const event of ["keydown", "pointerdown"])
  document.addEventListener(event, () => {
    lastActivity = Date.now();
  });
setInterval(() => {
  if (!token) return;
  if (Date.now() - lastActivity > 15 * 60000) {
    signOut();
    return;
  }
  if (
    !document.hidden &&
    !desk.hidden &&
    !list.contains(document.activeElement) &&
    !list.querySelector(":checked") &&
    !Array.from(list.querySelectorAll("input[type=datetime-local]")).some(
      (el) => el.value,
    )
  )
    void operate(load);
}, 60000);
