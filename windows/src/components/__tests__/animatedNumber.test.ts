import { describe, expect, it } from 'vitest';
import { formatParsedMetricValue, parseFormattedMetric } from '../AnimatedNumber';

describe('AnimatedNumber metric parsing & formatting', () => {
  it('parses currency values with prefix and suffix symbols', () => {
    const uah = parseFormattedMetric('32 500 ₴');
    expect(uah).not.toBeNull();
    expect(uah?.prefix).toBe('');
    expect(uah?.number).toBe(32500);
    expect(uah?.decimals).toBe(0);
    expect(uah?.suffix).toBe(' ₴');
    expect(uah?.usesGrouping).toBe(true);
    expect(formatParsedMetricValue(uah!, 32500)).toBe('32 500 ₴');

    const usd = parseFormattedMetric('$32 500');
    expect(usd).not.toBeNull();
    expect(usd?.prefix).toBe('$');
    expect(usd?.number).toBe(32500);
    expect(formatParsedMetricValue(usd!, 32500)).toBe('$32 500');

    const signedUsd = parseFormattedMetric('+$1 500');
    expect(signedUsd?.prefix).toBe('+$');
    expect(formatParsedMetricValue(signedUsd!, 1500)).toBe('+$1 500');

    const negEur = parseFormattedMetric('−500 €');
    expect(negEur?.prefix).toBe('−');
    expect(negEur?.suffix).toBe(' €');
    expect(formatParsedMetricValue(negEur!, 500)).toBe('−500 €');
    expect(formatParsedMetricValue(negEur!, 0)).toBe('0 €');

    expect(formatParsedMetricValue(signedUsd!, 0)).toBe('$0');
    expect(formatParsedMetricValue(uah!, Number.NaN)).toBe('0 ₴');
  });

  it('parses percentages, integers and rejects non-numeric strings', () => {
    const pct = parseFormattedMetric('+23.8%');
    expect(pct?.prefix).toBe('+');
    expect(pct?.decimals).toBe(1);
    expect(pct?.suffix).toBe('%');
    expect(formatParsedMetricValue(pct!, 23.8)).toBe('+23.8%');

    const zero = parseFormattedMetric('0');
    expect(zero?.number).toBe(0);
    expect(formatParsedMetricValue(zero!, 0)).toBe('0');

    expect(parseFormattedMetric('—')).toBeNull();
    expect(parseFormattedMetric('')).toBeNull();
  });
});
