import pool from '../db.js';

export async function finalizeDueResignations({ db = pool, resignationId } = {}) {
  const [[dateRow]] = await db.query(
    "SELECT DATE_FORMAT(CURDATE(), '%Y-%m-%d') AS today"
  );
  if (!dateRow?.today) throw new Error('Could not determine today in the organization time zone.');

  const conditions = [
    "er.status = 'approved'",
    'er.approved_last_working_day < ?',
    "(e.status <> 'inactive' OR COALESCE(npr.status, '') <> 'completed')",
  ];
  const params = [dateRow.today];
  if (resignationId !== undefined) {
    conditions.push('er.id = ?');
    params.push(resignationId);
  }

  const [due] = await db.query(
    `SELECT er.id
     FROM employee_resignations er
     JOIN hrm_employees e ON e.id = er.employee_id
     LEFT JOIN notice_period_records npr ON npr.resignation_id = er.id
     WHERE ${conditions.join(' AND ')}
     ORDER BY er.id`,
    params
  );

  let finalized = 0;
  for (const { id } of due) {
    const conn = await db.getConnection();
    let transactionStarted = false;
    try {
      await conn.beginTransaction();
      transactionStarted = true;
      const [[eligible]] = await conn.query(
        `SELECT er.employee_id
         FROM employee_resignations er
         JOIN hrm_employees e ON e.id = er.employee_id
         LEFT JOIN notice_period_records npr ON npr.resignation_id = er.id
         WHERE er.id = ? AND er.status = 'approved'
           AND er.approved_last_working_day < ?
           AND (e.status <> 'inactive' OR COALESCE(npr.status, '') <> 'completed')
         FOR UPDATE`,
        [id, dateRow.today]
      );
      if (eligible) {
        await conn.query(
          "UPDATE hrm_employees SET status = 'inactive' WHERE id = ?",
          [eligible.employee_id]
        );
        await conn.query(
          "UPDATE notice_period_records SET status = 'completed' WHERE resignation_id = ?",
          [id]
        );
        finalized += 1;
      }
      await conn.commit();
      transactionStarted = false;
    } catch (err) {
      if (transactionStarted) await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  }

  return { finalized };
}
