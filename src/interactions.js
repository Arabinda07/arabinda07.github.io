(function () {
  const THEME_KEY = 'arabinda-theme';
  const themeColorMeta = document.querySelector('meta[name="theme-color"]');

  function getPreferredTheme() {
    let saved = null;
    try {
      saved = window.localStorage.getItem(THEME_KEY);
    } catch (error) {
      saved = null;
    }
    if (saved === 'light' || saved === 'dark') return saved;
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function applyTheme(theme, persist) {
    const nextTheme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', nextTheme);
    document.documentElement.style.colorScheme = nextTheme;
    if (themeColorMeta) {
      const color = nextTheme === 'dark'
        ? themeColorMeta.getAttribute('data-theme-color-dark')
        : themeColorMeta.getAttribute('data-theme-color-light');
      if (color) themeColorMeta.setAttribute('content', color);
    }
    document.querySelectorAll('[data-theme-toggle]').forEach(function (toggle) {
      const isDark = nextTheme === 'dark';
      toggle.setAttribute('aria-checked', isDark ? 'true' : 'false');
      toggle.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    });
    if (persist) {
      try {
        window.localStorage.setItem(THEME_KEY, nextTheme);
      } catch (error) {}
    }
  }

  function hasSavedTheme() {
    try {
      const saved = window.localStorage.getItem(THEME_KEY);
      return saved === 'light' || saved === 'dark';
    } catch (error) {
      return false;
    }
  }

  function initThemeControls() {
    applyTheme(getPreferredTheme(), false);
    document.querySelectorAll('[data-theme-toggle]').forEach(function (toggle) {
      toggle.addEventListener('click', function () {
        const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
        applyTheme(current === 'dark' ? 'light' : 'dark', true);
      });
    });

    // Follow live OS theme changes until the visitor picks a theme explicitly.
    if (window.matchMedia) {
      const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
      const onSystemThemeChange = function (event) {
        if (!hasSavedTheme()) applyTheme(event.matches ? 'dark' : 'light', false);
      };
      if (typeof darkQuery.addEventListener === 'function') {
        darkQuery.addEventListener('change', onSystemThemeChange);
      } else if (typeof darkQuery.addListener === 'function') {
        darkQuery.addListener(onSystemThemeChange);
      }
    }
  }

  initThemeControls();

  function revealPage() {
    requestAnimationFrame(function () {
      document.querySelectorAll('.left-panel .fade-up').forEach(function (el) {
        el.classList.add('is-visible');
      });

      const fadeEls = document.querySelectorAll('.right-panel .fade-up');
      if ('IntersectionObserver' in window) {
        const fadeObserver = new IntersectionObserver(function (entries) {
          entries.forEach(function (e) {
            if (e.isIntersecting) {
              e.target.classList.add('is-visible');
              fadeObserver.unobserve(e.target);
            }
          });
        }, { threshold: 0.07, rootMargin: '0px 0px -40px 0px' });

        fadeEls.forEach(function (el) {
          fadeObserver.observe(el);
        });
      } else {
        fadeEls.forEach(function (el) { el.classList.add('is-visible'); });
      }

      document.querySelectorAll('.project-card.fade-up').forEach(function (card, i) {
        card.style.setProperty('--delay', (i % 3) * 80 + 'ms');
      });
    });
  }

  revealPage();

  function initWorkGalleries() {
    document.querySelectorAll('[data-gallery]').forEach(function (gallery) {
      const slides = Array.from(gallery.querySelectorAll('.work-media__slide'));
      const toggle = gallery.querySelector('[data-gallery-toggle]');
      if (slides.length < 2 || !toggle) return;

      let activeIndex = Math.max(0, slides.findIndex(function (slide) {
        return slide.classList.contains('is-active');
      }));

      function showSlide(index) {
        activeIndex = (index + slides.length) % slides.length;
        slides.forEach(function (slide, slideIndex) {
          slide.classList.toggle('is-active', slideIndex === activeIndex);
        });
      }

      toggle.addEventListener('click', function () {
        showSlide(activeIndex + 1);
      });

      showSlide(activeIndex);
    });
  }

  initWorkGalleries();

  function initWorkReveal() {
    const toggle = document.querySelector('[data-work-toggle]');
    const hiddenCards = Array.from(document.querySelectorAll('[data-work-hidden]'));
    if (!toggle || !hiddenCards.length) {
      if (toggle) toggle.hidden = true;
      return;
    }

    let expanded = false;

    function render() {
      hiddenCards.forEach(function (card) {
        card.hidden = !expanded;
        if (expanded) card.classList.add('is-visible');
      });
      toggle.setAttribute('aria-expanded', expanded ? 'true' : 'false');
      toggle.textContent = expanded ? 'Show less' : 'Show more';
    }

    toggle.addEventListener('click', function () {
      expanded = !expanded;
      render();
    });

    render();
  }

  initWorkReveal();

  // ── Tab switching ──
  function moveTabIndicator(btn) {
    const indicator = document.getElementById('tab-indicator');
    if (!indicator || !btn) return;
    // Batch read then write to avoid forced reflow
    const top = btn.offsetTop;
    const height = Math.max(1, btn.offsetHeight);
    requestAnimationFrame(function () {
      indicator.style.setProperty('--tab-indicator-y', top + 'px');
      indicator.style.setProperty('--tab-indicator-scale-y', height);
    });
  }

  function setTabAriaSelected(activeBtn) {
    document.querySelectorAll('.tab-btn').forEach(function (b) {
      b.setAttribute('aria-selected', b === activeBtn ? 'true' : 'false');
      b.tabIndex = b === activeBtn ? 0 : -1;
    });
  }

  const firstActiveTab = document.querySelector('.tab-btn.active');
  if (firstActiveTab) {
    // Defer to double-rAF so layout is stable and avoids 346ms forced reflow
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        moveTabIndicator(firstActiveTab);
      });
    });
    setTabAriaSelected(firstActiveTab);
  }

  function activateTab(btn) {
    const tab = btn ? btn.dataset.tab : null;
    const targetPanel = tab ? document.getElementById('tab-' + tab) : null;
    if (!targetPanel || btn.classList.contains('active')) return;

    moveTabIndicator(btn);
    document.querySelectorAll('.tab-btn').forEach(function (b) { b.classList.remove('active'); });
    btn.classList.add('active');
    setTabAriaSelected(btn);

    const currentPanel = document.querySelector('.tab-panel.active');
    if (currentPanel) {
      currentPanel.classList.add('tab-panel--leaving');
      setTimeout(function () {
        currentPanel.classList.remove('active', 'tab-panel--leaving');
        targetPanel.classList.add('active');
        // Double-rAF avoids forced reflow from offsetHeight read
        requestAnimationFrame(function () {
          targetPanel.classList.add('tab-panel--entering');
          requestAnimationFrame(function () {
            targetPanel.classList.remove('tab-panel--entering');
          });
        });
      }, 160);
    } else {
      targetPanel.classList.add('active');
    }
  }

  document.querySelectorAll('.tab-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      activateTab(btn);
    });

    btn.addEventListener('keydown', function (e) {
      const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End', 'Enter', ' '];
      if (keys.indexOf(e.key) === -1) return;

      const tabs = Array.from(document.querySelectorAll('.tab-btn'));
      const currentIndex = tabs.indexOf(btn);
      let nextIndex = currentIndex;

      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') nextIndex = (currentIndex + 1) % tabs.length;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
      if (e.key === 'Home') nextIndex = 0;
      if (e.key === 'End') nextIndex = tabs.length - 1;

      e.preventDefault();
      if (e.key === 'Enter' || e.key === ' ') {
        activateTab(btn);
        return;
      }

      if (tabs[nextIndex]) {
        tabs[nextIndex].focus();
        activateTab(tabs[nextIndex]);
      }
    });
  });

  let resizeRafPending = false;
  window.addEventListener('resize', function () {
    if (resizeRafPending) return;
    resizeRafPending = true;
    requestAnimationFrame(function () {
      resizeRafPending = false;
      const active = document.querySelector('.tab-btn.active');
      if (active) moveTabIndicator(active);
    });
  });

  // ── Scroll progress + active nav (combined, rAF-throttled) ──
  // Native CSS handles both when supported (animation-timeline: scroll() and
  // scroll-target-group/:target-current); the JS paths below are fallbacks.
  const supportsScrollTimeline = window.CSS && CSS.supports('animation-timeline', 'scroll()');
  const progressBar = supportsScrollTimeline ? null : document.getElementById('scroll-progress');
  const sections = document.querySelectorAll('section[id]');
  const navItems = document.querySelectorAll('.nav-item');
  let scrollRafPending = false;
  let scrollableHeight = 1;

  function setActiveNav(id) {
    navItems.forEach(function (item) {
      const isActive = item.dataset.section === id;
      const link = item.querySelector('a');
      item.classList.toggle('active', isActive);
      if (!link) return;
      if (isActive) {
        link.setAttribute('aria-current', 'true');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  // CSS :target-current handles visual highlighting as progressive enhancement;
  // IntersectionObserver always drives aria-current + .active for accessibility.
  if ('IntersectionObserver' in window && sections.length) {
    const visibleSections = [];
    const activeSectionObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        const sectionIndex = Array.prototype.indexOf.call(sections, entry.target);
        if (sectionIndex < 0) return;
        visibleSections[sectionIndex] = entry.isIntersecting ? entry.target.getAttribute('id') : '';
      });

      for (let i = 0; i < visibleSections.length; i++) {
        if (visibleSections[i]) {
          setActiveNav(visibleSections[i]);
          break;
        }
      }
    }, { rootMargin: '-30% 0px -55% 0px', threshold: 0 });

    sections.forEach(function (section) {
      activeSectionObserver.observe(section);
    });
  }

  function updateScrollMetrics() {
    scrollableHeight = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  }

  requestAnimationFrame(updateScrollMetrics);
  window.addEventListener('resize', function () {
    requestAnimationFrame(updateScrollMetrics);
  });

  function onScroll() {
    if (scrollRafPending) return;
    scrollRafPending = true;
    requestAnimationFrame(function () {
      scrollRafPending = false;
      const scrollY = window.scrollY;

      // Progress bar
      if (progressBar) {
        const progress = Math.min(1, Math.max(0, scrollY / scrollableHeight));
        progressBar.style.transform = 'scaleX(' + progress + ')';
      }

      // Mobile header scroll shadow
      if (mobileHeader) {
        mobileHeader.classList.toggle('scrolled', scrollY > 20);
      }
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  // Defer initial scroll read
  requestAnimationFrame(onScroll);

  // ── Mobile nav ──
  const hamburger = document.getElementById('hamburger');
  const mobileNav = document.getElementById('mobile-nav');
  const overlay = document.getElementById('mobile-nav-overlay');
  const mobileHeader = document.getElementById('mobile-header');
  const mobileBreakpoint = window.matchMedia('(max-width: 900px)');

  function suppressForA11y(el, suppressed) {
    if (!el) return;
    if (suppressed) {
      el.setAttribute('aria-hidden', 'true');
      el.inert = true;
    } else {
      el.removeAttribute('aria-hidden');
      el.inert = false;
    }
  }

  function syncResponsiveA11y() {
    const isMobile = mobileBreakpoint.matches;
    suppressForA11y(mobileHeader, !isMobile);
    setMobileNavOpen(isMobile && mobileNav && mobileNav.classList.contains('is-open'));
  }

  function setMobileNavOpen(open) {
    if (!mobileNav || !hamburger || !overlay) return;
    const shouldOpen = Boolean(open && mobileBreakpoint.matches);
    mobileNav.classList.toggle('is-open', shouldOpen);
    hamburger.classList.toggle('is-open', shouldOpen);
    overlay.classList.toggle('is-open', shouldOpen);
    overlay.setAttribute('aria-hidden', shouldOpen ? 'false' : 'true');
    hamburger.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
    hamburger.setAttribute('aria-label', shouldOpen ? 'Close menu' : 'Open menu');
    suppressForA11y(mobileNav, !shouldOpen);
    document.body.style.overflow = shouldOpen ? 'hidden' : '';
  }

  function closeMobileNav() { setMobileNavOpen(false); }

  if (hamburger && mobileNav && overlay) {
    hamburger.addEventListener('click', function () {
      setMobileNavOpen(!mobileNav.classList.contains('is-open'));
    });
    overlay.addEventListener('click', closeMobileNav);
    mobileNav.querySelectorAll('a[href^="#"]').forEach(function (link) {
      link.addEventListener('click', closeMobileNav);
    });
  }

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && mobileNav && mobileNav.classList.contains('is-open')) {
      closeMobileNav();
      if (hamburger) hamburger.focus();
    }
  });

  syncResponsiveA11y();
  if (typeof mobileBreakpoint.addEventListener === 'function') {
    mobileBreakpoint.addEventListener('change', syncResponsiveA11y);
  } else if (typeof mobileBreakpoint.addListener === 'function') {
    mobileBreakpoint.addListener(syncResponsiveA11y);
  }

  // ── Contact form (EmailJS when available, local validation always) ──
  const contactForm = document.getElementById('contact-form');
  const formSubmit = document.getElementById('form-submit');
  const formStatus = document.getElementById('form-status');
  const submitLabel = formSubmit ? formSubmit.querySelector('.submit-label') : null;
  const submitSending = formSubmit ? formSubmit.querySelector('.submit-sending') : null;
  let emailServiceReady = false;
  let contactHandlerAttached = false;
  const fallbackEmail = 'robinsaha434' + '@' + 'gmail.com';

  function setFormSending(sending) {
    if (formSubmit) formSubmit.disabled = sending;
    if (submitLabel) submitLabel.style.display = sending ? 'none' : 'inline';
    if (submitSending) submitSending.style.display = sending ? 'inline' : 'none';
  }

  function showFormStatus(message, type) {
    if (!formStatus) return;
    formStatus.textContent = message;
    formStatus.className = type ? 'form-status form-status--' + type : 'form-status';
  }

  function matchesUserInvalid(field) {
    try {
      return field.matches(':user-invalid');
    } catch (error) {
      return false;
    }
  }

  // Required text that's only whitespace passes native validation, so check it too.
  function isFieldInvalid(field) {
    return !field.validity.valid || !field.value.trim();
  }

  // List the field's error (id in data-error) in aria-describedby only while it's
  // shown: text that aria-describedby references is announced even when hidden.
  function linkFieldError(field, shown) {
    const errorId = field.dataset.error;
    if (!errorId) return;
    const ids = (field.getAttribute('aria-describedby') || '').split(/\s+/).filter(function (id) {
      return id && id !== errorId;
    });
    if (shown) ids.push(errorId);
    if (ids.length) field.setAttribute('aria-describedby', ids.join(' '));
    else field.removeAttribute('aria-describedby');
  }

  // One polite live region announces an error that appears when a field is left.
  const fieldAnnouncer = document.createElement('div');
  fieldAnnouncer.className = 'visually-hidden';
  fieldAnnouncer.setAttribute('aria-live', 'polite');
  document.body.append(fieldAnnouncer);
  const announcedFields = new WeakSet();
  let announceTimer = null;
  let announcedField = null;

  function announceFieldError(field) {
    const error = document.getElementById(field.dataset.error);
    if (!error) return;
    const label = field.labels && field.labels[0]
      ? field.labels[0].textContent.replace('*', '').replace(/\s+/g, ' ').trim() + ': '
      : '';
    clearTimeout(announceTimer);
    fieldAnnouncer.textContent = '';
    announcedField = field;
    // Wait until the screen reader has announced the next focused control.
    announceTimer = setTimeout(function () {
      fieldAnnouncer.textContent = label + error.textContent.trim();
    }, 500);
  }

  function setFieldInvalid(field, invalid) {
    field.setAttribute('aria-invalid', invalid ? 'true' : 'false');
    linkFieldError(field, invalid);
    if (!invalid) {
      announcedFields.delete(field);
      if (announcedField === field) {
        clearTimeout(announceTimer);
        fieldAnnouncer.textContent = '';
      }
    }
  }

  // Mirror the visual :user-invalid state into ARIA. A field flagged by a submit
  // attempt stays flagged until its value is actually fixed.
  function syncFieldValidity(field, announce) {
    if (!field || !field.matches || !field.matches('.contact-form .form-input')) return;
    const invalid = matchesUserInvalid(field) ||
      (field.getAttribute('aria-invalid') === 'true' && isFieldInvalid(field));
    if (invalid && announce && !announcedFields.has(field)) {
      announceFieldError(field);
      announcedFields.add(field);
    }
    setFieldInvalid(field, invalid);
  }

  function getContactFields() {
    return [contactForm.from_name, contactForm.reply_to, contactForm.message];
  }

  function validateContactForm() {
    const fields = getContactFields();
    let firstInvalid = null;

    // Named trimmed values — used for the semantic empty-vs-invalid check below.
    const name = contactForm.from_name.value.trim();
    const email = contactForm.reply_to.value.trim();
    const message = contactForm.message.value.trim();

    fields.forEach(function (field) {
      const invalid = isFieldInvalid(field);
      setFieldInvalid(field, invalid);
      // Focus moving to the field reads its error, so don't announce it again.
      if (invalid) announcedFields.add(field);
      if (invalid && !firstInvalid) firstInvalid = field;
    });
    if (!firstInvalid) return true;

    showFormStatus(!name || !email || !message
      ? 'Please fill in all fields.'
      : 'Please enter a valid email address.', 'error');
    firstInvalid.focus();
    return false;
  }

  function attachContactFormHandler() {
    if (!contactForm || contactHandlerAttached) return;
    contactHandlerAttached = true;
    contactForm.addEventListener('blur', function (e) { syncFieldValidity(e.target, true); }, true);
    contactForm.addEventListener('change', function (e) { syncFieldValidity(e.target, true); });
    contactForm.addEventListener('input', function (e) { syncFieldValidity(e.target, false); });
    contactForm.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!validateContactForm()) return;

      if (!emailServiceReady || typeof emailjs === 'undefined') {
        showFormStatus('Contact form unavailable. Email ' + fallbackEmail + ' directly.', 'error');
        return;
      }

      setFormSending(true);
      showFormStatus('', '');
      emailjs.sendForm('service_2q1jfj9', 'template_j5q4hjj', contactForm)
        .then(function () {
          showFormStatus("Message sent. I'll get back to you soon.", 'success');
          contactForm.reset();
          // reset() clears :user-invalid after this task, so resync afterwards.
          setTimeout(function () {
            getContactFields().forEach(function (f) { setFieldInvalid(f, false); });
          });
        })
        .catch(function (err) {
          console.error('EmailJS error:', err);
          showFormStatus('Something went wrong. Please try emailing directly.', 'error');
        })
        .finally(function () {
          setFormSending(false);
        });
    });
  }

  function markEmailServiceReady() {
    if (typeof emailjs === 'undefined') return;
    emailjs.init('D3gJkKMx_DbElRpth');
    emailServiceReady = true;
  }

  attachContactFormHandler();
  if (typeof emailjs !== 'undefined') {
    markEmailServiceReady();
  } else {
    const ejsEl = document.getElementById('emailjs-sdk');
    if (ejsEl) {
      ejsEl.addEventListener('load', markEmailServiceReady);
    }
  }

  // Mobile header scroll shadow is handled in the unified onScroll handler above.

  // ── Email links ──
  // Keep a real mailto fallback in HTML, then rebuild the address from
  // data attributes so visible contact text stays consistent.
  document.querySelectorAll('a.email-link[data-email][data-domain]').forEach(function (el) {
    const addr = el.dataset.email + '@' + el.dataset.domain;
    el.href = 'mailto:' + addr;
    // Update visible text if element only contains the encoded address
    if (el.classList.contains('side-rail__email')) {
      el.textContent = addr;
    }
  });


}());
