// This file must not import `moment-timezone` itself, or a module that imports it: the full
// package loads the data of all zones into the same `moment`.
import plainMoment from 'moment';
import latest from 'moment-timezone/data/packed/latest.json';
import moment, { UTC_LINK, UTC_ZONE } from './momentTimezoneUtc';

// Timestamps of a chart over time (`dayTimestamp()` of src/format.ts gives UTC midnight), and
// two times within a day.
const TIMESTAMPS = [
  Date.UTC(2024, 1, 29),
  Date.UTC(2026, 0, 1),
  Date.UTC(2026, 2, 29, 1, 30),
  Date.UTC(2026, 9, 25, 0, 59, 59),
  Date.UTC(2026, 10, 18),
  Date.UTC(2026, 11, 31),
];
const UNITS = ['year', 'month', 'week', 'day', 'hour'] as const;

describe('momentTimezoneUtc', () => {
  it('holds the zone UTC and no other zone', () => {
    expect(moment.tz.names()).toEqual(['Etc/UTC', 'UTC']);
  });

  it('has the data of UTC of the package', () => {
    expect(latest.zones).toContain(UTC_ZONE);
    expect(latest.links).toContain(UTC_LINK);
  });

  it('gives each time in UTC without a console error', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      for (const timestamp of TIMESTAMPS) {
        const inZone = moment.tz(timestamp, 'UTC');
        const utc = plainMoment.utc(timestamp);
        expect(inZone.utcOffset()).toBe(0);
        expect(inZone.format()).toBe(utc.format());
        for (const unit of UNITS) {
          // The ticks of a time axis start at the start of a unit.
          expect(inZone.clone().startOf(unit).valueOf()).toBe(utc.clone().startOf(unit).valueOf());
          expect(inZone.clone().add(1, unit).valueOf()).toBe(utc.clone().add(1, unit).valueOf());
        }
      }
      // A date of the calendar, as the time axis of a chart builds it.
      expect(moment.tz({ year: 2026, month: 10, day: 1 }, 'UTC').valueOf()).toBe(Date.UTC(2026, 10, 1));
      expect(error).not.toHaveBeenCalled();
    } finally {
      error.mockRestore();
    }
  });

  it('writes a console error for a zone without data', () => {
    // This is why a chart with a different zone needs the data of that zone in the module.
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      moment.tz(TIMESTAMPS[0], 'Europe/Vienna');
      expect(error).toHaveBeenCalledWith(expect.stringContaining('Moment Timezone has no data for Europe/Vienna'));
    } finally {
      error.mockRestore();
    }
  });
});
