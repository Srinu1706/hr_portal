import { Router } from 'express';
import pool from '../db.js';
import { asyncHandler, ApiError, isoDate, monthKey, pad } from '../utils.js';
import { authenticate, requireAnyPermission, requirePermission } from '../middleware/auth.js';
import { audit } from '../audit.js';

const router = Router();
router.use(authenticate);

const SELECT = `
  SELECT p.*, e.first_name, e.last_name, e.employee_code, e.designation, e.avatar_color,
         e.salary AS annual_salary, e.join_date, e.status AS employment_status,
         d.name AS department_name, d.color AS department_color
  FROM hrm_payroll p
  JOIN hrm_employees e ON e.id = p.employee_id
  LEFT JOIN hrm_departments d ON d.id = e.department_id
`;

const normalizePayrollRow = (row) => {
  if (!row) return row;
  const basic = nonNegative(row.basic);
  const allowances = nonNegative(row.allowances);
  const bonus = nonNegative(row.bonus);
  const incentives = nonNegative(row.incentives);
  const overtime = nonNegative(row.overtime);
  const existingGross = nonNegative(row.gross_salary);
  const gross = existingGross > 0
    ? existingGross
    : money(basic + allowances + bonus + incentives + overtime);
  const deductions = nonNegative(row.deductions);
  const existingNet = nonNegative(row.net_pay);
  const net = existingNet > 0 ? existingNet : money(gross - deductions);
  return {
    ...row,
    gross_salary: gross,
    net_pay: net,
  };
};

const money = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const nonNegative = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, money(number)) : 0;
};
<<<<<<< HEAD
const absencePenalty = () => 0;
=======
const absencePenalty = ({
  monthlyNetSalary = 0,
  lopDays = 0,
  calendarDays = 30,
  lopPercent = 0,
} = {}) => {
  const monthlyNet = nonNegative(monthlyNetSalary);
  const days = Number(calendarDays);
  const divisor = Number.isFinite(days) && days > 0 ? days : 30;
  const lop = nonNegative(lopDays);
  const dailySalary = monthlyNet / divisor;
  const fullDayDeduction = money(dailySalary * lop);
  const percentagePenalty = money(fullDayDeduction * (nonNegative(lopPercent) / 100));
  return {
    fullDayDeduction,
    percentagePenalty,
    total: money(fullDayDeduction + percentagePenalty),
  };
};
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5

export const calculatePayroll = ({
  annualSalary = 0,
  prorationFactor = 1,
  lopDays = 0,
<<<<<<< HEAD
  components = {},
  pfEnabled = false,
=======
  calendarDays = 30,
  lopPercent = 0,
  components = {},
  pfEnabled = false,
  pfRate = 12,
  pfBasis = 'monthly-capped',
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
  esiEnabled = false,
  professionalTax = 0,
  tds = 0,
  loanDeduction = 0,
  otherDeduction = 0,
} = {}) => {
  const fullBasic = nonNegative(annualSalary) / 12;
  const numericProrationFactor = Number(prorationFactor);
  const normalizedProrationFactor = Number.isFinite(numericProrationFactor) && numericProrationFactor >= 0
    ? numericProrationFactor
    : 0;
  const basic = money(fullBasic * normalizedProrationFactor);
  const hra = money(nonNegative(components.hra) * normalizedProrationFactor);
  const specialAllowance = money(nonNegative(components.specialAllowance) * normalizedProrationFactor);
  const otherAllowance = money(nonNegative(components.otherAllowance) * normalizedProrationFactor);
  const bonus = money(nonNegative(components.bonus));
  const incentives = money(nonNegative(components.incentives));
  const overtime = money(nonNegative(components.overtime));
  const gross = money(basic + hra + specialAllowance + otherAllowance + bonus + incentives + overtime);

<<<<<<< HEAD
  const pf = pfEnabled ? money(Math.min(basic, 15000) * 0.12) : 0;
  const esi = esiEnabled && gross <= 21000 ? money(gross * 0.0075) : 0;
  const lop = absencePenalty(annualSalary, lopDays);
=======
  const pfAnnual = pfEnabled
    ? money(nonNegative(annualSalary) * (nonNegative(pfRate) / 100))
    : 0;
  const pf = pfEnabled
    ? (pfBasis === 'monthly-capped'
      ? money(Math.min(basic, 15000) * (nonNegative(pfRate) / 100))
      : money(pfAnnual / 12))
    : 0;
  const esi = esiEnabled && gross <= 21000 ? money(gross * 0.0075) : 0;
  const lopCalculation = absencePenalty({
    monthlyNetSalary: money(gross - pf - nonNegative(professionalTax)),
    lopDays,
    calendarDays,
    lopPercent,
  });
  const lop = lopCalculation.total;
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
  const deductions = money(
    pf + esi + nonNegative(professionalTax) + nonNegative(tds) + lop +
    nonNegative(loanDeduction) + nonNegative(otherDeduction)
  );
  const net = money(gross - deductions);
  if (net < 0) throw new ApiError(400, 'Net salary cannot be negative.');
  return {
    basic,
    hra,
    specialAllowance,
    otherAllowance,
    bonus,
    incentives,
    overtime,
    gross,
    allowances: money(hra + specialAllowance + otherAllowance),
    pf,
    esi,
    professionalTax: money(professionalTax),
    tds: money(tds),
    lop,
    loanDeduction: money(loanDeduction),
    otherDeduction: money(otherDeduction),
    deductions,
    net,
  };
};

export const monthRange = (month) => {
  if (!/^\d{4}-\d{2}$/.test(month || '')) throw new ApiError(400, 'Choose a valid payroll month.');
  const [y, m] = month.split('-').map(Number);
  if (m < 1 || m > 12) throw new ApiError(400, 'Choose a valid payroll month.');
  return { first: `${y}-${pad(m)}-01`, last: isoDate(new Date(y, m, 0)) };
};

const isWorkingDay = (date) => {
  const day = date.getDay();
  return day !== 0 && day !== 6;
};

const datesInRange = (first, last) => {
  const dates = [];
  for (let d = new Date(`${first}T00:00:00`); isoDate(d) <= last; d.setDate(d.getDate() + 1)) {
    dates.push(isoDate(d));
  }
  return dates;
};

