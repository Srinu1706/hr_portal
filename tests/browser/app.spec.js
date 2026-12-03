import { expect, test } from '@playwright/test';
import { DEFAULT_ROLE_PERMISSIONS } from '../../server/src/permissions.js';

const roleNames = {
  super_admin: 'Super Admin',
  ceo: 'CEO',
  administration: 'Administration',
  hr: 'HR',
  employee: 'Employee',
};

const routes = [
  { path: '/', permission: ['dashboard.view'] },
  { path: '/employees', permission: ['employees.view'] },
  { path: '/departments', permission: ['departments.view'] },
  { path: '/attendance', permission: ['attendance.view_all', 'attendance.self'] },
  { path: '/leaves', permission: ['leaves.view_all', 'leaves.self'] },
  { path: '/payroll', permission: ['payroll.view_all', 'payroll.self'] },
  { path: '/recruitment', permission: ['recruitment.view'] },
  { path: '/recruitment/offers', permission: ['recruitment.offers.view'] },
  { path: '/onboarding', permission: ['onboarding.view', 'onboarding.manage', 'onboarding.self'] },
  { path: '/offboarding/resignations', permission: ['offboarding.view', 'offboarding.manage', 'offboarding.self'] },
  { path: '/expenses', permission: ['expenses.dashboard', 'expenses.self'] },
  { path: '/expenses/reports', permission: ['expenses.reports'] },
  { path: '/performance', permission: ['performance.dashboard', 'performance.goals.self'] },
  { path: '/notifications', permission: ['dashboard.view'] },
  { path: '/performance/goals', permission: ['performance.goals.view', 'performance.goals.manage', 'performance.goals.self'] },
  { path: '/performance/review-cycles', permission: ['performance.reviews.view', 'performance.reviews.manage'] },
  { path: '/performance/reports', permission: ['performance.reports'] },
  { path: '/announcements', permission: ['announcements.view', 'announcements.self'] },
  { path: '/announcements/all', permission: ['announcements.view'] },
  { path: '/announcements/my', permission: ['announcements.self'] },
  { path: '/announcements/reports', permission: ['announcements.reports'] },
  { path: '/helpdesk', permission: ['helpdesk.dashboard', 'helpdesk.self', 'helpdesk.view_all'] },
  { path: '/helpdesk/my', permission: ['helpdesk.self', 'helpdesk.view_all'] },
  { path: '/helpdesk/requests', permission: ['helpdesk.view_all'] },
  { path: '/helpdesk/categories', permission: ['helpdesk.categories.manage'] },
  { path: '/helpdesk/reports', permission: ['helpdesk.reports'] },
];

function isAllowed(role, permissions) {
  return permissions.some((permission) => (DEFAULT_ROLE_PERMISSIONS[role] || []).includes(permission));
}

