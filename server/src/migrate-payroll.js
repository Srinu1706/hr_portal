import pool from './db.js';

async function migrate() {
  const statements = [
    `CREATE TABLE IF NOT EXISTS hrm_public_holidays (
      id INT AUTO_INCREMENT PRIMARY KEY,
      holiday_date DATE NOT NULL,
      name VARCHAR(120) NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uniq_public_holiday_date (holiday_date)
    ) ENGINE=InnoDB`,
    `ALTER TABLE hrm_payroll MODIFY COLUMN status ENUM('draft','approved','paid','pending') NOT NULL DEFAULT 'draft'`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS hra DECIMAL(12,2) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS special_allowance DECIMAL(12,2) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS other_allowance DECIMAL(12,2) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS incentives DECIMAL(12,2) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS overtime DECIMAL(12,2) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS gross_salary DECIMAL(12,2) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS pf DECIMAL(12,2) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS esi DECIMAL(12,2) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS professional_tax DECIMAL(12,2) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS tds DECIMAL(12,2) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS lop_days DECIMAL(4,1) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS lop_percent DECIMAL(5,2) NOT NULL DEFAULT 3.00`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS lop_deduction DECIMAL(12,2) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS loan_deduction DECIMAL(12,2) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS other_deduction DECIMAL(12,2) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS salary_snapshot DECIMAL(12,2) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS total_working_days DECIMAL(5,1) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS present_days DECIMAL(5,1) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS absent_days DECIMAL(5,1) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS weekly_offs DECIMAL(5,1) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS public_holidays DECIMAL(5,1) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS paid_leave_days DECIMAL(5,1) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS lop_leave_days DECIMAL(5,1) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS total_payable_days DECIMAL(5,1) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS join_date_snapshot DATE NULL`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS employment_status_snapshot VARCHAR(20) NULL`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS payment_reference VARCHAR(120) NULL`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS approved_at DATETIME NULL`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS approved_by INT NULL`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS unresolved_attendance_days DECIMAL(5,1) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS attendance_review_required TINYINT(1) NOT NULL DEFAULT 0`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS monthly_hra_snapshot DECIMAL(12,2) NULL DEFAULT NULL`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS monthly_special_allowance_snapshot DECIMAL(12,2) NULL DEFAULT NULL`,
    `ALTER TABLE hrm_payroll ADD COLUMN IF NOT EXISTS monthly_other_allowance_snapshot DECIMAL(12,2) NULL DEFAULT NULL`,
    `UPDATE hrm_payroll SET status = 'draft' WHERE status = 'pending'`,
  ];

  for (const statement of statements) await pool.query(statement);
  await pool.query(`ALTER TABLE hrm_payroll MODIFY COLUMN status ENUM('draft','approved','paid') NOT NULL DEFAULT 'draft'`);
  console.log('Payroll migration completed.');
  await pool.end();
}

migrate().catch((err) => {
  console.error('Payroll migration failed:', err);
  process.exit(1);
});
