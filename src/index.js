import { galleryImages } from './gallery-images.js';

const { commercial: commercialImages, residential: residentialImages, solar: solarImages } = galleryImages;

const gallery = (category, images) => Array.from({ length: 6 }, (_, index) => {
  const file = images[index];
  return `<button class="work-slot" type="button" data-gallery="${category}" data-index="${index}" aria-pressed="false" aria-label="View ${category} project photo">
    <span class="gallery-media">
      <img class="gallery-image" data-layer="0" src="/images/${category}/${file}" alt="${category} electrical project">
      <img class="gallery-image" data-layer="1" alt="" aria-hidden="true">
    </span>
  </button>`;
}).join('');

const homeCarouselImages = [
  ...commercialImages.slice(0, 4).map((file) => ['commercial', file, 'Commercial electrical project']),
  ...residentialImages.slice(0, 4).map((file) => ['residential', file, 'Residential electrical project']),
  ...solarImages.slice(0, 4).map((file) => ['solar', file, 'Solar installation project']),
];

const shuffle = (items) => [...items].sort(() => Math.random() - 0.5);

const renderHomeCarousel = () => {
  const carousel = document.querySelector('#home-carousel');
  if (!carousel) return;

  const viewport = carousel.querySelector('.home-photo-marquee');
  const track = carousel.querySelector('[data-photo-track]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const canHover = window.matchMedia('(hover: hover)');
  const sequence = shuffle(homeCarouselImages);
  const copies = Array.from({ length: 5 }, (_, index) => sequence.map(([category, file, alt]) => `
    <a class="home-photo-card" href="/work/" ${index === 2
      ? `aria-label="View ${alt.toLowerCase()} in the full gallery"`
      : 'aria-hidden="true" tabindex="-1"'}>
      <img src="/images/${category}/${file}" alt="${alt}" draggable="false">
    </a>
  `).join(''));
  track.innerHTML = copies.join('');

  let loopWidth = 0;
  let drag;
  let suppressClick = false;
  let lastFrame = 0;
  let remainder = 0;
  let lastInteraction = 0;

  const reposition = () => {
    const distance = track.children[sequence.length].offsetLeft;
    if (!distance || distance === loopWidth) return;
    const progress = loopWidth ? (viewport.scrollLeft % loopWidth) / loopWidth : 0;
    loopWidth = distance;
    viewport.scrollLeft = (2 + progress) * loopWidth;
  };
  const wrap = () => {
    const position = viewport.scrollLeft;
    if (!loopWidth || (position >= loopWidth && position < 4 * loopWidth)) return;
    viewport.scrollLeft = 2 * loopWidth + position % loopWidth;
  };
  reposition();
  new ResizeObserver(reposition).observe(track);
  viewport.addEventListener('scroll', wrap, { passive: true });

  viewport.addEventListener('pointerdown', (event) => {
    lastInteraction = performance.now();
    suppressClick = false;
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    drag = { id: event.pointerId, startX: event.clientX, lastX: event.clientX, moved: false };
  });
  viewport.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    if (!drag.moved) {
      if (Math.abs(event.clientX - drag.startX) < 6) return;
      drag.moved = true;
      viewport.setPointerCapture(event.pointerId);
      if (viewport.contains(document.activeElement)) document.activeElement.blur();
      viewport.classList.add('is-dragging');
    }
    viewport.scrollLeft += drag.lastX - event.clientX;
    drag.lastX = event.clientX;
    wrap();
  });
  const endDrag = (event) => {
    if (drag?.id !== event.pointerId) return;
    lastInteraction = performance.now();
    suppressClick = drag.moved;
    drag = undefined;
    viewport.classList.remove('is-dragging');
  };
  viewport.addEventListener('pointerup', endDrag);
  viewport.addEventListener('pointercancel', endDrag);
  viewport.addEventListener('lostpointercapture', endDrag);
  viewport.addEventListener('pointerleave', (event) => {
    if (drag && !drag.moved) endDrag(event);
  });
  viewport.addEventListener('click', (event) => {
    if (suppressClick && event.detail > 0) event.preventDefault();
    suppressClick = false;
  }, true);
  viewport.addEventListener('wheel', () => {
    lastInteraction = performance.now();
  }, { passive: true });
  viewport.addEventListener('touchend', () => {
    lastInteraction = performance.now();
  }, { passive: true });
  viewport.addEventListener('touchmove', () => {
    lastInteraction = performance.now();
  }, { passive: true });

  const advance = (time) => {
    const elapsed = Math.min(time - (lastFrame || time), 50);
    lastFrame = time;
    if (!reducedMotion.matches && !drag && time - lastInteraction > 2000 &&
        !viewport.matches(':focus-within') &&
        !(canHover.matches && viewport.matches(':hover'))) {
      remainder += elapsed * loopWidth / (window.innerWidth <= 600 ? 78000 : 240000);
      const pixels = Math.floor(remainder);
      if (pixels) {
        viewport.scrollLeft += pixels;
        remainder -= pixels;
      }
    }
    requestAnimationFrame(advance);
  };
  requestAnimationFrame(advance);
};

