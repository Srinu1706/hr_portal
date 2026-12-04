const dateKey = (value) => String(value || '').slice(0, 10);
export const ATTENDANCE_CUTOFF_TIME = '10:00';

export function isAfterAttendanceCutoff(value) {
  const [hour, minute] = String(value || '').split(':').map(Number);
  const [cutoffHour, cutoffMinute] = ATTENDANCE_CUTOFF_TIME.split(':').map(Number);
  return hour > cutoffHour || (hour === cutoffHour && minute > cutoffMinute);
}

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

function dateRange(first, last) {
  const dates = [];
  const current = new Date(`${first}T00:00:00.000Z`);
  const end = new Date(`${last}T00:00:00.000Z`);
  while (current <= end) {
    dates.push(current.toISOString().slice(0, 10));
    current.setUTCDate(current.getUTCDate() + 1);
  }
  return dates;
}

export function calculateAttendanceMetrics({
  joinDate,
  periodStart,
  periodEnd,
  currentDate,
  currentTime,
  attendanceRows = [],
  leaveRows = [],
  holidays = [],
} = {}) {
  const first = dateKey(periodStart);
  const last = dateKey(periodEnd);
  const joined = dateKey(joinDate);
  if (!isValidDate(first) || !isValidDate(last) || first > last) {
    return { attendanceRate: null, daysRecorded: 0, presentDays: 0, eligibleWorkingDays: 0, late: 0, absent: 0 };
  }

  const start = isValidDate(joined) && joined > first ? joined : first;
  const validAttendanceRows = attendanceRows.filter((row) => {
    const date = dateKey(row.date);
    return isValidDate(date) && date >= start && date <= last;
  });
  const attendanceByDate = new Map(validAttendanceRows.map((row) => [dateKey(row.date), row]));
  const approvedLeaves = leaveRows
    .filter((leave) => leave.status === 'approved')
    .map((leave) => [dateKey(leave.start_date), dateKey(leave.end_date)])
    .filter(([leaveStart, leaveEnd]) =>
      isValidDate(leaveStart) && isValidDate(leaveEnd) && leaveStart <= leaveEnd
    );
  const holidayDates = new Set(holidays.map(dateKey).filter(isValidDate));
  let eligibleWorkingDays = 0;
  let presentDays = 0;

  for (const date of dateRange(start, last)) {
    const weekday = new Date(`${date}T00:00:00.000Z`).getUTCDay();
    if (weekday === 0 || weekday === 6 || holidayDates.has(date)) continue;
    if (approvedLeaves.some(([leaveStart, leaveEnd]) => date >= leaveStart && date <= leaveEnd)) continue;

    const attendance = attendanceByDate.get(date);
    if (date === dateKey(currentDate)) {
      const checkedIn = Boolean(attendance?.check_in);
      const markedAbsentAfterCutoff = attendance?.status === 'absent' && isAfterAttendanceCutoff(currentTime);
      if (!checkedIn && !markedAbsentAfterCutoff) continue;
    }

    eligibleWorkingDays += 1;
    const status = attendance?.status;
    if (['present', 'late', 'remote'].includes(status)) presentDays += 1;
    else if (status === 'half-day') presentDays += 0.5;
  }

  const daysRecorded = validAttendanceRows.length;
  const attendanceRate = daysRecorded && eligibleWorkingDays
    ? Math.round((presentDays / eligibleWorkingDays) * 100)
    : null;

  return {
    attendanceRate,
    daysRecorded,
    presentDays,
    eligibleWorkingDays,
    late: validAttendanceRows.filter((row) => row.status === 'late').length,
    absent: validAttendanceRows.filter((row) => row.status === 'absent').length,
  };
}
