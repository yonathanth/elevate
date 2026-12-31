import { attendance, isSalesRole, salesLevel } from './staff-metrics';

const week = { from: '2026-10-05', to: '2026-10-11', since: '2026-01-01', today: '2026-10-20' }; // Mon..Sun
const days = (...d: number[]) => new Set(d.map((n) => `2026-10-${String(n).padStart(2, '0')}`));
const MON_SAT = [1, 2, 3, 4, 5, 6];

describe('staff attendance', () => {
  it('rates days come against work days, leaving days off out', () => {
    expect(attendance(days(5, 6, 7, 8, 9, 10), MON_SAT, week)).toEqual({ present: 6, expected: 6, missed: 0, rate: 100, level: 'good' });
    expect(attendance(days(5, 6, 7, 8, 9), MON_SAT, week)).toMatchObject({ missed: 1, rate: 83, level: 'fair' });
    // Coming on Sunday is a day present but does not make up for a missed one.
    expect(attendance(days(5, 6, 11), MON_SAT, week)).toMatchObject({ present: 3, missed: 4, level: 'poor' });
    expect(attendance(days(5, 7, 9), [1, 3, 5], week)).toMatchObject({ expected: 3, level: 'good' });
  });

  it('does not count today against someone who may still come', () => {
    const now = { ...week, today: '2026-10-07' };
    expect(attendance(days(5, 6), MON_SAT, now)).toMatchObject({ expected: 2, rate: 100 });
    expect(attendance(days(5, 6, 7), MON_SAT, now)).toMatchObject({ expected: 3, rate: 100 });
  });

  it('starts from the day they joined, and rates nobody on no days', () => {
    expect(attendance(days(9, 10), MON_SAT, { ...week, since: '2026-10-09' })).toMatchObject({ expected: 2, level: 'good' });
    expect(attendance(new Set(), MON_SAT, { ...week, since: '2026-10-12' })).toMatchObject({ expected: 0, rate: null, level: null });
  });
});

describe('sales', () => {
  it('scales the 30-day target to the days looked at', () => {
    expect(salesLevel(10, 10, 30)).toBe('good');
    expect(salesLevel(5, 10, 30)).toBe('fair');
    expect(salesLevel(4, 10, 30)).toBe('poor');
    expect(salesLevel(3, 10, 7)).toBe('good');
  });

  it('knows a sales role by name', () => {
    expect(['Sales', 'sales person', 'Head of Sales', 'Salesperson'].every(isSalesRole)).toBe(true);
    expect([null, 'Trainer', 'Wholesaler'].some(isSalesRole)).toBe(false);
  });
});
