import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = express();
const port = process.env.PORT || 4173;
const directory = path.dirname(fileURLToPath(import.meta.url));

app.use(express.json());
app.use(express.static(path.join(directory, 'public')));

const patients = [
  {
    id: 'patient-001',
    name: 'Alex Fiction',
    dateOfBirth: '1990-04-12',
    status: 'Active',
  },
];

const appointments = [];
const bills = [
  {
    id: 'bill-001',
    patientId: 'patient-001',
    patientName: 'Alex Fiction',
    amount: 200,
    paidAmount: 0,
  },
];

const sessions = new Map();

function createSession(role) {
  const token = `${role}-${Date.now()}-${Math.random()}`;
  sessions.set(token, { role });
  return token;
}

function requireSession(request, response, next) {
  const token = request.headers['x-session'];
  if (!token || !sessions.has(token)) {
    return response.status(401).json({ code: 'UNAUTHORIZED' });
  }
  request.session = sessions.get(token);
  next();
}

app.post('/api/login', (request, response) => {
  const { username, password } = request.body;
  const credentials = [
    { username: 'staff', password: 'demo123', role: 'staff' },
    { username: 'admin', password: 'demo123', role: 'admin' },
  ];
  const user = credentials.find(
    (candidate) =>
      candidate.username === username && candidate.password === password,
  );

  if (!user) {
    return response.status(401).json({
      code: 'INVALID_CREDENTIALS',
      message: 'Invalid username or password',
    });
  }

  return response.json({
    token: createSession(user.role),
    role: user.role,
  });
});

app.post('/api/logout', requireSession, (request, response) => {
  sessions.delete(request.headers['x-session']);
  response.json({ status: 'logged-out' });
});

app.get('/api/patients', requireSession, (request, response) => {
  response.json(patients);
});

app.post('/api/patients', requireSession, (request, response) => {
  if (request.session.role !== 'admin') {
    return response.status(403).json({
      code: 'FORBIDDEN',
      message: 'Administrator role is required',
    });
  }

  const { name, dateOfBirth } = request.body;
  if (!name || !dateOfBirth) {
    return response.status(400).json({
      code: 'VALIDATION_ERROR',
      message: 'Name and date of birth are required',
    });
  }

  const patient = {
    id: `patient-${String(patients.length + 1).padStart(3, '0')}`,
    name,
    dateOfBirth,
    status: 'Active',
  };
  patients.push(patient);
  response.status(201).json(patient);
});

app.get('/api/appointments', requireSession, (request, response) => {
  response.json(appointments);
});

app.post('/api/appointments', requireSession, (request, response) => {
  const { patientId, date, time, clinician } = request.body;
  if (!patientId || !date || !time || !clinician) {
    return response.status(400).json({
      code: 'VALIDATION_ERROR',
      message: 'Patient, date, time and clinician are required',
    });
  }

  const duplicate = appointments.find(
    (appointment) =>
      appointment.patientId === patientId &&
      appointment.date === date &&
      appointment.time === time,
  );
  if (duplicate) {
    return response.status(409).json({
      code: 'DUPLICATE_APPOINTMENT',
      message: 'The patient already has an appointment at this date and time',
    });
  }

  const appointment = {
    id: `appointment-${appointments.length + 1}`,
    patientId,
    date,
    time,
    clinician,
  };
  appointments.push(appointment);
  response.status(201).json(appointment);
});

app.get('/api/bills', requireSession, (request, response) => {
  response.json(bills);
});

app.post('/api/bills/:id/payments', requireSession, (request, response) => {
  const bill = bills.find((candidate) => candidate.id === request.params.id);
  if (!bill) {
    return response.status(404).json({ code: 'BILL_NOT_FOUND' });
  }

  const amount = Number(request.body.amount);
  if (!Number.isFinite(amount) || amount <= 0) {
    return response.status(400).json({
      code: 'VALIDATION_ERROR',
      message: 'Payment amount must be positive',
    });
  }

  const balance = bill.amount - bill.paidAmount;
  if (amount > balance) {
    return response.status(409).json({
      code: 'PAYMENT_EXCEEDS_BALANCE',
      message: 'Payment exceeds the bill balance',
    });
  }

  bill.paidAmount += amount;
  response.status(201).json({
    billId: bill.id,
    amount,
    balance: bill.amount - bill.paidAmount,
  });
});

app.listen(port, () => {
  console.log(`Patient Portal listening on http://localhost:${port}`);
});