<<<<<<< HEAD
async function mockApi(page, role, { onEmployeeCreate } = {}) {
=======
async function mockApi(page, role, { onEmployeeCreate, onLeaveCreate, leaveBalance = null } = {}) {
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
  const user = {
    id: role === 'super_admin' ? 1 : 2,
    name: `${roleNames[role]} Test`,
    email: `${role}@example.test`,
    role,
    roleLabel: roleNames[role],
    employeeId: role === 'employee' ? 1005 : null,
    permissions: DEFAULT_ROLE_PERMISSIONS[role],
  };
  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/employees' && route.request().method() === 'POST') {
      onEmployeeCreate?.(route.request().postDataJSON());
      return route.fulfill({ status: 201, json: { message: 'Employee added successfully.' } });
    }
    if (url.pathname === '/api/auth/login') {
      return route.fulfill({ json: { token: 'browser-only-token', user } });
    }
    if (url.pathname === '/api/auth/me') {
      return route.fulfill({ json: { user, employee: null } });
    }
<<<<<<< HEAD
=======
    if (url.pathname === '/api/leaves') {
      if (route.request().method() === 'GET') {
        return route.fulfill({ json: { data: [], stats: null, balance: leaveBalance } });
      }
      onLeaveCreate?.(route.request().postDataJSON());
      return route.fulfill({ status: 201, json: { message: 'Leave request submitted for approval.' } });
    }
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
    if (url.pathname === '/api/notifications') {
      if (route.request().method() === 'GET') {
        const allItems = [
          { id: 501, type: 'leave', title: 'Leave request update', body: 'Your leave request is awaiting review.', to: '/leaves', readAt: null, createdAt: '2026-11-01' },
          { id: 502, type: 'success', title: 'Welcome update', body: 'A new team member joined.', to: '/employees', readAt: '2026-10-30', createdAt: '2026-10-30' },
        ];
        const items = url.searchParams.get('filter') === 'unread'
          ? allItems.filter((item) => !item.readAt)
          : allItems;
        return route.fulfill({ json: { items, count: items.length, unreadCount: 1 } });
      }
      return route.fulfill({ json: { message: 'Notification updated.' } });
    }
    if (url.pathname === '/api/notifications/unread-count') {
      return route.fulfill({ json: { count: 1 } });
    }
    if (url.pathname === '/api/dashboard') {
      return route.fulfill({
        json: {
          role: role === 'employee' ? 'employee' : 'manager',
          stats: {
<<<<<<< HEAD
            attendanceRate: 0,
=======
            attendanceRate: null,
            markedToday: 0,
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
            pendingLeaves: 0,
            totalEmployees: 0,
            newHires: 0,
            presentToday: 0,
            lateToday: 0,
            remoteToday: 0,
            notMarked: 0,
            approvedLeaves: 0,
            monthlyPayroll: 0,
            payrollPaid: 0,
            payrollPending: 0,
            activeEmployees: 0,
          },
          attendanceToday: { present: 0, late: 0, remote: 0, halfDay: 0, notMarked: 0 },
          headcountTrend: [],
          departmentDistribution: [],
          weeklyAttendance: [],
          pendingLeaves: [],
          recentHires: [],
          birthdays: [],
          employee: { designation: 'Test employee', department_name: 'Test department' },
          my: {
            today: null,
<<<<<<< HEAD
            attendanceRate: 0,
            attended: 0,
            daysRecorded: 0,
=======
            attendanceRate: null,
            attended: 0,
            daysRecorded: 0,
            eligibleWorkingDays: 0,
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
            late: 0,
            absent: 0,
            avgHours: 0,
            leave: { annualRemaining: 24, annualUsed: 0, annualTotal: 24, pending: 0 },
            latestPayroll: null,
          },
        },
      });
    }
    if (url.pathname === '/api/performance/dashboard') {
      const personal = role === 'employee';
      return route.fulfill({
        json: {
          scope: personal ? 'personal' : 'organisation',
          range: { from: null, to: null },
          stats: {
            ...(personal ? {} : { totalEmployees: 32 }),
            totalGoals: personal ? 2 : 9,
            inProgress: personal ? 1 : 4,
            completed: personal ? 1 : 3,
            pending: 0,
            overdue: 0,
            cancelled: 0,
            activeReviewCycles: personal ? 1 : 2,
            completedReviewCycles: personal ? 0 : 1,
          },
          statusBreakdown: [
            { status: 'in_progress', count: personal ? 1 : 4 },
            { status: 'completed', count: personal ? 1 : 3 },
          ],
          monthly: [],
          byDepartment: personal
            ? []
            : [{ name: 'Engineering', color: 'indigo', total: 4, completed: 2 }],
          recentActivities: personal
            ? [{
                id: 1,
                action: 'progress_updated',
                goal_title: 'My personal goal',
                description: 'Progress updated from 10% to 40%.',
                created_at: '2026-11-01',
                user_name: 'Employee Test',
              }]
            : [{
                id: 2,
                action: 'progress_updated',
                goal_title: 'Organisation goal',
                description: 'Progress updated from 10% to 40%.',
                created_at: '2026-11-01',
                user_name: 'HR Test',
              }],
        },
      });
    }
    if (url.pathname === '/api/departments') {
      return route.fulfill({
        json: {
          data: [{
            id: 1,
            name: 'Customer Success',
            description: 'Onboarding and long-term customer happiness.',
            color: 'indigo',
            head_id: 1005,
            head_name: 'Zoe Nguyen',
            head_color: 'violet',
            employee_count: 2,
            avg_salary: 120000,
          }],
        },
      });
    }
    if (url.pathname === '/api/departments/1') {
      return route.fulfill({
        json: {
          department: {
            id: 1,
            name: 'Customer Success',
            description: 'Onboarding and long-term customer happiness.',
            color: 'indigo',
            head_id: 1005,
            head_name: 'Zoe Nguyen',
          },
          members: [{
            id: 1005,
            first_name: 'Zoe',
            last_name: 'Nguyen',
            designation: 'Customer Success Lead',
            email: 'zoe@example.test',
            status: 'active',
            avatar_color: 'violet',
          }],
        },
      });
    }
    if (route.request().method() === 'GET') {
      return route.fulfill({
        json: {
          data: [],
          rows: [],
          stats: {},
          summary: {},
          pagination: { page: 1, limit: 10, total: 0, pages: 0 },
          total: 0,
          pages: 0,
          departments: [],
          employees: [],
          notifications: [],
        },
      });
    }
    return route.fulfill({ status: 201, json: { id: 9001, message: 'Test fixture saved.' } });
  });
}

for (const [role, canManage] of [['administration', true], ['ceo', false], ['hr', false]]) {
  test(`${roleNames[role]} sees department actions only with manage permission`, async ({ page }) => {
    await mockApi(page, role);
    await signIn(page, role);
    await page.goto('/departments');

    const main = page.getByRole('main');
    const addButton = main.getByRole('button', { name: 'Add department', exact: true });
    if (canManage) {
      await expect(addButton).toBeVisible();
    } else {
      await expect(addButton).toHaveCount(0);
    }

    await main.getByRole('button', { name: 'View team' }).click();
    await expect(page.getByRole('heading', { name: 'Customer Success' }).last()).toBeVisible();
    const editButton = page.getByRole('button', { name: 'Edit department', exact: true });
    if (canManage) {
      await expect(editButton).toBeVisible();
      await editButton.click();
      await expect(page.getByRole('heading', { name: 'Edit department', exact: true })).toBeVisible();
    } else {
      await expect(editButton).toHaveCount(0);
    }
  });
}

async function signIn(page, role) {
  await page.goto('/login');
  await page.getByPlaceholder('you@company.com').fill(`${role}@example.test`);
  await page.getByPlaceholder('Enter your password').fill('browser-test-password');
  await page.getByRole('button', { name: 'Sign in to workspace' }).click();
  await expect(page).toHaveURL('/');
}

