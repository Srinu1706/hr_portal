import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcryptjs';
import request from 'supertest';

const { poolQuery, connection } = vi.hoisted(() => {
  const poolQuery = vi.fn();
  return {
    poolQuery,
    connection: {
      query: vi.fn((...args) => poolQuery(...args)),
      beginTransaction: vi.fn(),
      commit: vi.fn(),
      rollback: vi.fn(),
      release: vi.fn(),
    },
  };
});

vi.mock('../../server/src/db.js', () => ({
  default: {
    query: poolQuery,
    getConnection: vi.fn(async () => connection),
  },
  testConnection: vi.fn(),
}));

const { createApp } = await import('../../server/src/app.js');
const app = createApp();
const password = 'payroll-attendance-test-password';
const admin = {
  id: 1,
  name: 'Payroll Admin',
  email: 'payroll-admin@example.test',
  role: 'super_admin',
  employee_id: null,
  avatar_color: 'indigo',
  is_active: 1,
  last_login: null,
  password_hash: '',
};
const employee = {
  id: 42,
  employee_code: 'EMP-042',
  first_name: 'Asha',
  last_name: 'Test',
  status: 'active',
  salary: 245004,
  join_date: '2026-01-01',
  department_id: 2,
};
const decemberWeekdays = () => {
  const dates = [];
  for (let day = 1; day <= 31; day++) {
    const date = `2026-12-${String(day).padStart(2, '0')}`;
    if (![0, 6].includes(new Date(`${date}T00:00:00`).getDay())) dates.push(date);
  }
  return dates;
};

let today;
let attendanceRows;
let insertedPayroll;
let approvalPayroll;
let approvalsUpdated;
let draftPayroll;
let recalculationUpdate;
let draftEditRow;
let draftEditUpdate;

beforeAll(async () => {
  process.env.JWT_SECRET = 'aurora-hr-payroll-attendance-test-secret';
  admin.password_hash = await bcrypt.hash(password, 4);
});

beforeEach(() => {
  today = '2026-12-31';
  attendanceRows = decemberWeekdays().map((date) => ({ date, status: 'present' }));
  insertedPayroll = null;
  approvalPayroll = null;
  approvalsUpdated = false;
  draftPayroll = null;
  recalculationUpdate = null;
  draftEditRow = null;
  draftEditUpdate = null;
  connection.query.mockClear();
  connection.beginTransaction.mockReset().mockResolvedValue(undefined);
  connection.commit.mockReset().mockResolvedValue(undefined);
  connection.rollback.mockReset().mockResolvedValue(undefined);
  connection.release.mockReset();
  poolQuery.mockReset();
  poolQuery.mockImplementation(async (sql, params = []) => {
    const query = String(sql).replace(/\s+/g, ' ').trim();

    if (query.startsWith('SELECT * FROM hrm_users WHERE email = ?')) return [[admin], []];
    if (query.startsWith('SELECT id, name, email, role, employee_id, avatar_color, is_active, last_login FROM hrm_users WHERE id = ?')) {
      return [[admin], []];
    }
    if (query.startsWith('UPDATE hrm_users SET last_login = NOW()')) return [{ affectedRows: 1 }, []];
    if (query.startsWith("SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS today")) {
      return [[{ today }], []];
    }
    if (query.startsWith('SELECT e.*, d.name AS department_name FROM hrm_employees')) {
      return [[employee], []];
    }
    if (query.includes('JOIN employee_resignations er')) return [[], []];
    if (query.includes('MAX(approved_last_working_day)')) return [[], []];
    if (query.startsWith('SELECT holiday_date FROM hrm_public_holidays')) return [[], []];
    if (query.startsWith('SELECT date, status FROM hrm_attendance')) {
      const [employeeId, first, last] = params;
      return [attendanceRows.filter((row) =>
        Number(employeeId) === employee.id && row.date >= first && row.date <= last
      ), []];
    }
    if (query.startsWith('SELECT type, start_date, end_date, status FROM hrm_leaves')) return [[], []];
    if (query.startsWith('SELECT id, status, paid_at FROM hrm_payroll')) return [[], []];
    if (query.startsWith('INSERT INTO hrm_payroll')) {
      insertedPayroll = params;
      return [{ insertId: 99, affectedRows: 1 }, []];
    }
    if (query.startsWith('SELECT * FROM hrm_payroll WHERE id = ? FOR UPDATE')) {
      return [draftPayroll ? [{ ...draftPayroll }] : [], []];
    }
    if (query.startsWith('SELECT p.*, e.first_name')) {
      return [draftEditRow ? [{ ...draftEditRow }] : [], []];
    }
    if (query.startsWith('UPDATE hrm_payroll SET basic=?')) {
      recalculationUpdate = { query, params };
      return [{ affectedRows: 1 }, []];
    }
    if (query.startsWith('UPDATE hrm_payroll SET hra=?')) {
      draftEditUpdate = { query, params };
      return [{ affectedRows: 1 }, []];
    }
    if (query.startsWith('SELECT * FROM hrm_payroll WHERE id = ? AND status = ?')) {
      return [approvalPayroll ? [{ ...approvalPayroll }] : [], []];
    }
    if (query.startsWith("UPDATE hrm_payroll SET status='approved'")) {
      approvalsUpdated = true;
      return [{ affectedRows: 1 }, []];
    }
    return [[], []];
  });
});

