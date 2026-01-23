import { z, ZodError, ZodType, ZodOptional, ZodDefault, ZodEffects, ZodTypeAny } from 'zod';

// Re-export zod for direct usage
export { z };

/**
 * Type-safe validator schema that enforces all keys of T must be defined.
 * - Required fields: must use ZodType<T[K]>
 * - Optional fields: must use ZodOptional, ZodDefault, or ZodEffects
 */
export type ValidatorSchema<T> = Required<{
  [K in keyof T]: undefined extends T[K]
    ? ZodOptional<ZodType<Exclude<T[K], undefined>>> | ZodDefault<ZodTypeAny> | ZodEffects<ZodTypeAny>
    : ZodType<T[K]>;
}>;

/**
 * Custom error class for validation errors
 */
export class ZodObjectValidationError extends Error {
  public readonly errors: ZodError['errors'];
  public readonly fields: string[];
  public readonly hints: string[];

  constructor(zodError: ZodError) {
    const hints = zodError.errors.map((e) => `${e.path.join('.')}: ${e.message}`);
    super(hints.join(', '));

    this.name = 'ZodObjectValidationError';
    this.errors = zodError.errors;
    this.fields = zodError.errors.flatMap((e) => e.path.map(String));
    this.hints = hints;
  }
}

/**
 * Validates data against a type-safe schema.
 * Removes undefined values from the result.
 */
export function validate<T>(data: T, schema: ValidatorSchema<T>): T {
  const input = data ?? ({} as T);

  try {
    const result = z
      .object(schema as Record<string, ZodTypeAny>)
      .transform((obj) => Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)))
      .parse(input);

    return result as T;
  } catch (error) {
    if (error instanceof ZodError) {
      throw new ZodObjectValidationError(error);
    }
    throw error;
  }
}

// ============================================================================
// Helper Types
// ============================================================================

type OptionalConfig<T> = { optional?: boolean; default?: T };
type NumberConfig = OptionalConfig<number> & { min?: number; max?: number };
type StringConfig = OptionalConfig<string> & { min?: number; max?: number; trim?: boolean };
type BoolConfig = OptionalConfig<boolean>;

// ============================================================================
// Coercion Helpers - String to Number/Boolean
// ============================================================================

/**
 * Coerces value to integer with optional constraints.
 * Works like z.coerce.number() but with simpler options.
 */
export function coerceInt(config: NumberConfig & { optional: true }): ZodOptional<z.ZodNumber> | ZodDefault<z.ZodNumber>;
export function coerceInt(config?: NumberConfig & { optional?: false }): z.ZodNumber;
export function coerceInt(config: NumberConfig = {}): z.ZodNumber | ZodOptional<z.ZodNumber> | ZodDefault<z.ZodNumber> {
  const { optional = false, default: defaultValue, min, max } = config;

  let schema: z.ZodNumber = z.coerce.number().int();

  if (min !== undefined) schema = schema.min(min);
  if (max !== undefined) schema = schema.max(max);

  if (defaultValue !== undefined) {
    return schema.default(defaultValue);
  }
  if (optional) {
    return schema.optional();
  }
  return schema;
}

/**
 * Coerces value to number (float) with optional constraints.
 */
export function coerceNumber(config: NumberConfig & { optional: true }): ZodOptional<z.ZodNumber> | ZodDefault<z.ZodNumber>;
export function coerceNumber(config?: NumberConfig & { optional?: false }): z.ZodNumber;
export function coerceNumber(config: NumberConfig = {}): z.ZodNumber | ZodOptional<z.ZodNumber> | ZodDefault<z.ZodNumber> {
  const { optional = false, default: defaultValue, min, max } = config;

  let schema: z.ZodNumber = z.coerce.number();

  if (min !== undefined) schema = schema.min(min);
  if (max !== undefined) schema = schema.max(max);

  if (defaultValue !== undefined) {
    return schema.default(defaultValue);
  }
  if (optional) {
    return schema.optional();
  }
  return schema;
}

/**
 * Coerces string/boolean value to boolean.
 * Handles: true, false, "true", "false", "1", "0"
 */
