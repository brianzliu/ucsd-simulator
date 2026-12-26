/** First code on the page. The loading screen starts here, while the game itself is still downloading. */
import { loading } from './ui/loading/loadingScreen';
import { watchInput } from './ui/touch';

/** Review and inspection pages only need the finished world. */
const REVIEWS = ['buildingDraft', 'buildingReview', 'areaReview', 'reviewCamera', 'worldInspect'];
const params = new URLSearchParams(window.location.search);
if (!REVIEWS.some((key) => params.has(key))) loading.open();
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

if (canDraw()) {
  void loading.stage('download');
  import('./main').catch((error) => {
    console.error('The game could not be downloaded.', error);
    loading.fail();
  });
} else {
  loading.fail('This browser can’t show the campus, because WebGL 2 is missing or turned off. Update the browser, turn on hardware acceleration, or try another device.');
}

// Vercel Web Analytics counts visits without cookies. Vercel serves this script, so it only exists on the live site.
if (import.meta.env.PROD) {
  const analytics = document.createElement('script');
  analytics.src = '/_vercel/insights/script.js';
  analytics.defer = true;
  document.head.append(analytics);
}
