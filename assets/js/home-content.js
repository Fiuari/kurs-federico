(() => {
  const root = new URL('../../', document.currentScript.src);
  const slots = {
    galone: 'galone', galtwo: 'galtwo animate-on-scroll',
    galthree: 'galthree p30 animate-on-scroll', galfour: 'galfour animate-on-scroll',
    galfive: 'galfive p30 animate-on-scroll', galonemob: 'galonemob animate-on-scroll',
    galtwomob: 'galtwomob animate-on-scroll', galthreemob: 'galthreemob'
  };
  const text = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 5000;
  function aboutContent(data) {
    if (!text(data?.heading) || !Array.isArray(data.paragraphs) || !data.paragraphs.length ||
        data.paragraphs.length > 10 || !data.paragraphs.every(text)) throw Error('Invalid about data');
    const fragment = document.createDocumentFragment();
    const heading = document.createElement('h3');
    heading.className = 'white'; heading.textContent = data.heading;
    fragment.append(heading);
    data.paragraphs.forEach(value => {
      const paragraph = document.createElement('p');
      paragraph.className = 'white'; paragraph.textContent = value;
      fragment.append(paragraph);
    });
    return fragment;
  }
  function galleryContent(data) {
    if (!Array.isArray(data) || !data.length || data.length > 8 ||
        new Set(data.map(item => item?.slot)).size !== data.length ||
        !data.every(item => item && Object.hasOwn(slots, item.slot) && text(item.alt) &&
          /^[a-z0-9][a-z0-9._-]*\.(png|jpe?g|webp|avif)$/i.test(item.file || '') &&
          Number.isInteger(item.width) && item.width > 0 && item.width <= 10000 &&
          Number.isInteger(item.height) && item.height > 0 && item.height <= 10000)) throw Error('Invalid gallery data');
    const fragment = document.createDocumentFragment();
    data.forEach(item => {
      const img = document.createElement('img');
      img.className = slots[item.slot]; img.alt = item.alt;
      img.width = item.width; img.height = item.height;
      img.loading = 'lazy'; img.decoding = 'async';
      img.src = HotelImages.url(item.file, root);
      fragment.append(img);
    });
    return fragment;
  }
  function connect(selector, filename, render, replace) {
    const target = document.querySelector(selector);
    if (!target) return;
    const section = target.closest('section');
    const notice = document.createElement('div');
    notice.className = 'json-notice'; notice.hidden = true;
    const message = document.createElement('p');
    message.setAttribute('role', 'status');
    const retry = document.createElement('button');
    retry.type = 'button'; retry.textContent = 'Try again';
    notice.append(message, retry); section.append(notice);
    let loading = false;
    async function load() {
      if (loading) return;
      loading = true; retry.disabled = true;
      target.dataset.jsonState = 'loading'; target.setAttribute('aria-busy', 'true');
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);
      try {
        const response = await fetch(new URL(filename, root), {signal: controller.signal});
        if (!response.ok) throw Error('Content unavailable');
        const fragment = render(await response.json());
        replace(target, fragment);
        target.dataset.jsonState = 'ready'; notice.hidden = true;
        document.dispatchEvent(new CustomEvent('hotel-content-loaded', {detail: {root: target}}));
      } catch {
        target.dataset.jsonState = 'error'; notice.hidden = false;
        message.textContent = 'Could not update this section. Showing the saved content.';
      } finally {
        clearTimeout(timeout); loading = false; retry.disabled = false;
        target.setAttribute('aria-busy', 'false');
      }
    }
    retry.addEventListener('click', load);
    load();
  }
  connect('#about .abus-text-wr', 'data/about.json', aboutContent,
    (target, fragment) => target.replaceChildren(fragment));
  connect('.gallery-grid', 'data/gallery.json', galleryContent, (target, fragment) => {
    target.querySelectorAll(':scope > img').forEach(img => img.remove());
    target.prepend(fragment);
  });
})();
