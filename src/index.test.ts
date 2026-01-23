import { describe, it, expect } from 'vitest';
import { validate, ValidatorSchema, ZodObjectValidationError, z, coerceInt, coerceNumber, coerceBool, string, numericString, enumType, array } from './index';

describe('validate', () => {
  it('validates required fields', () => {
    interface User {
      name: string;
      email: string;
    }

    const schema: ValidatorSchema<User> = {
      name: z.string(),
      email: z.string().email(),
    };

    const result = validate<User>({ name: 'John', email: 'john@test.com' }, schema);
    expect(result).toEqual({ name: 'John', email: 'john@test.com' });
  });

  it('validates optional fields', () => {
    interface User {
      name: string;
      age?: number;
    }

    const schema: ValidatorSchema<User> = {
      name: z.string(),
      age: z.number().optional(),
    };

    const result = validate<User>({ name: 'John' }, schema);
    expect(result).toEqual({ name: 'John' });
  });

  it('throws ZodObjectValidationError on invalid data', () => {
    interface User {
      name: string;
      email: string;
    }

    const schema: ValidatorSchema<User> = {
      name: z.string().min(1),
      email: z.string().email(),
    };

    expect(() => validate<User>({ name: '', email: 'invalid' }, schema)).toThrow(ZodObjectValidationError);
  });

  it('provides error details', () => {
    interface User {
      name: string;
    }

    const schema: ValidatorSchema<User> = {
      name: z.string().min(1, 'Name required'),
    };

    try {
      validate<User>({ name: '' }, schema);
    } catch (error) {
      expect(error).toBeInstanceOf(ZodObjectValidationError);
      const err = error as ZodObjectValidationError;
      expect(err.fields).toContain('name');
      expect(err.hints[0]).toContain('Name required');
    }
  });

  it('removes undefined values from result', () => {
    interface User {
      name: string;
      age?: number;
    }

    const schema: ValidatorSchema<User> = {
      name: z.string(),
      age: z.number().optional(),
    };

    const result = validate<User>({ name: 'John', age: undefined }, schema);
    expect(result).toEqual({ name: 'John' });
    expect('age' in result).toBe(false);
  });

  it('handles null data as empty object', () => {
    interface User {
      name?: string;
    }

    const schema: ValidatorSchema<User> = {
      name: z.string().optional(),
    };

    const result = validate<User>(null as any, schema);
    expect(result).toEqual({});
  });
});

describe('coerceInt', () => {
  it('coerces string to integer', () => {
    interface Query {
      page: number;
    }

    const schema: ValidatorSchema<Query> = {
      page: coerceInt(),
    };

    const result = validate<Query>({ page: '5' as any }, schema);
    expect(result.page).toBe(5);
  });

  it('applies min/max constraints', () => {
    interface Query {
      page: number;
    }

    const schema: ValidatorSchema<Query> = {
      page: coerceInt({ min: 1, max: 100 }),
    };

    expect(() => validate<Query>({ page: '0' as any }, schema)).toThrow();
    expect(() => validate<Query>({ page: '101' as any }, schema)).toThrow();
  });

  it('handles optional with default', () => {
    interface Query {
      page?: number;
    }

    const schema: ValidatorSchema<Query> = {
      page: coerceInt({ optional: true, default: 1 }),
    };

    const result = validate<Query>({}, schema);
    expect(result.page).toBe(1);
  });
});

describe('coerceNumber', () => {
  it('coerces string to float', () => {
    interface Price {
      amount: number;
    }

    const schema: ValidatorSchema<Price> = {
      amount: coerceNumber(),
    };

    const result = validate<Price>({ amount: '19.99' as any }, schema);
    expect(result.amount).toBe(19.99);
  });
});

describe('coerceBool', () => {
  it('coerces string "true" to boolean', () => {
    interface Filter {
      isActive: boolean;
    }

    const schema: ValidatorSchema<Filter> = {
      isActive: coerceBool(),
    };

    const result = validate<Filter>({ isActive: 'true' as any }, schema);
    expect(result.isActive).toBe(true);
  });

  it('coerces string "false" to boolean', () => {
    interface Filter {
      isActive: boolean;
    }

    const schema: ValidatorSchema<Filter> = {
      isActive: coerceBool(),
    };

    const result = validate<Filter>({ isActive: 'false' as any }, schema);
    expect(result.isActive).toBe(false);
  });

  it('handles optional with default', () => {
    interface Filter {
      isActive?: boolean;
    }

    const schema: ValidatorSchema<Filter> = {
      isActive: coerceBool({ optional: true, default: true }),
    };

    const result = validate<Filter>({}, schema);
    expect(result.isActive).toBe(true);
  });
});

describe('string', () => {
  it('validates and trims string', () => {
    interface Input {
      name: string;
    }

    const schema: ValidatorSchema<Input> = {
      name: string({ trim: true }),
    };

    const result = validate<Input>({ name: '  John  ' }, schema);
    expect(result.name).toBe('John');
  });

  it('applies min/max length', () => {
    interface Input {
      name: string;
    }

    const schema: ValidatorSchema<Input> = {
      name: string({ min: 2, max: 10 }),
    };

    expect(() => validate<Input>({ name: 'a' }, schema)).toThrow();
  });
});

describe('numericString', () => {
  it('validates numeric strings', () => {
    interface Input {
      code: string;
    }

    const schema: ValidatorSchema<Input> = {
      code: numericString(),
    };

    const result = validate<Input>({ code: '12345' }, schema);
    expect(result.code).toBe('12345');
  });

  it('rejects non-numeric strings', () => {
    interface Input {
      code: string;
    }

    const schema: ValidatorSchema<Input> = {
      code: numericString(),
    };

    expect(() => validate<Input>({ code: '123abc' }, schema)).toThrow();
  });
});

describe('enumType', () => {
  it('validates enum values', () => {
    interface Query {
      order: 'ASC' | 'DESC';
    }

    const schema: ValidatorSchema<Query> = {
      order: enumType(['ASC', 'DESC'] as const),
    };

    const result = validate<Query>({ order: 'ASC' }, schema);
    expect(result.order).toBe('ASC');
  });

  it('rejects invalid enum values', () => {
    interface Query {
      order: 'ASC' | 'DESC';
    }

    const schema: ValidatorSchema<Query> = {
      order: enumType(['ASC', 'DESC'] as const),
    };

    expect(() => validate<Query>({ order: 'INVALID' as any }, schema)).toThrow();
  });

  it('applies default value', () => {
    interface Query {
      order?: 'ASC' | 'DESC';
    }

    const schema: ValidatorSchema<Query> = {
      order: enumType(['ASC', 'DESC'] as const, { optional: true, default: 'DESC' }),
    };

    const result = validate<Query>({}, schema);
    expect(result.order).toBe('DESC');
  });
});

describe('array', () => {
  it('validates arrays', () => {
    interface Input {
      ids: number[];
    }

    const schema: ValidatorSchema<Input> = {
      ids: array(z.number()),
    };

    const result = validate<Input>({ ids: [1, 2, 3] }, schema);
    expect(result.ids).toEqual([1, 2, 3]);
  });

  it('applies min/max length', () => {
    interface Input {
      ids: number[];
    }

    const schema: ValidatorSchema<Input> = {
      ids: array(z.number(), { min: 1, max: 3 }),
    };

    expect(() => validate<Input>({ ids: [] }, schema)).toThrow();
    expect(() => validate<Input>({ ids: [1, 2, 3, 4] }, schema)).toThrow();
  });
});
