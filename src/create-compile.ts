import { match } from 'ts-pattern';
import { sqlFormat } from './select-compile';
import { assertValidNumberArgs, FConfig } from './sf-types';
import { TConfig } from './util-types';
import { tRefToSql } from './utils';

const sTypeToDDL = (fConfig: FConfig): string => {
  const collTypeSql = match(fConfig)
    .with({ _tag: 'varchar' }, (x) => {
      const argsSql = x.length !== undefined ? `(${x.length})` : '';
      return `VARCHAR${argsSql}`;
    })
    .with({ _tag: 'binary' }, (x) => {
      const argsSql = x.length !== undefined ? `(${x.length})` : '';
      return `BINARY${argsSql}`;
    })
    .with({ _tag: 'number' }, (x) => {
      assertValidNumberArgs(x.precision, x.scale);
      return `NUMBER(${x.precision},${x.scale})`;
    })
    .with({ _tag: 'timestamp' }, (x) => `TIMESTAMP${x.tz ? `_${x.tz}` : ''}`)
    .with(
      { _tag: 'time' },
      (x) => `TIME${x.precision !== undefined ? `(${x.precision})` : ''}`,
    )
    .with({ _tag: 'float' }, { _tag: 'boolean' }, { _tag: 'date' }, (x) =>
      x._tag.toUpperCase(),
    )
    .exhaustive();
  const nullSql = fConfig.nullable ? '' : ' NOT NULL';

  return `${collTypeSql} ${nullSql}`;
};

export const createCompile = (
  { tRef, tSchema }: TConfig,
  replace: boolean,
): string => {
  const replaceSql = replace ? 'OR REPLACE' : '';
  const columnsSql = Object.entries(tSchema)
    .map(([fName, fConfig]) => `${fName} ${sTypeToDDL(fConfig)}`)
    .join(',');
  const sql = `CREATE ${replaceSql} TABLE ${tRefToSql(tRef)} (${columnsSql});`;
  return sqlFormat(sql);
};
