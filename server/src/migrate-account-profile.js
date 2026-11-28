import pool from './db.js';

async function migrate() {
  const conn = await pool.getConnection();
  try {
    const columns = [
      ['father_name', 'VARCHAR(100) NULL'],
      ['mother_name', 'VARCHAR(100) NULL'],
      ['emergency_contact_number', 'VARCHAR(30) NULL'],
    ];

    for (const [column, definition] of columns) {
      const [[result]] = await conn.query(
        `SELECT COUNT(*) AS count FROM information_schema.columns
         WHERE table_schema = DATABASE() AND table_name = 'hrm_employees' AND column_name = ?`,
        [column]
      );
      if (!Number(result.count)) {
        await conn.query(`ALTER TABLE hrm_employees ADD COLUMN ${column} ${definition}`);
        console.log(`   • Added hrm_employees.${column}`);
      }
    }
    console.log('✓ Account profile migration complete.');
  } catch (error) {
    console.error('✗ Account profile migration failed:', error);
    process.exitCode = 1;
  } finally {
    conn.release();
    await pool.end();
  }
}

migrate();
