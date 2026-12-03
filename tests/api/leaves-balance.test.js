import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import bcrypt from 'bcryptjs';
import request from 'supertest';
<<<<<<< HEAD
import { DEFAULT_ROLE_PERMISSIONS } from '../../server/src/permissions.js';
=======
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5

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
<<<<<<< HEAD
let authenticatedUser = employee;
const approvedCurrentYearLeaves = [
  { employee_id: employeeId, status: 'approved', type: 'annual', days: 3 },
  { employee_id: employeeId, status: 'approved', type: 'sick', days: 2 },
  { employee_id: employeeId, status: 'approved', type: 'unpaid', days: 1 },
];
let leaveRequest;
let approvalRacesCancellation;
let approveResult;
=======
const initialCurrentYearLeaves = [
  { employee_id: employeeId, status: 'approved', type: 'annual', days: 3 },
  { employee_id: employeeId, status: 'approved', type: 'sick', days: 2 },
  { employee_id: employeeId, status: 'approved', type: 'unpaid', days: 1 },
  { employee_id: employeeId, status: 'pending', type: 'personal', days: 2 },
];
let currentYearLeaves = [];
let leaveRequest;
let approvalRacesCancellation;
let approveResult;
let submittedLeave;
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5

beforeAll(async () => {
  process.env.JWT_SECRET = 'aurora-hr-leave-balance-tests-only-secret';
  employee.password_hash = await bcrypt.hash(password, 4);
});

beforeEach(() => {
<<<<<<< HEAD
=======
  currentYearLeaves = initialCurrentYearLeaves.map((leave) => ({ ...leave }));
  submittedLeave = null;
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
  leaveRequest = { id: 76, employee_id: employeeId, status: 'pending', type: 'annual', days: 3 };
  approvalRacesCancellation = false;
  approveResult = { affectedRows: 0 };
  poolQuery.mockReset();
  poolQuery.mockImplementation(async (sql, params = []) => {
    const query = String(sql).replace(/\s+/g, ' ').trim();

<<<<<<< HEAD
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
=======
    if (query.startsWith('SELECT * FROM hrm_users WHERE email = ?')) return [[employee], []];
    if (query.startsWith('SELECT id, name, email, role, employee_id, avatar_color, is_active, last_login FROM hrm_users WHERE id = ?')) {
      return [[employee], []];
    }
    if (query.startsWith('SELECT permission FROM hrm_role_permissions WHERE role = ?')) {
      return [[{ permission: 'leaves.self' }, { permission: 'leaves.manage' }], []];
    }
    if (query.startsWith('UPDATE hrm_users SET last_login = NOW()')) return [{ affectedRows: 1 }, []];
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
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
<<<<<<< HEAD
      }
      return [approveResult, []];
    }
    if (query.includes('AS annual_used') && !query.includes('AS sick_used')) {
      const annualUsed = approvedCurrentYearLeaves
=======
        if (params[0] === 'approved') {
          currentYearLeaves.push({
            employee_id: leaveRequest.employee_id,
            status: 'approved',
            type: leaveRequest.type,
            days: leaveRequest.days,
            start_date: leaveRequest.start_date,
          });
        }
      }
      return [approveResult, []];
    }
    if (query.startsWith('SELECT id FROM hrm_leaves WHERE employee_id = ?')) return [[], []];
    if (query.startsWith('INSERT INTO hrm_leaves')) {
      submittedLeave = {
        id: 77,
        employee_id: params[0],
        type: params[1],
        start_date: params[2],
        end_date: params[3],
        days: params[4],
        reason: params[5],
        status: 'pending',
      };
      return [{ insertId: submittedLeave.id }, []];
    }
    if (query.startsWith('SELECT l.*, e.first_name')) {
      return [submittedLeave && query.includes('WHERE l.id = ?') ? [{ ...submittedLeave }] : [], []];
    }
    if (query.includes('AS total_days') && query.includes('FROM hrm_leaves')) {
      const total = currentYearLeaves
        .filter((leave) => leave.employee_id === params[0]
          && ['pending', 'approved'].includes(leave.status)
          && (!leave.start_date || Number(String(leave.start_date).slice(0, 4)) === new Date().getFullYear()))
        .reduce((sum, leave) => sum + leave.days, 0);
      const requestInCurrentYear = submittedLeave
        && Number(String(submittedLeave.start_date).slice(0, 4)) === new Date().getFullYear();
      return [[{ total_days: total + (requestInCurrentYear ? submittedLeave.days : 0) }], []];
    }
    if (query.startsWith("SELECT id FROM hrm_users WHERE employee_id = ? AND role = 'employee'")) {
      return [[{ id: employee.id }], []];
    }
    if (query.startsWith('INSERT INTO hrm_notifications')) return [{ affectedRows: 1 }, []];
    if (query.includes('AS annual_used') && !query.includes('AS sick_used')) {
      const annualUsed = currentYearLeaves
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
        .filter((leave) => leave.employee_id === params[0] && leave.status === 'approved' && leave.type === 'annual')
        .reduce((total, leave) => total + leave.days, 0);
      return [[{ annual_used: annualUsed }], []];
    }
    if (query.includes('AS annual_used') && query.includes('AS sick_used')) {
<<<<<<< HEAD
      const sumTypes = [...query.matchAll(/SUM\(CASE WHEN type = '([^']+)' THEN days END\)/g)]
        .map((match) => match[1]);
      const [annualType, sickType] = sumTypes;
      const totalForType = (type) => approvedCurrentYearLeaves
=======
      const totalForType = (type) => currentYearLeaves
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
        .filter((leave) => leave.employee_id === params[0] && leave.status === 'approved' && leave.type === type)
        .reduce((total, leave) => total + leave.days, 0);

      return [[{
<<<<<<< HEAD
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
=======
        annual_used: totalForType('annual'),
        sick_used: totalForType('sick'),
        cumulative_days: currentYearLeaves
          .filter((leave) => leave.employee_id === params[0] && ['pending', 'approved'].includes(leave.status))
          .reduce((total, leave) => total + leave.days, 0),
        cumulative_year: new Date().getFullYear(),
      }], []];
    }
    return [[], []];
  });
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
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
<<<<<<< HEAD
=======
      cumulativeDays: 8,
      cumulativeYear: new Date().getFullYear(),
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
    });

    const balanceQuery = poolQuery.mock.calls.find(([sql]) =>
      String(sql).includes('AS annual_used') && String(sql).includes('AS sick_used')
    );
    expect(balanceQuery[1]).toEqual([employeeId]);
    expect(balanceQuery[0]).toContain("status = 'approved'");
