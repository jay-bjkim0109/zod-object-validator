import { describe, it, expect } from "vitest";
import {
  validateObject,
  validateObjectSafe,
  ValidatorSchema,
  ZodError,
  z,
  coerceInt,
  coerceNumber,
  coerceBool,
  string,
  numericString,
  enumType,
  array,
} from "./index";

describe("validateObject", () => {
  it("validateObjects required fields", () => {
    interface User {
      name: string;
      email: string;
    }

    const schema: ValidatorSchema<User> = {
      name: z.string(),
      email: z.string().email(),
    };

    const result = validateObject<User>({ name: "John", email: "john@test.com" }, schema);
    expect(result).toEqual({ name: "John", email: "john@test.com" });
  });

  it("validateObjects optional fields", () => {
    interface User {
      name: string;
      age?: number;
    }

    const schema: ValidatorSchema<User> = {
      name: z.string(),
      age: z.number().optional(),
    };

    const result = validateObject<User>({ name: "John" }, schema);
    expect(result).toEqual({ name: "John" });
  });

  it("throws ZodError on invalid data", () => {
    interface User {
      name: string;
      email: string;
    }

    const schema: ValidatorSchema<User> = {
      name: z.string().min(1),
      email: z.string().email(),
    };

    expect(() => validateObject<User>({ name: "", email: "invalid" }, schema)).toThrow(ZodError);
  });

  it("provides error details", () => {
    interface User {
      name: string;
    }

    const schema: ValidatorSchema<User> = {
      name: z.string().min(1, "Name required"),
    };

    try {
      validateObject<User>({ name: "" }, schema);
    } catch (error) {
      expect(error).toBeInstanceOf(ZodError);
      const err = error as ZodError;
      expect(err.errors[0].path).toContain("name");
      expect(err.errors[0].message).toBe("Name required");
    }
  });

  it("removes undefined values from result", () => {
    interface User {
      name: string;
      age?: number;
    }

    const schema: ValidatorSchema<User> = {
      name: z.string(),
      age: z.number().optional(),
    };

    const result = validateObject<User>({ name: "John", age: undefined }, schema);
    expect(result).toEqual({ name: "John" });
    expect("age" in result).toBe(false);
  });

  it("handles null data as empty object", () => {
    interface User {
      name?: string;
    }

    const schema: ValidatorSchema<User> = {
      name: z.string().optional(),
    };

    const result = validateObject<User>(null as any, schema);
    expect(result).toEqual({});
  });

  it("strips additional fields by default", () => {
    interface User {
      name: string;
    }

    const schema: ValidatorSchema<User> = {
      name: z.string(),
    };

    const result = validateObject<User>({ name: "John", extra: "field" } as any, schema);
    expect(result).toEqual({ name: "John" });
    expect("extra" in result).toBe(false);
  });

  it("passes additional fields when allowPassthrough is true", () => {
    interface User {
      name: string;
    }

    const schema: ValidatorSchema<User> = {
      name: z.string(),
    };

    const result = validateObject<User>({ name: "John", extra: "field" } as any, schema, { allowPassthrough: true });
    expect(result).toEqual({ name: "John", extra: "field" });
    expect((result as any).extra).toBe("field");
  });
});

describe("validateObjectSafe", () => {
  it("returns success with data on valid input", () => {
    interface User {
      name: string;
    }

    const schema: ValidatorSchema<User> = {
      name: z.string(),
    };

    const result = validateObjectSafe<User>({ name: "John" }, schema);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ name: "John" });
    }
  });

  it("returns failure with error on invalid input", () => {
    interface User {
      name: string;
    }

    const schema: ValidatorSchema<User> = {
      name: z.string().min(1),
    };

    const result = validateObjectSafe<User>({ name: "" }, schema);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBeInstanceOf(ZodError);
      expect(result.error.errors[0].path).toContain("name");
    }
  });
});

describe("coerceInt", () => {
  it("coerces string to integer", () => {
    interface Query {
      page: number;
    }

    const schema: ValidatorSchema<Query> = {
      page: coerceInt(),
    };

    const result = validateObject<Query>({ page: "5" as any }, schema);
    expect(result.page).toBe(5);
  });

  it("applies min/max constraints", () => {
    interface Query {
      page: number;
    }

    const schema: ValidatorSchema<Query> = {
      page: coerceInt({ min: 1, max: 100 }),
    };

    expect(() => validateObject<Query>({ page: "0" as any }, schema)).toThrow();
    expect(() => validateObject<Query>({ page: "101" as any }, schema)).toThrow();
  });

  it("handles optional with default", () => {
    interface Query {
      page?: number;
    }

    const schema: ValidatorSchema<Query> = {
      page: coerceInt({ optional: true, default: 1 }),
    };

    const result = validateObject<Query>({}, schema);
    expect(result.page).toBe(1);
  });
});