export function coerceBool(config: BoolConfig & { optional: true }): ZodOptional<z.ZodBoolean> | ZodDefault<z.ZodBoolean>;
export function coerceBool(config?: BoolConfig & { optional?: false }): z.ZodBoolean;
export function coerceBool(config: BoolConfig = {}): z.ZodBoolean | ZodOptional<z.ZodBoolean> | ZodDefault<z.ZodBoolean> {
  const { optional = false, default: defaultValue } = config;

  const stringToBool = z
    .string()
    .transform((val) => {
      const trimmed = val.trim().toLowerCase();
      if (trimmed === '' && optional) return undefined;
      if (trimmed === 'true' || trimmed === '1') return true;
      if (trimmed === 'false' || trimmed === '0') return false;
      return val; // Let union fail for invalid values
    });

  const schema = z.union([z.boolean(), stringToBool]).transform((val) => {
    if (typeof val === 'boolean') return val;
    if (val === undefined) return undefined;
    throw new Error('Invalid boolean value');
  }) as unknown as z.ZodBoolean;

  if (defaultValue !== undefined) {
    return (schema as any).default(defaultValue);
  }
  if (optional) {
    return (schema as any).optional();
  }
  return schema;
}

// ============================================================================
// String Helpers
// ============================================================================

/**
 * Enhanced string validation with common options.
 */
export function string(config: StringConfig & { optional: true }): ZodOptional<z.ZodString> | ZodDefault<z.ZodString>;
export function string(config?: StringConfig & { optional?: false }): z.ZodString;
export function string(config: StringConfig = {}): z.ZodString | ZodOptional<z.ZodString> | ZodDefault<z.ZodString> {
  const { optional = false, default: defaultValue, min, max, trim = false } = config;

  let schema: any = z.string();

  if (trim) {
    schema = schema.transform((s: string) => s.trim());
  }
  if (min !== undefined) schema = schema.min(min);
  if (max !== undefined) schema = schema.max(max);

  if (defaultValue !== undefined) {
    return schema.default(defaultValue);
  }
  if (optional) {
    return schema.optional();
  }
  return schema;
}

/**
 * Validates that a string is numeric (digits only).
 */
export function numericString(config: { optional: true }): ZodOptional<z.ZodString>;
export function numericString(config?: { optional?: false }): z.ZodString;
export function numericString(config: { optional?: boolean } = {}): z.ZodString | ZodOptional<z.ZodString> {
  const { optional = false } = config;
  const schema = z.string().regex(/^\d+$/, 'Must be a numeric string');
  return optional ? schema.optional() : schema;
}

// ============================================================================
// Enum Helper
// ============================================================================

type EnumConfig<T> = { optional?: boolean; default?: T };

/**
 * Creates an enum validator from an array of values.
 * Works like z.enum() but with options.
 */
export function enumType<T extends readonly [string, ...string[]]>(
  values: T,
  config: EnumConfig<T[number]> & { optional: true }
): ZodOptional<z.ZodEnum<T & [string, ...string[]]>> | ZodDefault<z.ZodEnum<T & [string, ...string[]]>>;
export function enumType<T extends readonly [string, ...string[]]>(
  values: T,
  config?: EnumConfig<T[number]> & { optional?: false }
): z.ZodEnum<T & [string, ...string[]]>;
export function enumType<T extends readonly [string, ...string[]]>(
  values: T,
  config: EnumConfig<T[number]> = {}
) {
  const { optional = false, default: defaultValue } = config;

  const schema = z.enum(values as T & [string, ...string[]]);

  if (defaultValue !== undefined) {
    return schema.default(defaultValue);
  }
  if (optional) {
    return schema.optional();
  }
  return schema;
}

// ============================================================================
// Array Helpers
// ============================================================================

/**
 * Creates an array schema with optional constraints.
 */
export function array<T extends ZodTypeAny>(
  itemSchema: T,
  config: { optional: true; min?: number; max?: number }
): ZodOptional<z.ZodArray<T>>;
export function array<T extends ZodTypeAny>(
  itemSchema: T,
  config?: { optional?: false; min?: number; max?: number }
): z.ZodArray<T>;
export function array<T extends ZodTypeAny>(
  itemSchema: T,
  config: { optional?: boolean; min?: number; max?: number } = {}
): z.ZodArray<T> | ZodOptional<z.ZodArray<T>> {
  const { optional = false, min, max } = config;

  let schema = z.array(itemSchema);
  if (min !== undefined) schema = schema.min(min);
  if (max !== undefined) schema = schema.max(max);

  return optional ? schema.optional() : schema;
}
