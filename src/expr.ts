import type { IsValidAlias, SFType, ValidFirstCharAlias } from './util-types';

// Leaf module: must not import builders (directly or indirectly) at runtime,
// otherwise it recreates the circular import through `executable`.
export class Expr<RType extends SFType> {
  _type?: RType;
  constructor(public sql: string) {}

  as<AName extends ValidFirstCharAlias>(
    alias: IsValidAlias<AName, AName, never>,
  ): Aliased<RType, AName> {
    return new Aliased<RType, AName>(this.sql, alias);
  }

  asc(): Ordered {
    return new Ordered(this.sql, 'asc');
  }

  desc(): Ordered {
    return new Ordered(this.sql, 'desc');
  }
}

export class Aliased<RType extends SFType, AName extends ValidFirstCharAlias> {
  _type?: RType;
  constructor(
    public sql: string,
    public alias: IsValidAlias<AName, AName, never>,
  ) {}
}

export class Ordered {
  constructor(
    public sql: string,
    public order: 'asc' | 'desc',
  ) {}
}