describe("coerceNumber", () => {
  it("coerces string to float", () => {
    interface Price {
      amount: number;
    }

    const schema: ValidatorSchema<Price> = {
      amount: coerceNumber(),
    };

    const result = validateObject<Price>({ amount: "19.99" as any }, schema);
    expect(result.amount).toBe(19.99);
  });
});

describe("coerceBool", () => {
  it('coerces string "true" to boolean', () => {
    interface Filter {
      isActive: boolean;
    }

    const schema: ValidatorSchema<Filter> = {
      isActive: coerceBool(),
    };

    const result = validateObject<Filter>({ isActive: "true" as any }, schema);
    expect(result.isActive).toBe(true);
  });

  it('coerces string "false" to boolean', () => {
    interface Filter {
      isActive: boolean;
    }

    const schema: ValidatorSchema<Filter> = {
      isActive: coerceBool(),
    };

    const result = validateObject<Filter>({ isActive: "false" as any }, schema);
    expect(result.isActive).toBe(false);
  });

  it("handles optional with default", () => {
    interface Filter {
      isActive?: boolean;
    }

    const schema: ValidatorSchema<Filter> = {
      isActive: coerceBool({ optional: true, default: true }),
    };

    const result = validateObject<Filter>({}, schema);
    expect(result.isActive).toBe(true);
  });
});

describe("string", () => {
  it("validateObjects and trims string", () => {
    interface Input {
      name: string;
    }

    const schema: ValidatorSchema<Input> = {
      name: string({ trim: true }),
    };

    const result = validateObject<Input>({ name: "  John  " }, schema);
    expect(result.name).toBe("John");
  });

  it("applies min/max length", () => {
    interface Input {
      name: string;
    }

    const schema: ValidatorSchema<Input> = {
      name: string({ min: 2, max: 10 }),
    };

    expect(() => validateObject<Input>({ name: "a" }, schema)).toThrow();
  });
});

describe("numericString", () => {
  it("validateObjects numeric strings", () => {
    interface Input {
      code: string;
    }

    const schema: ValidatorSchema<Input> = {
      code: numericString(),
    };

    const result = validateObject<Input>({ code: "12345" }, schema);
    expect(result.code).toBe("12345");
  });

  it("rejects non-numeric strings", () => {
    interface Input {
      code: string;
    }

    const schema: ValidatorSchema<Input> = {
      code: numericString(),
    };

    expect(() => validateObject<Input>({ code: "123abc" }, schema)).toThrow();
  });
});

describe("enumType", () => {
  it("validateObjects enum values", () => {
    interface Query {
      order: "ASC" | "DESC";
    }

    const schema: ValidatorSchema<Query> = {
      order: enumType(["ASC", "DESC"] as const),
    };

    const result = validateObject<Query>({ order: "ASC" }, schema);
    expect(result.order).toBe("ASC");
  });

  it("rejects invalid enum values", () => {
    interface Query {
      order: "ASC" | "DESC";
    }

    const schema: ValidatorSchema<Query> = {
      order: enumType(["ASC", "DESC"] as const),
    };

    expect(() => validateObject<Query>({ order: "INVALID" as any }, schema)).toThrow();
  });

  it("applies default value", () => {
    interface Query {
      order?: "ASC" | "DESC";
    }

    const schema: ValidatorSchema<Query> = {
      order: enumType(["ASC", "DESC"] as const, { optional: true, default: "DESC" }),
    };

    const result = validateObject<Query>({}, schema);
    expect(result.order).toBe("DESC");
  });
});

describe("array", () => {
  it("validateObjects arrays", () => {
    interface Input {
      ids: number[];
    }

    const schema: ValidatorSchema<Input> = {
      ids: array(z.number()),
    };

    const result = validateObject<Input>({ ids: [1, 2, 3] }, schema);
    expect(result.ids).toEqual([1, 2, 3]);
  });

  it("applies min/max length", () => {
    interface Input {
      ids: number[];
    }

    const schema: ValidatorSchema<Input> = {
      ids: array(z.number(), { min: 1, max: 3 }),
    };

    expect(() => validateObject<Input>({ ids: [] }, schema)).toThrow();
    expect(() => validateObject<Input>({ ids: [1, 2, 3, 4] }, schema)).toThrow();
  });
});