async function login() {
  const response = await request(app)
    .post('/api/auth/login')
    .send({ email: admin.email, password });
  expect(response.status).toBe(200);
  return response.body.token;
}

describe('attendance-based payroll', () => {
  it('previews December 1 earnings using the full month working-day denominator', async () => {
    today = '2026-12-01';
    attendanceRows = [{ date: '2026-12-01', status: 'present' }];
    const token = await login();

    const response = await request(app)
      .get('/api/payroll/preview')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      month: '2026-12',
      cutoffDate: '2026-12-01',
      scheduledWorkingDays: 23,
    });
    expect(response.body.employees[0]).toMatchObject({
      payable_days: 1,
      scheduled_working_days: 23,
      estimated_basic: 887.7,
    });
  });

  it('does not generate before the selected calendar month-end cutoff', async () => {
    today = '2026-12-01';
    const token = await login();

    const response = await request(app)
      .post('/api/payroll/generate')
      .set('Authorization', `Bearer ${token}`)
      .send({ month: '2026-12' });

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/month-end cutoff/);
    expect(insertedPayroll).toBeNull();
    expect(connection.beginTransaction).not.toHaveBeenCalled();
  });

  it.each([
    ['all 23 payable days', null, 20417, 0],
    ['22 payable days with one confirmed absence', 'absent', 19529.3, 0],
  ])('generates attendance-prorated basic pay for %s', async (_label, finalDayStatus, expectedBasic, expectedLop) => {
    if (finalDayStatus) attendanceRows[attendanceRows.length - 1].status = finalDayStatus;
    const token = await login();

    const response = await request(app)
      .post('/api/payroll/generate')
      .set('Authorization', `Bearer ${token}`)
      .send({ month: '2026-12' });

    expect(response.status).toBe(201);
    expect(response.body.created).toBe(1);
    expect(insertedPayroll[2]).toBe(expectedBasic);
    expect(insertedPayroll[19]).toBe(expectedLop);
    expect(insertedPayroll[23]).toBe(23);
    expect(insertedPayroll[30]).toBe(finalDayStatus ? 22 : 23);
    const insertQuery = poolQuery.mock.calls.find(([sql]) =>
      String(sql).startsWith('INSERT INTO hrm_payroll')
    )[0];
    expect((String(insertQuery).match(/\?/g) || []).length).toBe(insertedPayroll.length);
  });

  it('flags missing attendance and blocks approval until recalculation resolves it', async () => {
    attendanceRows = attendanceRows.filter((row) => row.date !== '2026-12-01');
    const token = await login();

    const generation = await request(app)
      .post('/api/payroll/generate')
      .set('Authorization', `Bearer ${token}`)
      .send({ month: '2026-12' });

    expect(generation.status).toBe(201);
    expect(insertedPayroll[35]).toBe(1);
    expect(insertedPayroll[36]).toBe(1);

    approvalPayroll = {
      id: 99,
      month: '2026-12',
      status: 'draft',
      gross_salary: 19529.3,
      net_pay: 19529.3,
      unresolved_attendance_days: 1,
      attendance_review_required: 1,
    };
    const approval = await request(app)
      .patch('/api/payroll/99/approve')
      .set('Authorization', `Bearer ${token}`);

    expect(approval.status).toBe(400);
    expect(approval.body.message).toMatch(/Resolve missing attendance/);
    expect(approvalsUpdated).toBe(false);
  });

  it('recalculates a draft while preserving manual earnings and deduction adjustments', async () => {
    draftPayroll = {
      id: 99,
      employee_id: employee.id,
      month: '2026-12',
      status: 'draft',
      salary_snapshot: employee.salary,
      join_date_snapshot: employee.join_date,
      monthly_hra_snapshot: 2300,
      monthly_special_allowance_snapshot: 1000,
      monthly_other_allowance_snapshot: 500,
      bonus: 1000,
      incentives: 250,
      overtime: 300,
      pf: 100,
      esi: 50,
      professional_tax: 20,
      tds: 10,
      loan_deduction: 15,
      other_deduction: 25,
    };
    const token = await login();

    const response = await request(app)
      .post('/api/payroll/99/recalculate')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      basic: 20417,
      gross: 25767,
      deductions: 220,
      net: 25547,
      payableDays: 23,
      unresolvedAttendanceDays: 0,
    });
    expect(recalculationUpdate.params.slice(0, 8)).toEqual([
      20417, 2300, 1000, 500, 3800, 25767, 220, 25547,
    ]);
    expect(recalculationUpdate.query).not.toContain('bonus=');
    expect(recalculationUpdate.query).not.toContain('pf=');
    expect(connection.commit).toHaveBeenCalledOnce();
    expect(connection.release).toHaveBeenCalledOnce();
  });

  it('prorates recurring allowance values while retaining their full-month snapshots', async () => {
    draftEditRow = {
      id: 99,
      status: 'draft',
      basic: 19529.3,
      total_working_days: 23,
      total_payable_days: 22,
      hra: 0,
      special_allowance: 0,
      other_allowance: 0,
      bonus: 400,
      incentives: 100,
      overtime: 50,
      pf: 0,
      esi: 0,
      professional_tax: 0,
      tds: 0,
      loan_deduction: 0,
      other_deduction: 0,
    };
    const token = await login();

    const response = await request(app)
      .patch('/api/payroll/99/draft')
      .set('Authorization', `Bearer ${token}`)
      .send({
        hra: 2300,
        special_allowance: 1000,
        other_allowance: 500,
      });

    expect(response.status).toBe(200);
    expect(draftEditUpdate.params.slice(0, 3)).toEqual([2200, 956.52, 478.26]);
    expect(draftEditUpdate.params.slice(16, 19)).toEqual([2300, 1000, 500]);
    expect(draftEditUpdate.query).toContain("lop_deduction=?");
    expect(draftEditUpdate.params[13]).toBe(0);
  });

  it('refuses to recalculate approved or paid payslips', async () => {
    draftPayroll = {
      id: 99,
      employee_id: employee.id,
      month: '2026-12',
      status: 'paid',
    };
    const token = await login();

    const response = await request(app)
      .post('/api/payroll/99/recalculate')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(400);
    expect(recalculationUpdate).toBeNull();
    expect(connection.rollback).toHaveBeenCalledOnce();
    expect(connection.release).toHaveBeenCalledOnce();
  });
});
