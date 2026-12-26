import type { Cond, Flags } from './types';

function testHolds(test: string, flags: Readonly<Flags>, done: ReadonlySet<string>): boolean {
  if (test.startsWith('quest:')) return done.has(test.slice(6));
  if (test.startsWith('!quest:')) return !done.has(test.slice(7));
  const compared = /^(\w+)(!?=)(.+)$/.exec(test);
  if (compared) return (String(flags[compared[1]]) === compared[3]) === (compared[2] === '=');
  return test.startsWith('!') ? !flags[test.slice(1)] : Boolean(flags[test]);
}

export function conditionHolds(cond: Cond | undefined, flags: Readonly<Flags>, done: ReadonlySet<string>): boolean {
  if (cond === undefined) return true;
  return (typeof cond === 'string' ? [cond] : cond).every((test) => testHolds(test, flags, done));
}
