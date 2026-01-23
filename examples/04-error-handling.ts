/**
 * Example 04: Error Handling
 *
 * Different ways to handle validation errors
 */

import { validate, ValidatorSchema, ZodObjectValidationError, z } from '../src';

interface LoginDto {
  email: string;
  password: string;
  rememberMe?: boolean;
}

const loginSchema: ValidatorSchema<LoginDto> = {
  email: z.string().email('Please enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  rememberMe: z.boolean().optional(),
};

/* ============================================================================
 * Method 1: Try-Catch with ZodObjectValidationError
 * ============================================================================ */

function handleWithTryCatch(data: unknown): LoginDto | null {
  try {
    return validate<LoginDto>(data as LoginDto, loginSchema);
  } catch (error) {
    if (error instanceof ZodObjectValidationError) {
      console.log('=== Try-Catch Error Handling ===');

      // Access error fields
      console.log('Error fields:', error.fields);
      // ['email', 'password']

      // Access error message
      console.log('Error message:', error.message);
      // "email: Please enter a valid email, password: Password must be at least 8 characters"

      // Access hints array
      console.log('Hints:', error.hints);
      // ['email: Please enter a valid email', 'password: Password must be at least 8 characters']

      // Access raw Zod errors
      console.log('Zod errors:', error.errors);
    }
    return null;
  }
}

handleWithTryCatch({ email: 'invalid', password: '123' });

/* ============================================================================
 * Method 2: Custom Error Handler Wrapper
 * ============================================================================ */

class ApiValidationError extends Error {
  constructor(
    public statusCode: number,
    public errors: { field: string; message: string }[]
  ) {
    super('Validation failed');
    this.name = 'ApiValidationError';
  }
}

function validateWithCustomError<T>(data: T, schema: ValidatorSchema<T>): T {
  try {
    return validate(data, schema);
  } catch (error) {
    if (error instanceof ZodObjectValidationError) {
      throw new ApiValidationError(
        400,
        error.errors.map((e) => ({
          field: String(e.path[0] || 'unknown'),
          message: e.message,
        }))
      );
    }
    throw error;
  }
}

try {
  validateWithCustomError({ email: 'invalid', password: '123' } as LoginDto, loginSchema);
} catch (error) {
  if (error instanceof ApiValidationError) {
    console.log('\n=== Custom Error Handler ===');
    console.log('Status code:', error.statusCode);
    console.log('Errors:', error.errors);
  }
}

/* ============================================================================
 * Method 3: Express/NestJS Style Error Response
 * ============================================================================ */

interface ApiErrorResponse {
  statusCode: number;
  message: string;
  errors: {
    field: string;
    message: string;
  }[];
  timestamp: string;
}

function createErrorResponse(error: ZodObjectValidationError): ApiErrorResponse {
  return {
    statusCode: 400,
    message: 'Validation failed',
    errors: error.errors.map((e) => ({
      field: String(e.path[0] || 'unknown'),
      message: e.message,
    })),
    timestamp: new Date().toISOString(),
  };
}

function validateForApi<T>(data: T, schema: ValidatorSchema<T>): T | ApiErrorResponse {
  try {
    return validate(data, schema);
  } catch (error) {
    if (error instanceof ZodObjectValidationError) {
      return createErrorResponse(error);
    }
    throw error;
  }
}

const apiResult = validateForApi<LoginDto>({ email: 'bad', password: '1' } as LoginDto, loginSchema);
console.log('\n=== API Error Response ===');
console.log(JSON.stringify(apiResult, null, 2));

/* ============================================================================
 * Method 4: Field-by-Field Error Display (Forms)
 * ============================================================================ */

interface FormErrors {
  [field: string]: string | undefined;
}

function getFormErrors(data: unknown): FormErrors {
  try {
    validate<LoginDto>(data as LoginDto, loginSchema);
    return {};
  } catch (error) {
    if (error instanceof ZodObjectValidationError) {
      const formErrors: FormErrors = {};
      for (const e of error.errors) {
        const field = String(e.path[0] || 'unknown');
        if (!formErrors[field]) {
          formErrors[field] = e.message;
        }
      }
      return formErrors;
    }
    throw error;
  }
}

const formErrors = getFormErrors({ email: '', password: '' });
console.log('\n=== Form Errors ===');
console.log(formErrors);
// { email: 'Please enter a valid email', password: 'Password must be at least 8 characters' }