const normalizeDate = (value) => value ? isoDate(new Date(`${String(value).slice(0, 10)}T00:00:00`)) : null;

async function safeQuery(sql, params = [], db = pool) {
  try {
    return await db.query(sql, params);
  } catch (err) {
    if (['ER_NO_SUCH_TABLE', 'ER_BAD_FIELD_ERROR'].includes(err.code)) return [[], []];
    throw err;
  }
}

async function organizationToday(db = pool) {
  const [[row]] = await db.query("SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS today");
  if (!row?.today) throw new Error('Could not determine today in the organization time zone.');
  return String(row.today).slice(0, 10);
}

async function loadEligibleEmployees(first, last, db = pool) {
  const [employees] = await db.query(
    `SELECT e.*, d.name AS department_name
     FROM hrm_employees e LEFT JOIN hrm_departments d ON d.id = e.department_id
     WHERE e.status <> 'inactive' AND (e.join_date IS NULL OR e.join_date <= ?)`,
    [last]
  );
  const [resignedEmployees] = await safeQuery(
    `SELECT e.*, d.name AS department_name
     FROM hrm_employees e
     LEFT JOIN hrm_departments d ON d.id = e.department_id
     JOIN employee_resignations er ON er.employee_id = e.id
     WHERE er.status = 'approved'
       AND er.approved_last_working_day BETWEEN ? AND ?`,
    [first, last],
    db
  );
  const employeeMap = new Map(employees.map((employee) => [employee.id, employee]));
  for (const employee of resignedEmployees) employeeMap.set(employee.id, employee);
  return [...employeeMap.values()];
}

async function approvedResignationEndDates(employeeIds, db = pool) {
  if (!employeeIds.length) return new Map();
  const [rows] = await safeQuery(
    `SELECT employee_id, MAX(approved_last_working_day) AS approved_last_working_day
     FROM employee_resignations
     WHERE status = 'approved' AND employee_id IN (${employeeIds.map(() => '?').join(',')})
     GROUP BY employee_id`,
    employeeIds,
    db
  );
  return new Map(rows.map((row) => [Number(row.employee_id), normalizeDate(row.approved_last_working_day)]));
}

async function payrollGenerationReadiness(month, db = pool) {
  const { first, last } = monthRange(month);
  const today = await organizationToday(db);
  const monthCompleted = last < today;
  const cutoffDate = monthCompleted ? last : (today < last ? today : last);

  const [existingPayroll] = await db.query(
    'SELECT COUNT(*) AS count FROM hrm_payroll WHERE month = ?',
    [month]
  );
  const payrollAlreadyGenerated = Number(existingPayroll[0]?.count || 0) > 0;

  const [pendingLeaves] = await db.query(
    `SELECT COUNT(*) AS count
     FROM hrm_leaves
     WHERE status = 'pending'
       AND start_date <= ? AND end_date >= ?`,
    [last, first]
  );
  const pendingLeaveRequests = Number(pendingLeaves[0]?.count || 0);

  const employees = await loadEligibleEmployees(first, last, db);
  const unverifiedEmployees = employees
    .filter((employee) => nonNegative(employee.salary) <= 0)
    .map((employee) => `${employee.first_name} ${employee.last_name}`);

  const holidays = await holidayDates(first, last, db);
  const endDates = await approvedResignationEndDates(employees.map((employee) => employee.id), db);
  let unresolvedAttendanceDays = 0;
  const unresolvedEmployees = [];
  for (const employee of employees) {
    const { attendanceRows, leaveRows } = await employeeAttendance(
      db,
      employee.id,
      first,
      last
    );
    const summary = assessAttendanceForPeriod({
      employee,
      first,
      last,
      cutoff: cutoffDate,
      approvedLastWorkingDay: endDates.get(Number(employee.id)),
      attendanceRows,
      leaveRows,
      holidays,
    });
    if (summary.unresolvedDates.length) {
      unresolvedAttendanceDays += summary.unresolvedDates.length;
      unresolvedEmployees.push(`${employee.first_name} ${employee.last_name}`);
    }
  }

  const attendanceFinalized = unresolvedAttendanceDays === 0;
  const salaryStructuresVerified = unverifiedEmployees.length === 0;
  const blockedReasons = [];
  if (month > today.slice(0, 7)) blockedReasons.push('Payroll can only be generated for the current or a previous month.');

  return {
    month,
    monthCompleted,
    cutoffDate,
    payrollAlreadyGenerated,
    pendingLeaveRequests,
    attendanceFinalized,
    unresolvedAttendanceDays,
    unresolvedEmployees,
    salaryStructuresVerified,
    unverifiedEmployees,
    canGenerate: month <= today.slice(0, 7),
    blockedReasons,
  };
}

