const accordionItems = document.querySelectorAll('.accordion-item');
const facilityMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
const facilityTransitions = new Map();
const facilityTiming = {duration: 2000, easing: 'cubic-bezier(.65, 0, .35, 1)', fill: 'both'};

function stopFacilityMotion(item) {
  const running = facilityTransitions.get(item);
  if (!running) return;
  facilityTransitions.delete(item);
  running.animations.forEach(animation => animation.cancel());
  running.ghost?.remove();
  item.classList.remove('facility-moving');
}
function setFacilityOpen(item, open) {
  if (item.classList.contains('open') === open) return;
  const header = item.querySelector('header');
  const summary = header.querySelector('p:not(.facility-outgoing)');
  const children = [...header.children].filter(node => !node.classList.contains('facility-outgoing'));
  const beforeHeader = header.getBoundingClientRect();
  const beforeHeight = item.getBoundingClientRect().height;
  const before = new Map(children.map(node => [node, node.getBoundingClientRect()]));
  const canAnimate = !!item.animate && !facilityMotion?.matches;
  const ghost = !open && canAnimate ? summary.cloneNode(true) : null;
  const summaryFont = getComputedStyle(summary).font;
  stopFacilityMotion(item);
  item.classList.toggle('open', open);
  item.querySelector('.accordion-toggle').setAttribute('aria-expanded', String(open));
  if (!canAnimate) return;
  const afterHeader = header.getBoundingClientRect();
  const afterHeight = item.getBoundingClientRect().height;
  const animations = [];
  for (const node of children) {
    const from = before.get(node), to = node.getBoundingClientRect();
    if (!to.width || !to.height) continue;
    if (!from.width || !from.height) {
      animations.push(node.animate([{opacity: 0, transform: 'translateX(48px)'}, {opacity: 1, transform: 'none'}], facilityTiming));
      continue;
    }
    const x = from.left - beforeHeader.left - (to.left - afterHeader.left);
    const y = from.top - beforeHeader.top - (to.top - afterHeader.top);
    const scale = node.classList.contains('img-cell') ? ` scale(${from.width / to.width}, ${from.height / to.height})` : '';
    animations.push(node.animate([{transform: `translate(${x}px, ${y}px)${scale}`}, {transform: 'none'}], facilityTiming));
  }
  if (ghost) {
    const rect = before.get(summary);
    ghost.removeAttribute('id');
    ghost.className = 'facility-outgoing';
    ghost.inert = true;
    ghost.setAttribute('aria-hidden', 'true');
    Object.assign(ghost.style, {left: (rect.left - beforeHeader.left) + 'px', top: (rect.top - beforeHeader.top) + 'px', width: rect.width + 'px', font: summaryFont});
    header.append(ghost);
    animations.push(ghost.animate([{opacity: 1, transform: 'none'}, {opacity: 0, transform: 'translateX(-48px)'}], facilityTiming));
  }
  item.classList.add('facility-moving');
  animations.push(item.animate([{height: beforeHeight + 'px'}, {height: afterHeight + 'px'}], facilityTiming));
  const running = {animations, ghost};
  facilityTransitions.set(item, running);
  Promise.all(animations.map(animation => animation.finished)).then(() => {
    if (facilityTransitions.get(item) === running) stopFacilityMotion(item);
  }).catch(() => {}); // A new click or resize can replace this transition.
}

accordionItems.forEach((item, index) => {
  const toggle = item.querySelector('.accordion-toggle');
  item.classList.toggle('open', index === 0);
  toggle.setAttribute('aria-expanded', String(index === 0));
  toggle.addEventListener('click', () => {
    const open = !item.classList.contains('open');
    accordionItems.forEach(other => setFacilityOpen(other, other === item && open));
  });
});
const resetFacilityMotion = () => accordionItems.forEach(stopFacilityMotion);
window.addEventListener('resize', resetFacilityMotion);
document.addEventListener('hotel-language-change', resetFacilityMotion);
facilityMotion?.addEventListener('change', resetFacilityMotion);

const elements = document.querySelectorAll('.animate-on-scroll');

const observer = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
    }
  });
});

elements.forEach(el => observer.observe(el));
document.addEventListener('hotel-content-loaded', event => {
  event.detail.root.querySelectorAll('.animate-on-scroll').forEach(el => observer.observe(el));
});
