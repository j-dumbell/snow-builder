import { describe, expect, test } from 'vitest';
import { QueryConfig } from './query-config';
import { selectCompile, sfTypeToSql, sqlFormat } from './select-compile';
import { Aliased, Ordered } from './expr';
import { SFType, ValidFirstCharAlias } from './util-types';

type TestConfig = {
  name: string;
  queryConfig: QueryConfig;
  expected: string;
};

const testConfigs: TestConfig[] = [
  {
    name: 'all configs',
    queryConfig: {
      from: 'users',
      fromAlias: 'u',
      joins: [
        {
          joinType: 'inner',
          table: 'orders',
          alias: 'o',
          leftField: 'u.userId',
          rightField: 'o.userId',
        },
      ],
      select: [
        'u.userId',
        'u.isVerified',
        new Aliased<SFType, ValidFirstCharAlias>('count()', 'cnt'),
      ],
      where: 'isVerified = true',
      groupBy: ['u.userId'],
      having: 'COUNT() > 1',
      orderBy: [
        new Ordered('u.userId', 'desc'),
        new Ordered('u.isVerified', 'asc'),
      ],
      limit: 10,
    },
    expected: `
      SELECT count() cnt, u.isVerified, u.userId
      FROM users u
      INNER JOIN orders o
          ON u.userId = o.userId
      WHERE isVerified = true
      GROUP BY u.userId
      HAVING COUNT() > 1
      ORDER BY u.userId desc, u.isVerified asc
      LIMIT 10
    `,
  },

  {
    name: 'select only',
    queryConfig: {
      from: 'users',
      fromAlias: 'us',
      select: ['us.userId', 'us.some_field'],
    },
    expected: `
      SELECT us.some_field, us.userId
      FROM users us
    `,
  },

  {
    name: 'select, group by',
    queryConfig: {
      from: 'm_ints',
      fromAlias: 'm_',
      select: ['m_.id', new Aliased<number, 'totes'>('SUM(m_.total)', 'totes')],
      groupBy: ['m._id'],
    },
    expected: `
      SELECT m_.id, SUM(m_.total) totes
      FROM m_ints m_
      GROUP BY m._id
    `,
  },

  {
    name: 'where in, non-finite float values',
    queryConfig: {
      from: 'readings',
      fromAlias: 'r',
      select: ['r.id'],
      where: { expr1: 'r.value', op: 'in', expr2: [NaN, Infinity, -Infinity] },
    },
    expected: `
      SELECT r.id
      FROM readings r
      WHERE r.value in (CAST('NaN' AS FLOAT), CAST('inf' AS FLOAT), CAST('-inf' AS FLOAT))
    `,
  },

  {
    name: 'where in, binary values',
    queryConfig: {
      from: 'files',
      fromAlias: 'f',
      select: ['f.id'],
      where: {
        expr1: 'f.checksum',
        op: 'in',
        expr2: [Buffer.from([0xab, 0x01]), Buffer.from('Hi')],
      },
    },
    expected: `
      SELECT f.id
      FROM files f
      WHERE f.checksum in (TO_BINARY('ab01', 'HEX'), TO_BINARY('4869', 'HEX'))
    `,
  },
];

describe('selectCompile', () => {
  test.each(testConfigs)('$name', ({ queryConfig, expected }) => {
    const actual = selectCompile(queryConfig);
    expect(actual).toEqual(sqlFormat(expected));
  });
});

describe('sfTypeToSql', () => {
  test.each([
    [1.5, '1.5'],
    [-1.5e-7, '-1.5e-7'],
    [1e21, '1e+21'],
    [NaN, `CAST('NaN' AS FLOAT)`],
    [Infinity, `CAST('inf' AS FLOAT)`],
    [-Infinity, `CAST('-inf' AS FLOAT)`],
    [Buffer.from('Hello'), `TO_BINARY('48656c6c6f', 'HEX')`],
    [Buffer.alloc(0), `TO_BINARY('', 'HEX')`],
    [
      Buffer.from("'); DROP TABLE x; --"),
      `TO_BINARY('27293b2044524f50205441424c4520783b202d2d', 'HEX')`,
    ],
  ])('renders %s as %s', (value, expected) => {
    expect(sfTypeToSql(value)).toEqual(expected);
  });
});
