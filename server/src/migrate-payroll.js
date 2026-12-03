import pool from './db.js';

async function migrate() {
  const tableExists = async () => {
    const [[row]] = await pool.query(
      `SELECT COUNT(*) AS count
       FROM information_schema.TABLES
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'hrm_payroll'`
    );
    return Number(row.count) > 0;
  };

  if (!(await tableExists())) {
    await pool.query(
      `CREATE TABLE hrm_payroll (
        id INT AUTO_INCREMENT PRIMARY KEY,
        employee_id INT NOT NULL,
        month CHAR(7) NOT NULL,
        basic DECIMAL(12,2) NOT NULL,
        allowances DECIMAL(12,2) NOT NULL DEFAULT 0,
        bonus DECIMAL(12,2) NOT NULL DEFAULT 0,
        deductions DECIMAL(12,2) NOT NULL DEFAULT 0,
        net_pay DECIMAL(12,2) NOT NULL,
        status ENUM('draft','approved','paid') NOT NULL DEFAULT 'draft',
        paid_at DATETIME NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uniq_pay (employee_id, month)
      ) ENGINE=InnoDB`
    );
  }

  const existingColumns = async () => {
    const [rows] = await pool.query(
      `SELECT COLUMN_NAME
       FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'hrm_payroll'`
    );
    return new Set(rows.map((row) => row.COLUMN_NAME));
  };

  const addColumnIfMissing = async (name, definition, backfill = null) => {
    const columns = await existingColumns();
    if (columns.has(name)) {
      if (backfill) await pool.query(backfill);
      return;
    }
    await pool.query(`ALTER TABLE hrm_payroll ADD COLUMN \`${name}\` ${definition}`);
    if (backfill) await pool.query(backfill);
  };

  await pool.query(
    `CREATE TABLE IF NOT EXISTS hrm_public_holidays (
      id INT AUTO_INCREMENT PRIMARY KEY,
      holiday_date DATE NOT NULL,
      name VARCHAR(120) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_public_holiday_date (holiday_date)
    ) ENGINE=InnoDB`
  );
<<<<<<< HEAD
=======
  await pool.query(
    `CREATE TABLE IF NOT EXISTS payroll_settings (
      setting_key VARCHAR(80) NOT NULL PRIMARY KEY,
      setting_value VARCHAR(255) NOT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB`
  );
  for (const [key, value] of [
    ['pf_rate', '12'],
    ['pf_basis', 'annual'],
    ['professional_tax', '200'],
    ['lop_percent', '0'],
  ]) {
    await pool.query(
      'INSERT IGNORE INTO payroll_settings (setting_key, setting_value) VALUES (?, ?)',
      [key, value]
    );
  }
  for (const role of ['administration', 'hr']) {
    for (const permission of ['payroll.view_all', 'payroll.approve']) {
      await pool.query(
        'INSERT IGNORE INTO hrm_role_permissions (role, permission) VALUES (?, ?)',
        [role, permission]
      );
    }
  }
>>>>>>> 9296a5197567220f2619821efcf519bde382b7f5

  await addColumnIfMissing('hra', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
  await addColumnIfMissing('special_allowance', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
  await addColumnIfMissing('other_allowance', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
  await addColumnIfMissing('incentives', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
  await addColumnIfMissing('overtime', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
  await addColumnIfMissing('gross_salary', 'DECIMAL(12,2) NOT NULL DEFAULT 0',
    'UPDATE hrm_payroll SET gross_salary = basic WHERE gross_salary = 0');
  await pool.query(
    'UPDATE hrm_payroll SET net_pay = gross_salary - deductions WHERE net_pay = 0 AND gross_salary > 0'
  );
  await addColumnIfMissing('pf', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
  await addColumnIfMissing('esi', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
  await addColumnIfMissing('professional_tax', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
  await addColumnIfMissing('tds', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
  await addColumnIfMissing('lop_days', 'DECIMAL(4,1) NOT NULL DEFAULT 0');
  await addColumnIfMissing('lop_percent', 'DECIMAL(5,2) NOT NULL DEFAULT 0.00',
    'UPDATE hrm_payroll SET lop_percent = 0.00');
  await addColumnIfMissing('lop_deduction', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
  await addColumnIfMissing('loan_deduction', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
  await addColumnIfMissing('other_deduction', 'DECIMAL(12,2) NOT NULL DEFAULT 0');
  await addColumnIfMissing('salary_snapshot', 'DECIMAL(12,2) NOT NULL DEFAULT 0',
    'UPDATE hrm_payroll SET salary_snapshot = basic * 12 WHERE salary_snapshot = 0');
  await addColumnIfMissing('total_working_days', 'DECIMAL(5,1) NOT NULL DEFAULT 0');
  await addColumnIfMissing('present_days', 'DECIMAL(5,1) NOT NULL DEFAULT 0');
  await addColumnIfMissing('absent_days', 'DECIMAL(5,1) NOT NULL DEFAULT 0');
  await addColumnIfMissing('weekly_offs', 'DECIMAL(5,1) NOT NULL DEFAULT 0');
  await addColumnIfMissing('public_holidays', 'DECIMAL(5,1) NOT NULL DEFAULT 0');
  await addColumnIfMissing('paid_leave_days', 'DECIMAL(5,1) NOT NULL DEFAULT 0');
  await addColumnIfMissing('lop_leave_days', 'DECIMAL(5,1) NOT NULL DEFAULT 0');
  await addColumnIfMissing('total_payable_days', 'DECIMAL(5,1) NOT NULL DEFAULT 0');
  await addColumnIfMissing('join_date_snapshot', 'DATE NULL',
    `UPDATE hrm_payroll p JOIN hrm_employees e ON e.id = p.employee_id
     SET p.join_date_snapshot = e.join_date WHERE p.join_date_snapshot IS NULL`);
  await addColumnIfMissing('employment_status_snapshot', 'VARCHAR(20) NULL',
    `UPDATE hrm_payroll p JOIN hrm_employees e ON e.id = p.employee_id
     SET p.employment_status_snapshot = e.status WHERE p.employment_status_snapshot IS NULL`);
  await addColumnIfMissing('payment_reference', 'VARCHAR(120) NULL');
  await addColumnIfMissing('approved_at', 'DATETIME NULL');
  await addColumnIfMissing('approved_by', 'INT NULL');
  await addColumnIfMissing('unresolved_attendance_days', 'DECIMAL(5,1) NOT NULL DEFAULT 0');
  await addColumnIfMissing('attendance_review_required', 'TINYINT(1) NOT NULL DEFAULT 0');
  await addColumnIfMissing('monthly_hra_snapshot', 'DECIMAL(12,2) NULL DEFAULT NULL',
    'UPDATE hrm_payroll SET monthly_hra_snapshot = hra WHERE monthly_hra_snapshot IS NULL');
  await addColumnIfMissing('monthly_special_allowance_snapshot', 'DECIMAL(12,2) NULL DEFAULT NULL',
    'UPDATE hrm_payroll SET monthly_special_allowance_snapshot = special_allowance WHERE monthly_special_allowance_snapshot IS NULL');
  await addColumnIfMissing('monthly_other_allowance_snapshot', 'DECIMAL(12,2) NULL DEFAULT NULL',
    'UPDATE hrm_payroll SET monthly_other_allowance_snapshot = other_allowance WHERE monthly_other_allowance_snapshot IS NULL');

  await pool.query("UPDATE hrm_payroll SET status = 'draft' WHERE status = 'pending'");
  await pool.query(`ALTER TABLE hrm_payroll MODIFY COLUMN status ENUM('draft','approved','paid') NOT NULL DEFAULT 'draft'`);
  console.log('Payroll migration completed.');
  await pool.end();
}

migrate().catch((err) => {
  console.error('Payroll migration failed:', err);
  process.exit(1);
});
