let token = '';
let role = '';

const loginView = document.querySelector('#login-view');
const portalView = document.querySelector('#portal-view');
const loginError = document.querySelector('#login-error');

async function api(url, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token) {
    headers['x-session'] = token;
  }
  const response = await fetch(url, { ...options, headers });
  const body = await response.json();
  if (!response.ok) {
    throw { status: response.status, body };
  }
  return body;
}

document.querySelector('#login-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  loginError.textContent = '';
  const form = new FormData(event.currentTarget);
  try {
    const result = await api('/api/login', {
      method: 'POST',
      body: JSON.stringify({
        username: form.get('username'),
        password: form.get('password'),
      }),
    });
    token = result.token;
    role = result.role;
    loginView.classList.add('hidden');
    portalView.classList.remove('hidden');
    document.querySelector('#role').textContent = `Signed in as: ${role}`;
    document.querySelector('#patient-form').classList.toggle('hidden', role !== 'admin');
    await loadAll();
  } catch (error) {
    loginError.textContent = error.body?.message || 'Sign-in failed';
  }
});

document.querySelector('#logout-button').addEventListener('click', async () => {
  try {
    await api('/api/logout', { method: 'POST' });
  } finally {
    token = '';
    role = '';
    portalView.classList.add('hidden');
    loginView.classList.remove('hidden');
  }
});

document.querySelectorAll('[data-section]').forEach((button) => {
  button.addEventListener('click', () => {
    document.querySelectorAll('.portal-section').forEach((section) => {
      section.classList.toggle('hidden', section.id !== button.dataset.section);
    });
  });
});

async function loadPatients() {
  const patients = await api('/api/patients');
  document.querySelector('#patient-list').innerHTML = patients
    .map((patient) => `<li>${patient.name} — ${patient.id} — ${patient.status}</li>`)
    .join('');
}

async function loadAppointments() {
  const appointments = await api('/api/appointments');
  document.querySelector('#appointment-list').innerHTML =
    appointments.length === 0
      ? '<li>No fictional appointments scheduled</li>'
      : appointments
          .map(
            (appointment) =>
              `<li>${appointment.patientId} — ${appointment.date} ${appointment.time} — ${appointment.clinician}</li>`,
          )
          .join('');
}

async function loadBills() {
  document.querySelector('#bill-error').textContent = '';
  const bills = await api('/api/bills');
  document.querySelector('#bill-list').innerHTML = bills
    .map(
      (bill) => `
        <li>
          ${bill.patientName} — ${bill.id} — balance: $${bill.amount - bill.paidAmount}
          <form class="payment-form" data-bill-id="${bill.id}">
            <label for="payment-${bill.id}">Payment amount</label>
            <input id="payment-${bill.id}" name="amount" type="number" min="0.01" step="0.01" required />
            <button type="submit">Record payment</button>
          </form>
        </li>
      `,
    )
    .join('');

  document.querySelectorAll('.payment-form').forEach((form) => {
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const formData = new FormData(event.currentTarget);
      try {
        await api(`/api/bills/${form.dataset.billId}/payments`, {
          method: 'POST',
          body: JSON.stringify({ amount: formData.get('amount') }),
        });
        await loadBills();
      } catch (error) {
        document.querySelector('#bill-error').textContent =
          error.body?.message || 'Payment failed';
      }
    });
  });
}

async function loadAll() {
  await Promise.all([loadPatients(), loadAppointments(), loadBills()]);
}

document.querySelector('#patient-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const formElement = event.currentTarget;
  const form = new FormData(formElement);
  try {
    await api('/api/patients', {
      method: 'POST',
      body: JSON.stringify({
        name: form.get('name'),
        dateOfBirth: form.get('dateOfBirth'),
      }),
    });
    formElement.reset();
    document.querySelector('#patient-error').textContent = '';
    await loadPatients();
  } catch (error) {
    document.querySelector('#patient-error').textContent =
      error.body?.message ||
      `Patient creation failed (HTTP ${error.status}: ${error.body?.code || 'UNKNOWN'})`;
  }
});

document.querySelector('#appointment-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  try {
    await api('/api/appointments', {
      method: 'POST',
      body: JSON.stringify({
        patientId: form.get('patientId'),
        date: form.get('date'),
        time: form.get('time'),
        clinician: form.get('clinician'),
      }),
    });
    document.querySelector('#appointment-error').textContent = '';
    await loadAppointments();
  } catch (error) {
    document.querySelector('#appointment-error').textContent =
      error.body?.message || 'Appointment scheduling failed';
  }
});
