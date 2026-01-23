# zod-object-validator

Type-safe object validation with Zod. Enforces your validator schema to match your TypeScript interface at compile time.

## Installation

```bash
npm install zod-object-validator zod
```

## The Problem

With plain Zod, there's no compile-time check that your schema matches your TypeScript interface:

```typescript
interface User {
  name: string;
  email: string;
  age?: number;
}

// No TypeScript error, but 'email' is missing!
const schema = z.object({
  name: z.string(),
});
```

## The Solution

`ValidatorSchema<T>` enforces that every key in your interface has a corresponding validator:

```typescript
import { validate, ValidatorSchema, z } from 'zod-object-validator';

interface User {
  name: string;
  email: string;
  age?: number;
}

// TypeScript error: Property 'email' is missing
const badSchema: ValidatorSchema<User> = {
  name: z.string(),
};

// Correct - all fields are defined
const schema: ValidatorSchema<User> = {
  name: z.string().min(1),
  email: z.string().email(),
  age: z.number().optional(),
};

const user = validate<User>({ name: 'John', email: 'john@example.com' }, schema);
```

## API Reference

### Core

#### `validate<T>(data, schema): T`

Validates data against a schema. Throws `ZodObjectValidationError` on failure.

```typescript
const result = validate<User>(data, schema);
```

#### `ValidatorSchema<T>`

Type that enforces validators match your interface:
- Required fields: `ZodType<T[K]>`
- Optional fields: `ZodOptional`, `ZodDefault`, or `ZodEffects`

#### `ZodObjectValidationError`

Custom error class with helpful properties:

```typescript
try {
  validate<User>(invalidData, schema);
} catch (error) {
  if (error instanceof ZodObjectValidationError) {
    console.log(error.fields);  // ['email', 'name']
    console.log(error.hints);   // ['email: Invalid email', 'name: Required']
    console.log(error.message); // 'email: Invalid email, name: Required'
    console.log(error.errors);  // Raw Zod errors array
  }
}
```

#### `z`

Re-exported from Zod for convenience:

```typescript
import { z } from 'zod-object-validator';
```

### Helper Functions

All helpers accept an options object with `optional` and `default` properties.

#### `coerceInt(options?)`

Coerces strings to integers. Useful for query parameters.

| Option | Type | Description |
|--------|------|-------------|
| `optional` | boolean | Make field optional |
| `default` | number | Default value |
| `min` | number | Minimum value |
| `max` | number | Maximum value |

```typescript
interface Query {
  page?: number;
  limit?: number;
}

const schema: ValidatorSchema<Query> = {
  page: coerceInt({ optional: true, default: 1, min: 1 }),
  limit: coerceInt({ optional: true, default: 20, min: 1, max: 100 }),
};

validate<Query>({ page: '5', limit: '50' } as any, schema);
// { page: 5, limit: 50 }
```

#### `coerceNumber(options?)`

Coerces strings to floats. Same options as `coerceInt`.

```typescript
coerceNumber({ min: 0, max: 100 })
```

#### `coerceBool(options?)`

Coerces strings to booleans. Accepts: `true`, `false`, `"true"`, `"false"`, `"1"`, `"0"`.

| Option | Type | Description |
|--------|------|-------------|
| `optional` | boolean | Make field optional |
| `default` | boolean | Default value |

```typescript
interface Filter {
  isActive?: boolean;
}

const schema: ValidatorSchema<Filter> = {
  isActive: coerceBool({ optional: true, default: true }),
};

validate<Filter>({ isActive: 'false' } as any, schema);
// { isActive: false }
```

#### `string(options?)`

Enhanced string validation with trim support.

| Option | Type | Description |
|--------|------|-------------|
| `optional` | boolean | Make field optional |
| `default` | string | Default value |
| `min` | number | Minimum length |
| `max` | number | Maximum length |
| `trim` | boolean | Trim whitespace |

```typescript
interface Input {
  name: string;
  bio?: string;
}

const schema: ValidatorSchema<Input> = {
  name: string({ trim: true, min: 1, max: 50 }),
  bio: string({ optional: true, trim: true, max: 500 }),
};
```

#### `numericString(options?)`

