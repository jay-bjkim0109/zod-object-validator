/**
 * Example 01: Basic Usage
 *
 * Shows the core concept of type-safe validation with ValidatorSchema<T>
 */

import { validate, ValidatorSchema, ZodObjectValidationError, z } from '../src';

/* ============================================================================
 * Problem: Plain Zod has no type safety between interface and schema
 * ============================================================================ */

interface User {
  name: string;
  email: string;
  age?: number;
}

// Plain Zod - No TypeScript error even if schema doesn't match interface
// const plainZodSchema = z.object({
//   name: z.string(),
//   // Missing 'email' - but TypeScript doesn't complain!
// });

/* ============================================================================
 * Solution: ValidatorSchema<T> enforces type matching
 * ============================================================================ */

// With ValidatorSchema<T> - TypeScript will error if schema doesn't match
const userSchema: ValidatorSchema<User> = {
  name: z.string().min(1, 'Name is required'),
  email: z.string().email('Invalid email format'),
  age: z.number().int().min(0).max(150).optional(),
};

// Try uncommenting this - TypeScript will show an error:
// const badSchema: ValidatorSchema<User> = {
//   name: z.string(),
//   // Error: Property 'email' is missing
// };

/* ============================================================================
 * Usage Examples
 * ============================================================================ */

// Valid data
const validData = {
  name: 'John Doe',
  email: 'john@example.com',
  age: 25,
};

const user = validate<User>(validData, userSchema);
console.log('Valid user:', user);
// Output: { name: 'John Doe', email: 'john@example.com', age: 25 }

// Optional field can be omitted
const minimalData = {
  name: 'Jane',
  email: 'jane@example.com',
};

const minimalUser = validate<User>(minimalData, userSchema);
console.log('Minimal user:', minimalUser);
// Output: { name: 'Jane', email: 'jane@example.com' }

// Invalid data throws ZodObjectValidationError
try {
  validate<User>({ name: '', email: 'invalid' }, userSchema);
} catch (error) {
  if (error instanceof ZodObjectValidationError) {
    console.log('Validation error:', error.message);
    console.log('Fields with errors:', error.fields);
    console.log('Error hints:', error.hints);
  }
}
