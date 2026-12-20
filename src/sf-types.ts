type ZeroToNine = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

type ZeroToThirtyEight =
  | ZeroToNine
  | 10
  | 11
  | 12
  | 13
  | 14
  | 15
  | 16
  | 17
  | 18
  | 19
  | 20
  | 21
  | 22
  | 23
  | 24
  | 25
  | 26
  | 27
  | 28
  | 29
  | 30
  | 31
  | 32
  | 33
  | 34
  | 35
  | 36
  | 37
  | 38;

/** NUMBER precision: Snowflake allows 1 to 38 digits */
type Precision = Exclude<ZeroToThirtyEight, 0>;

/** NUMBER scale: 0 to 38 digits, and never more than the precision */
type Scale = ZeroToThirtyEight;

/** The union 0 | 1 | ... | N */
type UpTo<N extends number, Acc extends number[] = []> = Acc['length'] extends N
  ? Acc[number] | N
  : UpTo<N, [...Acc, Acc['length']]>;

/** The scales allowed for a precision; distributes over a union of precisions */
type ScaleFor<P extends Precision> = P extends unknown ? UpTo<P> : never;

type TZ = 'LTZ' | 'NTZ' | 'TZ';

type SFVarchar<T extends string = string, Nullable extends boolean = true> = {
  _tag: 'varchar';
  _type?: T;
  length?: number;
  nullable: Nullable;
};

type SFNumber<T extends number = number, Nullable extends boolean = true> = {
  _tag: 'number';
  _type?: T;
  precision: Precision;
  scale: Scale;
  nullable: Nullable;
};

type SFFloat<T extends number = number, Nullable extends boolean = true> = {
  _tag: 'float';
  _type?: T;
  nullable: Nullable;
};

type SFBinary<Nullable extends boolean = true> = {
  _tag: 'binary';
  _type?: Buffer;
  /** Maximum length in bytes; Snowflake's default and maximum is 8 MB */
  length?: number;
  nullable: Nullable;
};

type SFBoolean<T extends boolean = boolean, Nullable extends boolean = true> = {
  _tag: 'boolean';
  _type?: T;
  nullable: Nullable;
};

type SFDate<Nullable extends boolean = true> = {
  _tag: 'date';
  _type?: Date;
  nullable: Nullable;
};

type SFTimestamp<Nullable extends boolean = true> = {
  _tag: 'timestamp';
  _type?: Date;
  tz?: TZ;
  nullable: Nullable;
};

type SFTime<Nullable extends boolean = true> = {
  _tag: 'time';
  _type?: string;
  precision?: ZeroToNine;
  nullable: Nullable;
};

export type FConfig =
  | SFVarchar<string, boolean>
  | SFNumber<number, boolean>
  | SFFloat<number, boolean>
  | SFBinary<boolean>
  | SFBoolean<boolean, boolean>
  | SFDate<boolean>
  | SFTimestamp<boolean>
  | SFTime<boolean>;

export type FConfigToTS<T extends FConfig> = T['nullable'] extends true
  ? NonNullable<T['_type']> | null
  : NonNullable<T['_type']>;

export const sVarchar = <T extends string = string>(
  length?: number,
): SFVarchar<T, true> & { notNull: () => SFVarchar<T, false> } => ({
  _tag: 'varchar',
  length: length,
  nullable: true,
  notNull: () => ({
    _tag: 'varchar',
    length: length,
    nullable: false,
  }),
});

/**
 * Throws if a NUMBER's precision or scale is one Snowflake would reject.
 * The types catch literal mistakes; this catches the rest (casts, plain JS
 * callers and hand-written column configs).
 */
export const assertValidNumberArgs = (
  precision: number,
  scale: number,
): void => {
  if (!Number.isInteger(precision) || precision < 1 || precision > 38) {
    throw new RangeError(
      `NUMBER precision must be an integer from 1 to 38, got ${precision}`,
    );
  }
  if (!Number.isInteger(scale) || scale < 0 || scale > precision) {
    throw new RangeError(
      `NUMBER scale must be an integer from 0 to the precision (${precision}), got ${scale}`,
    );
  }
};

export const sNumber = <
  T extends number = number,
  P extends Precision = Precision,
>(
  precision: P,
  scale: ScaleFor<P>,
): SFNumber<T, true> & { notNull: () => SFNumber<T, false> } => {
  assertValidNumberArgs(precision, scale);
  return {
    _tag: 'number',
    precision,
    scale,
    nullable: true,
    notNull: () => ({
      _tag: 'number',
      precision,
      scale,
      nullable: false,
    }),
  };
};

/** FLOAT: a 64-bit double, the same representation as a JS number */
export const sFloat = <T extends number = number>(): SFFloat<T, true> & {
  notNull: () => SFFloat<T, false>;
} => ({
  _tag: 'float',
  nullable: true,
  notNull: () => ({
    _tag: 'float',
    nullable: false,
  }),
});

/** BINARY: returned by the driver as a Node Buffer */
export const sBinary = (
  length?: number,
): SFBinary<true> & { notNull: () => SFBinary<false> } => ({
  _tag: 'binary',
  length,
  nullable: true,
  notNull: () => ({
    _tag: 'binary',
    length,
    nullable: false,
  }),
});

export const sBoolean = <T extends boolean = boolean>(): SFBoolean<T, true> & {
  notNull: () => SFBoolean<T, false>;
} => ({
  _tag: 'boolean',
  nullable: true,
  notNull: () => ({
    _tag: 'boolean',
    nullable: false,
  }),
});

export const sDate = (): SFDate<true> & { notNull: () => SFDate<false> } => ({
  _tag: 'date',
  nullable: true,
  notNull: () => ({
    _tag: 'date',
    nullable: false,
  }),
});

export const sTimestamp = (
  tz?: TZ,
): SFTimestamp<true> & {
  notNull: () => SFTimestamp<false>;
} => ({
  _tag: 'timestamp',
  tz,
  nullable: true,
  notNull: () => ({
    _tag: 'timestamp',
    tz,
    nullable: false,
  }),
});

export const sTime = (
  precision?: ZeroToNine,
): SFTime<true> & {
  notNull: () => SFTime<false>;
} => ({
  _tag: 'time',
  precision,
  nullable: true,
  notNull: () => ({
    _tag: 'time',
    precision,
    nullable: false,
  }),
});
