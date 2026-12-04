/*
 * Stable size of the scene. On a phone, `innerHeight` changes by 50–100 px every time the browser's address bar
 * shows or hides while scrolling. Everything derived from it (cell size, canvas size, field of view, the length of the
 * flight track) used to be recomputed on each of those resizes: the canvas was reallocated mid-scroll and the whole
 * scene jumped in scale, while the scroll-to-flight mapping jumped too (f = scroll / (9 × height × stretch)).
 * On touch devices the height is therefore the large viewport (100lvh: address bar hidden), which only changes with
 * the orientation. On computers it is simply `innerHeight` (the window can really be resized).
 */
let probe = null;
const coarse = matchMedia('(pointer: coarse)').matches && !matchMedia('(hover: hover) and (pointer: fine)').matches;

let cached = 0;
addEventListener('resize', () => { cached = 0; });

export function viewportHeight() {
  if (!coarse) return innerHeight;
  return cached || (cached = measure());
}

function measure() {
  if (!probe) {
    probe = document.createElement('div');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:100lvh;visibility:hidden;pointer-events:none';
    document.body.appendChild(probe);
  }
  const h = probe.offsetHeight;
  return h >= innerHeight ? h : innerHeight;     /* browsers without lvh: the probe is 0 (or invalid) */
}

export const viewportWidth = () => innerWidth;
