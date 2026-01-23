/**
 * Example 03: Request Body Validation
 *
 * Validating JSON request bodies for CRUD operations
 */

import { validate, ValidatorSchema, ZodObjectValidationError, string, array, z } from '../src';

/* ============================================================================
 * Create User - All required fields
 * ============================================================================ */

interface CreateUserDto {
  name: string;
  email: string;
  password: string;
  role: 'admin' | 'user' | 'guest';
}

const createUserSchema: ValidatorSchema<CreateUserDto> = {
  name: string({ min: 2, max: 50, trim: true }),
  email: z.string().email(),
  password: string({ min: 8, max: 100 }),
  role: z.enum(['admin', 'user', 'guest']),
};

const newUser = validate<CreateUserDto>(
  {
    name: '  John Doe  ',
    email: 'john@example.com',
    password: 'securePassword123',
    role: 'user',
  },
  createUserSchema
);
console.log('Create user:', newUser);

/* ============================================================================
 * Update User - Partial fields (all optional)
 * ============================================================================ */

interface UpdateUserDto {
  name?: string;
  email?: string;
  password?: string;
  role?: 'admin' | 'user' | 'guest';
}

const updateUserSchema: ValidatorSchema<UpdateUserDto> = {
  name: string({ min: 2, max: 50, trim: true, optional: true }),
  email: z.string().email().optional(),
  password: string({ min: 8, max: 100, optional: true }),
  role: z.enum(['admin', 'user', 'guest']).optional(),
};

const updateData = validate<UpdateUserDto>(
  {
    name: 'Jane Doe',
    // Only updating name, other fields omitted
  },
  updateUserSchema
);
console.log('Update data:', updateData);
// Output: { name: 'Jane Doe' }

/* ============================================================================
 * Create Product - With nested objects and arrays
 * ============================================================================ */

interface CreateProductDto {
  name: string;
  description?: string;
  price: number;
  categoryId: string;
  tags?: string[];
  variants: {
    sku: string;
    size: string;
    stock: number;
  }[];
  metadata?: Record<string, unknown>;
}

const createProductSchema: ValidatorSchema<CreateProductDto> = {
  name: string({ min: 1, max: 200, trim: true }),
  description: string({ max: 2000, optional: true }),
  price: z.number().min(0),
  categoryId: z.string().uuid(),
  tags: array(z.string().min(1), { optional: true, max: 20 }),
  variants: z
    .array(
      z.object({
        sku: z.string().min(1),
        size: z.string().min(1),
        stock: z.number().int().min(0),
      })
    )
    .min(1, 'At least one variant is required'),
  metadata: z.record(z.unknown()).optional(),
};

const product = validate<CreateProductDto>(
  {
    name: 'T-Shirt',
    price: 29.99,
    categoryId: '550e8400-e29b-41d4-a716-446655440000',
    tags: ['clothing', 'summer'],
    variants: [
      { sku: 'TS-S-BLK', size: 'S', stock: 100 },
      { sku: 'TS-M-BLK', size: 'M', stock: 150 },
    ],
  },
  createProductSchema
);
console.log('Product:', product);

/* ============================================================================
 * Create Order - Complex nested structure
 * ============================================================================ */

interface CreateOrderDto {
  customerId: string;
  items: {
    productId: string;
    quantity: number;
    price: number;
  }[];
  shippingAddress: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
  billingAddress?: {
    street: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
  };
  couponCode?: string;
  notes?: string;
}

const addressSchema = z.object({
  street: z.string().min(1),
  city: z.string().min(1),
  state: z.string().min(1),
  zipCode: z.string().regex(/^\d{5}(-\d{4})?$/, 'Invalid zip code'),
  country: z.string().length(2, 'Use 2-letter country code'),
});

const createOrderSchema: ValidatorSchema<CreateOrderDto> = {
  customerId: z.string().uuid(),
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.number().int().min(1),
        price: z.number().min(0),
      })
    )
    .min(1, 'Order must have at least one item'),
  shippingAddress: addressSchema,
  billingAddress: addressSchema.optional(),
  couponCode: z.string().regex(/^[A-Z0-9]{4,10}$/).optional(),
  notes: string({ optional: true, max: 500 }),
};

try {
  const order = validate<CreateOrderDto>(
    {
      customerId: '550e8400-e29b-41d4-a716-446655440000',
      items: [
        {
          productId: '550e8400-e29b-41d4-a716-446655440001',
          quantity: 2,
          price: 29.99,
        },
      ],
      shippingAddress: {
        street: '123 Main St',
        city: 'New York',
        state: 'NY',
        zipCode: '10001',
        country: 'US',
      },
      couponCode: 'SAVE20',
    },
    createOrderSchema
  );
  console.log('Order created:', order);
} catch (error) {
  if (error instanceof ZodObjectValidationError) {
    console.log('Validation errors:', error.hints);
  }
}
