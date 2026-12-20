import { describe, expect, it } from 'vitest';
import { createCompile } from './create-compile';
import { sqlFormat } from './select-compile';
import { TConfig } from './util-types';

describe('createCompile', () => {
  it('should produce the correct DDL', () => {
    const tConfig: TConfig = {
      tRef: { db: 'foo', schema: 'bar', table: 'blah' },
      tSchema: {
        string_col: { _tag: 'varchar', length: 10, nullable: true },
        col_num: { _tag: 'number', precision: 15, scale: 10, nullable: false },
        floaty: { _tag: 'float', nullable: true },
        booly: { _tag: 'boolean', nullable: true },
        date_col: { _tag: 'date', nullable: false },
        datetime_col: { _tag: 'timestamp', tz: 'LTZ', nullable: true },
        timey: { _tag: 'time', nullable: false },
      },
    };
    const actual = createCompile(tConfig, true);
    const expected = `
        CREATE OR REPLACE TABLE foo.bar.blah (
            string_col VARCHAR(10),
            col_num NUMBER(15,10) NOT NULL,
            floaty FLOAT,
            booly BOOLEAN,
            date_col DATE NOT NULL,
            datetime_col TIMESTAMP_LTZ,
            timey TIME NOT NULL
        );
    `;
    expect(actual).toEqual(sqlFormat(expected));
  });

  it('should keep a TIME precision of 0', () => {
    const tConfig: TConfig = {
      tRef: { db: 'foo', schema: 'bar', table: 'blah' },
      tSchema: {
        time_default: { _tag: 'time', nullable: true },
        time_zero: { _tag: 'time', precision: 0, nullable: true },
        time_three: { _tag: 'time', precision: 3, nullable: true },
      },
    };
    const actual = createCompile(tConfig, false);
    const expected = `
        CREATE TABLE foo.bar.blah (
            time_default TIME,
            time_zero TIME(0),
            time_three TIME(3)
        );
    `;
    expect(actual).toEqual(sqlFormat(expected));
  });

  it('should emit a VARCHAR length whenever one is given', () => {
    const tConfig: TConfig = {
      tRef: { db: 'foo', schema: 'bar', table: 'blah' },
      tSchema: {
        varchar_default: { _tag: 'varchar', nullable: true },
        varchar_zero: { _tag: 'varchar', length: 0, nullable: true },
      },
    };
    const actual = createCompile(tConfig, false);
    const expected = `
        CREATE TABLE foo.bar.blah (
            varchar_default VARCHAR,
            varchar_zero VARCHAR(0)
        );
    `;
    expect(actual).toEqual(sqlFormat(expected));
  });

  it('should emit BINARY with and without a length', () => {
    const tConfig: TConfig = {
      tRef: { db: 'foo', schema: 'bar', table: 'blah' },
      tSchema: {
        bin_default: { _tag: 'binary', nullable: true },
        bin_sized: { _tag: 'binary', length: 16, nullable: false },
      },
    };
    const actual = createCompile(tConfig, false);
    const expected = `
        CREATE TABLE foo.bar.blah (
            bin_default BINARY,
            bin_sized BINARY(16) NOT NULL
        );
    `;
    expect(actual).toEqual(sqlFormat(expected));
  });

  it('should reject a hand-written NUMBER config Snowflake would refuse', () => {
    const tConfig = {
      tRef: { db: 'foo', schema: 'bar', table: 'blah' },
      tSchema: {
        col_num: { _tag: 'number', precision: 5, scale: 10, nullable: true },
      },
    } as TConfig;
    expect(() => createCompile(tConfig, false)).toThrow(
      /NUMBER scale must be an integer from 0 to the precision \(5\)/,
    );
  });
});
