import 'server-only';
import { COMMON_PASSWORDS } from './common-passwords.data';

let lookup: Set<string> | undefined;

/** True when the password (case-insensitive) is on the common-password list (NIST SP 800-63B §5.1.1.2). */
export function isCommonPassword(password: string): boolean {
  lookup ??= new Set(COMMON_PASSWORDS);
  return lookup.has(password.toLowerCase());
}
