import type { CastMember } from './types';

/** Named characters. All of them are invented. */
export const CAST = {
  noor: {
    name: 'Noor Haddad',
    role: 'Your roommate',
    look: { id: 'noor', role: 'student', masculine: false, top: 0x2f6b5e, bottom: 0x2b3240, backpack: 0xd9a441 },
  },
  dez: {
    name: 'Dez Okafor',
    role: 'Fifth-year, computer science',
    look: { id: 'dez', role: 'skater', masculine: true, top: 0xc4552d, bottom: 0x3a3f33, backpack: null },
  },
  june: {
    name: 'June Pak-Rivera',
    role: 'Student radio, late shift',
    look: { id: 'june', role: 'student', masculine: false, top: 0x23242b, bottom: 0x5b2a3c, backpack: 0x8b8f99 },
  },
  ines: {
    name: 'Ines Moran',
    role: 'Grad student, visual arts',
    look: { id: 'ines', role: 'student', masculine: false, top: 0xb9a583, bottom: 0x37506b, backpack: 0x6b3f2a },
  },
  marge: {
    name: 'Officer Dunleavy',
    role: 'Parking enforcement',
    look: { id: 'marge', role: 'parking_officer', masculine: false, top: 0xc3d13a, bottom: 0x1f2a3d, backpack: null },
    later: { if: 'quest:rocks', name: 'Marge', role: 'Parking enforcement, once Marina' },
  },
  whitlow: {
    name: 'Dr. Ansel Whitlow',
    role: 'Oceanographer, mostly retired',
    look: { id: 'whitlow', role: 'professor', masculine: true, top: 0x5a6f7c, bottom: 0x8a7a5c, backpack: null },
  },
  tuck: {
    name: 'Tuck Ferreira',
    role: 'Facilities, 29 years',
    look: { id: 'tuck_facilities', role: 'professor', masculine: true, top: 0xd07a1f, bottom: 0x2e3a52, backpack: null },
  },
  bram: {
    name: 'Bram Tillery',
    role: 'Orientation leader',
    look: { id: 'bram', role: 'student', masculine: true, top: 0xffcd00, bottom: 0x182b49, backpack: 0x182b49 },
  },
} as const satisfies Record<string, CastMember>;

export type CastId = keyof typeof CAST;

/** Voices that are only heard on the tapes. */
export const TAPE_VOICES = { skip: 'Skip, on tape', marina: 'Marina, on tape' } as const;
