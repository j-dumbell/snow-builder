import { describe, expect, it } from 'vitest';
import { assertValidNumberArgs, sBinary, sFloat, sNumber } from './sf-types';

describe('assertValidNumberArgs', () => {
  it.each([
    [1, 0],
    [38, 0],
    [38, 38],
    [10, 5],
  ])('accepts NUMBER(%i,%i)', (precision, scale) => {
    expect(() => assertValidNumberArgs(precision, scale)).not.toThrow();
  });

  it.each([[0], [39], [-1], [1.5], [NaN]])(
    'rejects precision %s',
    (precision) => {
      expect(() => assertValidNumberArgs(precision, 0)).toThrow(
        /NUMBER precision must be an integer from 1 to 38/,
      );
    },
  );

  it.each([
    [5, 10],
    [1, 2],
    [38, -1],
    [10, 2.5],
  ])('rejects NUMBER(%s,%s) scale', (precision, scale) => {
    expect(() => assertValidNumberArgs(precision, scale)).toThrow(
      /NUMBER scale must be an integer from 0 to the precision/,
    );
  });
});

describe('sNumber', () => {
  it('throws on invalid arguments that bypass the types', () => {
    // Simulates a plain JS caller or a cast.
    const bad = sNumber as (p: number, s: number) => unknown;
    expect(() => bad(5, 10)).toThrow(RangeError);
    expect(() => bad(0, 0)).toThrow(RangeError);
  });

  it('builds the column config', () => {
    expect(sNumber(15, 2)).toMatchObject({
      _tag: 'number',
      precision: 15,
      scale: 2,
      nullable: true,
    });
    expect(sNumber(15, 2).notNull()).toEqual({
      _tag: 'number',
      precision: 15,
      scale: 2,
      nullable: false,
    });
  });
});

describe('sFloat', () => {
  it('builds the column config', () => {
    expect(sFloat()).toMatchObject({ _tag: 'float', nullable: true });
    expect(sFloat().notNull()).toEqual({ _tag: 'float', nullable: false });
  });
});

describe('sBinary', () => {
  it('builds the column config', () => {
    expect(sBinary()).toMatchObject({ _tag: 'binary', nullable: true });
    expect(sBinary(16).notNull()).toEqual({
      _tag: 'binary',
      length: 16,
      nullable: false,
    });
  });
});
