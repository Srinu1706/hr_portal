import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { DEFAULT_ROLE_PERMISSIONS } from '../../server/src/permissions.js';

const { poolQuery } = vi.hoisted(() => ({ poolQuery: vi.fn() }));

vi.mock('../../server/src/db.js', () => ({
  default: { query: poolQuery },
  testConnection: vi.fn(),
}));

const { createApp } = await import('../../server/src/app.js');
const app = createApp();
const password = 'isolated-test-password';
const employeeId = 1005;
const employee = {
  id: 4,
  name: 'Employee Test',
  email: 'employee@example.test',
  role: 'employee',
  employee_id: employeeId,
  avatar_color: 'indigo',
  is_active: 1,
  last_login: null,
  password_hash: '',
};
let authenticatedUser = employee;
const approvedCurrentYearLeaves = [
  { employee_id: employeeId, status: 'approved', type: 'annual', days: 3 },
  { employee_id: employeeId, status: 'approved', type: 'sick', days: 2 },
  { employee_id: employeeId, status: 'approved', type: 'unpaid', days: 1 },
];
let leaveRequest;
let approvalRacesCancellation;
let approveResult;

beforeAll(async () => {
  process.env.JWT_SECRET = 'aurora-hr-leave-balance-tests-only-secret';
  employee.password_hash = await bcrypt.hash(password, 4);
});

beforeEach(() => {
  leaveRequest = { id: 76, employee_id: employeeId, status: 'pending', type: 'annual', days: 3 };
  approvalRacesCancellation = false;
  approveResult = { affectedRows: 0 };
  poolQuery.mockReset();
  poolQuery.mockImplementation(async (sql, params = []) => {
    const query = String(sql).replace(/\s+/g, ' ').trim();

    if (query.startsWith('SELECT * FROM hrm_users WHERE email = ?')) return [[authenticatedUser], []];
    if (query.startsWith('SELECT id, name, email, role, employee_id, avatar_color, is_active, last_login FROM hrm_users WHERE id = ?')) {
      return [[authenticatedUser], []];
    }
    if (query.startsWith('SELECT permission FROM hrm_role_permissions WHERE role = ?')) {
      const permissions = params[0] === 'employee'
        ? ['leaves.self', 'leaves.manage']
        : DEFAULT_ROLE_PERMISSIONS[params[0]] || [];
      return [permissions.map((permission) => ({ permission })), []];
    }
    if (query.startsWith('UPDATE hrm_users SET last_login = NOW()')) return [{ affectedRows: 1 }, []];
    if (query.startsWith('INSERT INTO hrm_leaves')) return [{ insertId: 77 }, []];
    if (query === 'SELECT * FROM hrm_leaves WHERE id = ?') {
      const selectedRow = { ...leaveRequest };
      if (approvalRacesCancellation) leaveRequest.status = 'approved';
      return [[selectedRow], []];
    }
    if (query === "UPDATE hrm_leaves SET status = 'cancelled' WHERE id = ? AND status = 'pending'") {
      if (leaveRequest.id === Number(params[0]) && leaveRequest.status === 'pending') {
        leaveRequest.status = 'cancelled';
        return [{ affectedRows: 1 }, []];
      }
      return [{ affectedRows: 0 }, []];
    }
    if (query.startsWith("UPDATE hrm_leaves SET status = ?")) {
      if (leaveRequest.status === 'pending') {
        leaveRequest.status = params[0];
        approveResult = { affectedRows: 1 };
      }
      return [approveResult, []];
    }
    if (query.includes('AS annual_used') && !query.includes('AS sick_used')) {
      const annualUsed = approvedCurrentYearLeaves
        .filter((leave) => leave.employee_id === params[0] && leave.status === 'approved' && leave.type === 'annual')
        .reduce((total, leave) => total + leave.days, 0);
      return [[{ annual_used: annualUsed }], []];
    }
    if (query.includes('AS annual_used') && query.includes('AS sick_used')) {
      const sumTypes = [...query.matchAll(/SUM\(CASE WHEN type = '([^']+)' THEN days END\)/g)]
        .map((match) => match[1]);
      const [annualType, sickType] = sumTypes;
      const totalForType = (type) => approvedCurrentYearLeaves
        .filter((leave) => leave.employee_id === params[0] && leave.status === 'approved' && leave.type === type)
        .reduce((total, leave) => total + leave.days, 0);

      return [[{
        annual_used: annualType ? totalForType(annualType) : approvedCurrentYearLeaves.reduce((total, leave) => total + leave.days, 0),
        sick_used: totalForType(sickType),
      }], []];
    }
    if (query.startsWith('SELECT l.*, e.first_name')) {
      if (query.endsWith('WHERE l.id = ?')) {
        return [[{ id: 77, employee_id: 1005, type: 'annual', start_date: '2099-02-02', end_date: '2099-02-03', days: 2, status: 'pending' }], []];
      }
      return [[], []];
    }
    return [[], []];
  });
  authenticatedUser = employee;
});

async function loginAsEmployee() {
  const response = await request(app)
    .post('/api/auth/login')
    .send({ email: employee.email, password });
  expect(response.status).toBe(200);
  return response.body.token;
}

describe('employee leave balance', () => {
  it('counts approved annual and sick leave separately from unpaid leave', async () => {
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: employee.email, password });

    expect(login.status).toBe(200);
    const response = await request(app)
      .get('/api/leaves')
      .set('Authorization', `Bearer ${login.body.token}`);

    expect(response.status).toBe(200);
    expect(response.body.balance).toEqual({
      annualTotal: 24,
      annualUsed: 3,
      annualRemaining: 21,
      sickUsed: 2,
    });

    const balanceQuery = poolQuery.mock.calls.find(([sql]) =>
      String(sql).includes('AS annual_used') && String(sql).includes('AS sick_used')
    );
    expect(balanceQuery[1]).toEqual([employeeId]);
    expect(balanceQuery[0]).toContain("status = 'approved'");
    expect(balanceQuery[0]).toContain('YEAR(start_date) = YEAR(CURDATE())');
  });
});