export function assessAttendanceForPeriod({
  employee,
  first,
  last,
  cutoff = last,
  approvedLastWorkingDay = null,
  attendanceRows = [],
  leaveRows = [],
  holidays = new Set(),
}) {
<<<<<<< HEAD
  const fullWorkingDays = datesInRange(first, last).filter((date) =>
=======
  const fullCalendarDays = datesInRange(first, last);
  const fullWorkingDays = fullCalendarDays.filter((date) =>
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
    isWorkingDay(new Date(`${date}T00:00:00`))
  );
  const joinDate = normalizeDate(employee.join_date);
  const start = joinDate && joinDate > first ? joinDate : first;
  const employmentEnd = approvedLastWorkingDay && approvedLastWorkingDay < last
    ? approvedLastWorkingDay
    : last;
  const throughDate = cutoff < employmentEnd ? cutoff : employmentEnd;
  const end = throughDate < last ? throughDate : last;
<<<<<<< HEAD
  const scheduledDays = start <= end
    ? datesInRange(start, end).filter((date) =>
      isWorkingDay(new Date(`${date}T00:00:00`)) && !holidays.has(date)
    )
    : [];
  const publicHolidayDays = start <= end
    ? datesInRange(start, end).filter((date) =>
      isWorkingDay(new Date(`${date}T00:00:00`)) && holidays.has(date)
    ).length
=======
  const scheduledDays = start <= end ? datesInRange(start, end) : [];
  const publicHolidayDays = start <= end
    ? scheduledDays.filter((date) => holidays.has(date)).length
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
    : 0;
  const attendanceByDate = new Map(
    attendanceRows.map((row) => [normalizeDate(row.date), row.status])
  );
  const paidLeaveCandidates = new Set();
  const unpaidLeaveDates = new Set();

  for (const leave of leaveRows) {
    const leaveStart = normalizeDate(leave.start_date);
    const leaveEnd = normalizeDate(leave.end_date);
    if (!leaveStart || !leaveEnd || leave.status !== 'approved') continue;
    for (const date of scheduledDays) {
      if (date < leaveStart || date > leaveEnd) continue;
      (leave.type === 'unpaid' ? unpaidLeaveDates : paidLeaveCandidates).add(date);
    }
  }

  const paidLeaveDates = new Set(
    [...paidLeaveCandidates]
      .filter((date) => !unpaidLeaveDates.has(date))
      .sort()
  );

<<<<<<< HEAD
  let payableDays = publicHolidayDays;
=======
  let payableDays = 0;
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
  let presentDays = 0;
  let absentDays = 0;
  let lopDays = 0;
  let paidLeaveDays = 0;
  let lopLeaveDays = 0;
  const unresolvedDates = [];

  for (const date of scheduledDays) {
<<<<<<< HEAD
    if (paidLeaveDates.has(date)) {
=======
    const weekday = new Date(`${date}T00:00:00`).getDay();
    const isWeeklyOff = weekday === 0 || weekday === 6;
    if (isWeeklyOff) {
      payableDays += 1;
    } else if (holidays.has(date)) {
      payableDays += 1;
    } else if (paidLeaveDates.has(date)) {
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
      payableDays += 1;
      paidLeaveDays += 1;
    } else if (unpaidLeaveDates.has(date)) {
      lopDays += 1;
      lopLeaveDays += 1;
    } else {
      const status = attendanceByDate.get(date);
      if (status === 'present' || status === 'late' || status === 'remote') {
        payableDays += 1;
        presentDays += 1;
      } else if (status === 'half-day') {
        payableDays += 0.5;
        presentDays += 0.5;
        lopDays += 0.5;
      } else if (status === 'absent') {
        absentDays += 1;
        lopDays += 1;
      } else {
        unresolvedDates.push(date);
      }
    }
  }

  return {
    totalWorkingDays: fullWorkingDays.length,
<<<<<<< HEAD
=======
    totalCalendarDays: fullCalendarDays.length,
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
    scheduledEmploymentDays: scheduledDays.length,
    publicHolidayDays,
    payableDays,
    presentDays,
    absentDays,
    lopDays,
    paidLeaveDays,
    lopLeaveDays,
    unresolvedDates,
<<<<<<< HEAD
    earningsRatio: fullWorkingDays.length ? payableDays / fullWorkingDays.length : 0,
=======
    earningsRatio: fullCalendarDays.length ? payableDays / fullCalendarDays.length : 0,
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
  };
}

async function holidayDates(first, last, db = pool) {
  const [rows] = await db.query(
    'SELECT holiday_date FROM hrm_public_holidays WHERE holiday_date BETWEEN ? AND ?',
    [first, last],
  );
  return new Set(rows.map((row) => normalizeDate(row.holiday_date)));
}

<<<<<<< HEAD
=======
const PAYROLL_SETTING_DEFAULTS = {
  pf_rate: 12,
  pf_basis: 'annual',
  professional_tax: 200,
  lop_percent: 0,
};

async function payrollSettings(db = pool) {
  try {
    const [rows] = await db.query(
      'SELECT setting_key, setting_value FROM payroll_settings'
    );
    const configured = Object.fromEntries(
      rows.map((row) => [row.setting_key, row.setting_value])
    );
    return { ...PAYROLL_SETTING_DEFAULTS, ...configured };
  } catch (err) {
    if (['ER_NO_SUCH_TABLE', 'ER_BAD_FIELD_ERROR'].includes(err.code)) {
      return { ...PAYROLL_SETTING_DEFAULTS };
    }
    throw err;
  }
}

>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
async function employeeAttendance(db, employeeId, first, last) {
  const [attendanceRows] = await db.query(
    `SELECT date, status FROM hrm_attendance
     WHERE employee_id = ? AND date BETWEEN ? AND ?`,
    [employeeId, first, last]
  );
  const [leaveRows] = await db.query(
    `SELECT type, start_date, end_date, status
     FROM hrm_leaves
     WHERE employee_id = ? AND status = 'approved'
       AND start_date <= ? AND end_date >= ?`,
    [employeeId, last, first]
  );
  const [pendingLeaveRows] = await db.query(
    `SELECT id, type, start_date, end_date
     FROM hrm_leaves
     WHERE employee_id = ? AND status = 'pending'
       AND start_date <= ? AND end_date >= ?`,
    [employeeId, last, first]
  );
  return { attendanceRows, leaveRows, pendingLeaveRows };
}

router.get(
  '/eligible',
  requirePermission('payroll.manage'),
  asyncHandler(async (req, res) => {
    const month = req.query.month || monthKey();
    const { first, last } = monthRange(month);
    const today = await organizationToday();
    const readiness = await payrollGenerationReadiness(month);
    const cutoffDate = today < last ? today : last;
    const employees = await loadEligibleEmployees(first, last);
    res.json({
      month,
      cutoffDate,
      cutoffReached: cutoffDate >= first,
      ...readiness,
      employees,
      count: employees.length,
    });
  })
);

router.get(
<<<<<<< HEAD
=======
  '/settings',
  requirePermission('payroll.manage'),
  asyncHandler(async (req, res) => {
    res.json({ settings: await payrollSettings() });
  })
);

router.patch(
  '/settings',
  requirePermission('payroll.manage'),
  asyncHandler(async (req, res) => {
    const body = req.body || {};
    const updates = {
      pf_rate: body.pf_rate,
      pf_basis: body.pf_basis,
      professional_tax: body.professional_tax,
      lop_percent: body.lop_percent,
    };
    const allowedBasis = new Set(['annual', 'monthly-capped']);
    const pfRate = Number(updates.pf_rate);
    const professionalTax = Number(updates.professional_tax);
    const lopPercent = Number(updates.lop_percent);
    if (!Number.isFinite(pfRate) || pfRate < 0 || pfRate > 100)
      throw new ApiError(400, 'PF rate must be between 0 and 100.');
    if (!allowedBasis.has(String(updates.pf_basis)))
      throw new ApiError(400, 'Choose a valid PF calculation basis.');
    if (!Number.isFinite(professionalTax) || professionalTax < 0)
      throw new ApiError(400, 'Professional tax must be a non-negative amount.');
    if (!Number.isFinite(lopPercent) || lopPercent < 0 || lopPercent > 100)
      throw new ApiError(400, 'LOP percentage must be between 0 and 100.');

    const entries = [
      ['pf_rate', String(pfRate)],
      ['pf_basis', String(updates.pf_basis)],
      ['professional_tax', String(money(professionalTax))],
      ['lop_percent', String(money(lopPercent))],
    ];
    for (const [key, value] of entries) {
      await pool.query(
        `INSERT INTO payroll_settings (setting_key, setting_value)
         VALUES (?, ?) ON DUPLICATE KEY UPDATE setting_value=VALUES(setting_value)`,
        [key, value]
      );
    }
    await audit(req, {
      action: 'payroll.settings.update',
      entity: 'payroll_settings',
      details: { keys: entries.map(([key]) => key) },
    });
    res.json({ message: 'Payroll settings saved.', settings: await payrollSettings() });
  })
);

router.get(
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
  '/holidays',
  requireAnyPermission('payroll.view_all', 'payroll.manage'),
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query(
      'SELECT id, holiday_date, name FROM hrm_public_holidays ORDER BY holiday_date, name'
    );
    res.json({ data: rows });
  })
);