test('login, sidebar navigation, and logout work against API fixtures', async ({ page }) => {
  await mockApi(page, 'hr');
  await signIn(page, 'hr');
  await page.getByRole('button', { name: /HR Test/ }).click();
  await expect(page.getByRole('button', { name: 'Sign out' }).last()).toBeVisible();
  await page.goto('/performance/goals');
  await expect(page.getByRole('main').getByRole('heading', { name: 'Goal management' })).toBeVisible();
  const searchRequest = page.waitForRequest((request) => {
    const url = new URL(request.url());
    return url.pathname === '/api/performance/goals' && url.searchParams.get('search') === 'regression';
  });
  await page.getByPlaceholder('Search goals or employees…').fill('regression');
  await searchRequest;
  await page.getByRole('main').getByRole('button', { name: 'Assign goal' }).first().click();
  await expect(page.getByRole('heading', { name: 'Assign a goal' })).toBeVisible();
  await page.getByRole('button', { name: 'Assign goal', exact: true }).last().click();
  await expect(page.getByText('Please enter a goal title.')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('button', { name: /HR Test/ }).click();
  await page.getByRole('button', { name: 'Sign out' }).last().click();
  await expect(page).toHaveURL(/\/login$/);
});

test('login validation and rejected credentials remain on the sign-in page', async ({ page }) => {
  await page.route('**/api/auth/login', (route) =>
    route.fulfill({ status: 401, json: { message: 'Invalid email or password.' } })
  );
  await page.goto('/login');
  await page.getByRole('button', { name: 'Sign in to workspace' }).click();
  await expect(page.getByText('Enter your email and password to continue.')).toBeVisible();
  await page.getByPlaceholder('you@company.com').fill('user@example.test');
  await page.getByPlaceholder('Enter your password').fill('wrong-password');
  await page.getByRole('button', { name: 'Sign in to workspace' }).click();
  await expect(page.getByText('Invalid email or password.')).toBeVisible();
});

test('Add Employee validates fields, controls salary changes, and submits normalized values', async ({ page }) => {
  let submittedEmployee;
  await mockApi(page, 'hr', {
    onEmployeeCreate: (employee) => { submittedEmployee = employee; },
  });
  await signIn(page, 'hr');
  await page.goto('/employees');
  await page.getByRole('button', { name: 'Add employee', exact: true }).click();

  const firstName = page.getByLabel('First name');
  const email = page.getByLabel('Work email');
  await expect(page.getByText('Email is required.')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Add employee', exact: true }).last()).toBeDisabled();
  await page.locator('form').evaluate((form) => form.requestSubmit());
  await expect(page.getByText('Email is required.')).toBeVisible();
  await expect(firstName).toBeFocused();

  await firstName.fill('John1');
  await expect(firstName).toHaveValue('John');
  await firstName.fill('John--');
  await page.getByLabel('Last name').focus();
  await expect(page.getByText('Name can contain letters only.')).toBeVisible();
  await firstName.fill('John');
  await expect(page.getByText('Name can contain letters only.')).toHaveCount(0);
  await firstName.fill('');
  await firstName.evaluate((input) => {
    const clipboard = new DataTransfer();
    clipboard.setData('text', 'Jo!hn');
    input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: clipboard, bubbles: true }));
  });
  await expect(firstName).toHaveValue('John');

  const phone = page.getByLabel('Phone');
  await phone.fill('abc');
  await expect(phone).toHaveValue('');
  await phone.evaluate((input) => {
    const clipboard = new DataTransfer();
    clipboard.setData('text', '+1 (415) 555-0100');
    input.dispatchEvent(new ClipboardEvent('paste', { clipboardData: clipboard, bubbles: true }));
  });
  await expect(phone).toHaveValue('1415555010');
  await phone.fill('');
  await phone.pressSequentially('12345abc678901');
  await expect(phone).toHaveValue('1234567890');
  await phone.fill('12345');
  await page.getByLabel('Work email').focus();
  await expect(page.getByText('Enter a valid 10-digit phone number.')).toBeVisible();
  await phone.fill('4155550100');
  await expect(page.getByText('Enter a valid 10-digit phone number.')).toHaveCount(0);

  await email.fill('abc@');
  await page.getByLabel('City').focus();
  await expect(page.getByText('Enter a valid email address (example: name@company.com).')).toBeVisible();
  await email.fill('  JOHN@EXAMPLE.COM  ');
  await expect(page.getByText('Enter a valid email address (example: name@company.com).')).toHaveCount(0);

  const salary = page.getByLabel('Annual salary (INR)');
  await salary.fill('');
  await page.getByLabel('Start date').focus();
  await expect(page.getByText('Salary is required.')).toBeVisible();
  await salary.fill('50abc000');
  await expect(salary).toHaveValue('50000');
  await page.getByLabel('Start date').focus();
  await expect(page.getByText('Salary must be between 1,20,000 and 1,00,00,000.')).toBeVisible();
  await salary.focus();
  await expect(salary).toHaveValue('50000');
  await salary.fill('120000');
  await page.getByLabel('Start date').focus();
  await expect(salary).toHaveValue('1,20,000');
  await expect(page.getByRole('button', { name: 'Decrease salary' })).toBeDisabled();
  await salary.focus();
  await expect(salary).toHaveValue('120000');
  await page.getByRole('button', { name: 'Increase salary' }).click();
  await expect(salary).toHaveValue('1,25,000');
  await page.getByRole('button', { name: 'Decrease salary' }).click();
  await expect(salary).toHaveValue('1,20,000');
  await expect(page.getByRole('button', { name: 'Decrease salary' })).toBeDisabled();
  await salary.focus();
  await expect(salary).toHaveValue('120000');
  await salary.fill('10000000');
  await page.getByLabel('Start date').focus();
  await expect(salary).toHaveValue('1,00,00,000');
  await expect(page.getByRole('button', { name: 'Increase salary' })).toBeDisabled();
  await salary.focus();
  await salary.dispatchEvent('wheel');
  await expect(salary).toHaveValue('1,00,00,000');

  await page.getByLabel('Job title').fill('Designer');
  await page.getByLabel('Last name').fill("O'Neil");
  await email.fill('  JOHN@EXAMPLE.COM  ');
  await page.locator('form').evaluate((form) => form.requestSubmit());
  await expect.poll(() => submittedEmployee).toBeTruthy();
  expect(submittedEmployee.email).toBe('john@example.com');
  expect(submittedEmployee.salary).toBe(10000000);
  expect(submittedEmployee.phone).toBe('4155550100');
});

