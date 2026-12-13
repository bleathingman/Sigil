/**
 * Reads a text field from FormData. File entries and missing fields become '' rather than
 * "[object File]", so validation always sees the value the user actually typed (or nothing).
 */
export function formText(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === 'string' ? value : '';
}
