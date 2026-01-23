/**
 * Example 05: Advanced Patterns
 *
 * Schema composition, transformations, and reusable patterns
 */

import { validate, ValidatorSchema, string, z } from '../src';

/* ============================================================================
 * Pattern 1: Reusable Base Schemas
 * ============================================================================ */

// Common timestamp fields
interface Timestamps {
  createdAt?: string;
  updatedAt?: string;
}

const timestampsSchema: ValidatorSchema<Timestamps> = {
  createdAt: z.string().datetime().optional(),
  updatedAt: z.string().datetime().optional(),
};

// Common audit fields
interface AuditFields {
  createdBy?: string;
  updatedBy?: string;
}

const auditSchema: ValidatorSchema<AuditFields> = {
  createdBy: z.string().uuid().optional(),
  updatedBy: z.string().uuid().optional(),
};

// Combine them using spread
interface BaseEntity extends Timestamps, AuditFields {
  id: string;
}

const baseEntitySchema: ValidatorSchema<BaseEntity> = {
  id: z.string().uuid(),
  ...timestampsSchema,
  ...auditSchema,
};

/* ============================================================================
 * Pattern 2: Extending Schemas
 * ============================================================================ */

interface User {
  name: string;
  email: string;
}

const userSchema: ValidatorSchema<User> = {
  name: string({ min: 1, max: 100 }),
  email: z.string().email(),
};

// Extend with additional fields using spread
interface UserWithRole extends User {
  role: 'admin' | 'user';
}

const userWithRoleSchema: ValidatorSchema<UserWithRole> = {
  ...userSchema,
  role: z.enum(['admin', 'user']),
};

const userWithRole = validate<UserWithRole>(
  { name: 'John', email: 'john@example.com', role: 'admin' },
  userWithRoleSchema
);
console.log('User with role:', userWithRole);

/* ============================================================================
 * Pattern 3: Pick/Omit for Different Use Cases
 * ============================================================================ */

interface Product {
  id: string;
  name: string;
  price: number;
  description: string;
  stock: number;
}

const fullProductSchema: ValidatorSchema<Product> = {
  id: z.string().uuid(),
  name: string({ min: 1, max: 200 }),
  price: z.number().min(0),
  description: string({ max: 2000 }),
  stock: z.number().int().min(0),
};

// For listing - manually pick fields
type ProductListItem = Pick<Product, 'id' | 'name' | 'price'>;
const productListSchema: ValidatorSchema<ProductListItem> = {
  id: fullProductSchema.id,
  name: fullProductSchema.name,
  price: fullProductSchema.price,
};

// For creation - manually omit id
type CreateProduct = Omit<Product, 'id'>;
const createProductSchema: ValidatorSchema<CreateProduct> = {
  name: fullProductSchema.name,
  price: fullProductSchema.price,
  description: fullProductSchema.description,
  stock: fullProductSchema.stock,
};

const listItem = validate<ProductListItem>(
  { id: '550e8400-e29b-41d4-a716-446655440000', name: 'Phone', price: 999 },
  productListSchema
);
console.log('List item:', listItem);

/* ============================================================================
 * Pattern 4: Conditional/Dynamic Validation
 * ============================================================================ */

interface PaymentMethod {
  type: 'card' | 'bank' | 'paypal';
  cardNumber?: string;
  bankAccount?: string;
  paypalEmail?: string;
}

// Using Zod's discriminated union with refine
const paymentSchema: ValidatorSchema<PaymentMethod> = {
  type: z.enum(['card', 'bank', 'paypal']),
  cardNumber: z.string().regex(/^\d{16}$/, 'Card number must be 16 digits').optional(),
  bankAccount: z.string().min(10).optional(),
  paypalEmail: z.string().email().optional(),
};

// Add cross-field validation with superRefine
const paymentWithValidation = z.object(paymentSchema).superRefine((data, ctx) => {
  if (data.type === 'card' && !data.cardNumber) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Card number is required for card payment',
      path: ['cardNumber'],
    });
  }
  if (data.type === 'bank' && !data.bankAccount) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Bank account is required for bank payment',
      path: ['bankAccount'],
    });
  }
  if (data.type === 'paypal' && !data.paypalEmail) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'PayPal email is required for PayPal payment',
      path: ['paypalEmail'],
    });
  }
});

try {
  paymentWithValidation.parse({ type: 'card' }); // Missing cardNumber
} catch (e) {
  console.log('Payment validation error:', (e as z.ZodError).errors[0].message);
}

/* ============================================================================
 * Pattern 5: Transformations
 * ============================================================================ */

interface SearchFilters {
  tags: string[]; // API receives comma-separated string, transforms to array
  dateRange: { start: Date; end: Date }; // Transforms ISO strings to Date objects
  price: number; // Transforms string price to number (removes currency symbol)
}

const searchFiltersSchema: ValidatorSchema<SearchFilters> = {
  // "tag1,tag2,tag3" -> ["tag1", "tag2", "tag3"]
  tags: z
    .union([z.array(z.string()), z.string().transform((s) => s.split(',').map((t) => t.trim()).filter(Boolean))])
    .pipe(z.array(z.string()).min(1, 'At least one tag required')),

  // { start: "2024-01-01", end: "2024-12-31" } -> { start: Date, end: Date }
  dateRange: z
    .object({
      start: z.string().transform((s) => new Date(s)),
      end: z.string().transform((s) => new Date(s)),
    })
    .refine((d) => d.start <= d.end, 'Start date must be before end date'),

  // "$99.99" -> 99.99
  price: z
    .union([z.number(), z.string().transform((s) => parseFloat(s.replace(/[^0-9.]/g, '')))])
    .pipe(z.number().min(0)),
};

const filters = validate<SearchFilters>(
  {
    tags: 'electronics, phones, sale',
    dateRange: { start: '2024-01-01', end: '2024-12-31' },
    price: '$199.99',
  } as any,
  searchFiltersSchema
);
console.log('Transformed filters:', filters);
// { tags: ['electronics', 'phones', 'sale'], dateRange: { start: Date, end: Date }, price: 199.99 }

/* ============================================================================
 * Pattern 6: Nullable vs Optional vs Nullish
 * ============================================================================ */

interface ProfileSettings {
  displayName: string; // required
  bio?: string; // optional (can be undefined, omitted)
  avatarUrl: string | null; // nullable (can be null, but must be present)
  website?: string | null; // nullish (can be undefined, null, or omitted)
}

const profileSchema: ValidatorSchema<ProfileSettings> = {
  displayName: z.string().min(1),
  bio: z.string().max(500).optional(), // undefined OK
  avatarUrl: z.string().url().nullable(), // null OK, undefined NOT OK
  website: z.string().url().nullish(), // both null and undefined OK
};

const profile = validate<ProfileSettings>(
  {
    displayName: 'John',
    avatarUrl: null, // explicitly null
    // bio is omitted (undefined)
    // website is omitted (undefined)
  },
  profileSchema
);
console.log('Profile:', profile);
// { displayName: 'John', avatarUrl: null }
