import pool from '../db.js';
import { ApiError } from '../utils.js';

/**
 * Employee Helpdesk service.
 *
 * Central place for the ticket vocabulary, ticket-number generation, activity
 * logging, notifications and report helpers. Notifications reuse the existing
 * hrm_notifications table and its recipient + dedupe unique key, so the
 * helpdesk never introduces a second notification system.
 */

export const HELPDESK_STATUSES = [
  { key: 'open', label: 'Open', tone: 'sky' },
  { key: 'in_progress', label: 'In Progress', tone: 'indigo' },
  { key: 'waiting_for_employee', label: 'Waiting for Employee', tone: 'amber' },
  { key: 'resolved', label: 'Resolved', tone: 'emerald' },
  { key: 'closed', label: 'Closed', tone: 'slate' },
  { key: 'reopened', label: 'Reopened', tone: 'rose' },
];

export const HELPDESK_STATUS_KEYS = HELPDESK_STATUSES.map((s) => s.key);

export const HELPDESK_PRIORITIES = [
  { key: 'low', label: 'Low', tone: 'slate', weight: 1 },
  { key: 'normal', label: 'Normal', tone: 'sky', weight: 2 },
  { key: 'high', label: 'High', tone: 'amber', weight: 3 },
  { key: 'urgent', label: 'Urgent', tone: 'rose', weight: 4 },
];

export const HELPDESK_PRIORITY_KEYS = HELPDESK_PRIORITIES.map((p) => p.key);

export const HELPDESK_REQUEST_TYPES = [
  { key: 'question', label: 'Question' },
  { key: 'request', label: 'Request' },
  { key: 'issue', label: 'Issue' },
  { key: 'complaint', label: 'Complaint' },
  { key: 'assistance', label: 'Assistance' },
];

export const HELPDESK_REQUEST_TYPE_KEYS = HELPDESK_REQUEST_TYPES.map((t) => t.key);

export const OPEN_STATUSES = ['open', 'in_progress', 'waiting_for_employee', 'reopened'];

export const statusLabel = (key) =>
  HELPDESK_STATUSES.find((s) => s.key === key)?.label || 'Open';

export const priorityLabel = (key) =>
  HELPDESK_PRIORITIES.find((p) => p.key === key)?.label || 'Normal';

export const requestTypeLabel = (key) =>
  HELPDESK_REQUEST_TYPES.find((t) => t.key === key)?.label || 'Request';

export const normalizeStatus = (value) => {
  const key = String(value || '').trim().toLowerCase();
  return HELPDESK_STATUS_KEYS.includes(key) ? key : null;
};

export const normalizePriority = (value) => {
  const key = String(value || '').trim().toLowerCase();
  return HELPDESK_PRIORITY_KEYS.includes(key) ? key : null;
};

export const normalizeRequestType = (value) => {
  const key = String(value || '').trim().toLowerCase();
  return HELPDESK_REQUEST_TYPE_KEYS.includes(key) ? key : null;
};

export function cleanText(value, max = 500) {
  if (value == null) return '';
  return String(value).replace(/\u0000/g, '').trim().slice(0, max);
}