<<<<<<< HEAD
test('employee profile preloads its Documents count before opening the Documents tab', async ({ page }) => {
  await mockApi(page, 'hr');
  let releaseSummary;
  const summaryResponse = new Promise((resolve) => { releaseSummary = resolve; });
  let notifySummaryRequest;
  const summaryRequestStarted = new Promise((resolve) => { notifySummaryRequest = resolve; });
  const profileRequests = [];
  let summaryRequestCount = 0;
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path === '/api/documents/employee/1005/summary' || path === '/api/employees/1005') {
      profileRequests.push(path);
    }
  });
  await page.route('**/api/employees?**', (route) =>
    route.fulfill({
      json: {
        data: [{
          id: 1005,
          employee_code: 'EMP-1005',
          first_name: 'Zoe',
          last_name: 'Nguyen',
          designation: 'Customer Success Lead',
          status: 'active',
          avatar_color: 'violet',
          join_date: '2023-09-11',
        }],
        pagination: { page: 1, limit: 9, total: 1, pages: 1 },
        stats: { total: 1, active: 1, on_leave: 0, probation: 0, new_this_month: 0 },
      },
    })
  );
  await page.route('**/api/employees/1005', (route) =>
    route.fulfill({
      json: {
        employee: {
          id: 1005,
          employee_code: 'EMP-1005',
          first_name: 'Zoe',
          last_name: 'Nguyen',
          designation: 'Customer Success Lead',
          department_name: 'Customer Success',
          email: 'zoe@example.test',
          phone: '',
          city: '',
          country: 'United States',
          status: 'active',
          avatar_color: 'violet',
          salary: 120000,
          employment_type: 'full-time',
          join_date: '2023-09-11',
          date_of_birth: null,
          gender: 'female',
        },
        attendance: [],
        leaves: [],
        payroll: [],
        attendanceStats: { attended: 0, days: 0, avg_hours: 0 },
      },
    })
  );
  await page.route('**/api/documents/employee/1005/summary', async (route) => {
    summaryRequestCount += 1;
    notifySummaryRequest();
    await summaryResponse;
    return route.fulfill({
      json: {
        summary: { total: 9, verified: 9, pending: 0, expired: 0, missing: 0, complete: true },
        documents: Array.from({ length: 9 }, (_, index) => ({
          uid: `document-${index + 1}`,
          name: `Document ${index + 1}`,
          status: 'verified',
          category_name: 'Identity Documents',
          source: 'documents',
          file_size: 1024,
          uploaded_at: '2026-11-01',
        })),
        required: [],
      },
    });
  });

  await signIn(page, 'hr');
  await page.goto('/employees');
  await summaryRequestStarted;
  expect(profileRequests).toEqual(['/api/documents/employee/1005/summary']);
  await page.getByRole('button', { name: 'View profile' }).click();

  await expect.poll(() => profileRequests).toContain('/api/employees/1005');
  await expect.poll(() => profileRequests[0]).toBe('/api/documents/employee/1005/summary');
  const documentsTab = page.getByRole('button', { name: 'Documents 9' });
  await expect(page.getByRole('button', { name: 'Documents', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Documents 0', exact: true })).toHaveCount(0);
  releaseSummary();

  await expect(documentsTab).toBeVisible();
  await documentsTab.click();
  await expect(page.getByText('Central document history')).toBeVisible();
  await expect(documentsTab).toBeVisible();
  await expect(page.getByRole('button', { name: 'Document 9' })).toBeVisible();
  expect(summaryRequestCount).toBe(1);
});

test('employee can re-upload a rejected document and it returns to pending verification', async ({ page }) => {
  await mockApi(page, 'employee');
  let documentStatus = 'rejected';
  const rejectedDocument = {
    uid: 'doc-501',
    employee_id: 1005,
    name: 'Passport',
    category_name: 'Identity',
    status: 'rejected',
    source: 'documents',
    source_label: 'Documents',
    file_size: 1024,
    uploaded_at: '2026-11-01',
    expiry_status: 'none',
    rejection_reason: 'Please upload a clearer copy.',
  };
  await page.route('**/api/documents/my*', (route) =>
    route.fulfill({ json: { data: [{ ...rejectedDocument, status: documentStatus }] } })
  );
  await page.route('**/api/documents/categories', (route) =>
    route.fulfill({ json: { data: [] } })
  );
  await page.route('**/api/documents/employee/1005/summary', (route) =>
    route.fulfill({
      json: {
        summary: {
          total: 1,
          verified: 0,
          pending: documentStatus === 'pending' ? 1 : 0,
          rejected: documentStatus === 'rejected' ? 1 : 0,
          missing: 0,
          complete: false,
        },
        required: [],
      },
    })
  );
  await page.route('**/api/documents/doc-501/replace', async (route) => {
    expect(route.request().method()).toBe('POST');
    documentStatus = 'pending';
    await route.fulfill({
      json: {
        message: 'Document replaced and sent for verification.',
        document: { ...rejectedDocument, status: 'pending', rejection_reason: null },
      },
    });
  });

  await signIn(page, 'employee');
  await page.goto('/documents/my');
  await expect(page.getByText('Passport')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Re-upload Document' })).toBeVisible();
  await page.locator('input[aria-label="Corrected file for Passport"]').setInputFiles({
    name: 'passport-corrected.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7 corrected'),
  });

  await expect(page.getByText('Document replaced and sent for verification.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Re-upload Document' })).toHaveCount(0);
  const passportRow = page.getByRole('button', { name: 'Passport' }).locator('xpath=../../..');
  await expect(passportRow.getByText('Pending', { exact: true })).toBeVisible();
});

