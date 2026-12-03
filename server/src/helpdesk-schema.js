/**
 * Phase 8 — Employee Helpdesk & HR Requests schema.
 *
 * Additive, idempotent DDL only. Existing employees, departments, users,
 * notifications and every other HR table are left untouched.
 *
 * As with Phases 4–7, the managed TiDB application account does not hold the
 * REFERENCES privilege. Referential integrity is therefore enforced by the API
 * and indexed relation columns instead of database foreign keys.
 */

export const HELPDESK_TABLES = [
  'helpdesk_ticket_counters',
  'helpdesk_categories',
  'helpdesk_tickets',
  'helpdesk_messages',
  'helpdesk_attachments',
  'helpdesk_activity',
  'helpdesk_assignments',
];

export const HELPDESK_SCHEMA = [
  /* Atomic ticket-number counter. One row per calendar year. */
  `CREATE TABLE IF NOT EXISTS helpdesk_ticket_counters (
    year INT NOT NULL PRIMARY KEY,
    last_number INT NOT NULL DEFAULT 0,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  )`,

  `CREATE TABLE IF NOT EXISTS helpdesk_categories (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    description VARCHAR(500) NULL,
    active TINYINT(1) NOT NULL DEFAULT 1,
    is_sensitive TINYINT(1) NOT NULL DEFAULT 0,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_helpdesk_category_name (name),
    INDEX idx_helpdesk_category_active (active, sort_order)
  )`,

  `CREATE TABLE IF NOT EXISTS helpdesk_tickets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ticket_number VARCHAR(32) NOT NULL,
    employee_id INT NOT NULL,
    subject VARCHAR(200) NOT NULL,
    category_id INT NULL,
    request_type VARCHAR(24) NOT NULL DEFAULT 'request',
    description TEXT NOT NULL,
    priority VARCHAR(16) NOT NULL DEFAULT 'normal',
    status VARCHAR(24) NOT NULL DEFAULT 'open',
    assigned_to INT NULL,
    assigned_at DATETIME NULL,
    resolved_at DATETIME NULL,
    closed_at DATETIME NULL,
    reopened_at DATETIME NULL,
    last_message_at DATETIME NULL,
    created_by INT NULL,
    updated_by INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_helpdesk_ticket_number (ticket_number),
    INDEX idx_helpdesk_ticket_employee (employee_id, created_at),
    INDEX idx_helpdesk_ticket_category (category_id, created_at),
    INDEX idx_helpdesk_ticket_status (status, created_at),
    INDEX idx_helpdesk_ticket_priority (priority, created_at),
    INDEX idx_helpdesk_ticket_assigned (assigned_to, status),
    INDEX idx_helpdesk_ticket_created (created_at),
    INDEX idx_helpdesk_ticket_resolved (resolved_at)
  )`,

  `CREATE TABLE IF NOT EXISTS helpdesk_messages (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ticket_id INT NOT NULL,
    sender_id INT NOT NULL,
    sender_employee_id INT NULL,
    message TEXT NOT NULL,
    is_internal TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_helpdesk_message_ticket (ticket_id, created_at),
    INDEX idx_helpdesk_message_sender (sender_id),
    INDEX idx_helpdesk_message_internal (ticket_id, is_internal)
  )`,

  `CREATE TABLE IF NOT EXISTS helpdesk_attachments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ticket_id INT NOT NULL,
    message_id INT NULL,
    uploaded_by INT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    storage_provider VARCHAR(24) NULL,
    storage_key VARCHAR(255) NOT NULL,
    storage_file_id VARCHAR(255) NULL,
    file_type VARCHAR(120) NULL,
    file_size INT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_helpdesk_attachment_ticket (ticket_id, created_at),
    INDEX idx_helpdesk_attachment_message (message_id),
    INDEX idx_helpdesk_attachment_uploader (uploaded_by)
  )`,

  `CREATE TABLE IF NOT EXISTS helpdesk_activity (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ticket_id INT NOT NULL,
    performed_by INT NULL,
    activity_type VARCHAR(48) NOT NULL,
    old_value VARCHAR(255) NULL,
    new_value VARCHAR(255) NULL,
    description VARCHAR(500) NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_helpdesk_activity_ticket (ticket_id, created_at),
    INDEX idx_helpdesk_activity_actor (performed_by)
  )`,

  `CREATE TABLE IF NOT EXISTS helpdesk_assignments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    ticket_id INT NOT NULL,
    assigned_to INT NULL,
    assigned_by INT NULL,
    assigned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    note VARCHAR(255) NULL,
    INDEX idx_helpdesk_assignment_ticket (ticket_id, assigned_at),
    INDEX idx_helpdesk_assignment_agent (assigned_to, assigned_at)
  )`,
];

/**
 * Default categories from the Employee Helpdesk specification.
 * Names are unique, so seeding uses INSERT IGNORE and never overwrites an
 * administrator's edits or duplicates an existing category.
 */
export const DEFAULT_HELPDESK_CATEGORIES = [
  { name: 'Payroll & Salary', description: 'Salary, payslips, deductions and payment queries.', sort: 10, sensitive: 0 },
  { name: 'Leave & Attendance', description: 'Leave balances, attendance records and time-off questions.', sort: 20, sensitive: 0 },
  { name: 'Employee Documents', description: 'Letters, certificates, contracts and personal records.', sort: 30, sensitive: 0 },
  { name: 'Employment Verification', description: 'Employment, income and background verification requests.', sort: 40, sensitive: 0 },
  { name: 'Benefits & Insurance', description: 'Health cover, benefits eligibility and claims support.', sort: 50, sensitive: 0 },
  { name: 'Workplace Issues', description: 'Workplace facilities, environment and day-to-day concerns.', sort: 60, sensitive: 0 },
  { name: 'Policy Clarification', description: 'Questions about company policy, process or guidelines.', sort: 70, sensitive: 0 },
  { name: 'IT & Access Assistance', description: 'System access, accounts, equipment and IT support.', sort: 80, sensitive: 0 },
  { name: 'Recruitment & Hiring', description: 'Referrals, hiring process and recruitment queries.', sort: 90, sensitive: 0 },
  { name: 'General HR Query', description: 'Any other people-related question for the HR team.', sort: 100, sensitive: 0 },
  { name: 'Complaint & Grievance', description: 'Sensitive workplace complaints and formal grievances.', sort: 110, sensitive: 1 },
  { name: 'Other', description: 'Anything that does not fit the categories above.', sort: 120, sensitive: 0 },
];
