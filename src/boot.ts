/** First code on the page. The loading screen starts here, while the game itself is still downloading. */
import { keepStill, loading } from './ui/loading/loadingScreen';
import { arrive } from './ui/loading/trouble';
import { watchInput } from './ui/touch';

/** Review and inspection pages only need the finished world. */
const REVIEWS = ['buildingDraft', 'buildingReview', 'areaReview', 'reviewCamera', 'worldInspect'];
const params = new URLSearchParams(window.location.search);
const review = REVIEWS.some((key) => params.has(key));
const { closed } = arrive();
watchInput();

/** The campus is drawn with WebGL 2. Asking first avoids a long download that ends in nothing. */
function canDraw(): boolean {
  try {
    const context = document.createElement('canvas').getContext('webgl2');
    context?.getExtension('WEBGL_lose_context')?.loseContext();
    return context !== null;
  } catch {
    return false;
  }
}

async function start(): Promise<void> {
  if (!review) void keepStill();
  if (!canDraw()) { loading.fail({ kind: 'webgl' }); return; }
  if (closed && !review) {
    console.warn('The browser closed the campus last time.');
    await loading.ask('The browser closed the campus', 'It probably ran out of memory, and the page reloaded by itself. Close other tabs and apps before you try again.', 'Load the campus');
  }
  if (!review) loading.open();
  void loading.stage('download');
  try {
    await import('./main');
  } catch (error) {
    console.error('The game could not be downloaded.', error);
    loading.fail({ kind: 'error', error });
  }
}
void start();

// Vercel Web Analytics counts visits without cookies. Vercel serves this script, so it only exists on the live site.
if (import.meta.env.PROD) {
  const analytics = document.createElement('script');
  analytics.src = '/_vercel/insights/script.js';
  analytics.defer = true;
  document.head.append(analytics);
}
