document.addEventListener('DOMContentLoaded', () => {
    const root = document.documentElement;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    /* ── Loader: counts to 100 on the first visit of a session ──────── */
    const loader = document.querySelector('.loader');
    const markReady = () => document.body.classList.add('is-ready');
    if (loader && root.classList.contains('is-loading')) {
        const count = loader.querySelector('.loader-count');
        const start = performance.now();
        const duration = 1600;
        const tick = (now) => {
            const t = Math.min(1, (now - start) / duration);
            const eased = 1 - Math.pow(1 - t, 3);
            const value = Math.round(eased * 100);
            count.textContent = `${String(value).padStart(3, '0')}%`;
            loader.style.setProperty('--p', eased.toFixed(3));
            if (t < 1) { requestAnimationFrame(tick); return; }
            try { sessionStorage.setItem('loaded', '1'); } catch (e) {}
            loader.classList.add('is-done');
            setTimeout(markReady, 250);
            setTimeout(() => { root.classList.remove('is-loading'); loader.remove(); }, 950);
        };
        requestAnimationFrame(tick);
    } else {
        loader?.remove();
        requestAnimationFrame(markReady);
    }

    /* ── Header + side rails react to scroll ────────────────────────── */
    const header = document.querySelector('.site-header');
    const cue = document.querySelector('.rail-cue');
    const onScrollChrome = () => {
        const y = window.scrollY;
        header?.classList.toggle('is-scrolled', y > 40);
        cue?.classList.toggle('is-hidden', y + window.innerHeight > document.documentElement.scrollHeight - 200);
    };
    onScrollChrome();
    window.addEventListener('scroll', onScrollChrome, { passive: true });

    /* ── Menu overlay ───────────────────────────────────────────────── */
    const menuBtn = document.querySelector('.menu-toggle');
    const menu = document.getElementById('menu-panel');
    if (menuBtn && menu) {
        const setMenu = (open) => {
            document.body.classList.toggle('menu-open', open);
            menuBtn.setAttribute('aria-expanded', String(open));
            menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
            menu.toggleAttribute('inert', !open);
            if (open) setTimeout(() => menu.querySelector('.menu-links a')?.focus({ preventScroll: true }), 350);
        };
        menu.setAttribute('inert', '');
        menuBtn.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && document.body.classList.contains('menu-open')) { setMenu(false); menuBtn.focus(); }
        });
        menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setMenu(false)));
    }

    /* ── Reveal on scroll ───────────────────────────────────────────── */
    const revealTargets = document.querySelectorAll(
        '.reveal, .content-panel, .poster-item, .project-hero, .project-nav-footer, .project-theme-section, .browser-mock'
    );
    const reveal = (el) => {
        el.classList.add('visible');
        el.querySelectorAll('.skill-bar-fill').forEach((bar) => { bar.style.width = bar.dataset.width || '0%'; });
    };
    if ('IntersectionObserver' in window && !reducedMotion) {
        const io = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (entry.isIntersecting) { reveal(entry.target); io.unobserve(entry.target); }
            });
        }, { threshold: 0.1, rootMargin: '0px 0px -60px 0px' });
        const groups = new Map();
        revealTargets.forEach((el) => {
            el.classList.add('reveal');
            const parent = el.parentElement;
            const i = groups.get(parent) || 0;
            groups.set(parent, i + 1);
            el.style.setProperty('--stagger', `${Math.min(i, 4) * 0.09}s`);
            io.observe(el);
        });
    } else {
        revealTargets.forEach(reveal);
    }

    /* ── Statement: words sharpen in step with scroll ───────────────── */
    const statement = document.querySelector('.statement');
    let words = [];
    if (statement && !reducedMotion) {
        const split = (node) => {
            [...node.childNodes].forEach((child) => {
                if (child.nodeType === 3) {
                    const frag = document.createDocumentFragment();
                    child.textContent.split(/(\s+)/).forEach((part) => {
                        if (!part) return;
                        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
                        const span = document.createElement('span');
                        span.className = 'w';
                        span.textContent = part;
                        frag.appendChild(span);
                    });
                    child.replaceWith(frag);
                } else if (child.nodeType === 1) split(child);
            });
        };
        statement.setAttribute('aria-label', statement.textContent.trim().replace(/\s+/g, ' '));
        split(statement);
        words = [...statement.querySelectorAll('.w')];
        words.forEach((w) => w.setAttribute('aria-hidden', 'true'));
    }

    /* ── Scroll-linked effects (one rAF loop) ───────────────────────── */
    const orbs = document.querySelectorAll('.orb');
    const reel = document.querySelector('.reel-frame');
    const parallaxImgs = finePointer && !reducedMotion ? document.querySelectorAll('.work-media:not(.work-media--stage) img') : [];
    let ticking = false;
    let litMax = 0;
    const frame = () => {
        ticking = false;
        const vh = window.innerHeight;
        const y = window.scrollY;
        orbs.forEach((o) => o.style.setProperty('--scroll', y.toFixed(0)));
        if (words.length) {
            const r = statement.getBoundingClientRect();
            const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.35)));
            const lit = Math.round(p * words.length);
            if (lit > litMax) {
                for (let i = litMax; i < lit; i++) words[i].classList.add('is-on');
                litMax = lit;
            }
        }
        if (reel && !reducedMotion) {
            const r = reel.parentElement.getBoundingClientRect();
            const p = Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.9)));
            reel.style.setProperty('--reel-s', (0.88 + p * 0.12).toFixed(4));
        }
        parallaxImgs.forEach((img) => {
            const r = img.parentElement.getBoundingClientRect();
            if (r.bottom < 0 || r.top > vh) return;
            const p = (r.top + r.height / 2 - vh / 2) / vh;
            img.style.setProperty('--py', `${(p * -28).toFixed(1)}px`);
        });
    };
    const requestFrame = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
    if (!reducedMotion) {
        frame();
        window.addEventListener('scroll', requestFrame, { passive: true });
        window.addEventListener('resize', requestFrame);
    }

    /* ── Project filters ────────────────────────────────────────── */
    const filterButtons = document.querySelectorAll('.filter-button');
    const projectCards = document.querySelectorAll('.project-card');
    filterButtons.forEach((button) => {
        button.addEventListener('click', () => {
            const filter = button.dataset.filter;
            filterButtons.forEach((btn) => {
                const active = btn === button;
                btn.classList.toggle('active', active);
                btn.setAttribute('aria-pressed', String(active));
            });
            projectCards.forEach((card) => {
                const match = filter === 'all' || card.dataset.category === filter;
                card.hidden = !match;
                if (match) {
                    card.classList.remove('visible');
                    requestAnimationFrame(() => requestAnimationFrame(() => card.classList.add('visible')));
                }
            });
        });
    });

    /* ── App light / dark preview (project pages) ───────────────── */
    const themeSection = document.querySelector('.project-theme-section');
    if (themeSection) {
        const btn = themeSection.querySelector('.theme-corner-btn');
        const icon = themeSection.querySelector('.theme-corner-icon');
        const lightImg = themeSection.querySelector('.theme-preview-img--light');
        const darkImg = themeSection.querySelector('.theme-preview-img--dark');
        let isDark = false;
        btn?.addEventListener('click', () => {
            isDark = !isDark;
            lightImg?.classList.toggle('is-active', !isDark);
            darkImg?.classList.toggle('is-active', isDark);
            icon?.classList.toggle('is-dark', isDark);
        });
    }

    /* ── Showreel mute toggle ───────────────────────────────────── */
    const video = document.querySelector('.home-video-el');
    const muteBtn = document.querySelector('.home-video-mute');
    if (video && muteBtn) {
        muteBtn.addEventListener('click', () => {
            video.muted = !video.muted;
            if (!video.muted) video.play().catch(() => {});
            muteBtn.setAttribute('aria-pressed', String(!video.muted));
            muteBtn.setAttribute('aria-label', video.muted ? 'Unmute video' : 'Mute video');
        });
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) video.pause();
    }

    /* ── Copy to clipboard ──────────────────────────────────────── */
    document.querySelectorAll('[data-copy]').forEach((btn) => {
        const label = btn.textContent;
        btn.addEventListener('click', async () => {
            try {
                await navigator.clipboard.writeText(btn.dataset.copy);
                btn.textContent = 'Copied ✓';
                btn.classList.add('is-copied');
            } catch (e) {
                window.location.href = `mailto:${btn.dataset.copy}`;
                return;
            }
            setTimeout(() => {
                btn.textContent = label;
                btn.classList.remove('is-copied');
            }, 1800);
        });
    });

    /* ── Contact form (Formspree) ───────────────────────────────── */
    const form = document.querySelector('.contact-form');
    if (form) {
        const status = form.querySelector('.form-status');
        const submitBtn = form.querySelector('.form-submit');
        const submitLabel = form.querySelector('.form-submit-label');
        const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        const setStatus = (msg, type = '') => {
            status.textContent = msg;
            status.className = `form-status${type ? ` is-${type}` : ''}`;
        };

        const fieldError = (input) => {
            const value = input.value.trim();
            if (input.required && !value) return 'This field is required.';
            if (input.type === 'email' && !emailRe.test(value)) return 'Please enter a valid email address.';
            if (input.minLength > 0 && value.length < input.minLength) return `Please write at least ${input.minLength} characters.`;
            return '';
        };

        const showError = (input) => {
            const msg = fieldError(input);
            const field = input.closest('.field');
            field.classList.toggle('has-error', !!msg);
            field.querySelector('.field-error').textContent = msg;
            input.setAttribute('aria-invalid', String(!!msg));
            return !msg;
        };

        const inputs = form.querySelectorAll('input[required], textarea[required]');
        inputs.forEach((input) => {
            input.addEventListener('blur', () => { if (input.value) showError(input); });
            input.addEventListener('input', () => {
                if (input.closest('.field').classList.contains('has-error')) showError(input);
            });
        });

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const results = [...inputs].map(showError);
            if (results.includes(false)) {
                form.querySelector('[aria-invalid="true"]')?.focus();
                setStatus('Please fix the highlighted fields.', 'error');
                return;
            }

            const data = new FormData(form);
            data.set('_subject', `Portfolio message: ${data.get('topic')} — ${data.get('name')}`);

            submitBtn.disabled = true;
            submitLabel.textContent = 'Sending…';
            setStatus('');

            try {
                const res = await fetch(form.action, {
                    method: 'POST',
                    body: data,
                    headers: { Accept: 'application/json' },
                });
                if (res.ok) {
                    form.reset();
                    setStatus("Thanks! Your message is on its way — I'll reply by email soon.", 'success');
                } else {
                    const body = await res.json().catch(() => ({}));
                    const msg = body.errors?.map((er) => er.message).join(' ') || 'Something went wrong. Please try again.';
                    setStatus(msg, 'error');
                }
            } catch (err) {
                setStatus('Network error — please check your connection or email me directly.', 'error');
            } finally {
                submitBtn.disabled = false;
                submitLabel.textContent = 'Send message';
            }
        });
    }

    /* ── Image lightbox ─────────────────────────────────────────── */
    const zoomables = document.querySelectorAll('.poster-item > img, .project-poster-main img, .browser-viewport img, .whats-new-shot img');
    if (zoomables.length) {
        const dialog = document.createElement('div');
        dialog.className = 'image-dialog';
        dialog.setAttribute('role', 'dialog');
        dialog.setAttribute('aria-modal', 'true');
        dialog.setAttribute('aria-label', 'Image preview');
        dialog.innerHTML = `
            <div class="image-dialog__panel">
                <button type="button" class="image-dialog__close" aria-label="Close preview">&times;</button>
                <img class="image-dialog__img" alt="">
                <p class="image-dialog__caption"></p>
            </div>`;
        document.body.appendChild(dialog);

        const dImg = dialog.querySelector('.image-dialog__img');
        const dCap = dialog.querySelector('.image-dialog__caption');
        const closeBtn = dialog.querySelector('.image-dialog__close');
        let lastFocus = null;

        const open = (img) => {
            const caption =
                img.closest('.poster-item')?.querySelector('.poster-caption')?.textContent?.trim() ||
                img.closest('figure')?.querySelector('figcaption')?.textContent?.trim() ||
                img.alt || '';
            lastFocus = document.activeElement;
            dImg.src = img.currentSrc || img.src;
            dImg.alt = img.alt || caption;
            dCap.textContent = caption;
            dialog.classList.add('is-open');
            document.body.classList.add('dialog-open');
            closeBtn.focus();
        };
        const close = () => {
            dialog.classList.remove('is-open');
            document.body.classList.remove('dialog-open');
            lastFocus?.focus?.();
        };

        zoomables.forEach((img) => {
            img.style.cursor = 'zoom-in';
            img.addEventListener('click', (e) => { e.preventDefault(); open(img); });
        });
        closeBtn.addEventListener('click', close);
        dialog.addEventListener('click', (e) => { if (e.target === dialog) close(); });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && dialog.classList.contains('is-open')) close();
        });
    }
});
