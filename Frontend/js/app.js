class AntigravityApp {
  constructor() {
    // Register GSAP plugins early
    gsap.registerPlugin(ScrollTrigger);

    this.initLenis();
    this.initHeroCanvas();
    this.initCarousel();
    this.initPopupsAndParallax();
  }

  initLenis() {
    // Check for reduced motion
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Fallback to simpler scrolling if reduced motion is requested
    if (prefersReducedMotion) {
      document.documentElement.style.scrollBehavior = 'auto';
      return;
    }

    this.lenis = new Lenis({
      duration: 0.8, // Faster scroll speed
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      direction: 'vertical',
      gestureDirection: 'vertical',
      smooth: true,
      mouseMultiplier: 1.2, // Increased multiplier
      smoothTouch: false,
      touchMultiplier: 2,
      infinite: false,
    });

    // Make Lenis and GSAP ScrollTrigger work together
    this.lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => {
      this.lenis.raf(time * 1000);
    });
    gsap.ticker.lagSmoothing(0);
  }

  initHeroCanvas() {
    const frameCount = 80; // 000 to 079
    const hackerCanvas = document.getElementById('hacker-canvas');
    const ambientCanvas = document.getElementById('ambient-canvas');
    if (!hackerCanvas || !ambientCanvas) return;

    const hackerCtx = hackerCanvas.getContext('2d');
    const ambientCtx = ambientCanvas.getContext('2d');

    const preloadedImages = [];
    const seq = { frame: 0 };

    // Set appropriate canvas sizing for retina
    const setCanvasSize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const dpr = window.devicePixelRatio || 1;

      // Hacker canvas needs precise mapping and resolution
      hackerCanvas.width = w * dpr;
      hackerCanvas.height = h * dpr;
      hackerCanvas.style.width = `${w}px`;
      hackerCanvas.style.height = `${h}px`;

      // Ambient canvas can be lower res for performance since it's blurred anyway
      ambientCanvas.width = w;
      ambientCanvas.height = h;
      ambientCanvas.style.width = `${w}px`;
      ambientCanvas.style.height = `${h}px`;

      hackerCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ambientCtx.setTransform(1, 0, 0, 1, 0, 0);

      renderFrame(seq.frame);
    };

    // Preload image routine
    const loadImages = () => {
      let loaded = 0;

      for (let i = 0; i < frameCount; i++) {
        const img = new Image();
        const paddedIndex = i.toString().padStart(3, "0");
        img.src = `./Binary_numbers_moving_bottom_top_9a08473121_${paddedIndex}.jpg`;

        img.onload = () => {
          loaded++;

          // 👉 when ALL images load → render first frame
          if (loaded === frameCount) {
            setCanvasSize();     // important
            renderFrame(0);      // FORCE draw
          }
        };

        preloadedImages.push(img);
      }
    };

    let renderRaf;
    const renderFrame = (index) => {
      const img = preloadedImages[Math.round(index)];
      if (!img || !img.complete) return;

      const w = window.innerWidth;
      const h = window.innerHeight;

      hackerCtx.clearRect(0, 0, w, h);
      ambientCtx.clearRect(0, 0, w, h);

      // ----- CONTAIN (Foreground) -----
      const scale = Math.min(w / img.width, h / img.height);
      const x = (w - img.width * scale) / 2;
      const y = (h - img.height * scale) / 2;

      hackerCtx.drawImage(
        img,
        x,
        y,
        img.width * scale,
        img.height * scale
      );

      // ----- COVER (Background) -----
      const coverScale = Math.max(w / img.width, h / img.height);
      const bx = (w - img.width * coverScale) / 2;
      const by = (h - img.height * coverScale) / 2;

      ambientCtx.drawImage(
        img,
        bx,
        by,
        img.width * coverScale,
        img.height * coverScale
      );
    };

    // Initialize images and sizes
    loadImages();
    window.addEventListener('resize', this.debounce(setCanvasSize, 250));

    // GSAP ScrollTrigger for Scrubbing through sequence
    gsap.to(seq, {
      frame: frameCount - 1,
      snap: "frame",
      ease: "power1.inOut",
      scrollTrigger: {
        trigger: ".hero-scroll-container",
        start: "top top",
        end: "bottom bottom",
        scrub: 0.5, // Smoother scrub
        onUpdate: () => renderFrame(seq.frame)
      }
    });

    // Content fade up
    gsap.fromTo('.hero-overlay-content',
      { opacity: 0, y: 50 },
      { opacity: 1, y: 0, duration: 1, ease: 'power3.out', delay: 0.5 }
    );
  }

  initCarousel() {
    const track = document.querySelector('.carousel-track');
    const prevBtn = document.querySelector('.prev-btn');
    const nextBtn = document.querySelector('.next-btn');

    if (!track || !prevBtn || !nextBtn) return;

    // Card width + Gap
    const scrollAmount = 350 + 24;

    nextBtn.addEventListener('click', () => {
      track.parentElement.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    });

    prevBtn.addEventListener('click', () => {
      track.parentElement.scrollBy({ left: -scrollAmount, behavior: 'smooth' });
    });
  }

  initPopupsAndParallax() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    // Hero section seamless transition to main-content with parallax
    const mainContent = document.querySelector('.main-content');
    const heroFrame = document.querySelector('.hero-sticky-frame');
    const heroContainer = document.querySelector('.hero-scroll-container');

    if (mainContent && heroFrame && heroContainer) {
      // 1. Subtle parallax and fade out for the Hero Frame
      // Using positive Y means the Hero moves slower than normal scroll, 
      // allowing main-content (which has z-index) to gracefully slide OVER it without exposing gaps
      gsap.fromTo(heroFrame,
        { autoAlpha: 1, y: 0 },
        {
          autoAlpha: 0,
          y: 150,
          ease: "none",
          scrollTrigger: {
            trigger: mainContent,
            start: "top bottom",
            end: "top top",
            scrub: true
          }
        }
      );

      // 2. Smoothly transition the container background color to exactly match main-content
      const targetColor = getComputedStyle(document.documentElement).getPropertyValue('--bg-color-prussian').trim() || "#001427";

      gsap.fromTo(heroContainer,
        { backgroundColor: "#000000" },
        {
          backgroundColor: targetColor,
          ease: "none",
          scrollTrigger: {
            trigger: mainContent,
            start: "top bottom",
            end: "top top",
            scrub: true
          }
        });
    }

    const sections = gsap.utils.toArray('.section');

    sections.forEach(section => {
      // Find the main foreground content to animate entrance
      const content = section.querySelector('.container') || section.querySelector('.cinematic-content');

      // Layers for parallax depth scaling
      const backgrounds = section.querySelectorAll('.cinematic-image');
      const foregroundLayers = section.querySelectorAll('.carousel-wrapper, .essentials-grid');

      // 1. Entrance animation (fade + upward slide)
      // Triggered ~40-50% visible, smoothly resets on scroll backward
      if (content) {
        gsap.fromTo(content,
          { autoAlpha: 0, y: 50 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 1.2,
            ease: "power2.out",
            scrollTrigger: {
              trigger: section,
              start: "top 60%", // Triggers when section is 40% into the viewport
              toggleActions: "play reverse play reverse"
            }
          }
        );
      }

      // 2. Background Parallax (Moves slightly slower than the scroll)
      if (backgrounds.length > 0) {
        backgrounds.forEach(bg => {
          gsap.fromTo(bg,
            { yPercent: -15 },
            {
              yPercent: 15,
              ease: "none",
              scrollTrigger: {
                trigger: section,
                start: "top bottom",
                end: "bottom top",
                scrub: true
              }
            }
          );
        });
      }

      // 3. Foreground Elements Parallax (Moves slightly faster than background/scroll)
      if (foregroundLayers.length > 0) {
        foregroundLayers.forEach(layer => {
          gsap.fromTo(layer,
            { y: 40 },
            {
              y: -40,
              ease: "none",
              scrollTrigger: {
                trigger: section,
                start: "top bottom",
                end: "bottom top",
                scrub: true
              }
            }
          );
        });
      }
    });
  }

  // Utility
  debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }
}

// Start app on DOMContentLoaded
document.addEventListener('DOMContentLoaded', () => {
  new AntigravityApp();
});
