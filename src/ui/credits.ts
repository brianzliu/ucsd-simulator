import contributors from './contributors.json';

/** One entry of contributors.json. People add themselves in their pull request. */
interface Contributor {
  /** Any name the person likes, which can be a nickname. */
  name: string;
  /** GitHub user name, for a link. Leave it out for no link. */
  github?: string;
  /** What they made, such as "Geisel Library". */
  made: string[];
}

export const plain = (text: string) => text.replace(/[&<>"]/g, (sign) => `&#${sign.charCodeAt(0)};`);
export const link = (url: string, text: string) => `<a href="${url}" target="_blank" rel="noopener">${plain(text)}</a>`;
const REPO = 'https://github.com/brianzliu/ucsd-simulator';

/** Who made the campus, shown from the start screen and below the controls in the game. */
export function buildCreditsMarkup(): string {
  const people = (contributors as Contributor[]).map(({ name, github, made }) => `
    <div><dt>${github ? link(`https://github.com/${encodeURIComponent(github)}`, name) : plain(name)}</dt><dd>${plain(made.join(', '))}</dd></div>`);
  return `<div class="game-credits">
    <section><h3>Made by</h3><dl>${people.join('')}</dl></section>
    <section><h3>Add your building</h3><p>Anyone can detail a building and be named here. ${link(`${REPO}/blob/main/CONTRIBUTING.md#detail-a-building`, 'See how')}</p></section>
    <section><h3>Built with</h3><p>Map data © ${link('https://www.openstreetmap.org/copyright', 'OpenStreetMap contributors')}. Survey data from USGS. ${link(`${REPO}/blob/main/CREDITS.md`, 'More credits')}</p></section>
  </div>`;
}
