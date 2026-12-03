import {
  addDays,
  gymDay,
  gymDayRange,
  gymDayStart,
  gymMonthStart,
} from './gym-time';

describe('gym time (Africa/Addis_Ababa, UTC+3)', () => {
  const tz = 'Africa/Addis_Ababa';

  it('starts a gym day at local midnight', () => {
    expect(gymDayStart('2026-11-03', tz).toISOString()).toBe(
      '2026-11-02T21:00:00.000Z',
    );
  });

  it('puts an early-morning moment on the gym day, not the UTC one', () => {
    // 01:30 on the 3rd in Addis is 22:30 on the 2nd in UTC.
    expect(gymDay(new Date('2026-11-02T22:30:00Z'), tz)).toBe('2026-11-03');
  });

  it('covers whole gym days, end exclusive', () => {
    process.env.APP_TIMEZONE = tz;
    const { start, end } = gymDayRange('2026-11-01', '2026-11-30');
    expect(start?.toISOString()).toBe('2026-10-31T21:00:00.000Z');
    expect(end?.toISOString()).toBe('2026-11-30T21:00:00.000Z');
  });

  it('adds days across month ends and takes the date part of an ISO string', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01');
    expect(addDays('2026-03-01T10:00:00Z', -1)).toBe('2026-02-28');
  });

  it("finds this and last month's start in gym time", () => {
    process.env.APP_TIMEZONE = tz;
    // 1 Dec 01:00 in Addis = 30 Nov 22:00 UTC: already December at the gym.
    const now = new Date('2026-11-30T22:00:00Z');
    expect(gymMonthStart(0, now).toISOString()).toBe(
      '2026-11-30T21:00:00.000Z',
    );
    expect(gymMonthStart(1, now).toISOString()).toBe(
      '2026-10-31T21:00:00.000Z',
    );
  });
});