test('employee sees re-upload guidance and can resubmit a rejected onboarding document', async ({ page }) => {
  await mockApi(page, 'employee');
  const rejectedDocument = {
    uid: 'onb-701',
    id: 701,
    onboarding_id: 88,
    task_id: 7001,
    employee_id: 1005,
    name: 'Bank Account Details & Cancelled Cheque',
    category_name: 'Bank Proof',
    category_slug: 'bank-proof',
    status: 'rejected',
    source: 'onboarding',
    source_label: 'Onboarding',
    file_size: 30 * 1024,
    uploaded_at: '2026-11-25',
    expiry_status: 'none',
    rejection_reason: 'Please upload a clear copy.',
  };
  let documents = [rejectedDocument];
  let uploadForm;
  await page.route('**/api/documents/my*', (route) =>
    route.fulfill({ json: { data: documents } })
  );
  await page.route('**/api/documents/categories', (route) =>
    route.fulfill({ json: { data: [] } })
  );
  await page.route('**/api/documents/employee/1005/summary', (route) =>
    route.fulfill({
      json: {
        summary: {
          total: documents.length,
          verified: 0,
          pending: documents.filter((doc) => doc.status === 'pending').length,
          rejected: documents.filter((doc) => doc.status === 'rejected').length,
          missing: 0,
          complete: false,
        },
        required: [],
      },
    })
  );
  await page.route('**/api/onboarding/records/88/documents', async (route) => {
    expect(route.request().method()).toBe('POST');
    uploadForm = route.request().postDataBuffer().toString();
    documents = [
      {
        ...rejectedDocument,
        uid: 'onb-702',
        id: 702,
        status: 'pending',
        rejection_reason: null,
        uploaded_at: '2026-12-03',
      },
      rejectedDocument,
    ];
    await route.fulfill({ status: 201, json: { id: 702, message: 'Document uploaded successfully.' } });
  });

  await signIn(page, 'employee');
  await page.goto('/documents/my');
  await expect(page.getByText('Please re-upload a corrected document.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Re-upload Document' })).toBeVisible();
  await page.locator('input[aria-label="Corrected file for Bank Account Details & Cancelled Cheque"]').setInputFiles({
    name: 'bank-proof-corrected.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.7 corrected'),
  });

  await expect(page.getByText('Corrected document uploaded and sent for verification.')).toBeVisible();
  expect(uploadForm).toContain('bank_proof');
  expect(uploadForm).not.toContain('undefined');
  expect(uploadForm).toContain('task_id');
  expect(uploadForm).toContain('7001');
  const newUploadRow = page.getByRole('button', { name: 'Bank Account Details & Cancelled Cheque' }).first().locator('xpath=../../..');
  await expect(newUploadRow.getByText('Pending', { exact: true })).toBeVisible();
  await expect(page.getByText('Please re-upload a corrected document.')).toBeVisible();
});

=======
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
for (const role of Object.keys(roleNames)) {
  test(`${roleNames[role]} route access follows the frontend permission matrix`, async ({ page }) => {
    test.setTimeout(120_000);
    await mockApi(page, role);
    await signIn(page, role);

    for (const route of routes) {
      await page.goto(route.path);
      if (isAllowed(role, route.permission)) {
        await expect.poll(() => new URL(page.url()).pathname).toBe(route.path);
        await expect(page.locator('header h1')).toBeVisible();
      } else {
        await expect.poll(() => new URL(page.url()).pathname).toBe('/');
      }
    }

    const navLabels = await page.locator('aside').innerText();
    if (role === 'employee') {
      expect(navLabels).not.toContain('Performance reports');
      expect(navLabels).not.toContain('Expense reports');
    }
  });
}

test('employee performance dashboard shows only personal metrics', async ({ page }) => {
  await mockApi(page, 'employee');
  await signIn(page, 'employee');
  await page.goto('/performance');

  const main = page.getByRole('main');
  await expect(main.getByText('My assigned goals')).toBeVisible();
  await expect(main.getByText('My active review cycles')).toBeVisible();
  await expect(main.getByText('My completed review cycles')).toBeVisible();
  await expect(main.getByText('My monthly goal completion')).toBeVisible();
  await expect(main.getByText('My goal status distribution')).toBeVisible();
  await expect(main.getByText('My recent activity')).toBeVisible();
  await expect(main.getByText('My personal goal')).toBeVisible();

  await expect(main.getByText('Total employees')).toHaveCount(0);
  await expect(main.getByText('Active employees')).toHaveCount(0);
  await expect(main.getByText('Department-wise goal progress')).toHaveCount(0);
  await expect(main.getByText('Organisation goal')).toHaveCount(0);
});

<<<<<<< HEAD
=======
test('employee dashboard shows a no-record attendance state instead of 100 percent', async ({ page }) => {
  await mockApi(page, 'employee');
  await signIn(page, 'employee');

  const main = page.getByRole('main');
  await expect(main.getByText('Attendance rate', { exact: true })).toBeVisible();
  await expect(main.getByText('— %', { exact: true })).toBeVisible();
  await expect(main.getByText('No attendance records yet', { exact: true })).toBeVisible();
  await expect(main.getByText('100%', { exact: true })).toHaveCount(0);
});

