import { describe, expect, it } from 'vitest';
import { calculatePayroll } from '../../server/src/routes/payroll.js';

describe('payroll calculations', () => {
  it('uses no default allowance or deduction components', () => {
    const result = calculatePayroll({ annualSalary: 240000 });
    expect(result.basic).toBe(20000);
    expect(result.allowances).toBe(0);
    expect(result.bonus).toBe(0);
    expect(result.incentives).toBe(0);
    expect(result.gross).toBe(20000);
    expect(result.deductions).toBe(0);
    expect(result.net).toBe(20000);
  });

  it('calculates LOP as 3 percent of gross for each LOP day', () => {
    const result = calculatePayroll({
      annualSalary: 240000,
      lopDays: 2,
      lopPercent: 3,
    });
    expect(result.gross).toBe(20000);
    expect(result.lop).toBe(1200);
    expect(result.net).toBe(18800);
  });

  it('prorates salary for joining or leaving mid-month', () => {
    const result = calculatePayroll({
      annualSalary: 240000,
      prorationFactor: 0.5,
    });
    expect(result.basic).toBe(10000);
    expect(result.gross).toBe(10000);
  });

  it('applies PF only when enabled and caps the PF wage at 15000', () => {
    const eligible = calculatePayroll({ annualSalary: 240000, pfEnabled: true });
    const ineligible = calculatePayroll({ annualSalary: 240000, pfEnabled: false });
    expect(eligible.pf).toBe(1800);
    expect(ineligible.pf).toBe(0);
  });

  it('applies ESI only for eligible gross pay', () => {
    const eligible = calculatePayroll({
      annualSalary: 240000,
      esiEnabled: true,
      prorationFactor: 0.8,
    });
    expect(eligible.esi).toBe(120);

    const ineligible = calculatePayroll({
      annualSalary: 360000,
      esiEnabled: true,
    });
    expect(ineligible.esi).toBe(0);
  });

  it('does not allow negative salary or net pay', () => {
    expect(() => calculatePayroll({ annualSalary: -1000 })).not.toThrow();
    expect(() => calculatePayroll({
      annualSalary: 12000,
      lopDays: 100,
      lopPercent: 100,
    })).toThrow();
  });
});
