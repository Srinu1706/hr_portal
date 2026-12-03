import { describe, expect, it } from 'vitest';
import { calculateLeaveUsageTotal, reachesLeaveThreshold } from '../../client/src/lib/leave-threshold.js';

describe('leave usage threshold calculation', () => {
  const year = new Date().getFullYear();

  it('shows the calculated resulting total instead of a fixed threshold', () => {
    expect(calculateLeaveUsageTotal(`${year}-06-01`, `${year}-06-01`, 7, year)).toBe(8);
    expect(reachesLeaveThreshold(`${year}-06-01`, `${year}-06-01`, 7, year)).toBe(true);
  });

  it('counts weekdays only, matching the server leave-day calculation', () => {
    const saturday = new Date(year, 5, 1);
    while (saturday.getDay() !== 6) saturday.setDate(saturday.getDate() + 1);
    const sunday = new Date(saturday);
    sunday.setDate(sunday.getDate() + 1);
    const monday = new Date(sunday);
    monday.setDate(monday.getDate() + 1);
    const dateString = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

    expect(calculateLeaveUsageTotal(dateString(saturday), dateString(sunday), 2, year)).toBe(2);
    expect(reachesLeaveThreshold(dateString(monday), dateString(monday), 2, year)).toBe(true);
  });

  it('does not add requests outside the year counted by the server notification', () => {
    expect(calculateLeaveUsageTotal(`${year + 1}-01-04`, `${year + 1}-01-04`, 2, year)).toBe(2);
    expect(reachesLeaveThreshold(`${year + 1}-01-04`, `${year + 1}-01-04`, 2, year)).toBe(false);
  });
});
