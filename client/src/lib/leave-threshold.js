export function calculateLeaveUsageTotal(startDate, endDate, cumulativeDays, cumulativeYear) {
  const total = Number(cumulativeDays) || 0;
  const [startYear, startMonth, startDay] = String(startDate || '').split('-').map(Number);
  const [endYear, endMonth, endDay] = String(endDate || '').split('-').map(Number);

  if (
    !startYear || !startMonth || !startDay || !endYear || !endMonth || !endDay
    || startYear !== Number(cumulativeYear)
  ) {
    return total;
  }

  let requestDays = 0;
  const current = new Date(startYear, startMonth - 1, startDay);
  const end = new Date(endYear, endMonth - 1, endDay);
  while (current <= end) {
    if (current.getDay() !== 0 && current.getDay() !== 6) requestDays++;
    current.setDate(current.getDate() + 1);
  }

  return total + requestDays;
}

export const reachesLeaveThreshold = (...args) => calculateLeaveUsageTotal(...args) >= 3;