router.post(
  '/holidays',
  requirePermission('payroll.manage'),
  asyncHandler(async (req, res) => {
    const date = String(req.body?.holidayDate || '').trim();
    const name = String(req.body?.name || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || isoDate(new Date(`${date}T00:00:00`)) !== date)
      throw new ApiError(400, 'Choose a valid public holiday date.');
    if (!name) throw new ApiError(400, 'Enter a public holiday name.');
    if (name.length > 120) throw new ApiError(400, 'Public holiday names cannot exceed 120 characters.');

    let result;
    try {
      [result] = await pool.query(
        'INSERT INTO hrm_public_holidays (holiday_date, name) VALUES (?, ?)',
        [date, name]
      );
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY')
        throw new ApiError(409, 'A public holiday is already recorded for that date.');
      throw err;
    }

    await audit(req, {
      action: 'payroll.holiday.create',
      entity: 'public_holiday',
      entityId: result.insertId,
      details: { date, name },
    });
    res.status(201).json({ id: result.insertId, holiday_date: date, name, message: 'Public holiday added.' });
  })
);

router.delete(
  '/holidays/:id',
  requirePermission('payroll.manage'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) throw new ApiError(400, 'Choose a valid public holiday.');
    const [rows] = await pool.query(
      'SELECT id, holiday_date, name FROM hrm_public_holidays WHERE id = ?',
      [id]
    );
    if (!rows[0]) throw new ApiError(404, 'Public holiday not found.');
    await pool.query('DELETE FROM hrm_public_holidays WHERE id = ?', [id]);
    await audit(req, {
      action: 'payroll.holiday.delete',
      entity: 'public_holiday',
      entityId: id,
      details: { date: normalizeDate(rows[0].holiday_date), name: rows[0].name },
    });
    res.json({ message: 'Public holiday removed.' });
  })
);

router.get(
  '/',
  requireAnyPermission('payroll.view_all', 'payroll.self'),
  asyncHandler(async (req, res) => {
    const month = /^\d{4}-\d{2}$/.test(req.query.month || '') ? req.query.month : monthKey();
    const where = ['p.month = ?'];
    const params = [month];
    const canViewAll = req.permissions.includes('payroll.view_all');

    if (!canViewAll) {
      where.push("p.status IN ('approved','paid')");
      where.push('p.employee_id = ?');
      params.push(req.user.employeeId || 0);
    } else if (req.query.employeeId) {
      where.push('p.employee_id = ?');
      params.push(Number(req.query.employeeId));
    }
    if (req.query.departmentId) {
      where.push('e.department_id = ?');
      params.push(Number(req.query.departmentId));
    }
    if (req.query.status) {
      if (!['draft', 'approved', 'paid'].includes(req.query.status))
        throw new ApiError(400, 'Invalid payroll status.');
      where.push('p.status = ?');
      params.push(req.query.status);
    }

    const [rows] = await pool.query(
      `${SELECT} WHERE ${where.join(' AND ')} ORDER BY p.gross_salary DESC, p.net_pay DESC`,
      params
    );
    const totals = rows.map(normalizePayrollRow).reduce((acc, row) => {
      acc.gross += Number(row.gross_salary || row.basic || 0);
      acc.deductions += Number(row.deductions || 0);
      acc.net += Number(row.net_pay || 0);
      acc.count++;
      if (row.status === 'paid') acc.paid++;
      else if (row.status === 'approved') acc.approved++;
      else acc.draft++;
      return acc;
    }, { gross: 0, deductions: 0, net: 0, count: 0, paid: 0, approved: 0, draft: 0, pending: 0 });

    res.json({ data: rows.map(normalizePayrollRow), totals, month });
  })
);

router.get(
  '/:id/payslip',
  asyncHandler(async (req, res) => {
    const [rows] = await pool.query(`${SELECT} WHERE p.id = ?`, [req.params.id]);
    const slip = rows[0];
    if (!slip) throw new ApiError(404, 'Payslip not found.');
    if (!req.permissions.includes('payroll.view_all') && slip.employee_id !== req.user.employeeId)
      throw new ApiError(403, 'You can only view your own payslips.');
    if (!req.permissions.includes('payroll.view_all') && !['approved', 'paid'].includes(slip.status))
      throw new ApiError(403, 'This payslip has not been published.');
    const normalizedSlip = normalizePayrollRow(slip);
    res.json({ payslip: normalizedSlip, employee: normalizedSlip });
  })
);

