(function () {
    'use strict';

    const cfg = window.settings || {
        music: './music/hbdmusic1.mp3',
        countdown: 3,
        matrixText: 'HAPPYBIRTHDAY',
        matrixColor1: '#ff69b4',
        matrixColor2: '#ff1493',
        sequence: 'HAPPY|BIRTHDAY|TO|DESTIN|❤',
        sequenceColor: '#ff69b4',
        gift: './image/happy3.gif',
        enableBook: true,
        enableHeart: true,
        pages: []
    };

    const pages = Array.isArray(cfg.pages) ? cfg.pages : [];
    const totalPhysicalPages = Math.ceil(pages.length / 2);
    const photoUrls = Array.from(new Set(pages.filter(p => p && p.image).map(p => p.image)));

    // DOM Elements
    const loadingOverlay = document.getElementById('loadingOverlay');
    const autoplayGate = document.getElementById('autoplayGate');
    const startGiftBtn = document.getElementById('startGiftBtn');
    const matrixCanvas = document.getElementById('matrix-rain');
    const particleCanvas = document.querySelector('.canvas');
    const starsContainer = document.getElementById('starsContainer');
    const giftImage = document.getElementById('gift-image');
    const contentDisplay = document.getElementById('contentDisplay');
    const contentText = document.getElementById('contentText');
    const fireworkContainer = document.getElementById('fireworkContainer');
    const bookStage = document.getElementById('bookStage');
    const bookContainer = document.querySelector('.book-container');
    const book = document.getElementById('book');
    const bookHint = document.getElementById('bookHint');
    const prevPageBtn = document.getElementById('prevPageBtn');
    const nextPageBtn = document.getElementById('nextPageBtn');
    const musicControl = document.getElementById('musicControl');
    const replayControl = document.getElementById('replayControl');
    const birthdayAudio = document.getElementById('birthdayAudio');
    const photoLightbox = document.getElementById('photoLightbox');
    const lightboxImage = document.getElementById('lightboxImage');
    const lightboxClose = document.getElementById('lightboxClose');

    // Runtime State
    let matrixInterval = null;
    let sequenceTimeout = null;
    let giftTimeout = null;
    let bookFinishTimeout = null;
    let typewriterTimeout = null;
    let heartTimers = [];
    let currentPage = 0;
    let isFlipping = false;
    let isBookFinished = false;
    let isPlaying = false;
    let userManuallyPaused = false;
    let autoplayUnlocked = false;
    let starsCreated = false;
    let heartPhotosCreated = 0;
    const maxHeartPhotos = 30;
    const maxFloatingHearts = 25;
    const maxConfetti = 50;
    const confettiPool = [];
    const heartPool = [];
    const photoCache = new Map();

    function isMobileDevice() {
        return window.innerWidth <= 680 ||
            /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    }

    function hexToRgb(hex) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex || '');
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : { r: 255, g: 105, b: 180 };
    }

    // =========================================================================
    // Matrix Rain Effect
    // =========================================================================
    let matrixState = null;

    function initMatrixRain() {
        if (!matrixCanvas) return;
        const ctx = matrixCanvas.getContext('2d');
        if (!ctx) return;

        stopMatrixRain();

        const mobile = isMobileDevice();
        const fontSize = mobile ? 14 : 24;
        const intervalTime = mobile ? 46 : 50;
        const matrixChars = (cfg.matrixText || 'HAPPYBIRTHDAY').split('');

        function setupGrid() {
            matrixCanvas.width = Math.max(1, window.innerWidth);
            matrixCanvas.height = Math.max(1, window.innerHeight);

            const columns = Math.max(1, Math.floor(matrixCanvas.width / fontSize));
            const maxLength = Math.floor(matrixCanvas.height / fontSize) + 2;
            const drops = [];
            const columnColors = [];
            const delays = [];
            const started = [];

            for (let x = 0; x < columns; x++) {
                drops[x] = 0;
                columnColors[x] = x % 2 === 0 ? cfg.matrixColor1 : cfg.matrixColor2;
                delays[x] = Math.random() * 2000;
                started[x] = false;
            }

            matrixState = {
                drops,
                columnColors,
                delays,
                started,
                maxLength,
                startTime: Date.now()
            };
        }

        setupGrid();

        matrixInterval = setInterval(() => {
            if (!matrixState) return;
            const { drops, columnColors, delays, started, maxLength, startTime } = matrixState;
            ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
            ctx.fillRect(0, 0, matrixCanvas.width, matrixCanvas.height);
            ctx.font = `bold ${fontSize}px Menlo, Consolas, 'Liberation Mono', 'Courier New', monospace`;

            const now = Date.now();
            for (let i = 0; i < drops.length; i++) {
                if (!started[i] && now - startTime >= delays[i]) {
                    started[i] = true;
                }
                if (started[i] && drops[i] < maxLength) {
                    const text = matrixChars[Math.floor(Math.random() * matrixChars.length)];
                    const x = i * fontSize;
                    const y = drops[i] * fontSize;
                    const color = columnColors[i];

                    ctx.fillStyle = color;
                    ctx.shadowColor = color;
                    ctx.shadowBlur = 8;
                    ctx.fillText(text, x, y);
                    ctx.shadowBlur = 0;
                }
                if (started[i]) {
                    drops[i]++;
                }
                if (drops[i] >= maxLength) {
                    drops[i] = 0;
                    delays[i] = Math.random() * 1000;
                    started[i] = false;
                }
            }
        }, intervalTime);

        matrixCanvas._setupGrid = setupGrid;
    }

    function stopMatrixRain() {
        if (matrixInterval) {
            clearInterval(matrixInterval);
            matrixInterval = null;
        }
        if (matrixCanvas) {
            const ctx = matrixCanvas.getContext('2d');
            if (ctx) ctx.clearRect(0, 0, matrixCanvas.width, matrixCanvas.height);
        }
    }

    // =========================================================================
    // Dot Particle Shape Renderer (S.*)
    // =========================================================================
    const S = {
        loopId: null
    };

    S.Drawing = (function () {
        let canvas = null;
        let context = null;
        let renderFn = null;
        let running = false;

        function loop() {
            if (!running) return;
            S.Drawing.clearFrame();
            if (renderFn) renderFn();
            S.loopId = window.requestAnimationFrame(loop);
        }

        return {
            init: function (el) {
                canvas = typeof el === 'string' ? document.querySelector(el) : el;
                if (!canvas) return;
                context = canvas.getContext('2d');
                this.adjustCanvas();
            },
            startLoop: function (fn) {
                renderFn = fn;
                if (running) return;
                running = true;
                loop();
            },
            stopLoop: function () {
                running = false;
                if (S.loopId) {
                    window.cancelAnimationFrame(S.loopId);
                    S.loopId = null;
                }
            },
            adjustCanvas: function () {
                if (!canvas) return;
                canvas.width = Math.max(1, window.innerWidth);
                canvas.height = Math.max(1, window.innerHeight);
            },
            clearFrame: function () {
                if (!context || !canvas) return;
                context.clearRect(0, 0, canvas.width, canvas.height);
            },
            getArea: function () {
                if (!canvas || canvas.width <= 0 || canvas.height <= 0) {
                    return {
                        w: Math.max(1, window.innerWidth || 800),
                        h: Math.max(1, window.innerHeight || 600)
                    };
                }
                return { w: canvas.width, h: canvas.height };
            },
            drawCircle: function (p, c) {
                if (!context) return;
                context.fillStyle = c.render();
                context.beginPath();
                context.arc(p.x, p.y, p.z, 0, 2 * Math.PI, true);
                context.closePath();
                context.fill();
            }
        };
    }());

    S.Point = function (args) {
        this.x = args.x;
        this.y = args.y;
        this.z = args.z;
        this.a = args.a;
        this.h = args.h;
    };

    S.Color = function (r, g, b, a) {
        this.r = r;
        this.g = g;
        this.b = b;
        this.a = a;
    };

    S.Color.prototype.render = function () {
        return `rgba(${this.r},${this.g},${this.b},${this.a})`;
    };

    S.Dot = function (x, y) {
        this.p = new S.Point({
            x: x,
            y: y,
            z: this.getDotSize(),
            a: 1,
            h: 0
        });
        this.e = 0.07;
        this.s = true;
        const rgb = hexToRgb(cfg.sequenceColor);
        this.c = new S.Color(rgb.r, rgb.g, rgb.b, this.p.a);
        this.t = this.clone();
        this.q = [];
    };

    S.Dot.prototype = {
        getDotSize: function () {
            return isMobileDevice() ? 2 : 4;
        },
        clone: function () {
            return new S.Point({
                x: this.x,
                y: this.y,
                z: this.z,
                a: this.a,
                h: this.h
            });
        },
        _draw: function () {
            this.c.a = this.p.a;
            S.Drawing.drawCircle(this.p, this.c);
        },
        _moveTowards: function (n) {
            const details = this.distanceTo(n, true);
            const dx = details[0];
            const dy = details[1];
            const dist = details[2];
            const e = this.e * dist;

            if (this.p.h === -1) {
                this.p.x = n.x;
                this.p.y = n.y;
                return true;
            }

            if (dist > 1) {
                this.p.x -= (dx / dist) * e;
                this.p.y -= (dy / dist) * e;
            } else if (this.p.h > 0) {
                this.p.h--;
            } else {
                return true;
            }
            return false;
        },
        _update: function () {
            if (this._moveTowards(this.t)) {
                const p = this.q.shift();
                if (p) {
                    this.t.x = p.x || this.p.x;
                    this.t.y = p.y || this.p.y;
                    this.t.z = p.z || this.p.z;
                    this.t.a = p.a || this.p.a;
                    this.p.h = p.h || 0;
                } else if (this.s) {
                    const amplitude = isMobileDevice() ? 0.1 : 3.142;
                    this.p.x -= Math.sin(Math.random() * amplitude);
                    this.p.y -= Math.sin(Math.random() * amplitude);
                } else {
                    this.move(new S.Point({
                        x: this.p.x + (Math.random() * 50) - 25,
                        y: this.p.y + (Math.random() * 50) - 25
                    }));
                }
            }
            let diff = this.p.a - this.t.a;
            this.p.a = Math.max(0.1, this.p.a - diff * 0.05);
            diff = this.p.z - this.t.z;
            this.p.z = Math.max(1, this.p.z - diff * 0.05);
        },
        distanceTo: function (n, details) {
            const dx = this.p.x - n.x;
            const dy = this.p.y - n.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            return details ? [dx, dy, dist] : dist;
        },
        move: function (p, avoidStatic) {
            if (!avoidStatic || this.distanceTo(p) > 1) {
                this.q.push(p);
            }
        },
        render: function () {
            this._update();
            this._draw();
        }
    };

    S.ShapeBuilder = (function () {
        const shapeCanvas = document.createElement('canvas');
        const shapeContext = shapeCanvas.getContext('2d', { willReadFrequently: true });
        const fontFamily = 'Avenir, Helvetica Neue, Helvetica, Arial, sans-serif';

        function getGap() {
            return isMobileDevice() ? 4 : 8;
        }

        function fit() {
            const gap = getGap();
            const safeW = Math.max(gap, window.innerWidth || 320);
            const safeH = Math.max(gap, window.innerHeight || 320);
            shapeCanvas.width = Math.max(gap, Math.floor(safeW / gap) * gap);
            shapeCanvas.height = Math.max(gap, Math.floor(safeH / gap) * gap);
            if (shapeContext) {
                shapeContext.fillStyle = 'red';
                shapeContext.textBaseline = 'middle';
                shapeContext.textAlign = 'center';
            }
        }

        function processCanvas() {
            if (!shapeContext || shapeCanvas.width <= 0 || shapeCanvas.height <= 0) {
                return { dots: [], w: 0, h: 0 };
            }
            const gap = getGap();
            const pixels = shapeContext.getImageData(0, 0, shapeCanvas.width, shapeCanvas.height).data;
            const dots = [];
            let x = 0;
            let y = 0;
            let fx = shapeCanvas.width;
            let fy = shapeCanvas.height;
            let w = 0;
            let h = 0;

            for (let p = 0; p < pixels.length; p += 4 * gap) {
                if (pixels[p + 3] > 0) {
                    dots.push(new S.Point({ x, y }));
                    w = x > w ? x : w;
                    h = y > h ? y : h;
                    fx = x < fx ? x : fx;
                    fy = y < fy ? y : fy;
                }
                x += gap;
                if (x >= shapeCanvas.width) {
                    x = 0;
                    y += gap;
                    p += gap * 4 * shapeCanvas.width;
                }
            }
            return { dots, w: w + fx, h: h + fy };
        }

        function setFontSize(s) {
            if (shapeContext) {
                shapeContext.font = `bold ${s}px ${fontFamily}`;
            }
        }

        function isNumber(n) {
            return !isNaN(parseFloat(n)) && isFinite(n);
        }

        return {
            fit,
            letter: function (l) {
                fit();
                const text = String(l || '');
                if (!text || !shapeContext) {
                    return { dots: [], w: 0, h: 0 };
                }

                const smallScreen = window.innerWidth < 768;
                const baseFontSize = smallScreen ? 240 : 500;
                setFontSize(baseFontSize);

                const measuredWidth = Math.max(1, shapeContext.measureText(text).width);
                const fontSize = Math.max(
                    18,
                    Math.min(
                        baseFontSize,
                        (shapeCanvas.width / measuredWidth) * 0.8 * baseFontSize,
                        (shapeCanvas.height / baseFontSize) * (isNumber(text) ? 0.72 : 0.35) * baseFontSize
                    )
                );

                setFontSize(fontSize);
                shapeContext.clearRect(0, 0, shapeCanvas.width, shapeCanvas.height);
                shapeContext.fillText(text, shapeCanvas.width / 2, shapeCanvas.height / 2);
                return processCanvas();
            }
        };
    }());

    S.Shape = (function () {
        let dots = [];
        let width = 0;
        let height = 0;
        let cx = 0;
        let cy = 0;

        function compensate() {
            const a = S.Drawing.getArea();
            cx = a.w / 2 - width / 2;
            cy = a.h / 2 - height / 2;
        }

        function getDotCreationParams() {
            if (isMobileDevice()) {
                return { minSize: 1.5, maxSize: 4, minZ: 2, maxZ: 3 };
            }
            return { minSize: 3, maxSize: 12, minZ: 4, maxZ: 8 };
        }

        return {
            resetDots: function () {
                dots = [];
                width = 0;
                height = 0;
            },
            switchShape: function (n, fast) {
                const a = S.Drawing.getArea();
                width = n.w;
                height = n.h;
                compensate();

                const params = getDotCreationParams();
                if (n.dots.length > dots.length) {
                    const extra = n.dots.length - dots.length;
                    for (let d = 1; d <= extra; d++) {
                        dots.push(new S.Dot(a.w / 2, a.h / 2));
                    }
                }

                let d = 0;
                while (n.dots.length > 0) {
                    const i = Math.floor(Math.random() * n.dots.length);
                    dots[d].e = isMobileDevice() ? 0.3 : 0.11;

                    if (dots[d].s) {
                        dots[d].move(new S.Point({
                            z: Math.random() * (params.maxSize - params.minSize) + params.minSize,
                            a: Math.random(),
                            h: 18
                        }));
                    } else {
                        dots[d].move(new S.Point({
                            z: Math.random() * params.minZ + params.minZ,
                            h: fast ? 18 : 30
                        }));
                    }

                    dots[d].s = true;
                    dots[d].move(new S.Point({
                        x: n.dots[i].x + cx,
                        y: n.dots[i].y + cy,
                        a: 1,
                        z: params.minZ,
                        h: 0
                    }));

                    n.dots.splice(i, 1);
                    d++;
                }

                for (let i = d; i < dots.length; i++) {
                    if (dots[i].s) {
                        dots[i].move(new S.Point({
                            z: Math.random() * (params.maxSize - params.minSize) + params.minSize,
                            a: Math.random(),
                            h: 20
                        }));
                        dots[i].s = false;
                        dots[i].e = 0.04;
                        dots[i].move(new S.Point({
                            x: Math.random() * a.w,
                            y: Math.random() * a.h,
                            a: 0.3,
                            z: Math.random() * params.minZ,
                            h: 0
                        }));
                    }
                }
            },
            render: function () {
                for (let d = 0; d < dots.length; d++) {
                    dots[d].render();
                }
            }
        };
    }());

    // =========================================================================
    // Intro Sequence Sequencer
    // =========================================================================
    function getDynamicDelay(token) {
        const base = isMobileDevice() ? 1500 : 1750;
        if (!token || token.startsWith('#')) return base;
        const extra = Math.max(0, (token.length - 5) * 90);
        return base + extra;
    }

    function runSequence(rawSequence) {
        clearTimeout(sequenceTimeout);
        const queue = rawSequence
            .split('|')
            .map(s => s.trim())
            .filter(Boolean);

        function stepNext() {
            if (queue.length === 0) return;
            const current = queue.shift();

            if (current.startsWith('#countdown')) {
                const count = Math.max(1, parseInt(current.split(' ')[1], 10) || 3);
                let remaining = count;

                function tickCountdown() {
                    if (remaining <= 0) {
                        stepNext();
                        return;
                    }
                    S.Shape.switchShape(S.ShapeBuilder.letter(remaining), true);
                    remaining--;
                    sequenceTimeout = setTimeout(tickCountdown, isMobileDevice() ? 1100 : 1250);
                }

                tickCountdown();
                return;
            }

            if (current === '#gift') {
                triggerGiftTransition();
                return;
            }

            S.Shape.switchShape(S.ShapeBuilder.letter(current));
            sequenceTimeout = setTimeout(stepNext, getDynamicDelay(current));
        }

        stepNext();
    }

    function triggerGiftTransition() {
        showStars();
        showFloatingHearts();

        if (particleCanvas) particleCanvas.style.display = 'none';
        if (matrixCanvas) matrixCanvas.style.display = 'none';
        S.Drawing.stopLoop();
        stopMatrixRain();

        const hasGiftImg = Boolean(cfg.gift && giftImage);

        if (cfg.enableBook) {
            if (hasGiftImg) {
                giftImage.src = cfg.gift;
                giftImage.style.display = 'block';
                giftImage.style.animation = 'giftCelebration 2s ease-in-out';
                giftTimeout = setTimeout(() => {
                    giftImage.style.display = 'none';
                    showBook();
                }, 2600);
            } else {
                showBook();
            }
        } else if (cfg.enableHeart) {
            if (hasGiftImg) {
                giftImage.src = cfg.gift;
                giftImage.style.display = 'block';
                giftImage.style.animation = 'giftCelebration 2s ease-in-out';
                giftTimeout = setTimeout(() => {
                    giftImage.style.display = 'none';
                    startHeartEffect();
                }, 2000);
            } else {
                startHeartEffect();
            }
        }
    }

    // =========================================================================
    // Stars & Floating Hearts
    // =========================================================================
    function showStars() {
        if (!starsContainer) return;
        if (!starsCreated) {
            const fragment = document.createDocumentFragment();
            const starSizes = ['small', 'medium', 'large'];
            for (let i = 0; i < 100; i++) {
                const star = document.createElement('div');
                star.className = `star ${starSizes[Math.floor(Math.random() * starSizes.length)]}`;
                star.style.cssText = `
                    left: ${Math.random() * 100}%;
                    top: ${Math.random() * 100}%;
                    animation-duration: ${(Math.random() * 3 + 1).toFixed(2)}s;
                    animation-delay: ${(Math.random() * 2).toFixed(2)}s;
                `;
                fragment.appendChild(star);
            }
            starsContainer.appendChild(fragment);
            starsCreated = true;
        }
        starsContainer.style.display = 'block';
    }

    function showFloatingHearts() {
        const heartSymbols = ['❤️', '💕', '💖', '💗', '💓', '💞'];
        let heartCount = 0;

        function spawnHeart() {
            if (heartCount >= maxFloatingHearts) return;
            const heart = heartPool.length > 0 ? heartPool.pop() : document.createElement('div');
            heart.className = 'heart';
            heart.setAttribute('aria-hidden', 'true');
            heart.textContent = heartSymbols[Math.floor(Math.random() * heartSymbols.length)];
            heart.style.left = `${Math.random() * 100}%`;
            heart.style.top = '100%';
            heart.style.fontSize = `${Math.random() * 18 + 15}px`;

            document.body.appendChild(heart);
            heartCount++;

            setTimeout(() => {
                heart.remove();
                heartPool.push(heart);
            }, 4200);

            if (heartCount < maxFloatingHearts) {
                const t = setTimeout(spawnHeart, 1500);
                heartTimers.push(t);
            }
        }

        spawnHeart();
    }

    // =========================================================================
    // 3D Flipbook Construction & Interaction
    // =========================================================================
    function createPlaceholderImage(text) {
        return `data:image/svg+xml;base64,${btoa(`
            <svg xmlns="http://www.w3.org/2000/svg" width="300" height="400" viewBox="0 0 300 400">
                <rect width="300" height="400" fill="#f0f0f0"/>
                <text x="150" y="200" text-anchor="middle" font-family="Arial" font-size="16" fill="#999">
                    ${text}
                </text>
            </svg>
        `)}`;
    }

    function calculatePageZIndexes() {
        if (!book) return;
        const pageEls = book.querySelectorAll('.page');
        const total = pageEls.length;
        pageEls.forEach((page, physicalIndex) => {
            page.style.setProperty('--page-z-index', String(total - physicalIndex));
            page.style.setProperty('--page-flipped-z-index', String(physicalIndex + 1));
        });
    }

    function buildBookPages() {
        if (!book) return;
        book.innerHTML = '';

        for (let physicalIndex = 0; physicalIndex < totalPhysicalPages; physicalIndex++) {
            const page = document.createElement('div');
            page.className = 'page';
            page.dataset.page = String(physicalIndex);

            const frontIdx = physicalIndex * 2;
            const backIdx = frontIdx + 1;

            const front = document.createElement('div');
            front.className = 'page-front';
            const frontData = pages[frontIdx];
            if (frontData && frontData.image) {
                const img = document.createElement('img');
                img.src = frontData.image;
                img.alt = frontData.alt || `Birthday memory page ${frontIdx + 1}`;
                img.onerror = function () {
                    this.src = createPlaceholderImage(`Page ${frontIdx + 1}`);
                };
                front.appendChild(img);
            } else {
                front.classList.add('empty-page');
                front.textContent = 'Empty Page';
            }

            const back = document.createElement('div');
            back.className = 'page-back';
            const backData = pages[backIdx];
            if (backData && backData.image) {
                const img = document.createElement('img');
                img.src = backData.image;
                img.alt = backData.alt || `Birthday memory page ${backIdx + 1}`;
                img.onerror = function () {
                    this.src = createPlaceholderImage(`Page ${backIdx + 1}`);
                };
                back.appendChild(img);
            } else {
                const img = document.createElement('img');
                img.src = './image/theend.jpg';
                img.alt = 'Closing cover illustration';
                back.appendChild(img);
            }

            page.appendChild(front);
            page.appendChild(back);
            book.appendChild(page);

            page.addEventListener('click', (e) => {
                if (isFlipping || suppressNextClick) {
                    suppressNextClick = false;
                    return;
                }
                e.stopPropagation();
                if (page.classList.contains('flipped')) {
                    prevPage();
                } else {
                    nextPage();
                }
            });
        }

        calculatePageZIndexes();
        updateBookControlsUI();
    }

    function updateBookControlsUI() {
        if (!book) return;
        if (currentPage === 0) {
            book.classList.add('is-closed');
        } else {
            book.classList.remove('is-closed');
        }

        if (prevPageBtn) {
            prevPageBtn.disabled = currentPage === 0;
        }
        if (nextPageBtn) {
            const lastPageEl = book.querySelector(`.page[data-page="${totalPhysicalPages - 1}"]`);
            const lastFlipped = Boolean(lastPageEl && lastPageEl.classList.contains('flipped'));
            nextPageBtn.disabled = isBookFinished || lastFlipped;
        }
        if (bookHint) {
            if (currentPage === 0) {
                bookHint.textContent = 'Tap cover to open';
            } else if (currentPage < totalPhysicalPages - 1) {
                bookHint.textContent = `Spread ${currentPage} / ${totalPhysicalPages - 1} • Tap page to turn`;
            } else {
                const lastPageEl = book.querySelector(`.page[data-page="${totalPhysicalPages - 1}"]`);
                if (lastPageEl && lastPageEl.classList.contains('flipped')) {
                    bookHint.textContent = 'Opening surprise...';
                } else {
                    bookHint.textContent = `Spread ${currentPage} / ${totalPhysicalPages - 1} • Tap right to finish`;
                }
            }
        }
    }

    function showBook() {
        showStars();
        if (!bookStage || !bookContainer || !book) return;

        bookStage.classList.add('show');
        bookContainer.style.display = 'block';
        book.style.display = 'block';
        book.classList.add('show');
        updateBookControlsUI();

        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                bookContainer.classList.add('show');
            });
        });

        setTimeout(() => {
            if (!isPlaying) {
                attemptPlayMusic();
            }
        }, 600);
    }

    function typewriterEffect(element, text, speed) {
        return new Promise((resolve) => {
            element.textContent = '';
            let i = 0;

            function type() {
                if (i < text.length) {
                    element.textContent += text.charAt(i);
                    i++;
                    typewriterTimeout = setTimeout(type, speed);
                } else {
                    resolve();
                }
            }
            type();
        });
    }

    async function showPageContent() {
        if (typewriterTimeout) {
            clearTimeout(typewriterTimeout);
            typewriterTimeout = null;
        }

        let logicalPageIndex = 0;
        if (currentPage > 0) {
            const currentPhysicalPage = book.querySelector(`.page[data-page="${currentPage}"]`);
            logicalPageIndex = (currentPhysicalPage && currentPhysicalPage.classList.contains('flipped'))
                ? currentPage * 2 + 1
                : currentPage * 2;
        }

        const contentToShow = pages[logicalPageIndex] && pages[logicalPageIndex].content;
        if (contentToShow && contentDisplay && contentText) {
            contentDisplay.classList.add('show');
            await typewriterEffect(contentText, contentToShow, 30);
        } else if (contentDisplay) {
            contentDisplay.classList.remove('show');
            if (contentText) contentText.textContent = '';
        }
    }

    function checkBookFinished() {
        const lastPageIndex = totalPhysicalPages - 1;
        const lastPage = book.querySelector(`.page[data-page="${lastPageIndex}"]`);
        if (currentPage === lastPageIndex && lastPage && lastPage.classList.contains('flipped') && !isBookFinished) {
            isBookFinished = true;
            if (contentDisplay) contentDisplay.classList.remove('show');
            updateBookControlsUI();

            clearTimeout(bookFinishTimeout);
            bookFinishTimeout = setTimeout(() => {
                if (cfg.enableHeart) {
                    startHeartEffect();
                } else if (replayControl) {
                    replayControl.style.display = 'inline-flex';
                }
            }, 950);
        }
    }

    function nextPage() {
        if (isFlipping || isBookFinished || totalPhysicalPages === 0) return;

        if (currentPage < totalPhysicalPages - 1) {
            const pageToFlip = book.querySelector(`.page[data-page="${currentPage}"]`);
            if (!pageToFlip) return;
            isFlipping = true;
            pageToFlip.classList.add('flipping');
            book.classList.remove('is-closed');

            setTimeout(() => {
                pageToFlip.classList.remove('flipping');
                pageToFlip.classList.add('flipped');
                currentPage++;
                isFlipping = false;
                updateBookControlsUI();
                showPageContent();
                checkBookFinished();
            }, 380);
        } else if (currentPage === totalPhysicalPages - 1) {
            const lastPage = book.querySelector(`.page[data-page="${currentPage}"]`);
            if (lastPage && !lastPage.classList.contains('flipped')) {
                isFlipping = true;
                lastPage.classList.add('flipping');
                setTimeout(() => {
                    lastPage.classList.remove('flipping');
                    lastPage.classList.add('flipped');
                    isFlipping = false;
                    updateBookControlsUI();
                    showPageContent();
                    checkBookFinished();
                }, 380);
            }
        }
    }

    function prevPage() {
        if (isFlipping) return;
        clearTimeout(bookFinishTimeout);

        const lastPageIndex = totalPhysicalPages - 1;
        const lastPage = book.querySelector(`.page[data-page="${lastPageIndex}"]`);

        if (currentPage === lastPageIndex && lastPage && lastPage.classList.contains('flipped')) {
            isFlipping = true;
            isBookFinished = false;
            lastPage.classList.add('flipping');
            setTimeout(() => {
                lastPage.classList.remove('flipping', 'flipped');
                isFlipping = false;
                updateBookControlsUI();
                showPageContent();
            }, 380);
            return;
        }

        if (currentPage > 0) {
            isFlipping = true;
            isBookFinished = false;
            currentPage--;
            const pageToFlip = book.querySelector(`.page[data-page="${currentPage}"]`);
            if (!pageToFlip) {
                isFlipping = false;
                return;
            }
            pageToFlip.classList.add('flipping');
            setTimeout(() => {
                pageToFlip.classList.remove('flipping', 'flipped');
                isFlipping = false;
                updateBookControlsUI();
                showPageContent();
            }, 380);
        }
    }

    if (prevPageBtn) prevPageBtn.addEventListener('click', prevPage);
    if (nextPageBtn) nextPageBtn.addEventListener('click', nextPage);

    // Swipe & Drag Gestures
    let startX = 0;
    let startY = 0;
    let startTime = 0;
    let isDragging = false;
    let suppressNextClick = false;

    function handleDragStart(x, y) {
        if (isFlipping) return;
        startX = x;
        startY = y;
        startTime = Date.now();
        isDragging = true;
    }

    function handleDragMove(deltaX, deltaY) {
        if (!isDragging || isFlipping) return;
        if (Math.abs(deltaX) <= Math.abs(deltaY)) return;

        const swipeThreshold = 45;
        const rotation = Math.max(-45, Math.min(45, deltaX / 3));
        const currentPageEl = book.querySelector(`.page[data-page="${currentPage}"]`);

        if (currentPageEl && !currentPageEl.classList.contains('flipped') && deltaX < -swipeThreshold) {
            currentPageEl.style.transform = `rotateY(${rotation}deg)`;
        } else if (currentPage > 0) {
            const prevPageEl = book.querySelector(`.page[data-page="${currentPage - 1}"]`);
            if (prevPageEl && prevPageEl.classList.contains('flipped') && deltaX > swipeThreshold) {
                prevPageEl.style.transform = `rotateY(${-180 + Math.abs(rotation)}deg)`;
            }
        }
    }

    function handleDragEnd(deltaX, deltaY) {
        if (!isDragging || isFlipping) return;
        isDragging = false;
        const deltaTime = Math.max(1, Date.now() - startTime);

        book.querySelectorAll('.page').forEach(p => {
            p.style.transform = '';
        });

        const velocity = Math.abs(deltaX) / deltaTime;
        if (Math.abs(deltaX) > Math.abs(deltaY) && (Math.abs(deltaX) > 45 || (velocity > 0.5 && Math.abs(deltaX) > 25))) {
            suppressNextClick = true;
            if (deltaX < 0) {
                nextPage();
            } else {
                prevPage();
            }
        }
    }

    if (book) {
        book.addEventListener('touchstart', (e) => handleDragStart(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
        book.addEventListener('touchmove', (e) => {
            if (!isDragging) return;
            const dx = e.touches[0].clientX - startX;
            const dy = e.touches[0].clientY - startY;
            if (Math.abs(dx) > Math.abs(dy)) e.preventDefault();
            handleDragMove(dx, dy);
        }, { passive: false });
        book.addEventListener('touchend', (e) => {
            const dx = e.changedTouches[0].clientX - startX;
            const dy = e.changedTouches[0].clientY - startY;
            handleDragEnd(dx, dy);
        }, { passive: true });

        book.addEventListener('mousedown', (e) => handleDragStart(e.clientX, e.clientY));
        book.addEventListener('mousemove', (e) => handleDragMove(e.clientX - startX, e.clientY - startY));
        book.addEventListener('mouseup', (e) => handleDragEnd(e.clientX - startX, e.clientY - startY));
        book.addEventListener('mouseleave', () => {
            if (isDragging) handleDragEnd(0, 0);
        });
        book.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    // =========================================================================
    // Celebration: Confetti, Fireworks & Responsive Heart Mosaic
    // =========================================================================
    function showConfetti() {
        const colors = ['#ff6f91', '#ff9671', '#ffc75f', '#f9f871', '#ff3c78'];
        let count = 0;

        function spawnConfetti() {
            if (count >= maxConfetti) return;
            const confetti = confettiPool.length > 0 ? confettiPool.pop() : document.createElement('div');
            confetti.className = 'confetti';
            confetti.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
            confetti.style.setProperty('--x', `${Math.random() * 400 - 200}px`);
            confetti.style.setProperty('--y', `${Math.random() * -400}px`);
            confetti.style.left = `${window.innerWidth / 2}px`;
            confetti.style.top = `${window.innerHeight / 2}px`;
            document.body.appendChild(confetti);
            count++;

            setTimeout(() => {
                confetti.remove();
                confettiPool.push(confetti);
            }, 1000);

            if (count < maxConfetti) {
                const t = setTimeout(spawnConfetti, 20);
                heartTimers.push(t);
            }
        }
        spawnConfetti();
    }

    function showFirework() {
        if (!fireworkContainer) return;
        fireworkContainer.innerHTML = '';
        fireworkContainer.style.display = 'block';
        fireworkContainer.style.opacity = '1';

        const fragment = document.createDocumentFragment();
        for (let i = 0; i < 20; i++) {
            const fw = document.createElement('div');
            fw.className = 'firework';
            fw.style.transform = `rotate(${i * 18}deg) translateY(-40px)`;
            fragment.appendChild(fw);
        }
        fireworkContainer.appendChild(fragment);

        const t = setTimeout(() => {
            fireworkContainer.style.opacity = '0';
        }, 1000);
        heartTimers.push(t);
    }

    function getHeartLayoutMetrics() {
        const small = window.innerWidth <= 680 || window.innerHeight <= 520;
        const tileSize = small ? 56 : 112;
        const availW = Math.max(160, window.innerWidth - 32);
        const availH = Math.max(180, window.innerHeight - 104);
        const maxScaleX = (availW - tileSize) / 32;
        const maxScaleY = (availH - tileSize) / 29;
        const scale = Math.max(4, Math.min(16, maxScaleX, maxScaleY));

        return {
            centerX: window.innerWidth * 0.5,
            centerY: window.innerHeight * 0.5 + 14 - 2.5 * scale,
            scale
        };
    }

    function getHeartCoords(idx, total, metrics) {
        const t = (idx / total) * 2 * Math.PI;
        const sinT = Math.sin(t);
        const cosT = Math.cos(t);
        const offsetX = metrics.scale * 16 * Math.pow(sinT, 3);
        const offsetY = -metrics.scale * (13 * cosT - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        return {
            x: metrics.centerX + offsetX,
            y: metrics.centerY + offsetY
        };
    }

    function repositionHeartPhotos() {
        const photos = document.querySelectorAll('.photo');
        if (photos.length === 0) return;
        const metrics = getHeartLayoutMetrics();
        photos.forEach((photo, idx) => {
            const pos = getHeartCoords(idx, maxHeartPhotos, metrics);
            photo.style.left = `${pos.x}px`;
            photo.style.top = `${pos.y}px`;
        });
    }

    function preloadPhoto(url) {
        if (photoCache.has(url)) return photoCache.get(url);
        const img = new Image();
        img.src = url;
        photoCache.set(url, img);
        return img;
    }

    function openLightbox(src, alt) {
        if (!photoLightbox || !lightboxImage) return;
        lightboxImage.src = src;
        lightboxImage.alt = alt || 'Expanded photo preview';
        photoLightbox.hidden = false;
        if (lightboxClose) lightboxClose.focus();
    }

    function closeLightbox() {
        if (!photoLightbox) return;
        photoLightbox.hidden = true;
    }

    if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
    if (photoLightbox) {
        photoLightbox.addEventListener('click', (e) => {
            if (e.target === photoLightbox) closeLightbox();
        });
    }

    function createHeartPhotoCentered(idx, total) {
        if (heartPhotosCreated >= maxHeartPhotos || photoUrls.length === 0) return;

        const photoUrl = photoUrls[idx % photoUrls.length];
        preloadPhoto(photoUrl);

        const matchingPage = pages.find(p => p.image === photoUrl);
        const photo = document.createElement('img');
        photo.src = photoUrl;
        photo.alt = (matchingPage && matchingPage.alt) ? matchingPage.alt : `Destin memory tile ${idx + 1}`;
        photo.className = 'photo';
        photo.tabIndex = 0;
        photo.setAttribute('role', 'button');
        photo.setAttribute('aria-label', `View photo: ${photo.alt}`);

        const metrics = getHeartLayoutMetrics();
        const target = getHeartCoords(idx, total, metrics);

        photo.style.left = `${metrics.centerX}px`;
        photo.style.top = `${metrics.centerY}px`;
        photo.style.opacity = '0';
        photo.style.transform = 'translate(-50%, -50%) scale(0)';

        photo.addEventListener('click', () => openLightbox(photo.src, photo.alt));
        photo.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openLightbox(photo.src, photo.alt);
            }
        });

        document.body.appendChild(photo);
        heartPhotosCreated++;

        requestAnimationFrame(() => {
            photo.style.opacity = '1';
            photo.style.transform = 'translate(-50%, -50%) scale(1)';
            photo.style.left = `${target.x}px`;
            photo.style.top = `${target.y}px`;
        });

        heartTimers.push(setTimeout(() => {
            photo.classList.add('is-settled');
        }, 1500));
    }

    function spawnHeartPhotosCentered() {
        heartPhotosCreated = 0;
        photoUrls.forEach(preloadPhoto);

        let currentIndex = 0;
        function spawnNext() {
            if (currentIndex < maxHeartPhotos) {
                createHeartPhotoCentered(currentIndex, maxHeartPhotos);
                currentIndex++;
                const t = setTimeout(() => requestAnimationFrame(spawnNext), 75);
                heartTimers.push(t);
            }
        }
        spawnNext();
    }

    function startHeartEffect() {
        if (book) {
            book.style.display = 'none';
            book.classList.remove('show');
        }
        if (bookContainer) {
            bookContainer.style.display = 'none';
            bookContainer.classList.remove('show');
        }
        if (bookStage) {
            bookStage.classList.remove('show');
        }
        if (contentDisplay) {
            contentDisplay.classList.remove('show');
        }
        if (replayControl) {
            replayControl.style.display = 'inline-flex';
        }

        heartTimers.push(setTimeout(showConfetti, 100));
        heartTimers.push(setTimeout(showFirework, 200));
        heartTimers.push(setTimeout(spawnHeartPhotosCentered, 300));
    }

    // =========================================================================
    // Audio Control (Auto-Play + First-Interaction Unlock Fallback)
    // =========================================================================
    function updateMusicButtonUI(playing) {
        if (!musicControl) return;
        isPlaying = playing;
        musicControl.textContent = playing ? '⏸' : '▶';
        musicControl.classList.toggle('playing', playing);
        musicControl.title = playing ? 'Pause Music' : 'Play Music';
        musicControl.setAttribute('aria-label', playing ? 'Pause background music' : 'Play background music');
        musicControl.setAttribute('aria-pressed', String(playing));
    }

    function detachAutoplayUnlock() {
        autoplayUnlocked = true;
        document.removeEventListener('pointerdown', handleFirstInteraction, true);
        document.removeEventListener('touchstart', handleFirstInteraction, true);
        document.removeEventListener('keydown', handleFirstInteraction, true);
        document.removeEventListener('click', handleFirstInteraction, true);
    }

    function attemptPlayMusic() {
        if (!birthdayAudio || userManuallyPaused) return;
        birthdayAudio.volume = 0.6;
        const playPromise = birthdayAudio.play();
        if (playPromise && typeof playPromise.then === 'function') {
            playPromise
                .then(() => {
                    updateMusicButtonUI(true);
                    detachAutoplayUnlock();
                })
                .catch(() => {
                    updateMusicButtonUI(false);
                });
        }
    }

    function handleFirstInteraction(e) {
        if (autoplayGate && !autoplayGate.hidden) {
            return;
        }
        if (userManuallyPaused || isPlaying) {
            detachAutoplayUnlock();
            return;
        }
        if (musicControl && (e.target === musicControl || musicControl.contains(e.target))) {
            return;
        }
        attemptPlayMusic();
    }

    function attachAutoplayUnlock() {
        if (autoplayUnlocked) return;
        document.addEventListener('pointerdown', handleFirstInteraction, { capture: true, passive: true });
        document.addEventListener('touchstart', handleFirstInteraction, { capture: true, passive: true });
        document.addEventListener('keydown', handleFirstInteraction, { capture: true });
        document.addEventListener('click', handleFirstInteraction, { capture: true });
    }

    function toggleMusic() {
        if (!birthdayAudio) return;
        if (isPlaying) {
            userManuallyPaused = true;
            birthdayAudio.pause();
            updateMusicButtonUI(false);
        } else {
            userManuallyPaused = false;
            attemptPlayMusic();
        }
    }

    if (musicControl) musicControl.addEventListener('click', toggleMusic);
    if (birthdayAudio) {
        birthdayAudio.src = cfg.music;
        birthdayAudio.volume = 0.6;
        birthdayAudio.addEventListener('playing', () => {
            updateMusicButtonUI(true);
            detachAutoplayUnlock();
        });
        birthdayAudio.addEventListener('pause', () => {
            if (!document.hidden) {
                updateMusicButtonUI(false);
            }
        });
        birthdayAudio.addEventListener('error', () => {
            if (musicControl) musicControl.style.display = 'none';
        });
    }

    document.addEventListener('visibilitychange', () => {
        if (!birthdayAudio) return;
        if (document.hidden && isPlaying) {
            birthdayAudio.pause();
            updateMusicButtonUI(false);
        } else if (!document.hidden && !userManuallyPaused && !isPlaying) {
            attemptPlayMusic();
        }
    });

    attachAutoplayUnlock();

    // =========================================================================
    // Global Keyboard Navigation & Replay
    // =========================================================================
    document.addEventListener('keydown', (e) => {
        if (autoplayGate && !autoplayGate.hidden) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openFromGate();
            }
            return;
        }

        if (photoLightbox && !photoLightbox.hidden) {
            if (e.key === 'Escape') {
                e.preventDefault();
                closeLightbox();
            }
            return;
        }

        if (bookStage && bookStage.classList.contains('show')) {
            if (e.key === 'ArrowRight' || e.key === ' ') {
                e.preventDefault();
                nextPage();
            } else if (e.key === 'ArrowLeft') {
                e.preventDefault();
                prevPage();
            }
        }
    });

    function resetAndStartExperience() {
        clearTimeout(sequenceTimeout);
        clearTimeout(giftTimeout);
        clearTimeout(bookFinishTimeout);
        clearTimeout(typewriterTimeout);
        heartTimers.forEach(clearTimeout);
        heartTimers = [];
        closeLightbox();

        document.querySelectorAll('.photo').forEach(p => p.remove());
        if (fireworkContainer) {
            fireworkContainer.innerHTML = '';
            fireworkContainer.style.display = 'none';
            fireworkContainer.style.opacity = '0';
        }
        if (giftImage) {
            giftImage.style.display = 'none';
            giftImage.style.animation = '';
        }
        if (starsContainer) {
            starsContainer.style.display = 'none';
        }
        if (contentDisplay) {
            contentDisplay.classList.remove('show');
        }
        if (contentText) {
            contentText.textContent = '';
        }
        if (bookStage) {
            bookStage.classList.remove('show');
        }
        if (bookContainer) {
            bookContainer.style.display = 'none';
            bookContainer.classList.remove('show');
        }
        if (book) {
            book.style.display = 'none';
            book.classList.remove('show');
        }
        if (replayControl) {
            replayControl.style.display = 'none';
        }

        currentPage = 0;
        isFlipping = false;
        isBookFinished = false;
        heartPhotosCreated = 0;
        buildBookPages();

        if (matrixCanvas) matrixCanvas.style.display = 'block';
        if (particleCanvas) particleCanvas.style.display = 'block';

        S.Shape.resetDots();
        S.Drawing.init('.canvas');
        S.Drawing.startLoop(() => S.Shape.render());
        initMatrixRain();

        const seq = `#countdown ${cfg.countdown}|${cfg.sequence}|#gift`;
        runSequence(seq);

        if (!userManuallyPaused && !isPlaying) {
            attemptPlayMusic();
        }
    }

    if (replayControl) {
        replayControl.addEventListener('click', resetAndStartExperience);
    }

    // =========================================================================
    // Resize Handling (Single Debounced Listener)
    // =========================================================================
    let resizeTimer = null;
    window.addEventListener('resize', () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            if (matrixCanvas && matrixCanvas._setupGrid && matrixCanvas.style.display !== 'none') {
                matrixCanvas._setupGrid();
            }
            S.Drawing.adjustCanvas();
            S.ShapeBuilder.fit();
            repositionHeartPhotos();
        }, 120);
    });

    // =========================================================================
    // Boot & Guaranteed Loading Overlay Dismissal
    // =========================================================================
    function dismissLoadingOverlay() {
        if (!loadingOverlay) return;
        loadingOverlay.classList.add('is-fading');
        setTimeout(() => {
            if (loadingOverlay.parentNode) {
                loadingOverlay.remove();
            }
        }, 380);
    }

    function preloadCoreAssets() {
        const urls = [...photoUrls];
        if (cfg.gift) urls.push(cfg.gift);

        const loaders = urls.map(url => new Promise((resolve) => {
            const img = new Image();
            img.onload = resolve;
            img.onerror = resolve;
            img.src = url;
        }));

        const maxWait = new Promise(resolve => setTimeout(resolve, 1400));
        const minWait = new Promise(resolve => setTimeout(resolve, 700));
        return Promise.all([minWait, Promise.race([Promise.all(loaders), maxWait])]);
    }

    let gateOpened = false;

    function openFromGate() {
        if (gateOpened || !autoplayGate || autoplayGate.hidden) return;
        gateOpened = true;
        userManuallyPaused = false;

        if (birthdayAudio) {
            birthdayAudio.volume = 0.6;
            const playPromise = birthdayAudio.play();
            if (playPromise && typeof playPromise.then === 'function') {
                playPromise
                    .then(() => {
                        updateMusicButtonUI(true);
                        detachAutoplayUnlock();
                    })
                    .catch(() => updateMusicButtonUI(false));
            }
        }

        autoplayGate.classList.add('is-fading');
        setTimeout(() => {
            autoplayGate.hidden = true;
            autoplayGate.classList.remove('is-fading');
        }, 320);

        resetAndStartExperience();
    }

    if (autoplayGate) {
        autoplayGate.addEventListener('click', openFromGate);
    }

    async function tryInitialAutoplay() {
        if (!birthdayAudio || userManuallyPaused) return false;
        birthdayAudio.volume = 0.6;
        try {
            const p = birthdayAudio.play();
            if (p && typeof p.then === 'function') {
                await Promise.race([
                    p,
                    new Promise((_, reject) => setTimeout(() => reject(new Error('autoplay-timeout')), 600))
                ]);
            }
            updateMusicButtonUI(true);
            detachAutoplayUnlock();
            return true;
        } catch {
            updateMusicButtonUI(false);
            return false;
        }
    }

    document.addEventListener('DOMContentLoaded', async () => {
        let autoplayStarted = false;
        try {
            buildBookPages();
            await preloadCoreAssets();
            autoplayStarted = await tryInitialAutoplay();
        } finally {
            if (autoplayStarted || !autoplayGate) {
                gateOpened = true;
                dismissLoadingOverlay();
                resetAndStartExperience();
            } else {
                autoplayGate.hidden = false;
                dismissLoadingOverlay();
                if (startGiftBtn) startGiftBtn.focus();
            }
        }
    });
}());