/** Store timestamps in the same local wall-clock form the rest of Aurora uses. */
export function sqlDateTime(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function decorateTicket(row) {
  if (!row) return null;
  return {
    ...row,
    employee_name:
      row.employee_name ||
      `${row.first_name || ''} ${row.last_name || ''}`.trim() ||
      'Employee',
    category_name: row.category_name || 'Uncategorised',
    assigned_name: row.assigned_name || null,
    status_label: statusLabel(row.status),
    priority_label: priorityLabel(row.priority),
    request_type_label: requestTypeLabel(row.request_type),
    is_overdue: Boolean(
      OPEN_STATUSES.includes(row.status) &&
        row.created_at &&
        Date.now() - new Date(String(row.created_at).replace(' ', 'T')).getTime() > 3 * 24 * 60 * 60 * 1000
    ),
  };
}

/**
 * Allocate the next ticket number atomically.
 *
 * INSERT … ON DUPLICATE KEY UPDATE with LAST_INSERT_ID(expr) is a single
 * statement, so simultaneous submissions can never receive the same number.
 * The global UNIQUE key on helpdesk_tickets.ticket_number is the final guard.
 */
export async function nextTicketNumber(conn = pool) {
  const year = new Date().getFullYear();
  const [result] = await conn.query(
    `INSERT INTO helpdesk_ticket_counters (year, last_number)
     VALUES (?, 1)
     ON DUPLICATE KEY UPDATE last_number = LAST_INSERT_ID(last_number + 1)`,
    [year]
  );
  let number = Number(result?.insertId) || 0;
  if (!number) {
    const [[row]] = await conn.query(
      'SELECT last_number FROM helpdesk_ticket_counters WHERE year = ? LIMIT 1',
      [year]
    );
    number = Number(row?.last_number) || 1;
  }
  return `HR-${year}-${String(number).padStart(4, '0')}`;
}

export async function createActivity(ticketId, performedBy, activityType, { oldValue = null, newValue = null, description = null } = {}) {
  try {
    const [result] = await pool.query(
      `INSERT INTO helpdesk_activity
         (ticket_id, performed_by, activity_type, old_value, new_value, description)
       VALUES (?,?,?,?,?,?)`,
      [ticketId, performedBy || null, activityType, oldValue, newValue, description]
    );
    return result?.insertId || null;
  } catch (err) {
    console.error('Helpdesk activity log failed:', err.message);
    return null;
  }
}

/* ------------------------------------------------------------------ */
/*  Notifications — reused Aurora notification centre                  */
/* ------------------------------------------------------------------ */
async function insertNotification({ userId, category = 'helpdesk', permission, title, message, to, dedupe }) {
  try {
    await pool.query(
      `INSERT INTO hrm_notifications
         (recipient_user_id, category, visibility_permission, title, message, related_path, dedupe_key)
       VALUES (?,?,?,?,?,?,?)
       ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id)`,
      [
        userId,
        category,
        permission,
        String(title || 'Helpdesk update').slice(0, 180),
        String(message || '').replace(/\s+/g, ' ').trim().slice(0, 1000) || 'Open the helpdesk for details.',
        to || '/helpdesk/my',
        String(dedupe).slice(0, 191),
      ]
    );
  } catch (err) {
    // A notification failure must never roll back the ticket action.
    console.error('Helpdesk notification failed:', err.message);
  }
}

export async function notifyEmployeeUser(employeeId, { title, message, to = '/helpdesk/my', dedupe }) {
  if (!employeeId) return 0;
  const [rows] = await pool.query(
    'SELECT id FROM hrm_users WHERE employee_id = ? AND is_active = 1 LIMIT 1',
    [employeeId]
  );
  const userId = rows[0]?.id;
  if (!userId) return 0;
  await insertNotification({
    userId,
    permission: 'helpdesk.self',
    title,
    message,
    to,
    dedupe: `${dedupe}-${userId}`,
  });
  return 1;
}

export async function notifyAgents({ title, message, to = '/helpdesk/requests', dedupe, excludeUserId = null, sensitive = false }) {
  const sensitiveGuard = sensitive
    ? `AND EXISTS (
         SELECT 1 FROM hrm_role_permissions rp2
         WHERE rp2.role = u.role AND rp2.permission IN ('helpdesk.manage','helpdesk.internal_notes')
       )`
    : '';
  const [rows] = await pool.query(
    `SELECT DISTINCT u.id
     FROM hrm_users u
     WHERE u.is_active = 1
       AND (
         u.role = 'super_admin'
         OR EXISTS (
           SELECT 1 FROM hrm_role_permissions rp
           WHERE rp.role = u.role AND rp.permission = 'helpdesk.view_all'
         )
       )
       ${sensitiveGuard}`
  );
  let sent = 0;
  for (const row of rows) {
    if (excludeUserId && Number(row.id) === Number(excludeUserId)) continue;
    await insertNotification({
      userId: row.id,
      permission: 'helpdesk.view_all',
      title,
      message,
      to,
      dedupe: `${dedupe}-${row.id}`,
    });
    sent += 1;
  }
  return sent;
}

export async function notifyAssignedUser(userId, { title, message, to = '/helpdesk/requests', dedupe }) {
  if (!userId) return 0;
  await insertNotification({
    userId,
    permission: 'helpdesk.view_all',
    title,
    message,
    to,
    dedupe: `${dedupe}-${userId}`,
  });
  return 1;
}

export async function notifyNewTicket(ticket, { actorUserId = null } = {}) {
  await notifyEmployeeUser(ticket.employee_id, {
    title: `Request submitted · ${ticket.ticket_number}`,
    message: `${ticket.subject} — we have received your request and the HR team will follow up.`,
    dedupe: `hd-submitted-${ticket.id}`,
  });

  await notifyAgents({
    title: `New HR request · ${ticket.ticket_number}`,
    message: `${ticket.employee_name || 'An employee'} submitted “${ticket.subject}” (${priorityLabel(ticket.priority)}).`,
    dedupe: `hd-new-${ticket.id}`,
    excludeUserId: actorUserId,
    sensitive: Number(ticket.category_sensitive) === 1,
  });

  if (ticket.priority === 'urgent') {
    await notifyAgents({
      title: `Urgent HR request · ${ticket.ticket_number}`,
      message: `${ticket.employee_name || 'An employee'} needs urgent help: ${ticket.subject}`,
      dedupe: `hd-urgent-${ticket.id}`,
      excludeUserId: actorUserId,
      sensitive: Number(ticket.category_sensitive) === 1,
    });
  }
}

export async function notifyStatusChange(ticket, newStatus, actorUserId = null) {
  await notifyEmployeeUser(ticket.employee_id, {
    title: `Request ${statusLabel(newStatus).toLowerCase()} · ${ticket.ticket_number}`,
    message: `Your request “${ticket.subject}” is now ${statusLabel(newStatus)}.`,
    dedupe: `hd-status-${ticket.id}-${newStatus}-${Date.now()}`,
  });
  if (newStatus === 'reopened') {
    await notifyAgents({
      title: `Request reopened · ${ticket.ticket_number}`,
      message: `${ticket.employee_name || 'An employee'} reopened “${ticket.subject}”.`,
      dedupe: `hd-reopened-${ticket.id}-${Date.now()}`,
      excludeUserId: actorUserId,
      sensitive: Number(ticket.category_sensitive) === 1,
    });
  }
  if (ticket.assigned_to && Number(ticket.assigned_to) !== Number(actorUserId)) {
    await notifyAssignedUser(ticket.assigned_to, {
      title: `Assigned request updated · ${ticket.ticket_number}`,
      message: `“${ticket.subject}” is now ${statusLabel(newStatus)}.`,
      dedupe: `hd-assignee-status-${ticket.id}-${newStatus}-${Date.now()}`,
    });
  }
}

export async function notifyMessage(ticket, message, { isInternal = false, actorUserId = null, messageId = null } = {}) {
  if (isInternal) return;
  const senderIsOwner = Boolean(message?.sender_employee_id)
    && Number(message.sender_employee_id) === Number(ticket.employee_id);

  if (senderIsOwner) {
    await notifyAgents({
      title: `Employee replied · ${ticket.ticket_number}`,
      message: `${ticket.employee_name || 'An employee'} added a reply to “${ticket.subject}”.`,
      dedupe: `hd-employee-reply-${ticket.id}-${messageId || Date.now()}`,
      excludeUserId: actorUserId,
      sensitive: Number(ticket.category_sensitive) === 1,
    });
    if (ticket.assigned_to) {
      await notifyAssignedUser(ticket.assigned_to, {
        title: `Employee replied · ${ticket.ticket_number}`,
        message: `${ticket.employee_name || 'An employee'} replied to “${ticket.subject}”.`,
        dedupe: `hd-assignee-reply-${ticket.id}-${messageId || Date.now()}`,
      });
    }
  } else {
    await notifyEmployeeUser(ticket.employee_id, {
      title: `HR replied · ${ticket.ticket_number}`,
      message: `There is a new response on “${ticket.subject}”.`,
      dedupe: `hd-hr-reply-${ticket.id}-${messageId || Date.now()}`,
    });
  }
}

export async function notifyAssignment(ticket, assignmentId, assigneeName, actorUserId = null) {
  if (ticket.assigned_to) {
    await notifyAssignedUser(ticket.assigned_to, {
      title: `Request assigned to you · ${ticket.ticket_number}`,
      message: `“${ticket.subject}” from ${ticket.employee_name || 'an employee'} is now in your queue.`,
      dedupe: `hd-assigned-${ticket.id}-${assignmentId || Date.now()}`,
    });
  }
  await notifyEmployeeUser(ticket.employee_id, {
    title: `Request assigned · ${ticket.ticket_number}`,
    message: assigneeName
      ? `Your request “${ticket.subject}” is being handled by ${assigneeName}.`
      : `Your request “${ticket.subject}” has been assigned to the HR team.`,
    dedupe: `hd-employee-assigned-${ticket.id}-${assignmentId || Date.now()}`,
  });
  return actorUserId;
}

/* ------------------------------------------------------------------ */
/*  Reporting helpers                                                  */
/* ------------------------------------------------------------------ */
export function monthKeys(count = 6, from = new Date()) {
  const keys = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(from.getFullYear(), from.getMonth() - i, 1);
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return keys;
}

export function monthLabel(key) {
  if (!key) return '';
  const [y, m] = String(key).split('-').map(Number);
  if (!y || !m) return String(key);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function csvEscape(value) {
  const s = value == null ? '' : String(value);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(headers, rows) {
  return [headers.map(csvEscape).join(','), ...rows.map((row) => row.map(csvEscape).join(','))].join('\r\n');
}

export function assertTicketId(id) {
  const numeric = Number(id);
  if (!Number.isInteger(numeric) || numeric <= 0) throw new ApiError(400, 'Invalid ticket ID.');
  return numeric;
}
