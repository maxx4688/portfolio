document.addEventListener('DOMContentLoaded', () => {
    const root = document.documentElement;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

    /* ── Titles: letters near the pointer grow bolder and wider, the rest make room ── */
    const weighTitle = (word) => {
        const SPREAD = 0.9;   // how many letters either side feel the pull
        const STRETCH = 1.1;  // extra share of the width for the letter under the pointer
        const FOLLOW = 95;    // ms, smoothing while following the pointer
        const RELEASE = 260;  // ms, smoothing while settling back
        const BOLD = 0.0348;  // em a letter gains in width at full bold (see .weight-letters)

        const size = parseFloat(getComputedStyle(word).fontSize);
        const node = word.firstChild;
        const text = node.data;

        // Measured in em before splitting, so kerning and later resizes are covered.
        const range = document.createRange();
        const widths = [...text].map((_, i) => {
            range.setStart(node, i);
            range.setEnd(node, i + 1);
            return range.getBoundingClientRect().width / size;
        });
        const total = widths.reduce((a, b) => a + b, 0);
        let edge = 0;
        const centers = widths.map((w) => { edge += w; return edge - w / 2; });

        const label = document.createElement('span');
        label.className = 'visually-hidden';
        label.textContent = text;
        const row = document.createElement('span');
        row.className = 'weight-letters';
        row.setAttribute('aria-hidden', 'true');
        const letters = [...text].map((ch, i) => {
            const el = row.appendChild(document.createElement('span'));
            el.textContent = ch;
            el.style.width = `${widths[i]}em`;
            return el;
        });
        word.replaceChildren(label, row);

        const rest = widths.map(() => 0);
        let current = rest.slice();
        let target = rest;
        let frame = 0;
        let last = 0;

        const render = () => {
            const shares = widths.map((w, i) => w * (1 + STRETCH * current[i]));
            const fit = total / shares.reduce((a, b) => a + b, 0);
            let x = 0;
            letters.forEach((el, i) => {
                const pull = current[i];
                const width = shares[i] * fit;
                const drawn = widths[i] + BOLD * pull;
                const shift = x + width / 2 - centers[i];
                el.style.transform = pull || fit !== 1 ? `translate(${shift.toFixed(4)}em, ${(-BOLD / 2 * pull).toFixed(4)}em) scaleX(${(width / drawn).toFixed(4)})` : '';
                el.style.setProperty('--weight', pull.toFixed(3));
                x += width;
            });
        };
        const step = (now) => {
            const k = 1 - Math.exp(-Math.min(50, now - last) / (target === rest ? RELEASE : FOLLOW));
            last = now;
            let moving = false;
            current = current.map((v, i) => {
                const gap = target[i] - v;
                if (Math.abs(gap) < 0.001) return target[i];
                moving = true;
                return v + gap * k;
            });
            render();
            frame = moving ? requestAnimationFrame(step) : 0;
        };
        const aim = (next) => {
            target = next;
            if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); }
        };

        const title = word.closest('h1');
        const unit = total / letters.length;
        const follow = (e) => {
            const x = (e.clientX - row.getBoundingClientRect().left) / parseFloat(getComputedStyle(word).fontSize);
            aim(centers.map((c) => Math.exp(-(((x - c) / unit) ** 2) / (2 * SPREAD ** 2))));
        };
        title.addEventListener('pointermove', follow);
        title.addEventListener('pointerdown', follow);
        title.addEventListener('pointerleave', () => aim(rest));
        title.addEventListener('pointercancel', () => aim(rest));
    };
    const weighTitles = () => {
        if (reducedMotion || !document.fonts) return;
        const words = document.querySelectorAll('.hero-title .display, .page-title .display');
        if (!words.length) return;
        document.fonts.load('1em "CCS Wakatobi"')
            .then((faces) => { if (faces.length) words.forEach(weighTitle); })
            .catch(() => {});
    };

    /* ── Intro: a small word counts up, decodes, then grows onto the hero word ── */
    const loader = document.querySelector('.loader');
    const heroWord = document.querySelector('.hero-title .display');
    const markReady = () => document.body.classList.add('is-ready');

    const playIntro = () => {
        const COUNT = 1800;    // counter reaches 100
        const DECODE = 750;    // characters settle into the word
        const HOLD = 350;      // the small word rests
        const GROW = 1300;     // it grows onto the hero word
        const FLICKER = 85;    // average time between character changes
        const MAX_WAIT = 4000; // stop waiting for a slow page after this

        const box = loader.querySelector('.loader-word');
        const letters = [...heroWord.textContent.trim().toUpperCase()];
        const n = letters.length;
        const slots = letters.map(() => box.appendChild(document.createElement('span')));
        const clamp01 = (v) => Math.min(1, Math.max(0, v));
        const easeOut = (t) => 1 - Math.pow(1 - t, 3);
        const easeInOut = (t) => (t < 0.5 ? 8 * t ** 4 : 1 - Math.pow(-2 * t + 2, 4) / 2);

        // Narrow letters only flicker through narrow characters, so slots never collide.
        const pools = letters.map((l) => (l === 'I' ? 'I1!' : 'ABCDEFGHKNOPRSTUVXYZ023456789'));
        const nextFlip = letters.map(() => 0);
        const setChar = (i, ch) => { if (slots[i].textContent !== ch) slots[i].textContent = ch; };
        const flicker = (i, now) => {
            if (now < nextFlip[i]) return;
            setChar(i, pools[i][Math.floor(Math.random() * pools[i].length)]);
            nextFlip[i] = now + FLICKER * (0.6 + Math.random() * 0.9);
        };
        const settleAt = letters.map((_, i) => 0.2 + 0.65 * (i / Math.max(1, n - 1)) + Math.random() * 0.15);

        // Copy the hero word's box and the exact position of each of its letters.
        let target;
        let startScale = 1;
        const measure = () => {
            target = heroWord.getBoundingClientRect();
            const style = getComputedStyle(heroWord);
            box.style.cssText = `left:${target.left}px;top:${target.top}px;width:${target.width}px;height:${target.height}px;font-size:${style.fontSize}`;
            const node = heroWord.firstChild;
            const offset = node.data.length - node.data.trimStart().length;
            const range = document.createRange();
            slots.forEach((slot, i) => {
                range.setStart(node, offset + i);
                range.setEnd(node, offset + i + 1);
                const r = range.getBoundingClientRect();
                slot.style.left = `${r.left - target.left}px`;
                slot.style.width = `${r.width}px`;
            });
            const ctx = document.createElement('canvas').getContext('2d');
            ctx.font = `${style.fontSize} ${style.fontFamily}`;
            const capHeight = ctx.measureText('H').actualBoundingBoxAscent || parseFloat(style.fontSize) * 0.86;
            startScale = Math.min(54, Math.max(26, window.innerWidth * 0.045)) / capHeight;
        };
        // 0 = small, centred in the viewport; 1 = exactly on the hero word
        const place = (p) => {
            const dx = (loader.clientWidth / 2 - (target.left + target.width / 2)) * (1 - p);
            const dy = (loader.clientHeight / 2 - (target.top + target.height / 2)) * (1 - p);
            box.style.transform = `translate(${dx}px, ${dy}px) scale(${startScale + (1 - startScale) * p})`;
        };

        let loaded = document.readyState === 'complete';
        window.addEventListener('load', () => { loaded = true; }, { once: true });
        window.addEventListener('resize', measure);

        const finish = () => {
            window.removeEventListener('resize', measure);
            root.classList.add('intro-landed');
            root.classList.remove('is-loading');
            markReady();
            loader.remove();
            weighTitles();
            try { sessionStorage.setItem('loaded', '1'); } catch (e) {}
        };

        let phase = 'count';
        let since = performance.now();
        const begin = since;
        const enter = (next, now) => { phase = next; since = now; };

        const tick = (now) => {
            const t = Math.max(0, now - since);
            let p = 0;
            if (phase === 'count') {
                let c = easeOut(clamp01(t / COUNT));
                if (!loaded && now - begin < MAX_WAIT) c = Math.min(c, 0.99);
                const value = Math.floor(c * 100);
                const digits = String(value).padStart(2, '0');
                slots.forEach((_, i) => {
                    const d = i - (n - digits.length);
                    if (d >= 0) setChar(i, digits[d]); else flicker(i, now);
                });
                if (value >= 100) enter('decode', now);
            } else if (phase === 'decode') {
                const u = clamp01(t / DECODE);
                slots.forEach((_, i) => { if (u >= settleAt[i] || u === 1) setChar(i, letters[i]); else flicker(i, now); });
                if (u === 1) enter('hold', now);
            } else if (phase === 'hold') {
                if (t >= HOLD) {
                    measure();
                    // Reloaded further down the page: there is no hero word to land on, so just fade.
                    if (target.bottom < 0 || target.top > window.innerHeight) {
                        loader.classList.add('is-fading');
                        setTimeout(finish, 600);
                        return;
                    }
                    loader.classList.add('is-growing');
                    enter('grow', now);
                }
            } else {
                const g = clamp01(t / GROW);
                p = easeInOut(g);
                if (g > 0.6) markReady();
                if (g === 1) { finish(); return; }
            }
            place(p);
            requestAnimationFrame(tick);
        };
        measure();
        place(0);
        requestAnimationFrame(tick);
    };

    if (loader && heroWord && root.classList.contains('is-loading')) {
        // Letter positions are only right once the display font is in.
        const font = document.fonts ? document.fonts.load('1em "CCS Wakatobi"') : Promise.resolve();
        Promise.race([font, new Promise((done) => setTimeout(done, 1500))]).catch(() => {}).then(playIntro);
    } else {
        loader?.remove();
        root.classList.remove('is-loading');
        requestAnimationFrame(markReady);
        weighTitles();
    }

    /* ── Cursor: a negative ring, larger over links, a labelled badge over images ── */
    if (finePointer) {
        const cursor = document.createElement('div');
        cursor.className = 'cursor';
        cursor.setAttribute('aria-hidden', 'true');
        cursor.innerHTML = '<div class="cursor-ring"></div><div class="cursor-plus"></div><div class="cursor-label"></div>';
        document.body.appendChild(cursor);
        const label = cursor.querySelector('.cursor-label');
        const TYPING = 'input:not([type="radio"], [type="checkbox"]), textarea'; // keeps the native text cursor
        const LINKS = 'a, button, label, select, summary, [role="button"], .hero-title, .page-title .display';

        const setState = (target) => {
            const badge = target.closest('[data-cursor], .work-media');
            if (badge) label.textContent = badge.dataset.cursor || 'View';
            cursor.classList.toggle('is-label', Boolean(badge));
            cursor.classList.toggle('is-link', !badge && Boolean(target.closest(LINKS)));
        };
        document.addEventListener('pointermove', (e) => {
            if (e.pointerType !== 'mouse') return;
            // Hide the native cursor only once ours has a position to show at.
            document.documentElement.classList.add('has-cursor');
            cursor.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
            cursor.classList.toggle('is-on', !e.target.closest?.(TYPING));
        }, { passive: true });
        document.addEventListener('pointerover', (e) => { if (e.target.closest) setState(e.target); });
        document.addEventListener('mouseout', (e) => { if (!e.relatedTarget) cursor.classList.remove('is-on'); });
        window.addEventListener('pointerdown', (e) => {
            if (e.pointerType === 'mouse') cursor.classList.add('is-down');
            else cursor.classList.remove('is-on');
        });
        ['pointerup', 'pointercancel', 'dragend', 'blur'].forEach((type) => {
            window.addEventListener(type, () => cursor.classList.remove('is-down'));
        });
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
            img.dataset.cursor = 'Zoom';
            img.addEventListener('click', (e) => { e.preventDefault(); open(img); });
        });
        closeBtn.addEventListener('click', close);
        dialog.addEventListener('click', (e) => { if (e.target === dialog) close(); });
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && dialog.classList.contains('is-open')) close();
        });
    }
});