test('leave usage reminder shows the dynamically calculated resulting year total', async ({ page }) => {
  const year = new Date().getFullYear();
  let submittedLeave;
  await mockApi(page, 'employee', {
    leaveBalance: { annualRemaining: 17, annualUsed: 7, annualTotal: 24, sickUsed: 0, cumulativeDays: 7, cumulativeYear: year },
    onLeaveCreate: (leave) => { submittedLeave = leave; },
  });
  await signIn(page, 'employee');
  await page.goto('/leaves');
  await page.getByRole('button', { name: 'Request leave' }).click();

  const date = new Date();
  date.setDate(date.getDate() + 1);
  while (date.getDay() === 0 || date.getDay() === 6) date.setDate(date.getDate() + 1);
  const leaveDate = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  await page.getByLabel('From').fill(leaveDate);
  await page.getByLabel('To').fill(leaveDate);
  await page.getByLabel('Reason').fill('Personal matter');
  await page.getByRole('button', { name: 'Submit request' }).click();

  await expect(page.getByText(new RegExp(`currently total 7 days in ${year}\\. This request will bring your total to 8 days\\.`))).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect.poll(() => submittedLeave).toMatchObject({ startDate: leaveDate, endDate: leaveDate });
});

>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
test('employee attendance calendar navigates months and stays responsive', async ({ page }) => {
  await mockApi(page, 'employee');
  await signIn(page, 'employee');
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/attendance');

  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'Attendance calendar' })).toBeVisible();
  await expect(main.getByRole('columnheader')).toHaveCount(7);
  for (const label of ['Present', 'Absent', 'Saturday', 'Sunday', 'Future working day']) {
    await expect(main.getByText(label, { exact: true })).toBeVisible();
  }

  const calendar = main.getByRole('grid');
  const now = new Date();
  await expect(calendar.getByRole('gridcell')).toHaveCount(new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate());
  const legendColors = {
<<<<<<< HEAD
    Present: 'rgb(22, 163, 74)',
    Absent: 'rgb(220, 38, 38)',
=======
    Present: 'rgb(34, 197, 94)',
    Absent: 'rgb(239, 68, 68)',
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
    Saturday: 'rgb(59, 130, 246)',
    Sunday: 'rgb(139, 92, 246)',
    'Future working day': 'rgb(229, 231, 235)',
  };
  for (const [label, color] of Object.entries(legendColors)) {
    await expect(main.getByText(label, { exact: true }).locator('span[aria-hidden="true"]')).toHaveCSS('background-color', color);
  }
  const previousMonth = await calendar.getAttribute('aria-label');
  await main.getByRole('button', { name: 'Next month' }).click();
  await expect(calendar).not.toHaveAttribute('aria-label', previousMonth);
  const dimensions = await page.locator('html').evaluate((element) => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
  }));
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth + 1);
});

for (const role of ['super_admin', 'ceo', 'administration', 'hr']) {
  test(`${roleNames[role]} performance dashboard keeps organisation-wide metrics`, async ({ page }) => {
    await mockApi(page, role);
    await signIn(page, role);
    await page.goto('/performance');

    const main = page.getByRole('main');
    await expect(main.getByText(/A live view of organisation/i)).toBeVisible();
    await expect(main.getByText('Goals assigned')).toBeVisible();
    await expect(main.getByText('Department-wise goal progress')).toBeVisible();
    await expect(main.getByText('Monthly goal completion')).toBeVisible();
    await expect(main.getByText('Goal status distribution')).toBeVisible();
    await expect(main.getByText('Recent activity')).toBeVisible();
    await expect(main.getByText('Total employees')).toBeVisible();
    await expect(main.getByText('Active review cycles')).toBeVisible();
    await expect(main.getByText('Completed review cycles')).toBeVisible();
  });
}

test('primary pages stay within common responsive viewports', async ({ page }) => {
  test.setTimeout(180_000);
  await mockApi(page, 'hr');
  await signIn(page, 'hr');
  const sizes = [
    { width: 1920, height: 1080 },
    { width: 1366, height: 768 },
    { width: 768, height: 1024 },
    { width: 390, height: 844 },
  ];

  for (const size of sizes) {
    await page.setViewportSize(size);
    for (const path of ['/', '/employees', '/attendance', '/leaves', '/payroll', '/recruitment', '/expenses', '/performance', '/announcements', '/announcements/my', '/helpdesk', '/helpdesk/requests', '/helpdesk/reports']) {
      await page.goto(path);
      await expect(page).not.toHaveURL(/\/login$/);
      const dimensions = await page.locator('html').evaluate((element) => ({
        clientWidth: element.clientWidth,
        scrollWidth: element.scrollWidth,
      }));
      const overflowingElements = await page.locator('body').evaluate((body) => {
        const width = document.documentElement.clientWidth;
        return [...body.querySelectorAll('*')]
          .map((element) => ({ tag: element.tagName, className: String(element.className || '').slice(0, 100), right: Math.round(element.getBoundingClientRect().right) }))
          .filter((element) => element.right > width + 1)
          .slice(0, 5);
      });
      expect(
        dimensions.scrollWidth,
        `Horizontal overflow at ${size.width}x${size.height} on ${path}: ${JSON.stringify({ dimensions, overflowingElements })}`
      ).toBeLessThanOrEqual(dimensions.clientWidth + 1);
    }
  }
});

