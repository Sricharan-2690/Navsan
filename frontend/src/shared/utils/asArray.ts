/**
 * Coerces common API list shapes (bare array or paginated wrappers) into an array.
 */
export function asArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) {
    return value as T[];
  }
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    if (Array.isArray(o.data)) return o.data as T[];
    if (Array.isArray(o.items)) return o.items as T[];
    if (Array.isArray(o.results)) return o.results as T[];
    if (Array.isArray(o.candidates)) return o.candidates as T[];
    if (Array.isArray(o.applicants)) return o.applicants as T[];
    if (Array.isArray(o.jobs)) return o.jobs as T[];
  }
  return [];
}
