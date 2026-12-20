import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { configure, Connection, createConnection } from 'snowflake-sdk';
import { currencies, dbConfig, readings } from '../test/fixtures';
import { Db } from './db';
import { seed } from '../test/seed';
import { getEnvOrThrow } from './utils';
import { destroy } from './sf-promise';
import { loadEnv } from '../test/env';
import { execute, findOne } from './sf-promise';
import { TInsert, TRef } from './util-types';
import { dbName, schemaName, whName } from '../test/config';

loadEnv();
configure({ logLevel: 'ERROR' });
vi.setConfig({ testTimeout: 20 * 1000 });

describe('SF IT', () => {
  let db: Db<typeof dbConfig>;
  let conn: Connection;

  beforeAll(async () => {
    conn = createConnection({
      account: getEnvOrThrow('ACCOUNT'),
      authenticator: 'PROGRAMMATIC_ACCESS_TOKEN',
      token: getEnvOrThrow('PAT'),
      warehouse: whName,
      database: dbName,
      schema: schemaName,
    });

    await seed(conn);
    db = new Db(conn, dbConfig);
  });

  afterAll(async () => {
    await destroy(conn);
  });

  describe('selectFrom', () => {
    describe('findOne', () => {
      it('leftJoin, where, groupBy', async () => {
        const actual = await db
          .selectFrom('orders', 'o')
          .leftJoin('users', 'u', 'o.user_id', 'u.user_id')
          .select((f) => [
            'o.user_id',
            f.count('*').as('num_trans'),
            f.sum('o.total').as('total_spend'),
          ])
          .where('o.user_id = 1')
          .groupBy('o.user_id')
          .findOne();

        const expected: typeof actual = {
          USER_ID: 1,
          NUM_TRANS: 2,
          TOTAL_SPEND: 24.66,
        };
        expect(actual).toEqual(expected);
      });

      it('where - no results', async () => {
        const actual = await db
          .selectFrom('users', 'us')
          .select(['us.email'])
          .where((f) => f.c(f.len('us.first_name'), '=', f.len('us.email')))
          .findOne();

        expect(actual).toEqual(undefined);
      });
    });

    describe('findMany', () => {
      it('inner join', async () => {
        const actual = await db
          .selectFrom('orders', 'o')
          .innerJoin('users', 'u', 'o.user_id', 'u.user_id')
          .select((f) => [
            'o.user_id',
            f.s('o.total').as('order_total'),
            'u.email',
            'u.last_name',
          ])
          .findMany();

        const expected: typeof actual = [
          {
            USER_ID: 1,
            ORDER_TOTAL: 19.5,
            EMAIL: 'jrogers@gmail.com',
            LAST_NAME: 'Rogers',
          },
          {
            USER_ID: 1,
            ORDER_TOTAL: 5.16,
            EMAIL: 'jrogers@gmail.com',
            LAST_NAME: 'Rogers',
          },
        ];
        expect(actual).toEqual(expected);
      });

      it('where - no results', async () => {
        const actual = await db
          .selectFrom('orders', 'ord')
          .select(['ord.user_id'])
          .where('ord.user_id', 'in', [100, 101])
          .findMany();

        expect(actual).toEqual([]);
      });

      it('subquery in join', async () => {
        const subquery = db
          .selectFrom('orders', 'o')
          .select((f) => ['o.user_id', f.sum('o.total').as('total_spend')])
          .where('o.user_id', '=', 1)
          .groupBy('o.user_id');

        const actual = await db
          .selectFrom('users', 'u')
          .innerJoin(subquery, 'sq', 'u.user_id', 'sq.USER_ID')
          .select(['u.user_id', 'u.first_name', 'sq.TOTAL_SPEND'])
          .findMany();

        const expected: typeof actual = [
          { USER_ID: 1, FIRST_NAME: 'James', TOTAL_SPEND: 24.66 },
        ];
        expect(actual).toEqual(expected);
      });

      it('subquery from select', async () => {
        const subquery = db
          .selectFrom('orders', 'o')
          .select((f) => ['o.user_id', f.sum('o.total').as('total_spend')])
          .where('o.user_id', '=', 1)
          .groupBy('o.user_id');

        const actual = await db
          .selectFrom(subquery, 'sq')
          .select((f) => [f.s('sq.TOTAL_SPEND').as('blah')])
          .findMany();

        expect(actual).toEqual([{ BLAH: 24.66 }]);
      });
    });

    describe('streamRows', () => {
      it('should stream all rows', async () => {
        const stream = db
          .selectFrom('order_items', 'oi')
          .select(['oi.sku', 'oi.line_total'])
          .orderBy((f) => [f.s('oi.sku').asc()])
          .streamRows();

        const actual: unknown[] = [];
        const expected = [
          { LINE_TOTAL: 2, SKU: 'batteries' },
          { LINE_TOTAL: 19.5, SKU: 'microwave' },
          { LINE_TOTAL: 3.16, SKU: 'paper' },
        ];

        for await (const chunk of stream) {
          actual.push(chunk);
        }

        expect(actual).toEqual(expected);
      });
    });
  });

  describe('insertInto', () => {
    afterEach(async () => {
      await execute(conn, 'TRUNCATE TABLE currencies');
    });

    describe('from records', () => {
      it('should insert records when non-empty', async () => {
        type Currency = TInsert<typeof currencies.tSchema>;

        const usd: Currency = {
          full_name: 'United States Dollar',
          created_date: new Date('2022-10-01'),
          created_ts: new Date(),
          max_denom: 100,
          is_active: true,
        };
        const gbp: Currency = {
          full_name: 'Great British Pound',
          created_date: new Date('2021-11-30'),
          created_ts: new Date(),
          is_active: false,
        };
        const toInsert: Currency[] = [usd, gbp];
        await db.insertInto('currencies', toInsert);

        const actual = await execute(conn, 'SELECT * FROM currencies;');
        const expected = [
          {
            FULL_NAME: usd.full_name,
            CREATED_DATE: usd.created_date,
            CREATED_TS: usd.created_ts,
            MAX_DENOM: usd.max_denom,
            IS_ACTIVE: usd.is_active,
          },
          {
            FULL_NAME: gbp.full_name,
            CREATED_DATE: gbp.created_date,
            CREATED_TS: gbp.created_ts,
            MAX_DENOM: null,
            IS_ACTIVE: gbp.is_active,
          },
        ];
        expect(actual).toEqual(expected);
      });

      it('should do nothing when no records are provided', async () => {
        await db.insertInto('currencies', []);

        const actual = await execute(conn, 'SELECT * FROM currencies;');
        expect(actual).toEqual([]);
      });
    });

    describe('from select', () => {
      it('currencies', async () => {
        const select = db
          .selectFrom('currencies', 'c')
          .select([
            'c.created_date',
            'c.created_ts',
            'c.full_name',
            'c.is_active',
            'c.max_denom',
          ]);

        await db.insertInto('currencies', select);
      });
    });
  });

  describe('float and binary', () => {
    type Reading = TInsert<typeof readings.tSchema>;
    const records: Reading[] = [
      {
        reading_id: 1,
        value: 1.5e-7,
        checksum: Buffer.from('deadbeef', 'hex'),
        payload: Buffer.from('Hello'),
      },
      {
        reading_id: 2,
        value: NaN,
        checksum: Buffer.from('00000001', 'hex'),
        payload: Buffer.alloc(0),
      },
      {
        reading_id: 3,
        value: Infinity,
        checksum: Buffer.from('ffffffff', 'hex'),
      },
      {
        reading_id: 4,
        value: -Infinity,
        checksum: Buffer.from('0a0b0c0d', 'hex'),
      },
    ];

    beforeAll(async () => {
      await db.insertInto('readings', records);
    });

    afterAll(async () => {
      await execute(conn, 'TRUNCATE TABLE readings');
    });

    it('creates the columns with the right types', async () => {
      // information_schema doesn't report BINARY lengths; DESCRIBE TABLE does
      const rows = await execute<Record<string, unknown>>(
        conn,
        `DESCRIBE TABLE ${dbName}.${schemaName}.readings`,
      );
      expect(
        rows?.map((r) => ({
          name: r.name,
          type: r.type,
          nullable: r['null?'],
        })),
      ).toEqual([
        { name: 'READING_ID', type: 'NUMBER(38,0)', nullable: 'N' },
        { name: 'VALUE', type: 'FLOAT', nullable: 'Y' },
        { name: 'CHECKSUM', type: 'BINARY(4)', nullable: 'N' },
        { name: 'PAYLOAD', type: 'BINARY(8388608)', nullable: 'Y' },
      ]);
    });

    it('round-trips finite floats, NaN and binary values', async () => {
      const actual = await db
        .selectFrom('readings', 'r')
        .select(['r.reading_id', 'r.value', 'r.checksum', 'r.payload'])
        .where('r.reading_id', 'in', [1, 2])
        .orderBy((f) => [f.s('r.reading_id').asc()])
        .findMany();

      // The driver adds a toStringSf method to each Buffer it returns, so
      // compare the bytes rather than the Buffer objects.
      const hex = (b: Buffer | null) =>
        b === null
          ? null
          : (expect(Buffer.isBuffer(b)).toBe(true), b.toString('hex'));
      expect(
        actual.map((r) => ({
          ...r,
          CHECKSUM: hex(r.CHECKSUM),
          PAYLOAD: hex(r.PAYLOAD),
        })),
      ).toEqual([
        {
          READING_ID: 1,
          VALUE: 1.5e-7,
          CHECKSUM: 'deadbeef',
          PAYLOAD: '48656c6c6f',
        },
        { READING_ID: 2, VALUE: NaN, CHECKSUM: '00000001', PAYLOAD: '' },
      ]);
    });

    it('stores infinities (filtering on them, since the driver reads them back as NaN)', async () => {
      const pos = await db
        .selectFrom('readings', 'r')
        .select(['r.reading_id'])
        .where('r.value', '=', Infinity)
        .findMany();
      const neg = await db
        .selectFrom('readings', 'r')
        .select(['r.reading_id'])
        .where('r.value', '=', -Infinity)
        .findMany();

      expect(pos).toEqual([{ READING_ID: 3 }]);
      expect(neg).toEqual([{ READING_ID: 4 }]);
    });

    it('filters on binary values with = and in', async () => {
      const eq = await db
        .selectFrom('readings', 'r')
        .select(['r.reading_id'])
        .where('r.checksum', '=', Buffer.from('DEADBEEF', 'hex'))
        .findMany();
      const inList = await db
        .selectFrom('readings', 'r')
        .select(['r.reading_id'])
        .where('r.checksum', 'in', [
          Buffer.from('ffffffff', 'hex'),
          Buffer.from('0a0b0c0d', 'hex'),
        ])
        .orderBy((f) => [f.s('r.reading_id').asc()])
        .findMany();

      expect(eq).toEqual([{ READING_ID: 1 }]);
      expect(inList).toEqual([{ READING_ID: 3 }, { READING_ID: 4 }]);
    });
  });

  describe('drop', () => {
    const tName: keyof typeof dbConfig = 'currencies';

    afterEach(async () => {
      await db.createAllTables(true);
    });

    it('dropTable', async () => {
      await db.dropTable(tName);
      await assertTableNotExists(conn, dbConfig.currencies.tRef);
    });

    it('dropAllTables', async () => {
      await db.dropAllTables();
      await Promise.all(
        Object.values(dbConfig).map(({ tRef }) =>
          assertTableNotExists(conn, tRef),
        ),
      );
    });
  });
});

const tableExists = async (conn: Connection, tRef: TRef): Promise<boolean> => {
  const existsSql = `SELECT * FROM ${dbName}.information_schema.tables where table_schema = '${tRef.schema}' and table_name = '${tRef.table}'`;
  const result = await findOne(conn, existsSql);
  return result !== undefined;
};

const assertTableNotExists = async (
  conn: Connection,
  tRef: TRef,
): Promise<void> => {
  const exists = await tableExists(conn, tRef);
  expect(exists).toEqual(false);
};