describe('administration leave requests', () => {
  it('lets Administration submit a pending leave request for another employee', async () => {
    authenticatedUser = {
      ...employee,
      id: 5,
      name: 'Admin Test',
      email: 'admin@example.test',
      role: 'administration',
      employee_id: 2005,
    };

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: authenticatedUser.email, password });
    expect(login.status).toBe(200);

    const response = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${login.body.token}`)
      .send({
        employeeId: 1005,
        type: 'annual',
        startDate: '2099-02-02',
        endDate: '2099-02-03',
        reason: 'Employee requested time off.',
      });

    expect(response.status).toBe(201);
    expect(response.body.leave).toMatchObject({
      employee_id: 1005,
      type: 'annual',
      status: 'pending',
    });
    expect(DEFAULT_ROLE_PERMISSIONS.administration).toContain('leaves.manage');
  });
});

describe('annual leave approval', () => {
  it('rejects approval when the annual allowance would be exceeded', async () => {
    const token = await loginAsEmployee();
    leaveRequest = { id: 76, employee_id: employeeId, status: 'pending', type: 'annual', days: 22 };

    const response = await request(app)
      .patch('/api/leaves/76/status')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'approved' });

    expect(response.status).toBe(400);
    expect(response.body.message).toMatch(/remaining allowance/);
    expect(leaveRequest.status).toBe('pending');
  });

  it('allows approval while annual leave remains available', async () => {
    const token = await loginAsEmployee();
    leaveRequest = { id: 76, employee_id: employeeId, status: 'pending', type: 'annual', days: 10 };

    const response = await request(app)
      .patch('/api/leaves/76/status')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'approved' });

    expect(response.status).toBe(200);
    expect(leaveRequest.status).toBe('approved');
  });
});

describe('employee leave cancellation', () => {
  it('does not overwrite an approval that races with cancellation', async () => {
    const token = await loginAsEmployee();
    approvalRacesCancellation = true;

    const response = await request(app)
      .delete(`/api/leaves/${leaveRequest.id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Only pending requests can be cancelled.');
    expect(leaveRequest.status).toBe('approved');
  });

  it('cancels a request that is still pending', async () => {
    const token = await loginAsEmployee();

    const response = await request(app)
      .delete(`/api/leaves/${leaveRequest.id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.message).toBe('Leave request cancelled.');
    expect(leaveRequest.status).toBe('cancelled');
  });
});
