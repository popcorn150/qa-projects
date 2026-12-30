import { test, expect } from '@playwright/test';

async function login(page, username = 'staff', password = 'demo123') {
  await page.goto('/');
  await page.getByLabel('Username').fill(username);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test('invalid credentials show an error', async ({ page }) => {
  await login(page, 'staff', 'wrong-password');

  await expect(page.getByRole('alert')).toContainText(
    'Invalid username or password',
  );
  await expect(page.getByRole('heading', { name: 'Patient Portal', exact: true })).toBeHidden();
});

test('staff can view patients but cannot add patients', async ({ page }) => {
  await login(page);

  await expect(page.getByText('Signed in as: staff')).toBeVisible();
  await expect(page.locator('#patient-list')).toContainText('Alex Fiction');
  await expect(page.getByRole('textbox', { name: 'Name', exact: true })).toBeHidden();
});

test('admin can add a fictional patient', async ({ page }) => {
  await login(page, 'admin');

  await page.getByRole('textbox', { name: 'Name', exact: true }).fill('Sam Fiction');
  await page.getByLabel('Date of birth').fill('1985-03-10');
  const createResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/patients') &&
      response.request().method() === 'POST',
  );
  const reloadResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/patients') &&
      response.request().method() === 'GET',
  );
  await page.getByRole('button', { name: 'Add patient' }).click();
  expect((await createResponse).status()).toBe(201);
  expect((await reloadResponse).status()).toBe(200);

  await expect(page.locator('#patient-list')).toContainText('Sam Fiction');
});

test('appointment form validates required fields', async ({ page }) => {
  await login(page);
  await page.getByRole('button', { name: 'Appointments' }).click();
  await page.getByRole('textbox', { name: 'Date', exact: true }).fill('');
  await page.getByRole('button', { name: 'Schedule' }).click();

  await expect(
    page.getByRole('textbox', { name: 'Date', exact: true }),
  ).toBeVisible();
  const dateIsMissing = await page
    .getByRole('textbox', { name: 'Date', exact: true })
    .evaluate((element) => element.validity.valueMissing);
  expect(dateIsMissing).toBe(true);
});

test('duplicate appointments are rejected', async ({ page }) => {
  await login(page);
  await page.getByRole('button', { name: 'Appointments' }).click();

  await page.getByRole('textbox', { name: 'Date', exact: true }).fill('2027-01-15');
  await page.getByRole('textbox', { name: 'Time', exact: true }).fill('09:30');
  await page.getByRole('button', { name: 'Schedule' }).click();
  await expect(page.locator('#appointment-list')).toContainText('2027-01-15');

  await page.getByRole('button', { name: 'Schedule' }).click();
  await expect(page.getByText('The patient already has an appointment at this date and time')).toBeVisible();
});

test('bill payments validate amount and update the balance', async ({ page }) => {
  await login(page);
  await page.getByRole('button', { name: 'Bills' }).click();

  await expect(page.getByText('balance: $200')).toBeVisible();
  await page.getByLabel('Payment amount').fill('50');
  await page.getByRole('button', { name: 'Record payment' }).click();

  await expect(page.getByText('balance: $150')).toBeVisible();

  await page.getByLabel('Payment amount').fill('151');
  await page.getByRole('button', { name: 'Record payment' }).click();

  await expect(page.getByText('Payment exceeds the bill balance')).toBeVisible();
});

test('staff can sign out and cannot see the portal again', async ({ page }) => {
  await login(page);

  await page.getByRole('button', { name: 'Sign out' }).click();

  await expect(page.getByRole('heading', { name: 'Fictional Patient Portal' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Patient Portal', exact: true })).toBeHidden();
});