<<<<<<< HEAD
test('expense status tabs sit above responsive filter controls', async ({ page }) => {
  await mockApi(page, 'super_admin');
  await signIn(page, 'super_admin');
  await page.setViewportSize({ width: 1024, height: 768 });

  await page.goto('/expenses/my');
  const search = page.getByPlaceholder('Search claims…');
  const category = page.locator('#my-expenses-category');
  const [searchBox, categoryBox] = await Promise.all([search.boundingBox(), category.boundingBox()]);
  expect(Math.abs(searchBox.y - categoryBox.y)).toBeLessThanOrEqual(2);
  expect(categoryBox.x).toBeGreaterThan(searchBox.x);

  await page.setViewportSize({ width: 390, height: 844 });

  const expectControlsBelowTabs = async (tabName, controlSelector) => {
    const tabs = page.getByRole('button', { name: new RegExp(tabName) }).locator('..');
    const controls = page.locator(controlSelector).first();
    const tabsBox = await tabs.boundingBox();
    const controlsBox = await controls.boundingBox();

    expect(tabsBox).not.toBeNull();
    expect(controlsBox).not.toBeNull();
    expect(controlsBox.y).toBeGreaterThanOrEqual(tabsBox.y + tabsBox.height);

    const tabsDimensions = await tabs.evaluate((element) => ({
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
    }));
    expect(tabsDimensions.scrollWidth).toBeLessThanOrEqual(tabsDimensions.clientWidth + 1);

    const dimensions = await page.locator('html').evaluate((element) => ({
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth + 1);
  };

  await page.goto('/expenses/my');
  await expectControlsBelowTabs('All claims', '#my-expenses-category');
  const mobileSearchBox = await search.boundingBox();
  const mobileCategoryBox = await category.boundingBox();
  expect(mobileCategoryBox.y).toBeGreaterThanOrEqual(mobileSearchBox.y + mobileSearchBox.height);

  await page.goto('/expenses/approvals');
  await expectControlsBelowTabs('All pending', '#expense-approvals-search');

  await page.goto('/expenses/reimbursements');
  await page.getByRole('button', { name: 'Payment history' }).click();
  await expectControlsBelowTabs('Awaiting payment', '#reimbursements-search');
});

test('My Expenses keeps the all-claims count independent of the selected status', async ({ page }) => {
  await mockApi(page, 'super_admin');
  await page.route('**/api/expenses/my**', async (route) => {
    const status = new URL(route.request().url()).searchParams.get('status');
    return route.fulfill({
      json: {
        data: [],
        page: 1,
        pages: 1,
        total: status ? 1 : 2,
        stats: { total: 2, pending: 1, approved: 0, rejected: 0, approvedAmount: 0, reimbursedAmount: 0 },
      },
    });
  });
  await signIn(page, 'super_admin');
  await page.goto('/expenses/my');

  await expect(page.getByRole('button', { name: 'All claims 2' })).toBeVisible();
  await page.getByRole('button', { name: /Submitted/ }).click();
  await expect(page.getByRole('button', { name: 'All claims 2' })).toBeVisible();
});

test('expense amount does not change when scrolling over its input', async ({ page }) => {
  await mockApi(page, 'super_admin');
  await signIn(page, 'super_admin');
  await page.goto('/expenses/my');
  await page.getByRole('button', { name: 'Submit expense' }).first().click();

  const amount = page.getByLabel('Amount');
  await amount.fill('100');
  const box = await amount.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, -500);

  await expect(amount).toHaveValue('100');
});

test('HR can add an assignee while editing a goal without replacing the current assignee', async ({ page }) => {
  const goal = {
    id: 41,
    goal_code: 'PG-000041',
    title: 'Improve onboarding completion',
    description: 'Improve the onboarding completion rate.',
    employee_id: 1005,
    employee_name: 'Alex Employee',
    employee_code: 'EMP-1005',
    department_id: 1,
    department_name: 'People',
    start_date: '2026-01-01',
    target_date: '2027-01-01',
    priority: 'medium',
    status: 'in_progress',
    progress_percentage: 25,
    assigned_by_name: 'HR Test',
  };
  let updatePayload;

  await mockApi(page, 'hr');
  await page.route('**/api/employees/options**', async (route) => route.fulfill({
    json: {
      data: [
        { id: 1005, first_name: 'Alex', last_name: 'Employee', employee_code: 'EMP-1005', department_name: 'People' },
        { id: 1006, first_name: 'Jordan', last_name: 'Employee', employee_code: 'EMP-1006', department_name: 'People' },
      ],
    },
  }));
  await page.route('**/api/performance/goals**', async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === '/api/performance/goals' && route.request().method() === 'GET') {
      return route.fulfill({ json: { data: [goal], stats: {}, total: 1, pages: 1 } });
    }
    if (url.pathname === '/api/performance/goals/41' && route.request().method() === 'PUT') {
      updatePayload = route.request().postDataJSON();
      return route.fulfill({
        json: {
          goal,
          addedEmployees: [{ id: 1006, name: 'Jordan Employee' }],
        },
      });
    }
    return route.fallback();
  });
  await signIn(page, 'hr');
  await page.goto('/performance/goals');

  await page.getByTitle('Edit goal').click();
  await expect(page.getByText('Add additional employees')).toBeVisible();
  await page.getByRole('button', { name: /Jordan Employee/ }).click();
  await page.getByRole('button', { name: 'Save changes' }).click();

  await expect.poll(() => updatePayload?.addEmployeeIds).toEqual([1006]);
  expect(updatePayload.employeeId).toBeUndefined();
  await expect(page.getByText('Goal updated and assigned to Jordan Employee.')).toBeVisible();
});