router.get(
  '/preview',
  requirePermission('payroll.manage'),
  asyncHandler(async (req, res) => {
    const cutoffDate = await organizationToday();
    const month = cutoffDate.slice(0, 7);
    const { first, last } = monthRange(month);
    const [employees, holidays] = await Promise.all([
      loadEligibleEmployees(first, cutoffDate),
      holidayDates(first, last),
    ]);
    const endDates = await approvedResignationEndDates(employees.map((employee) => employee.id));
    const scheduledWorkingDays = datesInRange(first, last).filter((date) =>
      isWorkingDay(new Date(`${date}T00:00:00`))
    ).length;
    const previewEmployees = [];

    for (const employee of employees) {
      const { attendanceRows, leaveRows } = await employeeAttendance(
        pool,
        employee.id,
        first,
        cutoffDate
      );
      const summary = assessAttendanceForPeriod({
        employee,
        first,
        last,
        cutoff: cutoffDate,
        approvedLastWorkingDay: endDates.get(Number(employee.id)),
        attendanceRows,
        leaveRows,
        holidays,
      });
      const estimatedBasic = money(nonNegative(employee.salary) / 12 * summary.earningsRatio);
      previewEmployees.push({
        employee_id: employee.id,
        employee_code: employee.employee_code,
        first_name: employee.first_name,
        last_name: employee.last_name,
        payable_days: summary.payableDays,
        scheduled_working_days: summary.totalWorkingDays,
        public_holiday_days: summary.publicHolidayDays,
        paid_leave_days: summary.paidLeaveDays,
        lop_days: summary.lopDays,
        estimated_basic: estimatedBasic,
        missing_attendance_days: summary.unresolvedDates.length,
        missing_attendance_dates: summary.unresolvedDates,
        attendance_review_required: summary.unresolvedDates.length > 0,
      });
    }

    res.json({
      month,
      cutoffDate,
      scheduledWorkingDays,
      employees: previewEmployees,
    });
  })
);

