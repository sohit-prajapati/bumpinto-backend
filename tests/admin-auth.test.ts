import assert from 'assert';
import { isAdminEmail, parseAdminEmails } from '../src/config/env';

const emails = parseAdminEmails('Admin@Example.com, team@bumpinto.com ');
assert.deepStrictEqual(emails, ['admin@example.com', 'team@bumpinto.com']);
assert.strictEqual(isAdminEmail('TEAM@BUMPINTO.COM', emails), true);
assert.strictEqual(isAdminEmail('user@example.com', emails), false);

console.log('admin auth checks passed');
