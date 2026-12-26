/** Names and background of the people on campus. Their bodies come from `people/wardrobe.ts`. */
import type { Family } from './people/assets';
import { seededRandom } from './people/wardrobe';

interface NameFamily {
  id: Family;
  masculine: readonly string[];
  feminine: readonly string[];
  last: readonly string[];
}

const families: readonly NameFamily[] = [
  {
    id: 'white',
    masculine: ['Ethan', 'Lucas', 'Ryan', 'Caleb', 'Noah'],
    feminine: ['Chloe', 'Hannah', 'Tessa', 'Claire', 'Lauren'],
    last: ['Miller', 'Kowalski', 'Reed', 'Bennett', 'Sullivan'],
  },
  {
    id: 'east_asian',
    masculine: ['Kenji', 'Minjun', 'Wei', 'Daniel', 'Sora'],
    feminine: ['Emi', 'Yuna', 'Mei', 'Soo-jin', 'Hana'],
    last: ['Nakamura', 'Park', 'Chen', 'Lin', 'Tanaka'],
  },
  {
    id: 'south_asian',
    masculine: ['Aarav', 'Dev', 'Rohan', 'Arjun', 'Kabir'],
    feminine: ['Priya', 'Ananya', 'Maya', 'Diya', 'Nisha'],
    last: ['Patel', 'Singh', 'Sharma', 'Rao', 'Nair'],
  },
  {
    id: 'hispanic',
    masculine: ['Mateo', 'Diego', 'Gabriel', 'Carlos', 'Luis'],
    feminine: ['Sofía', 'Elena', 'Isabel', 'Lucía', 'Camila'],
    last: ['Rivera', 'Morales', 'Álvarez', 'Delgado', 'Gomez'],
  },
  {
    id: 'black',
    masculine: ['Marcus', 'Chidi', 'Jordan', 'Devon', 'Malcolm'],
    feminine: ['Jasmine', 'Ada', 'Nadia', 'Zoe', 'Amina'],
    last: ['Okafor', 'Brooks', 'Johnson', 'Washington', 'Mensah'],
  },
];

/** The same person for the same id and role, in the world and in the chat window. `body` fits the name to someone already drawn. */
export function createPedestrianIdentity(id: string, role: string, body?: { family: Family; masculine: boolean }): { first: string; last: string; ethnicity: Family; masculine: boolean } {
  const random = seededRandom(id + ':' + role);
  const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)];
  const family = body ? families.find((f) => f.id === body.family) ?? pick(families) : pick(families);
  const masculine = body ? body.masculine : random() < 0.5;
  const first = pick(masculine ? family.masculine : family.feminine);
  return { first, last: pick(family.last), ethnicity: family.id, masculine };
}
