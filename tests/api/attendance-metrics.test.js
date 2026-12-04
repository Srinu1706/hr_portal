import { describe, expect, it } from 'vitest';
import { calculateAttendanceMetrics } from '../../server/src/attendance-metrics.js';

describe('employee attendance metrics', () => {
  it('counts only eligible working days after joining and excludes holidays, approved leave, weekends, and future dates', () => {
    const metrics = calculateAttendanceMetrics({
      joinDate: '2026-12-02',
      periodStart: '2026-12-01',
      periodEnd: '2026-12-07',
      attendanceRows: [
        { date: '2026-12-01', status: 'present' },
        { date: '2026-12-02', status: 'present' },
        { date: '2026-12-03', status: 'absent' },
        { date: '2026-12-08', status: 'present' },
      ],
      leaveRows: [{ start_date: '2026-12-07', end_date: '2026-12-07', status: 'approved' }],
      holidays: ['2026-12-04'],
    });

    expect(metrics).toMatchObject({
      attendanceRate: 50,
      daysRecorded: 2,
      presentDays: 1,
      eligibleWorkingDays: 2,
      absent: 1,
    });
  });

  it('does not report 100 percent when there are no attendance records or no eligible days', () => {
    expect(calculateAttendanceMetrics({
      joinDate: '2026-12-01',
      periodStart: '2026-12-01',
      periodEnd: '2026-12-04',
    }).attendanceRate).toBeNull();

    expect(calculateAttendanceMetrics({
      joinDate: '2026-12-05',
      periodStart: '2026-12-01',
      periodEnd: '2026-12-06',
      attendanceRows: [{ date: '2026-12-05', status: 'present' }],
    })).toMatchObject({ attendanceRate: null, eligibleWorkingDays: 0 });
  });

  it('counts half-days as half a present day and ignores unapproved leave', () => {
    const metrics = calculateAttendanceMetrics({
      joinDate: '2026-12-01',
      periodStart: '2026-12-01',
      periodEnd: '2026-12-03',
      attendanceRows: [{ date: '2026-12-01', status: 'half-day' }],
      leaveRows: [{ start_date: '2026-12-02', end_date: '2026-12-02', status: 'pending' }],
    });

    expect(metrics).toMatchObject({
      attendanceRate: 17,
      presentDays: 0.5,
      eligibleWorkingDays: 3,
    });
  });

  it('keeps today out until check-in or an absence marked after the cutoff', () => {
    const shared = {
      joinDate: '2026-12-04',
      periodStart: '2026-12-04',
      periodEnd: '2026-12-04',
      currentDate: '2026-12-04',
    };

    expect(calculateAttendanceMetrics({
      ...shared,
      currentTime: '09:59:00',
      attendanceRows: [{ date: '2026-12-04', status: 'absent' }],
    })).toMatchObject({ attendanceRate: null, eligibleWorkingDays: 0 });

    expect(calculateAttendanceMetrics({
      ...shared,
      currentTime: '09:59:00',
      attendanceRows: [{ date: '2026-12-04', status: 'present', check_in: '09:45:00' }],
    })).toMatchObject({ attendanceRate: 100, presentDays: 1, eligibleWorkingDays: 1 });

    expect(calculateAttendanceMetrics({
      ...shared,
      currentTime: '10:01:00',
      attendanceRows: [{ date: '2026-12-04', status: 'absent' }],
    })).toMatchObject({ attendanceRate: 0, presentDays: 0, eligibleWorkingDays: 1 });
  });
});