router.post(
  '/generate',
  requirePermission('payroll.manage'),
  asyncHandler(async (req, res) => {
    const month = req.body?.month;
    const { first, last } = monthRange(month);
    const today = await organizationToday();
    if (month > today.slice(0, 7))
      throw new ApiError(400, 'Payroll can only be generated for the current or a previous month.');
    const requestedIds = Array.isArray(req.body?.employeeIds)
      ? [...new Set(req.body.employeeIds.map(Number).filter((id) => id > 0))]
      : [];

    const employees = await loadEligibleEmployees(first, last);
    const selected = requestedIds.length
      ? employees.filter((employee) => requestedIds.includes(Number(employee.id)))
      : employees;
    if (!selected.length) throw new ApiError(400, 'No eligible employees found for that month.');

<<<<<<< HEAD
    const [holidays, resignationEndDates] = await Promise.all([
      holidayDates(first, last),
      approvedResignationEndDates(selected.map((employee) => employee.id)),
=======
    const [holidays, resignationEndDates, settings] = await Promise.all([
      holidayDates(first, last),
      approvedResignationEndDates(selected.map((employee) => employee.id)),
      payrollSettings(),
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
    ]);

    const conn = await pool.getConnection();
    let created = 0;
    let updated = 0;
    let skippedProtected = 0;
    let skippedUnverified = 0;
    try {
      await conn.beginTransaction();
      for (const employee of selected) {
        const [existing] = await conn.query(
          'SELECT id, status, paid_at FROM hrm_payroll WHERE employee_id = ? AND month = ? FOR UPDATE',
          [employee.id, month]
        );
        if (existing.length && (existing[0].status !== 'draft' || existing[0].paid_at)) {
          skippedProtected++;
          continue;
        }
        if (nonNegative(employee.salary) <= 0) {
          if (existing.length) {
            await conn.query(
              `UPDATE hrm_payroll SET attendance_review_required=1
               WHERE id=? AND status='draft' AND paid_at IS NULL`,
              [existing[0].id]
            );
          }
          skippedUnverified++;
          continue;
        }

        const approvedLastWorkingDay = resignationEndDates.get(Number(employee.id));
        if (approvedLastWorkingDay && approvedLastWorkingDay < first) continue;
        const { attendanceRows, leaveRows, pendingLeaveRows } = await employeeAttendance(
          conn,
          employee.id,
          first,
          last
        );
        const summary = assessAttendanceForPeriod({
          employee,
          first,
          last,
          cutoff: last,
          approvedLastWorkingDay,
          attendanceRows,
          leaveRows,
          holidays,
        });
        const fullMonthlyBasic = nonNegative(employee.salary) / 12;
<<<<<<< HEAD
        const pfEnabled = fullMonthlyBasic > 0 && fullMonthlyBasic <= 15000;
        const esiEnabled = fullMonthlyBasic <= 21000;
        const calculation = calculatePayroll({
          annualSalary: employee.salary,
          prorationFactor: summary.totalWorkingDays
            ? (summary.payableDays + summary.unresolvedDates.length) / summary.totalWorkingDays
            : summary.earningsRatio,
          lopDays: summary.lopDays,
          components: {},
          pfEnabled,
          esiEnabled,
=======
        const pfRate = nonNegative(settings.pf_rate);
        const pfBasis = String(settings.pf_basis || 'annual');
        const professionalTax = nonNegative(settings.professional_tax);
        const lopPercent = nonNegative(settings.lop_percent);
        const pfEnabled = pfRate > 0;
        const esiEnabled = fullMonthlyBasic <= 21000;
        const calendarDays = new Date(
          Number(month.slice(0, 4)),
          Number(month.slice(5, 7)),
          0
        ).getDate();
        const calculation = calculatePayroll({
          annualSalary: employee.salary,
          prorationFactor: 1,
          lopDays: summary.lopDays,
          components: {},
          pfEnabled,
          pfRate,
          pfBasis,
          esiEnabled,
          professionalTax,
          lopPercent,
          calendarDays,
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
        });
        const lopDeduction = calculation.lop;
        const deductions = calculation.deductions;
        const netPay = calculation.net;
        const reviewRequired = summary.unresolvedDates.length > 0 || pendingLeaveRows.length > 0;
        const joinDate = normalizeDate(employee.join_date);
        const allDates = datesInRange(first, last);
        const weeklyOffs = allDates.filter((date) => {
          const d = new Date(`${date}T00:00:00`);
          return d.getDay() === 0 || d.getDay() === 6;
        }).length;

        const payrollData = {
          employee_id: employee.id,
          month,
          basic: calculation.basic,
          allowances: calculation.allowances,
          bonus: calculation.bonus,
          deductions,
          net_pay: netPay,
          hra: calculation.hra,
          special_allowance: calculation.specialAllowance,
          other_allowance: calculation.otherAllowance,
          incentives: calculation.incentives,
          overtime: calculation.overtime,
          gross_salary: calculation.gross,
          pf: calculation.pf,
          esi: calculation.esi,
          professional_tax: calculation.professionalTax,
          tds: calculation.tds,
          lop_days: summary.lopDays,
          lop_percent: 0,
          lop_deduction: lopDeduction,
          loan_deduction: calculation.loanDeduction,
          other_deduction: calculation.otherDeduction,
          salary_snapshot: Number(employee.salary),
          total_working_days: summary.totalWorkingDays,
          present_days: summary.presentDays,
          absent_days: summary.absentDays,
          weekly_offs: weeklyOffs,
          public_holidays: summary.publicHolidayDays,
          paid_leave_days: summary.paidLeaveDays,
          lop_leave_days: summary.lopLeaveDays,
          total_payable_days: summary.payableDays,
          join_date_snapshot: joinDate,
          employment_status_snapshot: employee.status,
          status: 'draft',
          paid_at: null,
          unresolved_attendance_days: summary.unresolvedDates.length,
          attendance_review_required: reviewRequired ? 1 : 0,
          monthly_hra_snapshot: 0,
          monthly_special_allowance_snapshot: 0,
          monthly_other_allowance_snapshot: 0,
        };
        const columns = Object.keys(payrollData);
        const values = Object.values(payrollData);
        if (existing.length) {
          const updateEntries = Object.entries(payrollData)
            .filter(([column]) => !['employee_id', 'month', 'status', 'paid_at'].includes(column));
          await conn.query(
            `UPDATE hrm_payroll SET ${updateEntries.map(([column]) => `${column}=?`).join(', ')}
             WHERE id=? AND status='draft' AND paid_at IS NULL`,
            [...updateEntries.map(([, value]) => value), existing[0].id]
          );
          updated++;
        } else {
          await conn.query(
            `INSERT INTO hrm_payroll (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
            values
          );
          created++;
        }
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    await audit(req, {
      action: 'payroll.generate',
      entity: 'payroll',
      entityId: month,
      details: { month, created, updated, skippedProtected, skippedUnverified, employeeIds: requestedIds },
    });
    const message = [
      created ? `Generated ${created} new draft payslip${created === 1 ? '' : 's'}` : null,
      updated ? `updated ${updated} existing draft payslip${updated === 1 ? '' : 's'}` : null,
      skippedProtected ? `left ${skippedProtected} approved or paid payslip${skippedProtected === 1 ? '' : 's'} unchanged` : null,
      skippedUnverified ? `skipped ${skippedUnverified} employee${skippedUnverified === 1 ? '' : 's'} with missing salary` : null,
    ].filter(Boolean).join('; ');
    res.status(201).json({
      message: message
        ? `${message} for ${monthLabel(month)}.`
        : `No payslips needed changes for ${monthLabel(month)}.`,
      created,
      updated,
      skippedProtected,
      skippedUnverified,
      month,
    });
  })
);

const monthLabel = (month) => {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' })
    .format(new Date(year, monthNumber - 1, 1));
};

router.post(
  '/:id/recalculate',
  requirePermission('payroll.manage'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const conn = await pool.getConnection();
    let updated;
    try {
      await conn.beginTransaction();
      const [rows] = await conn.query(
        'SELECT * FROM hrm_payroll WHERE id = ? FOR UPDATE',
        [id]
      );
      const payroll = rows[0];
      if (!payroll) throw new ApiError(404, 'Payslip not found.');
      if (payroll.status !== 'draft') throw new ApiError(400, 'Only draft payroll can be recalculated.');

      const { first, last } = monthRange(payroll.month);
      const today = await organizationToday(conn);
      const cutoffDate = today < last ? today : last;
      if (first > today) throw new ApiError(400, 'Payroll cannot be recalculated for a future month.');
      const [holidays, endDates] = await Promise.all([
        holidayDates(first, last, conn),
        approvedResignationEndDates([payroll.employee_id], conn),
      ]);
      const { attendanceRows, leaveRows, pendingLeaveRows } = await employeeAttendance(
        conn,
        payroll.employee_id,
        first,
        cutoffDate
      );
      const summary = assessAttendanceForPeriod({
        employee: {
          salary: payroll.salary_snapshot,
          join_date: payroll.join_date_snapshot,
        },
        first,
        last,
        cutoff: cutoffDate,
        approvedLastWorkingDay: endDates.get(Number(payroll.employee_id)),
        attendanceRows,
        leaveRows,
        holidays,
      });
      const ratio = summary.earningsRatio;
      const monthlyHra = nonNegative(payroll.monthly_hra_snapshot ?? payroll.hra);
      const monthlySpecialAllowance = nonNegative(
        payroll.monthly_special_allowance_snapshot ?? payroll.special_allowance
      );
      const monthlyOtherAllowance = nonNegative(
        payroll.monthly_other_allowance_snapshot ?? payroll.other_allowance
      );
      const basic = money(nonNegative(payroll.salary_snapshot) / 12 * ratio);
      const hra = money(monthlyHra * ratio);
      const specialAllowance = money(monthlySpecialAllowance * ratio);
      const otherAllowance = money(monthlyOtherAllowance * ratio);
      const bonus = nonNegative(payroll.bonus);
      const incentives = nonNegative(payroll.incentives);
      const overtime = nonNegative(payroll.overtime);
      const gross = money(basic + hra + specialAllowance + otherAllowance + bonus + incentives + overtime);
      const pf = nonNegative(payroll.pf);
      const esi = nonNegative(payroll.esi);
      const professionalTax = nonNegative(payroll.professional_tax);
      const tds = nonNegative(payroll.tds);
      const loanDeduction = nonNegative(payroll.loan_deduction);
      const otherDeduction = nonNegative(payroll.other_deduction);
      const nonLopDeductions = money(pf + esi + professionalTax + tds + loanDeduction + otherDeduction);
<<<<<<< HEAD
      const lop = absencePenalty(payroll.salary_snapshot, summary.lopDays);
=======
      const [lopYear, lopMonth] = payroll.month.split('-').map(Number);
      const lopCalendarDays = new Date(lopYear, lopMonth, 0).getDate();
      const lop = absencePenalty({
        monthlyNetSalary: money(gross - nonLopDeductions),
        lopDays: summary.lopDays,
        calendarDays: lopCalendarDays,
        lopPercent: nonNegative(payroll.lop_percent),
      }).total;
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
      const deductions = money(nonLopDeductions + lop);
      const net = money(gross - deductions);
      if (net < 0) throw new ApiError(400, 'Net salary cannot be negative.');
      const reviewRequired = summary.unresolvedDates.length > 0 || pendingLeaveRows.length > 0;
      const [result] = await conn.query(
        `UPDATE hrm_payroll SET
           basic=?, hra=?, special_allowance=?, other_allowance=?, allowances=?,
           gross_salary=?, deductions=?, net_pay=?, lop_days=?, lop_percent=?, lop_deduction=?,
           total_working_days=?, present_days=?, absent_days=?, public_holidays=?, paid_leave_days=?,
           lop_leave_days=?, total_payable_days=?, unresolved_attendance_days=?,
           attendance_review_required=?, monthly_hra_snapshot=?,
           monthly_special_allowance_snapshot=?, monthly_other_allowance_snapshot=?
         WHERE id=? AND status='draft'`,
        [
          basic, hra, specialAllowance, otherAllowance, money(hra + specialAllowance + otherAllowance),
          gross, deductions, net, summary.lopDays,
          0, lop,
          summary.totalWorkingDays, summary.presentDays,
          summary.absentDays, summary.publicHolidayDays, summary.paidLeaveDays,
          summary.lopLeaveDays, summary.payableDays,
          summary.unresolvedDates.length,
          reviewRequired ? 1 : 0,
          monthlyHra, monthlySpecialAllowance, monthlyOtherAllowance, id,
        ]
      );
      if (!result.affectedRows) throw new ApiError(400, 'Only draft payroll can be recalculated.');
      await conn.commit();
      updated = {
        month: payroll.month,
        basic,
        gross,
        deductions,
        net,
        payableDays: summary.payableDays,
        publicHolidayDays: summary.publicHolidayDays,
        unresolvedAttendanceDays: summary.unresolvedDates.length,
        attendanceReviewRequired: reviewRequired,
      };
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    await audit(req, {
      action: 'payroll.recalculate',
      entity: 'payroll',
      entityId: id,
      details: { month: updated.month, payableDays: updated.payableDays },
    });
    res.json({ message: 'Draft payroll recalculated from attendance.', ...updated });
  })
);

router.patch(
  '/:id/draft',
  requirePermission('payroll.manage'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const [rows] = await pool.query(`${SELECT} WHERE p.id = ?`, [id]);
    if (!rows[0]) throw new ApiError(404, 'Payslip not found.');
    if (rows[0].status !== 'draft') throw new ApiError(400, 'Only draft payroll can be modified.');
    const body = req.body || {};
    const allowed = [
      'hra', 'special_allowance', 'other_allowance', 'bonus', 'incentives', 'overtime',
      'pf', 'esi', 'professional_tax', 'tds', 'loan_deduction', 'other_deduction',
    ];
    for (const field of allowed) {
      if (body[field] !== undefined && (!Number.isFinite(Number(body[field])) || Number(body[field]) < 0))
        throw new ApiError(400, `${field} must be a valid non-negative amount.`);
    }
    const ratio = Number(rows[0].total_working_days)
      ? nonNegative(rows[0].total_payable_days) / Number(rows[0].total_working_days)
      : 0;
    const monthlyHra = nonNegative(
      body.hra ?? rows[0].monthly_hra_snapshot ?? rows[0].hra
    );
    const monthlySpecialAllowance = nonNegative(
      body.special_allowance ?? rows[0].monthly_special_allowance_snapshot ?? rows[0].special_allowance
    );
    const monthlyOtherAllowance = nonNegative(
      body.other_allowance ?? rows[0].monthly_other_allowance_snapshot ?? rows[0].other_allowance
    );
    const hra = money(monthlyHra * ratio);
    const specialAllowance = money(monthlySpecialAllowance * ratio);
    const otherAllowance = money(monthlyOtherAllowance * ratio);
    const basic = nonNegative(rows[0].basic);
    const bonus = nonNegative(body.bonus ?? rows[0].bonus);
    const incentives = nonNegative(body.incentives ?? rows[0].incentives);
    const overtime = nonNegative(body.overtime ?? rows[0].overtime);
    const pf = nonNegative(body.pf ?? rows[0].pf);
    const esi = nonNegative(body.esi ?? rows[0].esi);
    const professionalTax = nonNegative(body.professional_tax ?? rows[0].professional_tax);
    const tds = nonNegative(body.tds ?? rows[0].tds);
    const lopDays = nonNegative(rows[0].lop_days);
    const lopPercent = 0;
    const loanDeduction = nonNegative(body.loan_deduction ?? rows[0].loan_deduction);
    const otherDeduction = nonNegative(body.other_deduction ?? rows[0].other_deduction);
    const gross = money(basic + hra + specialAllowance + otherAllowance + bonus + incentives + overtime);
    const nonLopDeductions = money(pf + esi + professionalTax + tds + loanDeduction + otherDeduction);
<<<<<<< HEAD
    const lop = absencePenalty(rows[0].salary_snapshot, lopDays);
=======
    const [lopYear, lopMonth] = String(rows[0].month || '').split('-').map(Number);
    const lopCalendarDays = new Date(lopYear, lopMonth, 0).getDate();
    const lop = absencePenalty({
      monthlyNetSalary: money(gross - nonLopDeductions),
      lopDays,
      calendarDays: lopCalendarDays,
      lopPercent,
    }).total;
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
    const deductions = money(nonLopDeductions + lop);
    const net = money(gross - deductions);
    if (net < 0) throw new ApiError(400, 'Net salary cannot be negative.');

    const [result] = await pool.query(
      `UPDATE hrm_payroll SET
       hra=?, special_allowance=?, other_allowance=?, bonus=?, incentives=?, overtime=?,
       gross_salary=?, allowances=?, pf=?, esi=?, professional_tax=?, tds=?,
       lop_percent=?, lop_deduction=?, loan_deduction=?, other_deduction=?,
       monthly_hra_snapshot=?, monthly_special_allowance_snapshot=?, monthly_other_allowance_snapshot=?,
       deductions=?, net_pay=? WHERE id=? AND status='draft'`,
      [hra, specialAllowance, otherAllowance, bonus, incentives, overtime, gross,
       money(hra + specialAllowance + otherAllowance), pf, esi, professionalTax, tds,
       lopPercent, lop, loanDeduction, otherDeduction,
       monthlyHra, monthlySpecialAllowance, monthlyOtherAllowance, deductions, net, id]
    );
    if (!result.affectedRows) throw new ApiError(400, 'Only draft payroll can be modified.');
    await audit(req, {
      action: 'payroll.modify',
      entity: 'payroll',
      entityId: id,
      details: { gross, deductions, net },
    });
    res.json({ message: 'Draft payroll recalculated.', gross, deductions, net });
  })
);

router.patch(
  '/:id/approve',
<<<<<<< HEAD
  requirePermission('payroll.manage'),
=======
  requireAnyPermission('payroll.approve', 'payroll.manage'),
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const [rows] = await pool.query('SELECT * FROM hrm_payroll WHERE id = ? AND status = ?', [id, 'draft']);
    if (!rows[0]) throw new ApiError(404, 'Draft payslip not found.');
<<<<<<< HEAD
    if (Number(rows[0].unresolved_attendance_days) > 0)
      throw new ApiError(400, 'Resolve missing attendance and recalculate payroll before approval.');
    if (Number(rows[0].attendance_review_required) > 0)
      throw new ApiError(400, 'Resolve payroll review items and recalculate before approval.');
=======
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
    const { last } = monthRange(rows[0].month);
    if (last >= await organizationToday())
      throw new ApiError(400, 'Payroll can only be approved after the selected month has completed.');
    if (nonNegative(rows[0].salary_snapshot) <= 0)
      throw new ApiError(400, 'Verify the salary structure before approving payroll.');
    if (rows[0].net_pay == null || String(rows[0].net_pay).trim() === '')
      throw new ApiError(400, 'Recalculate payroll to populate a valid net salary before approval.');
    const gross = Number(rows[0].gross_salary);
    const net = Number(rows[0].net_pay);
    const deductions = Number(rows[0].deductions ?? 0);
    const basic = Number(rows[0].basic ?? 0);
    const allowances = Number(rows[0].allowances ?? 0);
    const bonus = Number(rows[0].bonus ?? 0);
    const incentives = Number(rows[0].incentives ?? 0);
    const overtime = Number(rows[0].overtime ?? 0);
    const componentFieldsPresent = ['basic', 'allowances', 'bonus', 'incentives', 'overtime']
      .every((field) => rows[0][field] != null);
    const grossMatchesComponents = !componentFieldsPresent ||
      Math.abs(gross - money(basic + allowances + bonus + incentives + overtime)) <= 0.01;
    const netMatchesCalculation = Math.abs(net - money(gross - deductions)) <= 0.01;
    if (!Number.isFinite(gross) || !Number.isFinite(net) || !Number.isFinite(deductions) ||
      gross < 0 || net < 0 || deductions < 0 || !grossMatchesComponents || !netMatchesCalculation)
      throw new ApiError(400, 'Cannot approve inconsistent payroll.');
    await pool.query(
      `UPDATE hrm_payroll SET status='approved', approved_at=NOW(), approved_by=? WHERE id=? AND status='draft'`,
      [req.user.id, id]
    );
    await audit(req, {
      action: 'payroll.approve',
      entity: 'payroll',
      entityId: id,
<<<<<<< HEAD
      details: { month: rows[0].month },
=======
      details: {
        month: rows[0].month,
        unresolvedAttendanceDays: Number(rows[0].unresolved_attendance_days || 0),
        attendanceReviewRequired: Boolean(rows[0].attendance_review_required),
      },
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5
    });
    res.json({ message: 'Payroll approved.' });
  })
);

router.patch(
  '/:id/pay',
  requirePermission('payroll.manage'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const [rows] = await pool.query('SELECT * FROM hrm_payroll WHERE id = ?', [id]);
    if (!rows[0]) throw new ApiError(404, 'Payslip not found.');
    if (rows[0].status === 'paid') {
      return res.json({ message: 'Payslip is already paid.', paymentDate: rows[0].paid_at });
    }
    if (rows[0].status !== 'approved') throw new ApiError(400, 'Approve payroll before recording payment.');
    const { last } = monthRange(rows[0].month);
    const today = await organizationToday();
    if (last > today) throw new ApiError(400, 'Payroll cannot be paid until the selected month has ended.');
    const reference = String(req.body?.paymentReference || '').trim();
    if (!reference) throw new ApiError(400, 'Payment reference is required.');
    await pool.query(
      `UPDATE hrm_payroll
       SET status='paid', paid_at=COALESCE(paid_at,NOW()), payment_reference=COALESCE(payment_reference,?)
       WHERE id=? AND status='approved'`,
      [reference, id]
    );
    await audit(req, {
      action: 'payroll.pay',
      entity: 'payroll',
      entityId: id,
      details: { month: rows[0].month, paymentReference: reference },
    });
    res.json({ message: 'Payment recorded and payslip published.' });
  })
);

export default router;
