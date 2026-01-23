/**
 * Example 02: API Query Parameter Validation
 *
 * Query params from HTTP requests are always strings.
 * This example shows how to coerce and validate them.
 */

import { validate, ValidatorSchema, coerceInt, coerceBool, enumType, string, z } from '../src';

/* ============================================================================
 * Search Query Parameters
 * ============================================================================ */

interface SearchQuery {
  keyword?: string;
  page?: number;
  limit?: number;
  sortBy?: 'name' | 'price' | 'date';
  order?: 'ASC' | 'DESC';
  isActive?: boolean;
  minPrice?: number;
  maxPrice?: number;
}

const searchQuerySchema: ValidatorSchema<SearchQuery> = {
  keyword: string({ optional: true, trim: true, min: 1 }),
  page: coerceInt({ optional: true, min: 1 }),
  limit: coerceInt({ optional: true, min: 1, max: 100 }),
  sortBy: enumType(['name', 'price', 'date'] as const, { optional: true }),
  order: enumType(['ASC', 'DESC'] as const, { optional: true, default: 'DESC' }),
  isActive: coerceBool({ optional: true }),
  minPrice: coerceInt({ optional: true, min: 0 }),
  maxPrice: coerceInt({ optional: true, min: 0 }),
};

// Simulating query params from HTTP request (all values are strings)
const rawQueryParams = {
  keyword: '  iPhone  ',
  page: '2',
  limit: '20',
  sortBy: 'price',
  isActive: 'true',
  minPrice: '100',
};

const query = validate<SearchQuery>(rawQueryParams as any, searchQuerySchema);
console.log('Parsed query:', query);
// Output: {
//   keyword: 'iPhone',     // trimmed
//   page: 2,               // coerced to number
//   limit: 20,             // coerced to number
//   sortBy: 'price',
//   order: 'DESC',         // default value applied
//   isActive: true,        // coerced from string 'true'
//   minPrice: 100          // coerced to number
// }

/* ============================================================================
 * Pagination Helper
 * ============================================================================ */

interface PaginationQuery {
  page?: number;
  limit?: number;
  offset?: number;
}

const paginationSchema: ValidatorSchema<PaginationQuery> = {
  page: coerceInt({ optional: true, min: 1 }),
  limit: coerceInt({ optional: true, min: 1, max: 100 }),
  offset: coerceInt({ optional: true, min: 0 }),
};

// Usage
const pagination = validate<PaginationQuery>({ page: '3', limit: '50' } as any, paginationSchema);
console.log('Pagination:', pagination);
// Output: { page: 3, limit: 50 }

/* ============================================================================
 * Filter with Multiple Values
 * ============================================================================ */

interface ProductFilter {
  categoryId?: number;
  brandIds?: number[];
  tags?: string[];
  priceRange?: { min: number; max: number };
}

const productFilterSchema: ValidatorSchema<ProductFilter> = {
  categoryId: coerceInt({ optional: true }),
  brandIds: z
    .union([
      z.array(z.coerce.number()),
      z.coerce.number().transform((n) => [n]), // single value to array
      z.string().transform((s) => s.split(',').map(Number)), // "1,2,3" to [1,2,3]
    ])
    .optional(),
  tags: z
    .union([
      z.array(z.string()),
      z.string().transform((s) => s.split(',')), // "a,b,c" to ["a","b","c"]
    ])
    .optional(),
  priceRange: z
    .object({
      min: z.coerce.number().min(0),
      max: z.coerce.number().min(0),
    })
    .optional(),
};

// Example: brandIds as comma-separated string
const filter = validate<ProductFilter>(
  {
    categoryId: '5',
    brandIds: '1,2,3',
    tags: 'sale,new',
  } as any,
  productFilterSchema
);
console.log('Filter:', filter);
// Output: { categoryId: 5, brandIds: [1, 2, 3], tags: ['sale', 'new'] }