const workPage = `
  <section class="section"><p class="section-label">Commercial Electrical</p><p class="work-description">Tenant improvements, warehouse lighting, panel upgrades, and full commercial builds for GCs and developers. Our team brings years of experience in high-voltage systems and complex electrical infrastructure.</p><div class="work-grid">${gallery('commercial', commercialImages)}</div></section>
  <section class="section"><p class="section-label">Residential Electrical</p><p class="work-description">New construction, remodels, service upgrades, and EV chargers — all permitted and NEC-compliant. We specialize in bringing homes up to modern electrical standards with attention to safety and efficiency.</p><div class="work-grid">${gallery('residential', residentialImages)}</div></section>
  <section class="section"><p class="section-label">Renewable Energy</p><p class="work-description">Solar panel installations, battery storage systems, and grid-tie solutions. We help customers transition to clean energy with professionally installed systems designed for long-term performance and reliability.</p><div class="work-grid">${gallery('solar', solarImages)}</div></section>
`;

if (window.location.pathname.replace(/\/+$/, '') === '/work') {
  document.querySelector('#work-gallery').innerHTML = workPage;
  document.title = 'Our Work - RMZ Solutions';

  const imageSets = { commercial: commercialImages, residential: residentialImages, solar: solarImages };
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const slotsByCategory = new Map();
  const pendingIndexesByCategory = new Map();

  const rememberNaturalSize = (image) => {
    if (!image.naturalWidth || !image.naturalHeight) return;
    const maxWidth = Math.min(window.innerWidth * 0.68, 620);
    const maxHeight = Math.min(window.innerHeight * 0.68, 620);
    const scale = Math.min(1, maxWidth / image.naturalWidth, maxHeight / image.naturalHeight);
    image.style.setProperty('--natural-width', `${image.naturalWidth}px`);
    image.style.setProperty('--natural-height', `${image.naturalHeight}px`);
    image.style.setProperty('--expanded-width', `${image.naturalWidth * scale}px`);
    image.style.setProperty('--expanded-height', `${image.naturalHeight * scale}px`);
  };

  document.querySelectorAll('[data-gallery]').forEach((slot) => {
    const category = slot.dataset.gallery;
    const slots = slotsByCategory.get(category) || [];
    slots.push({
      element: slot,
      currentIndex: Number(slot.dataset.index),
      activeLayer: 0,
      timer: null,
      transitionTimer: null,
    });
    slotsByCategory.set(category, slots);
  });

  const scheduleRotation = (slotState, delay = 8000 + Math.random() * 4000) => {
    if (reducedMotion.matches) return;
    window.clearTimeout(slotState.timer);
    slotState.timer = window.setTimeout(() => rotateImage(slotState), delay);
  };

  const rotateImage = (slotState) => {
    const category = slotState.element.dataset.gallery;
    const images = imageSets[category];
    const visibleIndexes = new Set((slotsByCategory.get(category) || []).map((item) => item.currentIndex));
    const pendingIndexes = pendingIndexesByCategory.get(category) || new Set();
    const availableIndexes = images
      .map((_, index) => index)
      .filter((index) => !visibleIndexes.has(index) && !pendingIndexes.has(index));
    const candidates = availableIndexes.length ? availableIndexes : images
      .map((_, index) => index)
      .filter((index) => index !== slotState.currentIndex && !pendingIndexes.has(index));

    if (!candidates.length) {
      scheduleRotation(slotState);
      return;
    }

    const nextIndex = candidates[Math.floor(Math.random() * candidates.length)];
    const nextLayer = 1 - slotState.activeLayer;
    const nextImage = slotState.element.querySelector(`[data-layer="${nextLayer}"]`);
    const currentImage = slotState.element.querySelector(`[data-layer="${slotState.activeLayer}"]`);
    const nextSrc = `/images/${category}/${images[nextIndex]}`;
    pendingIndexes.add(nextIndex);
    pendingIndexesByCategory.set(category, pendingIndexes);

    nextImage.onload = () => {
      pendingIndexes.delete(nextIndex);
      rememberNaturalSize(nextImage);
      nextImage.alt = `${category} electrical project`;
      nextImage.removeAttribute('aria-hidden');
      slotState.element.dataset.activeLayer = String(nextLayer);
      slotState.currentIndex = nextIndex;
      slotState.activeLayer = nextLayer;
      currentImage.alt = '';
      currentImage.setAttribute('aria-hidden', 'true');
      window.clearTimeout(slotState.transitionTimer);
      slotState.transitionTimer = window.setTimeout(() => {
        currentImage.removeAttribute('src');
      }, 700);
      scheduleRotation(slotState);
    };
    nextImage.onerror = () => {
      pendingIndexes.delete(nextIndex);
      scheduleRotation(slotState);
    };
    nextImage.addEventListener('load', () => rememberNaturalSize(nextImage), { once: true });
    nextImage.src = nextSrc;
  };

  slotsByCategory.forEach((slots) => {
    slots.forEach((slotState, index) => {
      slotState.element.dataset.activeLayer = '0';
      slotState.element.querySelectorAll('.gallery-image').forEach((image) => {
        if (image.complete) rememberNaturalSize(image);
        else image.addEventListener('load', () => rememberNaturalSize(image), { once: true });
      });
      scheduleRotation(slotState, 8000 + index * 650 + Math.random() * 3000);
    });
  });

  reducedMotion.addEventListener('change', () => {
    slotsByCategory.forEach((slots) => slots.forEach((slotState) => {
      if (reducedMotion.matches) {
        window.clearTimeout(slotState.timer);
      } else {
        scheduleRotation(slotState);
      }
    }));
  });

  window.addEventListener('resize', () => {
    document.querySelectorAll('.gallery-image').forEach(rememberNaturalSize);
  });
}

function showPromotionsDialog() {
  const welcome = document.querySelector('.bp-welcome');
  const navigation = performance.getEntriesByType('navigation')[0];
  const fromSite = document.referrer &&
    new URL(document.referrer).origin === window.location.origin;
  const shouldShow = navigation?.type === 'reload' ||
    (!fromSite && navigation?.type !== 'back_forward');

  if (welcome && shouldShow && !window.location.hash) {
    welcome.showModal();
    welcome.querySelector('a').addEventListener('click', () => welcome.close());
    window.addEventListener('pagehide', () => welcome.close());
  }
}

if (window.location.pathname.replace(/\/+$/, '') === '') {
  // showPromotionsDialog();
  renderHomeCarousel();
}

document.querySelectorAll('a[href^="#"], a[href^="/#"]').forEach((anchor) => {
  anchor.addEventListener('click', (event) => {
    const target = document.querySelector(anchor.getAttribute('href').replace(/^\//, ''));
    if (target) {
      event.preventDefault();
      target.scrollIntoView({ behavior: 'smooth' });
    }
  });
});
