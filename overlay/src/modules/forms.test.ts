import { describe, expect, it } from 'vitest';
import { createFormSchema, type FormField } from './FormsTool';

const fields: FormField[] = [
  { id: 'email', name: 'E-mail', type: 'email', options: [], required: true },
  { id: 'age', name: 'Âge', type: 'number', options: [], required: true },
  { id: 'comment', name: 'Commentaire', type: 'textarea', options: [], required: false },
];

describe('dynamic form validation', () => {
  const schema = createFormSchema(fields);

  it('accepts valid e-mail and numeric values with optional fields omitted', () => {
    expect(schema.safeParse({ email: 'test@example.com', age: '19' }).success).toBe(true);
  });

  it('rejects invalid e-mail, empty required fields and non-numeric values', () => {
    expect(schema.safeParse({ email: 'not-an-email', age: '19' }).success).toBe(false);
    expect(schema.safeParse({ email: 'test@example.com', age: '' }).success).toBe(false);
    expect(schema.safeParse({ email: 'test@example.com', age: 'abc' }).success).toBe(false);
  });
});
