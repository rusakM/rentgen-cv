import { describe, expect, it } from 'vitest';
import { getScoreTone } from '../../../helpers/formatters';

describe('getScoreTone', () => {
  it('returns critical for scores between 0 and 49', () => {
    expect(getScoreTone(0)).toBe('critical');
    expect(getScoreTone(49)).toBe('critical');
  });

  it('returns warning for scores between 50 and 74', () => {
    expect(getScoreTone(50)).toBe('warning');
    expect(getScoreTone(74)).toBe('warning');
  });

  it('returns good for scores between 75 and 100', () => {
    expect(getScoreTone(75)).toBe('good');
    expect(getScoreTone(100)).toBe('good');
  });
});