Validates that a string contains only digits.

```typescript
interface Input {
  zipCode: string;
}

const schema: ValidatorSchema<Input> = {
  zipCode: numericString(),
};
```

#### `enumType(values, options?)`

Creates an enum validator from an array.

| Option | Type | Description |
|--------|------|-------------|
| `optional` | boolean | Make field optional |
| `default` | T | Default value |

```typescript
interface Query {
  sortBy?: 'name' | 'price' | 'date';
  order?: 'ASC' | 'DESC';
}

const schema: ValidatorSchema<Query> = {
  sortBy: enumType(['name', 'price', 'date'] as const, { optional: true }),
  order: enumType(['ASC', 'DESC'] as const, { optional: true, default: 'DESC' }),
};
```

#### `array(itemSchema, options?)`

Creates an array validator with optional constraints.

| Option | Type | Description |
|--------|------|-------------|
| `optional` | boolean | Make field optional |
| `min` | number | Minimum length |
| `max` | number | Maximum length |

```typescript
interface Input {
  tags: string[];
  ids?: number[];
}

const schema: ValidatorSchema<Input> = {
  tags: array(z.string(), { min: 1, max: 10 }),
  ids: array(z.number(), { optional: true }),
};
```

## Real-World Examples

### API Query Parameters

```typescript
import { validate, ValidatorSchema, coerceInt, coerceBool, enumType, string } from 'zod-object-validator';

interface SearchQuery {
  keyword?: string;
  page?: number;
  limit?: number;
  sortBy?: 'name' | 'price' | 'date';
  order?: 'ASC' | 'DESC';
  isActive?: boolean;
}

const schema: ValidatorSchema<SearchQuery> = {
  keyword: string({ optional: true, trim: true, min: 1 }),
  page: coerceInt({ optional: true, default: 1, min: 1 }),
  limit: coerceInt({ optional: true, default: 20, min: 1, max: 100 }),
  sortBy: enumType(['name', 'price', 'date'] as const, { optional: true }),
  order: enumType(['ASC', 'DESC'] as const, { optional: true, default: 'DESC' }),
  isActive: coerceBool({ optional: true }),
};

// In your Express/Fastify/etc handler:
const query = validate<SearchQuery>(req.query as any, schema);
```

### Request Body Validation

```typescript
import { validate, ValidatorSchema, z } from 'zod-object-validator';

interface CreateUserBody {
  name: string;
  email: string;
  password: string;
  age?: number;
  role?: 'admin' | 'user';
}

const schema: ValidatorSchema<CreateUserBody> = {
  name: z.string().min(1, 'Name is required').max(100),
  email: z.string().email('Invalid email format'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  age: z.number().int().min(0).max(150).optional(),
  role: z.enum(['admin', 'user']).default('user'),
};

// In your handler:
try {
  const body = validate<CreateUserBody>(req.body, schema);
  // body is fully typed and validated
} catch (error) {
  if (error instanceof ZodObjectValidationError) {
    res.status(400).json({ errors: error.hints });
  }
}
```

### Mixing Helpers with Zod

You can freely mix helper functions with native Zod schemas:

```typescript
interface ProductFilter {
  categoryId?: number;
  priceRange?: { min: number; max: number };
  tags?: string[];
}

const schema: ValidatorSchema<ProductFilter> = {
  categoryId: coerceInt({ optional: true }),
  priceRange: z.object({
    min: z.coerce.number().min(0),
    max: z.coerce.number().min(0),
  }).optional(),
  tags: z.union([
    z.array(z.string()),
    z.string().transform(s => s.split(',')),
  ]).optional(),
};
```

### Extending Schemas

Use spread operator to extend or compose schemas:

```typescript
interface BaseUser {
  name: string;
  email: string;
}

const baseSchema: ValidatorSchema<BaseUser> = {
  name: z.string().min(1),
  email: z.string().email(),
};

interface AdminUser extends BaseUser {
  role: 'admin';
  permissions: string[];
}

const adminSchema: ValidatorSchema<AdminUser> = {
  ...baseSchema,
  role: z.literal('admin'),
  permissions: z.array(z.string()),
};
```

## License

MIT
