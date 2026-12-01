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

const money = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100;
const nonNegative = (value) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, money(number)) : 0;
};

export const calculatePayroll = ({
  annualSalary = 0,
  prorationFactor = 1,
  lopDays = 0,
  lopPercent = 3,
  components = {},
  pfEnabled = false,
  esiEnabled = false,
  professionalTax = 0,
  tds = 0,
  loanDeduction = 0,
  otherDeduction = 0,
} = {}) => {
  const fullBasic = money(nonNegative(annualSalary) / 12);
  const basic = money(fullBasic * nonNegative(prorationFactor));
  const hra = money(nonNegative(components.hra) * nonNegative(prorationFactor));
  const specialAllowance = money(nonNegative(components.specialAllowance) * nonNegative(prorationFactor));
  const otherAllowance = money(nonNegative(components.otherAllowance) * nonNegative(prorationFactor));
  const bonus = money(nonNegative(components.bonus));
  const incentives = money(nonNegative(components.incentives));
  const overtime = money(nonNegative(components.overtime));
  const gross = money(basic + hra + specialAllowance + otherAllowance + bonus + incentives + overtime);

  const pf = pfEnabled ? money(Math.min(basic, 15000) * 0.12) : 0;
  const esi = esiEnabled && gross <= 21000 ? money(gross * 0.0075) : 0;
  const lop = money(gross * nonNegative(lopPercent) / 100 * nonNegative(lopDays));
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

async function safeQuery(sql, params = []) {
  try {
    return await pool.query(sql, params);
  } catch (err) {
    if (['ER_NO_SUCH_TABLE', 'ER_BAD_FIELD_ERROR'].includes(err.code)) return [[], []];
    throw err;
  }
}

router.get(
  '/eligible',
  requirePermission('payroll.manage'),
  asyncHandler(async (req, res) => {
    const month = req.query.month || monthKey();
    const { first, last } = monthRange(month);
    const [employees] = await pool.query(
      `SELECT id, employee_code, first_name, last_name, designation, join_date, status,
              salary, department_id
       FROM hrm_employees
       WHERE join_date IS NULL OR join_date <= ?`,
      [last]
    );
    const eligible = employees.filter((employee) =>
      employee.status !== 'inactive' ||
      employee.join_date && employee.join_date <= last
    );
    const [resigned] = await safeQuery(
      `SELECT e.id, e.employee_code, e.first_name, e.last_name, e.designation, e.join_date, e.status,
              e.salary, e.department_id
       FROM hrm_employees e
       JOIN employee_resignations er ON er.employee_id = e.id
       WHERE er.status='approved' AND er.approved_last_working_day BETWEEN ? AND ?`,
      [first, last]
    );
    const map = new Map(eligible.map((employee) => [employee.id, employee]));
    for (const employee of resigned) map.set(employee.id, employee);
    const eligibleEmployees = [...map.values()];
    res.json({ month, employees: eligibleEmployees, count: eligibleEmployees.length });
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
    const totals = rows.reduce((acc, row) => {
      acc.gross += Number(row.gross_salary || row.basic || 0);
      acc.deductions += Number(row.deductions || 0);
      acc.net += Number(row.net_pay || 0);
      acc.count++;
      if (row.status === 'paid') acc.paid++;
      else if (row.status === 'approved') acc.approved++;
      else acc.draft++;
      return acc;
    }, { gross: 0, deductions: 0, net: 0, count: 0, paid: 0, approved: 0, draft: 0, pending: 0 });

    res.json({ data: rows, totals, month });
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
    res.json({ payslip: slip, employee: slip });
  })
);

router.post(
  '/generate',
  requirePermission('payroll.manage'),
  asyncHandler(async (req, res) => {
    const month = req.body?.month;
    const { first, last } = monthRange(month);
    const requestedIds = Array.isArray(req.body?.employeeIds)
      ? [...new Set(req.body.employeeIds.map(Number).filter((id) => id > 0))]
      : [];

    const [employees] = await pool.query(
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
      [first, last]
    );
    const employeeMap = new Map(employees.map((employee) => [employee.id, employee]));
    for (const employee of resignedEmployees) employeeMap.set(employee.id, employee);
    const eligibleEmployees = [...employeeMap.values()];
    const selected = requestedIds.length
      ? eligibleEmployees.filter((employee) => requestedIds.includes(Number(employee.id)))
      : eligibleEmployees;
    if (!selected.length) throw new ApiError(400, 'No eligible employees found for that month.');

    const [holidayRows] = await safeQuery(
      'SELECT holiday_date FROM hrm_public_holidays WHERE holiday_date BETWEEN ? AND ?',
      [first, last]
    );
    const holidays = new Set(holidayRows.map((row) => normalizeDate(row.holiday_date)));
    const allDates = datesInRange(first, last);
    const fullWorkingDates = allDates.filter((date) => isWorkingDay(new Date(`${date}T00:00:00`)) && !holidays.has(date));

    const conn = await pool.getConnection();
    let created = 0;
    let skipped = 0;
    try {
      await conn.beginTransaction();
      for (const employee of selected) {
        const [existing] = await conn.query(
          'SELECT id, status, paid_at FROM hrm_payroll WHERE employee_id = ? AND month = ?',
          [employee.id, month]
        );
        if (existing.length) {
          skipped++;
          continue;
        }

        const joinDate = normalizeDate(employee.join_date);
        let endDate = last;
        const [resignationRows] = await safeQuery(
          `SELECT approved_last_working_day FROM employee_resignations
           WHERE employee_id = ? AND status = 'approved'
           ORDER BY approved_last_working_day DESC LIMIT 1`,
          [employee.id]
        );
        if (resignationRows[0]?.approved_last_working_day) {
          const approvedEnd = normalizeDate(resignationRows[0].approved_last_working_day);
          if (approvedEnd < first) continue;
          if (approvedEnd < endDate) endDate = approvedEnd;
        }

        const startDate = joinDate && joinDate > first ? joinDate : first;
        if (startDate > endDate) continue;
        const payableDates = allDates.filter((date) =>
          date >= startDate &&
          date <= endDate &&
          isWorkingDay(new Date(`${date}T00:00:00`)) &&
          !holidays.has(date)
        );
        const prorationFactor = fullWorkingDates.length
          ? payableDates.length / fullWorkingDates.length
          : 0;

        const [attendanceRows] = await conn.query(
          `SELECT date, status FROM hrm_attendance
           WHERE employee_id = ? AND date BETWEEN ? AND ?`,
          [employee.id, first, last]
        );
        const attendance = new Map(attendanceRows.map((row) => [normalizeDate(row.date), row.status]));
        const [leaveRows] = await conn.query(
          `SELECT type, start_date, end_date, status
           FROM hrm_leaves
           WHERE employee_id = ? AND status = 'approved'
             AND start_date <= ? AND end_date >= ?`,
          [employee.id, last, first]
        );
        const paidLeaveDates = new Set();
        const unpaidLeaveDates = new Set();
        for (const leave of leaveRows) {
          const start = leave.start_date && String(leave.start_date).slice(0, 10) > first
            ? String(leave.start_date).slice(0, 10) : first;
          const end = leave.end_date && String(leave.end_date).slice(0, 10) < last
            ? String(leave.end_date).slice(0, 10) : last;
          for (const date of datesInRange(start, end)) {
            if (!isWorkingDay(new Date(`${date}T00:00:00`)) || holidays.has(date)) continue;
            (leave.type === 'unpaid' ? unpaidLeaveDates : paidLeaveDates).add(date);
          }
        }

        let presentDays = 0;
        let absentDays = 0;
        let lopDays = 0;
        for (const date of payableDates) {
          if (paidLeaveDates.has(date)) continue;
          const status = attendance.get(date);
          if (unpaidLeaveDates.has(date)) {
            lopDays++;
            continue;
          }
          if (status === 'absent') {
            absentDays++;
            lopDays++;
          } else if (status === 'present' || status === 'late' || status === 'remote') {
            presentDays++;
          } else if (status === 'half-day') {
            presentDays += 0.5;
            lopDays += 0.5;
          }
        }

        const paidLeaveDays = [...paidLeaveDates].filter((date) => payableDates.includes(date)).length;
        const lopLeaveDays = [...unpaidLeaveDates].filter((date) => payableDates.includes(date)).length;
        const weeklyOffs = allDates.filter((date) => {
          const d = new Date(`${date}T00:00:00`);
          return d.getDay() === 0 || d.getDay() === 6;
        }).length;
        const publicHolidayCount = allDates.filter((date) => holidays.has(date)).length;
        const totalWorkingDays = fullWorkingDates.length;
        const totalPayableDays = Math.max(0, payableDates.length - lopDays);

        const proratedMonthlyBasic = money(nonNegative(employee.salary) / 12 * prorationFactor);
        const pfEnabled = proratedMonthlyBasic > 0 && proratedMonthlyBasic <= 15000;
        const esiEnabled = proratedMonthlyBasic > 0 && proratedMonthlyBasic <= 21000;
        const calculation = calculatePayroll({
          annualSalary: employee.salary,
          prorationFactor,
          lopDays,
          lopPercent: 3,
          components: {},
          pfEnabled,
          esiEnabled,
        });

        await conn.query(
          `INSERT INTO hrm_payroll (
            employee_id, month, basic, allowances, bonus, deductions, net_pay,
            hra, special_allowance, other_allowance, incentives, overtime, gross_salary,
            pf, esi, professional_tax, tds, lop_days, lop_percent, lop_deduction,
            loan_deduction, other_deduction, salary_snapshot,
            total_working_days, present_days, absent_days, weekly_offs, public_holidays,
            paid_leave_days, lop_leave_days, total_payable_days,
            join_date_snapshot, employment_status_snapshot, status, paid_at
          ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [
            employee.id, month, calculation.basic, calculation.allowances, calculation.bonus,
            calculation.deductions, calculation.net, calculation.hra, calculation.specialAllowance,
            calculation.otherAllowance, calculation.incentives, calculation.overtime, calculation.gross,
            calculation.pf, calculation.esi, calculation.professionalTax, calculation.tds,
            lopDays, 3, calculation.lop, calculation.loanDeduction, calculation.otherDeduction,
            Number(employee.salary) || 0, totalWorkingDays, presentDays, absentDays,
            weeklyOffs, publicHolidayCount, paidLeaveDays, lopLeaveDays, totalPayableDays,
            joinDate, employee.status, 'draft', null,
          ]
        );
        created++;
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
      details: { month, created, skipped, employeeIds: requestedIds },
    });
    res.status(201).json({
      message: created
        ? `Generated ${created} draft payslip${created === 1 ? '' : 's'} for ${monthLabel(month)}.`
        : 'Payroll already exists for every eligible employee this month.',
      created,
      skipped,
      month,
    });
  })
);

const monthLabel = (month) => {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' })
    .format(new Date(year, monthNumber - 1, 1));
};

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
      'pf', 'esi', 'professional_tax', 'tds', 'lop_percent', 'loan_deduction', 'other_deduction',
    ];
    for (const field of allowed) {
      if (body[field] !== undefined && (!Number.isFinite(Number(body[field])) || Number(body[field]) < 0))
        throw new ApiError(400, `${field} must be a valid non-negative amount.`);
    }
    if (body.lop_percent !== undefined && Number(body.lop_percent) > 100)
      throw new ApiError(400, 'LOP percentage cannot exceed 100.');

    const basic = nonNegative(rows[0].basic);
    const hra = nonNegative(body.hra ?? rows[0].hra);
    const specialAllowance = nonNegative(body.special_allowance ?? rows[0].special_allowance);
    const otherAllowance = nonNegative(body.other_allowance ?? rows[0].other_allowance);
    const bonus = nonNegative(body.bonus ?? rows[0].bonus);
    const incentives = nonNegative(body.incentives ?? rows[0].incentives);
    const overtime = nonNegative(body.overtime ?? rows[0].overtime);
    const pf = nonNegative(body.pf ?? rows[0].pf);
    const esi = nonNegative(body.esi ?? rows[0].esi);
    const professionalTax = nonNegative(body.professional_tax ?? rows[0].professional_tax);
    const tds = nonNegative(body.tds ?? rows[0].tds);
    const lopPercent = nonNegative(body.lop_percent ?? rows[0].lop_percent);
    const lopDays = nonNegative(rows[0].lop_days);
    const loanDeduction = nonNegative(body.loan_deduction ?? rows[0].loan_deduction);
    const otherDeduction = nonNegative(body.other_deduction ?? rows[0].other_deduction);
    const gross = money(basic + hra + specialAllowance + otherAllowance + bonus + incentives + overtime);
    const lop = money(gross * lopPercent / 100 * lopDays);
    const deductions = money(pf + esi + professionalTax + tds + lop + loanDeduction + otherDeduction);
    const net = money(gross - deductions);
    if (net < 0) throw new ApiError(400, 'Net salary cannot be negative.');

    await pool.query(
      `UPDATE hrm_payroll SET
       hra=?, special_allowance=?, other_allowance=?, bonus=?, incentives=?, overtime=?,
       gross_salary=?, allowances=?, pf=?, esi=?, professional_tax=?, tds=?,
       lop_percent=?, lop_deduction=?, loan_deduction=?, other_deduction=?,
       deductions=?, net_pay=? WHERE id=? AND status='draft'`,
      [hra, specialAllowance, otherAllowance, bonus, incentives, overtime, gross,
       money(hra + specialAllowance + otherAllowance), pf, esi, professionalTax, tds,
       lopPercent, lop, loanDeduction, otherDeduction, deductions, net, id]
    );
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
  requirePermission('payroll.manage'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const [rows] = await pool.query('SELECT * FROM hrm_payroll WHERE id = ? AND status = ?', [id, 'draft']);
    if (!rows[0]) throw new ApiError(404, 'Draft payslip not found.');
    if (Number(rows[0].gross_salary) < 0 || Number(rows[0].net_pay) < 0)
      throw new ApiError(400, 'Cannot approve inconsistent payroll.');
    await pool.query(
      `UPDATE hrm_payroll SET status='approved', approved_at=NOW(), approved_by=? WHERE id=? AND status='draft'`,
      [req.user.id, id]
    );
    await audit(req, {
      action: 'payroll.approve',
      entity: 'payroll',
      entityId: id,
      details: { month: rows[0].month },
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