test('goal management filters align in responsive rows', async ({ page }) => {
  await mockApi(page, 'hr');
  await signIn(page, 'hr');
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/performance/goals');

  const search = page.getByPlaceholder('Search goals or employees…');
  const selects = page.locator('select');
  const employeeFilter = page.getByRole('button', { name: 'All employees' });
  await expect(search).toBeVisible();
  await expect(employeeFilter).toBeVisible();

  const firstRow = await Promise.all([
    search.boundingBox(),
    selects.nth(0).boundingBox(),
    selects.nth(1).boundingBox(),
    selects.nth(2).boundingBox(),
    employeeFilter.boundingBox(),
  ]);
  expect(new Set(firstRow.map((box) => Math.round(box.y))).size).toBe(1);
  expect(firstRow[0].width).toBeGreaterThan(firstRow[1].width);

  const secondRow = await Promise.all([
    selects.nth(3).boundingBox(),
    page.getByLabel('Target date from').boundingBox(),
    page.getByLabel('Target date to').boundingBox(),
  ]);
  expect(Math.round(secondRow[0].y)).toBe(Math.round(secondRow[1].y));
  expect(Math.round(secondRow[1].y)).toBe(Math.round(secondRow[2].y));
  await expect(page.locator('p').filter({ hasText: 'Target date' })).toHaveCount(0);

  await page.setViewportSize({ width: 390, height: 844 });
  const dimensions = await page.locator('html').evaluate((element) => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
  }));
  expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth + 1);
});

=======
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
test('all registered authenticated pages render for a Super Admin using API fixtures', async ({ page }) => {
  test.setTimeout(180_000);
  await mockApi(page, 'super_admin');
  await signIn(page, 'super_admin');

  const paths = [
    '/',
    '/employees',
    '/departments',
    '/attendance',
    '/leaves',
    '/payroll',
    '/reports',
    '/access',
    '/audit',
    '/settings',
    '/recruitment',
    '/recruitment/jobs',
    '/recruitment/jobs/1',
    '/recruitment/candidates',
    '/recruitment/candidates/1',
    '/recruitment/pipeline',
    '/recruitment/applications',
    '/recruitment/interviews',
    '/recruitment/offers',
    '/recruitment/offers/1',
    '/recruitment/reports',
    '/onboarding',
    '/onboarding/records/1',
    '/onboarding/templates',
    '/offboarding/resignations',
    '/offboarding/notice-periods',
    '/offboarding/exit-documents',
    '/expenses',
    '/expenses/my',
    '/expenses/claims',
    '/expenses/approvals',
    '/expenses/reimbursements',
    '/expenses/categories',
    '/expenses/reports',
    '/expenses/settings',
    '/performance',
    '/performance/goals',
    '/performance/progress',
    '/performance/review-cycles',
    '/performance/review-history',
    '/performance/reports',
    '/announcements',
    '/announcements/all',
    '/announcements/my',
    '/announcements/reports',
    '/helpdesk',
    '/helpdesk/my',
    '/helpdesk/requests',
    '/helpdesk/categories',
    '/helpdesk/reports',
    '/notifications',
  ];
  const pageErrors = [];
  const consoleErrors = [];
  const failedApiResponses = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('response', (response) => {
    if (response.url().includes('/api/') && response.status() >= 400) {
      failedApiResponses.push(`${response.status()} ${response.url()}`);
    }
  });

  for (const path of paths) {
    await page.goto(path);
    await expect(page.locator('header h1'), `${path} should render its page heading`).toBeVisible();
  }

  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
  expect(failedApiResponses).toEqual([]);
});

test('candidate portal explains that a token is required', async ({ page }) => {
  await page.goto('/portal/candidate');
  await expect(page.getByText('No candidate authorization token provided in the URL.')).toBeVisible();
});

for (const role of Object.keys(roleNames)) {
  test(`${roleNames[role]} sees leave dashboard wording appropriate to their permission`, async ({ page }) => {
    await mockApi(page, role);
    await signIn(page, role);
    if (role === 'employee') {
      await expect(page.getByRole('button', { name: /Review leaves|View leave requests/ })).toHaveCount(0);
      return;
    }
    const label = DEFAULT_ROLE_PERMISSIONS[role].includes('leaves.manage')
      ? 'Review leaves'
      : 'View leave requests';
    await expect(page.getByRole('button', { name: new RegExp(label) })).toBeVisible();
    if (!DEFAULT_ROLE_PERMISSIONS[role].includes('leaves.manage')) {
      await expect(page.getByRole('button', { name: /Approve|Reject/ })).toHaveCount(0);
    }
  });
}

test('notification inbox filters unread items and marks notifications read', async ({ page }) => {
  const updated = [];
  await mockApi(page, 'hr');
  page.on('request', (request) => {
    if (request.method() === 'PATCH' && request.url().includes('/api/notifications/')) {
      updated.push(new URL(request.url()).pathname);
    }
  });
  await signIn(page, 'hr');
  await page.goto('/notifications');
  await expect(page.locator('main').getByRole('heading', { name: 'Notifications' })).toBeVisible();
  await expect(page.getByText('Leave request update')).toBeVisible();
  await page.getByRole('tab', { name: 'Unread' }).click();
  await expect(page.getByText('Welcome update')).toHaveCount(0);
  await page.getByRole('button', { name: 'Mark read' }).click();
  await expect.poll(() => updated).toContain('/api/notifications/501/read');
  await page.getByRole('tab', { name: 'All' }).click();
  await page.getByRole('button', { name: 'Mark all as read' }).click();
  await expect.poll(() => updated).toContain('/api/notifications/read-all');
});
