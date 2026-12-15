'use strict';

const form = document.querySelector('#booking');
const status = document.querySelector('#status');
const submit = form.querySelector('button');
const clinicTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Jerusalem',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
let lastRequest;

function localParts(date) {
  return Object.fromEntries(clinicTime.formatToParts(date).map(({ type, value }) => [type, value]));
}

function dateValue(parts) {
  return parts.year + '-' + parts.month + '-' + parts.day;
}

function requestedStart(date, time) {
  const local = Date.parse(date + 'T' + time + ':00Z');
  const matches = [2, 3].map(offset => new Date(local - offset * 3600000)).filter(candidate => {
    if (!Number.isFinite(candidate.getTime())) return false;
    const parts = localParts(candidate);
    return dateValue(parts) === date && parts.hour + ':' + parts.minute === time;
  });
  return matches.length === 1 ? matches[0] : null;
}

function message(text, state = '') {
  status.textContent = text;
  status.dataset.state = state;
}

async function load() {
  const response = await fetch('./config');
  if (!response.ok) throw new Error();
  const { clinic, doctors } = await response.json();
  document.querySelector('#clinic').textContent = clinic;
  if (!doctors.length) throw new Error();
  for (const doctor of doctors) {
    form.elements.doctor.add(new Option(doctor.name, doctor.id));
  }
  const today = dateValue(localParts(new Date()));
  const limit = new Date(Date.parse(today + 'T00:00:00Z') + 89 * 86400000);
  form.elements.date.min = today;
  form.elements.date.max = limit.toISOString().slice(0, 10);
  form.hidden = false;
  message('');
}

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;
  const values = new FormData(form);
  const start = requestedStart(values.get('date'), values.get('time'));
  if (!start || start.getTime() <= Date.now()) {
    message('בחרו מועד עתידי תקין לפי שעון ישראל.', 'error');
    form.elements.time.focus();
    return;
  }
  const input = {
    name: values.get('name').trim(),
    phone: values.get('phone').trim(),
    email: values.get('email').trim(),
    doctor: values.get('doctor'),
    kind: values.get('kind'),
    start: start.toISOString(),
    website: values.get('website'),
  };
  if (values.get('age') !== '') input.age = Number(values.get('age'));
  const signature = JSON.stringify(input);
  submit.disabled = true;
  message('הבקשה נשלחת…');
  try {
    if (lastRequest?.signature !== signature) {
      lastRequest = { signature, id: crypto.randomUUID() };
    }
    const response = await fetch('./requests', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...input, requestId: lastRequest.id }),
    });
    if (response.status !== 201 && response.status !== 200) throw new Error();
    form.reset();
    form.hidden = true;
    lastRequest = undefined;
    message('הבקשה התקבלה. צוות המרפאה יחזור אליכם לתיאום ולאישור התור.', 'success');
    status.focus();
  } catch {
    message('לא ניתן היה להשלים את השליחה. בדקו את הפרטים ונסו שוב.', 'error');
    status.focus();
  } finally {
    submit.disabled = false;
  }
});
load().catch(() => message('קבלת בקשות לתור אינה זמינה כרגע. ניתן לפנות למרפאה ישירות.', 'error'));
