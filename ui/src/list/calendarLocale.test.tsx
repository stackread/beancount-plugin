// The locale of the calendar must not change the charts: `@elastic/charts` uses moment too (spec
// #451, "German calendar"). The test draws a chart before and after the import of the locale, and
// compares each text that the chart draws on its canvas.
import { expect, it, vi } from 'vitest';
import { cleanup, waitFor } from '@testing-library/react';
import { Axis, Chart, LineSeries, Position, ScaleType, timeFormatter } from '@elastic/charts';
import moment from 'moment';
import { renderWithEui } from '../test/renderWithEui';
import { stubChartSize } from '../test/chartSize';

stubChartSize();
// In Node, the charts use the CommonJS copy of moment. This file registers the locale on that copy,
// as `dist/` does on the one copy of the page (calendarLocaleBundle.test.ts).
vi.mock('moment/dist/locale/de-at', () => import('moment/locale/de-at'));
// jsdom has no Path2D: the chart draws its line with it.
vi.stubGlobal('Path2D', class {});

const DAYS = ['2026-01-05', '2026-03-10', '2026-05-20', '2026-12-31'].map((day) => ({ x: Date.parse(day), y: 1 }));

/** The texts that a chart draws: the ticks of its time axis, or the ticks that `timeFormatter` of the charts writes with moment. */
async function axisTexts(xScaleType: typeof ScaleType.Time | typeof ScaleType.Linear): Promise<string[]> {
  const texts: string[] = [];
  const context: unknown = new Proxy(
    {},
    {
      get: (target: Record<string | symbol, unknown>, name) => {
        if (name === 'fillText') return (text: string) => texts.push(text);
        if (name === 'measureText') return () => ({ width: 20, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 });
        if (name === 'canvas') return document.createElement('canvas');
        return target[name] ?? (() => context);
      },
      set: (target: Record<string | symbol, unknown>, name, value) => {
        target[name] = value;
        return true;
      },
    },
  );
  const original = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = (() => context) as unknown as typeof original;
  try {
    renderWithEui(
      <Chart size={[800, 280]}>
        <Axis id="time" position={Position.Bottom} tickFormat={timeFormatter('MMMM dddd')} />
        <Axis id="value" position={Position.Left} />
        <LineSeries id="line" xScaleType={xScaleType} yScaleType={ScaleType.Linear} xAccessor="x" yAccessors={['y']} data={DAYS} />
      </Chart>,
    );
    await waitFor(() => expect(texts.length).toBeGreaterThan(3));
    return [...new Set(texts)];
  } finally {
    HTMLCanvasElement.prototype.getContext = original;
    cleanup();
  }
}

it('keeps the texts on the axes of a chart and the global locale of moment', async () => {
  const before = { time: await axisTexts(ScaleType.Time), moment: await axisTexts(ScaleType.Linear) };
  expect(before.time).toEqual(expect.arrayContaining(['Apr', 'Jul', 'Oct']));
  expect(before.moment.join(' ')).toMatch(/January|March|May/);
  expect(moment.locales()).not.toContain('de-at');

  const { CALENDAR_LOCALE } = await import('./calendarLocale');
  expect(moment('2026-01-05').locale(CALENDAR_LOCALE).format('dddd, D. MMMM')).toBe('Montag, 5. Jänner');
  expect(moment.localeData(CALENDAR_LOCALE).firstDayOfWeek()).toBe(1);

  expect(moment.locale()).toBe('en');
  expect({ time: await axisTexts(ScaleType.Time), moment: await axisTexts(ScaleType.Linear) }).toEqual(before);
});
