import { SALARY_MAX, SALARY_MIN } from '../config/employee.js';

const NAME_RE = /^[A-Za-z]+(?:[ '\-][A-Za-z]+)*$/;
const PHONE_RE = /^\d{10}$/;
const EMAIL_RE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}$/;
const owns = (object, key) => Object.prototype.hasOwnProperty.call(object, key);

function isValidSalary(value) {
  const parsed = typeof value === 'number'
    ? value
    : /^\d+$/.test(value) ? Number(value) : NaN;
  return Number.isInteger(parsed) && parsed >= SALARY_MIN && parsed <= SALARY_MAX;
}

export function validateEmployeeInput(body = {}, { partial = false } = {}) {
  const values = Object.fromEntries(
    Object.entries(body).map(([key, value]) => [
      key,
      typeof value === 'string' ? value.trim() : value,
    ])
  );
  const errors = {};

  for (const [field, label] of [['first_name', 'First name'], ['last_name', 'Last name']]) {
    if (partial && !owns(values, field)) continue;
    const value = String(values[field] ?? '');
    if (!value) {
      errors[field] = `${label} is required.`;
    } else if (!NAME_RE.test(value)) {
      errors[field] = 'Name can contain letters only.';
    } else if (value.length < 2 || value.length > 50) {
      errors[field] = 'Name must be between 2 and 50 characters.';
    }
  }

  if (!partial || owns(values, 'email')) {
    const email = String(values.email ?? '').toLowerCase();
    values.email = email;
    if (!email) {
      errors.email = 'Email is required.';
    } else if (email.length > 120) {
      errors.email = 'Email must be 120 characters or fewer.';
    } else if (!EMAIL_RE.test(email)) {
      errors.email = 'Enter a valid email address (example: name@company.com).';
    }
  } else if (typeof values.email === 'string') {
    values.email = values.email.toLowerCase();
  }

  if ((!partial || owns(values, 'phone')) && (!values.phone || !PHONE_RE.test(String(values.phone)))) {
    errors.phone = values.phone ? 'Enter a valid 10-digit phone number.' : 'Phone number is required.';
  }

  if (!partial || owns(values, 'salary')) {
    if (values.salary === undefined || values.salary === null || values.salary === '') {
      errors.salary = 'Salary is required.';
    } else if (!isValidSalary(values.salary)) {
      errors.salary = 'Salary must be between 1,20,000 and 1,00,00,000.';
    }
  }

  for (const [field, message] of [
    ['designation', 'Job title is required.'],
    ['join_date', 'Start date is required.'],
  ]) {
    if ((!partial || owns(values, field)) && !values[field]) errors[field] = message;
  }

  return { values, errors };
}
