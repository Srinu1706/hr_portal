-- Aurora HR — Phase 8 Employee Helpdesk & HR Requests
-- Safe, additive and idempotent. Existing tables and data are never altered.

CREATE TABLE IF NOT EXISTS helpdesk_ticket_counters (
  year INT NOT NULL PRIMARY KEY,
  last_number INT NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS helpdesk_categories (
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
);

CREATE TABLE IF NOT EXISTS helpdesk_tickets (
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
);

CREATE TABLE IF NOT EXISTS helpdesk_messages (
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
);

CREATE TABLE IF NOT EXISTS helpdesk_attachments (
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
);

CREATE TABLE IF NOT EXISTS helpdesk_activity (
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
);

CREATE TABLE IF NOT EXISTS helpdesk_assignments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  ticket_id INT NOT NULL,
  assigned_to INT NULL,
  assigned_by INT NULL,
  assigned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  note VARCHAR(255) NULL,
  INDEX idx_helpdesk_assignment_ticket (ticket_id, assigned_at),
  INDEX idx_helpdesk_assignment_agent (assigned_to, assigned_at)
);

-- Default categories. INSERT IGNORE keeps existing categories and edits intact.
INSERT IGNORE INTO helpdesk_categories (name, description, active, is_sensitive, sort_order) VALUES
  ('Payroll & Salary', 'Salary, payslips, deductions and payment queries.', 1, 0, 10),
  ('Leave & Attendance', 'Leave balances, attendance records and time-off questions.', 1, 0, 20),
  ('Employee Documents', 'Letters, certificates, contracts and personal records.', 1, 0, 30),
  ('Employment Verification', 'Employment, income and background verification requests.', 1, 0, 40),
  ('Benefits & Insurance', 'Health cover, benefits eligibility and claims support.', 1, 0, 50),
  ('Workplace Issues', 'Workplace facilities, environment and day-to-day concerns.', 1, 0, 60),
  ('Policy Clarification', 'Questions about company policy, process or guidelines.', 1, 0, 70),
  ('IT & Access Assistance', 'System access, accounts, equipment and IT support.', 1, 0, 80),
  ('Recruitment & Hiring', 'Referrals, hiring process and recruitment queries.', 1, 0, 90),
  ('General HR Query', 'Any other people-related question for the HR team.', 1, 0, 100),
  ('Complaint & Grievance', 'Sensitive workplace complaints and formal grievances.', 1, 1, 110),
  ('Other', 'Anything that does not fit the categories above.', 1, 0, 120);

-- Helpdesk permission grants. INSERT IGNORE is safe to re-run.
INSERT IGNORE INTO hrm_role_permissions (role, permission) VALUES
  ('super_admin', 'helpdesk.dashboard'),
  ('super_admin', 'helpdesk.self'),
  ('super_admin', 'helpdesk.view_all'),
  ('super_admin', 'helpdesk.manage'),
  ('super_admin', 'helpdesk.assign'),
  ('super_admin', 'helpdesk.internal_notes'),
  ('super_admin', 'helpdesk.categories.manage'),
  ('super_admin', 'helpdesk.reports'),
  ('ceo', 'helpdesk.dashboard'),
  ('ceo', 'helpdesk.self'),
  ('ceo', 'helpdesk.view_all'),
  ('ceo', 'helpdesk.reports'),
  ('administration', 'helpdesk.dashboard'),
  ('administration', 'helpdesk.self'),
  ('administration', 'helpdesk.view_all'),
  ('administration', 'helpdesk.reports'),
  ('hr', 'helpdesk.dashboard'),
  ('hr', 'helpdesk.self'),
  ('hr', 'helpdesk.view_all'),
  ('hr', 'helpdesk.manage'),
  ('hr', 'helpdesk.assign'),
  ('hr', 'helpdesk.internal_notes'),
  ('hr', 'helpdesk.categories.manage'),
  ('hr', 'helpdesk.reports'),
  ('employee', 'helpdesk.dashboard'),
  ('employee', 'helpdesk.self');
