/* eslint-disable @typescript-eslint/no-unused-vars */
import { describe, it } from 'vitest';
import { sBinary, sFloat, sNumber, sVarchar } from './sf-types';
import { OnlyNumber, TableFromConfig, TInsert } from './util-types';
import { Equal, Expect } from '../test/utils';

describe('sNumber types', () => {
  it('accepts valid precision and scale', () => {
    sNumber(38, 0);
    sNumber(38, 38);
    sNumber(1, 0);
    sNumber(5, 5);
  });

  it('compile error when precision is 0', () => {
    // @ts-expect-error - see test name
    sNumber(0, 0);
  });

  it('compile error when precision is above 38', () => {
    // @ts-expect-error - see test name
    sNumber(39, 0);
  });

  it('compile error when scale is greater than precision', () => {
    // @ts-expect-error - see test name
    sNumber(5, 10);
  });

  it('compile error when scale is one more than precision', () => {
    // @ts-expect-error - see test name
    sNumber(1, 2);
  });

  it('accepts any valid scale when precision is not a literal', () => {
    const precision = 10 as 10 | 20;
    sNumber(precision, 10);
  });
});

describe('sFloat types', () => {
  it('infers number, nullable unless notNull', () => {
    const tSchema = {
      a: sFloat(),
      b: sFloat().notNull(),
      c: sFloat<1.5 | 2.5>().notNull(),
    };
    type Actual = TableFromConfig<typeof tSchema>;
    type Assertion = Expect<
      Equal<Actual, { a: number | null; b: number; c: 1.5 | 2.5 }>
    >;
  });

  it('float columns count as numeric for OnlyNumber', () => {
    const tSchema = { f: sFloat(), s: sVarchar() };
    type Actual = OnlyNumber<TableFromConfig<typeof tSchema>>;
    type Assertion = Expect<Equal<Actual, 'f'>>;
  });
});

describe('sBinary types', () => {
  const tSchema = { a: sBinary(), b: sBinary(16).notNull() };

  it('infers Buffer, nullable unless notNull', () => {
    type Actual = TableFromConfig<typeof tSchema>;
    type Assertion = Expect<Equal<Actual, { a: Buffer | null; b: Buffer }>>;
  });

  it('requires notNull binary columns on insert', () => {
    // @ts-expect-error - b is required
    const missing: TInsert<typeof tSchema> = {};
    const ok: TInsert<typeof tSchema> = { b: Buffer.from('x') };
  });
});
