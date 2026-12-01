import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcryptjs';
import request from 'supertest';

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
const approvedCurrentYearLeaves = [
  { employee_id: employeeId, status: 'approved', type: 'annual', days: 3 },
  { employee_id: employeeId, status: 'approved', type: 'sick', days: 2 },
  { employee_id: employeeId, status: 'approved', type: 'unpaid', days: 1 },
];
let leaveRequest;
let approvalRacesCancellation;

beforeAll(async () => {
  process.env.JWT_SECRET = 'aurora-hr-leave-balance-tests-only-secret';
  employee.password_hash = await bcrypt.hash(password, 4);
});

beforeEach(() => {
  leaveRequest = { id: 76, employee_id: employeeId, status: 'pending', type: 'annual', days: 3 };
  approvalRacesCancellation = false;
  poolQuery.mockReset();
  poolQuery.mockImplementation(async (sql, params = []) => {
    const query = String(sql).replace(/\s+/g, ' ').trim();

    if (query.startsWith('SELECT * FROM hrm_users WHERE email = ?')) return [[employee], []];
    if (query.startsWith('SELECT id, name, email, role, employee_id, avatar_color, is_active, last_login FROM hrm_users WHERE id = ?')) {
      return [[employee], []];
    }
    if (query.startsWith('SELECT permission FROM hrm_role_permissions WHERE role = ?')) {
      return [[{ permission: 'leaves.self' }], []];
    }
    if (query.startsWith('UPDATE hrm_users SET last_login = NOW()')) return [{ affectedRows: 1 }, []];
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
    if (query.startsWith('SELECT l.*, e.first_name')) return [[], []];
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
    return [[], []];
  });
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