<<<<<<< HEAD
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
=======
    expect(balanceQuery[0]).toContain("status IN ('pending','approved')");
    expect(balanceQuery[0]).toContain('YEAR(start_date) = YEAR(CURDATE())');
    expect(balanceQuery[0]).toContain('YEAR(CURDATE()) AS cumulative_year');
  });

  it('creates a persistent employee notification when a leave request reaches three cumulative days', async () => {
    const token = await loginAsEmployee();
    currentYearLeaves = [{ employee_id: employeeId, status: 'approved', type: 'annual', days: 2 }];
    const startDate = new Date();
    startDate.setDate(startDate.getDate() + 1);
    while (startDate.getDay() === 0 || startDate.getDay() === 6) startDate.setDate(startDate.getDate() + 1);
    const date = `${startDate.getFullYear()}-${String(startDate.getMonth() + 1).padStart(2, '0')}-${String(startDate.getDate()).padStart(2, '0')}`;

    const response = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'annual', startDate: date, endDate: date, reason: 'Personal matter' });

    expect(response.status).toBe(201);
    const notification = poolQuery.mock.calls.find(([sql]) => String(sql).startsWith('INSERT INTO hrm_notifications'));
    expect(notification[1]).toEqual([
      employee.id,
      'Leave usage update',
      'Your approved and pending leave requests now total 3 days this year.',
      `leave-threshold-${employeeId}-${new Date().getFullYear()}`,
    ]);
  });

  it('uses the current-year approved and pending total in a threshold notification', async () => {
    const token = await loginAsEmployee();
    const currentYear = new Date().getFullYear();
    currentYearLeaves = [
      { employee_id: employeeId, status: 'approved', type: 'annual', days: 5 },
      { employee_id: employeeId, status: 'pending', type: 'sick', days: 2 },
      { employee_id: employeeId, status: 'rejected', type: 'annual', days: 40 },
      { employee_id: employeeId, status: 'cancelled', type: 'annual', days: 30 },
      { employee_id: employeeId, status: 'approved', type: 'annual', days: 60, start_date: `${currentYear + 1}-01-01` },
    ];
    const startDate = new Date();
    startDate.setDate(startDate.getDate() + 1);
    while (startDate.getDay() === 0 || startDate.getDay() === 6) startDate.setDate(startDate.getDate() + 1);
    const date = `${startDate.getFullYear()}-${String(startDate.getMonth() + 1).padStart(2, '0')}-${String(startDate.getDate()).padStart(2, '0')}`;

    const response = await request(app)
      .post('/api/leaves')
      .set('Authorization', `Bearer ${token}`)
      .send({ type: 'annual', startDate: date, endDate: date, reason: 'Personal matter' });

    expect(response.status).toBe(201);
    const totalQuery = poolQuery.mock.calls.find(([sql]) => String(sql).includes('AS total_days'));
    expect(totalQuery[0]).toContain("status IN ('pending','approved')");
    expect(totalQuery[0]).toContain('YEAR(start_date) = YEAR(CURDATE())');
    const notification = poolQuery.mock.calls.find(([sql]) => String(sql).startsWith('INSERT INTO hrm_notifications'));
    expect(notification[1][2]).toBe(`Your approved and pending leave requests now total 8 days this year.`);
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
  });
});

describe('annual leave approval', () => {
<<<<<<< HEAD
=======
  it('deducts approved annual leave from the employee balance', async () => {
    const token = await loginAsEmployee();
    const currentYear = new Date().getFullYear();
    currentYearLeaves = [];
    leaveRequest = {
      id: 76,
      employee_id: employeeId,
      status: 'pending',
      type: 'annual',
      days: 3,
      start_date: `${currentYear}-06-01`,
    };

    const approval = await request(app)
      .patch('/api/leaves/76/status')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'approved' });

    expect(approval.status).toBe(200);
    expect(leaveRequest.status).toBe('approved');

    const balance = await request(app)
      .get('/api/leaves')
      .set('Authorization', `Bearer ${token}`);

    expect(balance.status).toBe(200);
    expect(balance.body.balance).toMatchObject({
      annualUsed: 3,
      annualRemaining: 21,
    });
  });

>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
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
