// scripts/features/cover-glow.js
// Свечение за обложкой: движок «жидкого света» на canvas.

// ============================================================
// СВЕЧЕНИЕ ЗА ОБЛОЖКОЙ
// «Жидкий свет»: мягкие световые пятна кружат вокруг обложки, вытягиваются и сжимаются,
// закручиваются волнами и перетекают друг в друга. Поверх идёт мерцание света и переливы оттенка,
// а всё свечение целиком «дышит». Поле считается в маленьком canvas, браузер плавно растягивает
// его до нужного размера, поэтому нагрузка на процессор и батарею минимальная.
// Настройки (localStorage): grig_glow_enabled — включено, grig_glow_color — цвет.
// ============================================================
const GLOW_DEFAULT_COLOR = '#7c5cff';

// Все движения привязаны к одному периоду: через GLOW_PERIOD секунд анимация точно возвращается
// в исходный кадр (бесшовная петля). Быстрее или медленнее — меняйте только это число (меньше = быстрее).
const GLOW_PERIOD = 20;

const coverGlow = (() => {
    const canvas = document.getElementById('cover-glow');
    const ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
    if (!ctx) return null;

    // На телефонах разрешение ниже: свечение мягкое, мелкие детали в нём не нужны
    const N = window.matchMedia('(pointer: coarse)').matches ? 72 : 104;
    canvas.width = N;
    canvas.height = N;
    const img = ctx.createImageData(N, N);
    const px = img.data;

    const W = Math.PI * 2 / GLOW_PERIOD; // базовая частота: все остальные кратны ей (целые k)
    const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    const lerp = (a, b, t) => a + (b - a) * t;

    function hexToHsl(hex) {
        const r = parseInt(hex.slice(1, 3), 16) / 255;
        const g = parseInt(hex.slice(3, 5), 16) / 255;
        const b = parseInt(hex.slice(5, 7), 16) / 255;
        const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
        const l = (max + min) / 2;
        let h = 0, s = 0;
        if (d > 0) {
            s = d / (1 - Math.abs(2 * l - 1));
            if (max === r) h = ((g - b) / d) % 6;
            else if (max === g) h = (b - r) / d + 2;
            else h = (r - g) / d + 4;
            h *= 60;
            if (h < 0) h += 360;
        }
        return [h, s, l];
    }

    function hslToRgb(h, s, l) {
        h = ((h % 360) + 360) % 360;
        const c = (1 - Math.abs(2 * l - 1)) * s;
        const x = c * (1 - Math.abs((h / 60) % 2 - 1));
        const m = l - c / 2;
        let r = 0, g = 0, b = 0;
        if (h < 60) { r = c; g = x; }
        else if (h < 120) { r = x; g = c; }
        else if (h < 180) { g = c; b = x; }
        else if (h < 240) { g = x; b = c; }
        else if (h < 300) { r = x; b = c; }
        else { r = c; b = x; }
        return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
    }

    // --- Палитра: таблицы «плотность света → цвет и прозрачность» (R, G, B, A на запись) ---
    // Передняя плёнка существует в двух оттенках (основной и сдвинутый): между ними свет переливается.
    // Задняя плёнка темнее и размытее, она даёт глубину.
    let intensity = 1;                 // 0.4…2: общая «сочность» свечения (плотность света и насыщенность цвета)
    let currentHex = GLOW_DEFAULT_COLOR;
    const LUT = 256, RANGE = 2.4, SCALE = (LUT - 1) / RANGE;
    const lutF = new Float32Array(LUT * 4);
    const lutF2 = new Float32Array(LUT * 4);
    const lutB = new Float32Array(LUT * 4);

    function fillFront(lut, h, s, l) {
        const edge = hslToRgb(h - 8, s, l * 0.75);                        // мягкая кромка
        const base = hslToRgb(h, s, l);                                   // выбранный цвет
        const core = hslToRgb(h + 8, s * 0.9, Math.min(0.70, l + 0.12));  // раскалённое ядро: яркое, но не белёсое
        for (let i = 0; i < LUT; i++) {
            const v = i / (LUT - 1) * RANGE;
            const t1 = smooth(0.0, 1.0, v), t2 = smooth(1.15, 2.4, v);
            for (let c = 0; c < 3; c++) lut[i * 4 + c] = lerp(lerp(edge[c], base[c], t1), core[c], t2);
            lut[i * 4 + 3] = smooth(0.0, 1.2, v) * 0.95;
        }
    }

    function buildPalette(hex) {
        currentHex = hex;
        const [h, s0, l0] = hexToHsl(hex);
        const s = Math.min(1, s0 * (0.85 + 0.3 * intensity)); // чем выше интенсивность, тем чище цвет
        const l = Math.min(0.58, Math.max(0.42, l0));         // середина шкалы светлоты даёт самые чистые цвета
        fillFront(lutF, h, s, l);
        fillFront(lutF2, h + 26, s, Math.min(0.60, l + 0.02));
        const bEdge = hslToRgb(h + 16, s, l * 0.60);
        const bBase = hslToRgb(h + 14, s, l * 0.88);
        for (let i = 0; i < LUT; i++) {
            const v = i / (LUT - 1) * RANGE;
            const u1 = smooth(0.0, 1.2, v);
            for (let c = 0; c < 3; c++) lutB[i * 4 + c] = lerp(bEdge[c], bBase[c], u1);
            lutB[i * 4 + 3] = smooth(0.0, 1.2, v) * 0.6;
        }
    }

    // --- Световые пятна (координаты: радиус свечения = 1) ---
    // k — обороты вокруг обложки за период (знак = направление), R/dR — радиус орбиты и его «дыхание» (частота kn),
    // r/dr — размер пятна и его пульсация (kr), es/ks — вытягивание: пятно то круглое, то вытянутое,
    // kp — вращение вытянутого пятна, ph — начальная фаза. Все k — целые, поэтому петля бесшовная.
    const FRONT = [
        { k:  1, ph: 0.0, R: 0.50, dR: 0.16, kn: 3, r: 0.62, dr: 0.22, kr: 4, es: 0.30, ks: 3, kp:  1 },
        { k: -1, ph: 1.9, R: 0.56, dR: 0.12, kn: 2, r: 0.58, dr: 0.24, kr: 3, es: 0.34, ks: 4, kp: -2 },
        { k:  2, ph: 3.7, R: 0.44, dR: 0.16, kn: 4, r: 0.60, dr: 0.20, kr: 5, es: 0.28, ks: 2, kp:  1 },
        { k: -2, ph: 5.1, R: 0.58, dR: 0.10, kn: 3, r: 0.52, dr: 0.26, kr: 2, es: 0.36, ks: 3, kp: -1 }
    ];
    const BACK = [
        { k:  1, ph: 0.8, R: 0.32, dR: 0.14, kn: 2, r: 0.84, dr: 0.18, kr: 3, es: 0.20, ks: 2, kp:  1 },
        { k: -1, ph: 3.0, R: 0.38, dR: 0.12, kn: 3, r: 0.78, dr: 0.20, kr: 2, es: 0.22, ks: 3, kp: -1 },
        { k:  1, ph: 5.2, R: 0.44, dR: 0.10, kn: 4, r: 0.86, dr: 0.16, kr: 4, es: 0.18, ks: 2, kp:  2 },
        { k:  1, ph: 2.0, R: 0.12, dR: 0.10, kn: 2, r: 0.95, dr: 0.12, kr: 3, es: 0.10, ks: 4, kp:  1 }
    ];
    const mk = (n) => ({ x: new Float32Array(n), y: new Float32Array(n), a: new Float32Array(n), b: new Float32Array(n), c: new Float32Array(n) });
    const F = mk(FRONT.length), B = mk(BACK.length);

    // Каждое пятно — эллипс: квадратичная форма q = A·dx² + 2B·dx·dy + C·dy²
    function place(list, t, breath, o) {
        for (let n = 0; n < list.length; n++) {
            const p = list[n];
            const ang = p.k * W * t + p.ph;
            const R = p.R + p.dR * Math.sin(p.kn * W * t + p.ph * 1.7);
            const r = p.r * breath * (1 + p.dr * Math.sin(p.kr * W * t + p.ph * 2.3));
            const s = 1 + p.es * Math.sin(p.ks * W * t + p.ph * 0.9);
            const phi = p.kp * W * t + p.ph * 1.3;
            const cs = Math.cos(phi), sn = Math.sin(phi);
            const ia = 1 / (r * s), ib = s / r;
            const a2 = ia * ia, b2 = ib * ib;
            o.x[n] = R * Math.cos(ang);
            o.y[n] = R * Math.sin(ang);
            o.a[n] = cs * cs * a2 + sn * sn * b2;
            o.c[n] = sn * sn * a2 + cs * cs * b2;
            o.b[n] = cs * sn * (a2 - b2);
        }
    }

    // Координаты пикселей, плавное затухание к краям холста и лёгкий шум против полос в градиенте
    const xs = new Float32Array(N);
    for (let n = 0; n < N; n++) xs[n] = (n + 0.5) / N * 2 - 1;
    const win = new Float32Array(N * N);
    const dither = new Float32Array(N * N);
    for (let j = 0; j < N; j++) {
        for (let i = 0; i < N; i++) {
            win[j * N + i] = 1 - smooth(0.5, 1.0, Math.hypot(xs[i], xs[j]));
            dither[j * N + i] = Math.random() - 0.5;
        }
    }

    // Бегущие волны sin(ax·x + ay·y + фаза) считаются через разложение на строки и столбцы — это почти бесплатно
    const mkWave = () => ({ sx: new Float32Array(N), cx: new Float32Array(N), sy: new Float32Array(N), cy: new Float32Array(N) });
    const w1 = mkWave(), w2 = mkWave(), w3 = mkWave();
    function setWave(w, ax, ay, phase) {
        for (let n = 0; n < N; n++) {
            w.sx[n] = Math.sin(ax * xs[n] + phase);
            w.cx[n] = Math.cos(ax * xs[n] + phase);
            w.sy[n] = Math.sin(ay * xs[n]);
            w.cy[n] = Math.cos(ay * xs[n]);
        }
    }
    const wu = new Float32Array(N), wv = new Float32Array(N);

    function render(t) {
        const wt = W * t;
        const breath = 1 + 0.10 * Math.sin(3 * wt);            // всё свечение вдыхает и выдыхает
        const glowAlpha = 250 * (0.94 + 0.06 * Math.sin(3 * wt + 1.0));
        place(FRONT, t, breath, F);
        place(BACK, t, breath, B);

        // Мерцание света (быстрые бегущие волны) и перелив оттенка (медленная волна)
        setWave(w1, 4.4, 3.1, 9 * wt);
        setWave(w2, -3.3, 4.7, -7 * wt + 1.3);
        setWave(w3, 1.7, 1.2, 3 * wt + 0.6);

        // Волнистое искажение пространства: по нему контуры пятен изгибаются, как жидкость
        for (let n = 0; n < N; n++) {
            const c = xs[n];
            wu[n] = 0.20 * Math.sin(2.4 * c + 2 * wt) + 0.09 * Math.sin(4.8 * c - 3 * wt + 1.7);
            wv[n] = 0.20 * Math.sin(2.1 * c - 2 * wt + 0.9) + 0.09 * Math.sin(4.3 * c + 3 * wt + 2.4);
        }
        const p3 = 3 * wt + 0.4, p4 = -4 * wt + 2.0;

        let o = 0, p = 0;
        for (let j = 0; j < N; j++) {
            const y0 = xs[j], shiftX = wu[j];
            const c1 = w1.cy[j], s1 = w1.sy[j], c2 = w2.cy[j], s2 = w2.sy[j], c3 = w3.cy[j], s3 = w3.sy[j];
            for (let i = 0; i < N; i++, p++, o += 4) {
                // Второй слой искажения зависит от обеих координат — получается завихрение
                const x1 = xs[i] + shiftX, y1 = y0 + wv[i];
                const x = x1 + 0.10 * Math.sin(3.1 * y1 + p3);
                const y = y1 + 0.10 * Math.sin(3.4 * x1 + p4);

                let sF = 0;
                for (let k = 0; k < F.x.length; k++) {
                    const dx = x - F.x[k], dy = y - F.y[k];
                    const q = F.a[k] * dx * dx + 2 * F.b[k] * dx * dy + F.c[k] * dy * dy;
                    if (q < 1) { const w = 1 - q; sF += w * w; }
                }
                let sB = 0;
                for (let k = 0; k < B.x.length; k++) {
                    const dx = x - B.x[k], dy = y - B.y[k];
                    const q = B.a[k] * dx * dx + 2 * B.b[k] * dx * dy + B.c[k] * dy * dy;
                    if (q < 1) { const w = 1 - q; sB += w * w; }
                }

                const sh1 = w1.sx[i] * c1 + w1.cx[i] * s1;
                const sh2 = w2.sx[i] * c2 + w2.cx[i] * s2;
                const fl = w3.sx[i] * c3 + w3.cx[i] * s3;
                sF *= (1 + 0.13 * sh1 + 0.09 * sh2) * intensity;
                sB *= (1 + 0.08 * sh2) * intensity;
                const m = 0.35 * (1 + fl); // 0…0.7: доля сдвинутого оттенка в этой точке

                const iF = Math.min(LUT - 1, (sF * SCALE) | 0) * 4;
                const iB = Math.min(LUT - 1, (sB * SCALE) | 0) * 4;
                const aF = lutF[iF + 3], aB = lutB[iB + 3];
                const a = aF + aB * (1 - aF);
                if (a < 0.003) { px[o + 3] = 0; continue; }

                const kF = aF / a, kB = aB * (1 - aF) / a;
                const rF = lutF[iF] + (lutF2[iF] - lutF[iF]) * m;
                const gF = lutF[iF + 1] + (lutF2[iF + 1] - lutF[iF + 1]) * m;
                const bF = lutF[iF + 2] + (lutF2[iF + 2] - lutF[iF + 2]) * m;
                px[o]     = rF * kF + lutB[iB]     * kB;
                px[o + 1] = gF * kF + lutB[iB + 1] * kB;
                px[o + 2] = bF * kF + lutB[iB + 2] * kB;
                px[o + 3] = a * win[p] * glowAlpha + dither[p];
            }
        }
        ctx.putImageData(img, 0, 0);
    }

    // --- Анимация: до ~60 кадров/с, в фоновой вкладке браузер сам ставит rAF на паузу ---
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let raf = 0, last = 0, t = 0, stopTimer = 0;

    function loop(now) {
        raf = requestAnimationFrame(loop);
        if (now - last < 12) return;
        const dt = Math.min((now - last) / 1000, 0.1); // после паузы время не «прыгает»
        last = now;
        t = (t + dt * (reduceMotion.matches ? 0.25 : 1)) % GLOW_PERIOD;
        render(t);
    }

    buildPalette(GLOW_DEFAULT_COLOR);

    return {
        render,
        setColor(hex) {
            buildPalette(hex);
            if (!raf) render(t);
        },
        setIntensity(value) {
            intensity = value;
            buildPalette(currentHex);
            if (!raf) render(t);
        },
        setEnabled(on) {
            clearTimeout(stopTimer);
            canvas.classList.toggle('is-on', on);
            if (on) {
                if (!raf) { render(t); last = performance.now(); raf = requestAnimationFrame(loop); }
            } else {
                // Анимация доживает до конца плавного затухания и только потом останавливается
                stopTimer = setTimeout(() => { cancelAnimationFrame(raf); raf = 0; }, 1000);
            }
        }
    };
})();
