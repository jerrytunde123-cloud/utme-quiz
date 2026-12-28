/* ==========================================================================
   JAMB '27 — CBT Practice
   Application logic
   --------------------------------------------------------------------------
   Sections:
     1. Config + helpers
     2. Countdown
     3. Quiz engine
     4. Share-to-unlock flow
     5. Owner-only analytics (secret trigger + PIN)
     6. PWA registration
   ========================================================================== */

(function () {
    'use strict';

    /* ----------------------------------------------------------------------
       1. Config + helpers
       ---------------------------------------------------------------------- */

    const CONFIG = {
        // JAMB 2027 UTME (main exam) holds 15 – 25 March 2027. The countdown
        // targets the opening session on day one; the UI shows the full window.
        examStart: new Date(2027, 2, 15, 8, 0, 0).getTime(), // 15 March 2027, 08:00 local time
        examEnd: new Date(2027, 2, 25, 23, 59, 59).getTime(), // 25 March 2027, last session
        totalQuestions: 4,
        shareTarget: 8,
        shareWaitMs: 3500,
        // Share-task progress expires one hour after the last share activity,
        // and is reset immediately when the user unlocks the full test.
        gateTtlMs: 60 * 60 * 1000,
        // Non-Chromium mobile browsers try the whatsapp:// link first and fall
        // back to the web URL after this delay when the prompt is cancelled.
        // Android Chromium uses an intent:// URL instead, so the browser itself
        // falls back when WhatsApp is missing and no timer can race the prompt.
        linkFallbackMs: 1800,
        websiteURL: 'https://utme-quiz-2027.vercel.app',
        telegramURL: 'https://t.me/freewassceditto',
        redirectURL: 'https://jamb-lab.vercel.app',
        adminSalt: 'jamb27::owner::',
        adminPinHash: '8c0b0cead9ad9ee2d20271021d253e8d650a39db4fb8ad2e2c2fd3a5d7ed3fc5'
    };

    const STORAGE_KEY = 'jamb2027_traffic_data';
    const VISITOR_KEY = 'jamb2027_visitor_id';
    const QUESTION_BAGS_KEY = 'jamb2027_question_bags';
    const LETTERS = ['A', 'B', 'C', 'D'];
    const LOG_LABELS = {
        PAGE_VISIT: 'Page visit',
        QUESTION_ANSWERED: 'Question answered',
        SHARE_CLICK: 'Share click'
    };

    const $ = (id) => document.getElementById(id);

    function escapeHTML(value) {
        return String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#39;'
        }[ch]));
    }

    function cleanOptionText(text) {
        return String(text).replace(/^\s*[A-D]\.\s*/i, '');
    }

    function shuffleArray(arr) {
        const copy = [...arr];
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [copy[i], copy[j]] = [copy[j], copy[i]];
        }
        return copy;
    }

    // No-repeat question rotation: every subject keeps a shuffled "bag" of its
    // questions in localStorage. Each time the subject is served, the next
    // unseen question is drawn; once all have appeared the bag is reshuffled
    // (never repeating the last question immediately). This means a subject
    // gives a different question every time until its whole pool has cycled.
    function nextQuestionForSubject(dept, subject) {
        const pool = questionBank[dept] && questionBank[dept][subject];
        if (!pool || !pool.length) return null;

        let bags = {};
        try {
            const raw = localStorage.getItem(QUESTION_BAGS_KEY);
            const parsed = raw ? JSON.parse(raw) : {};
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) bags = parsed;
        } catch (error) {
            bags = {};
        }

        const key = `${dept}::${subject}`;
        let bag = bags[key];
        const valid = bag
            && Array.isArray(bag.order)
            && bag.order.length === pool.length
            && bag.order.every((i) => Number.isInteger(i) && i >= 0 && i < pool.length)
            && Number.isInteger(bag.pos)
            && bag.pos >= 0
            && bag.pos <= pool.length;

        if (!valid) {
            bag = { order: shuffleArray(pool.map((_, idx) => idx)), pos: 0 };
        }

        if (bag.pos >= bag.order.length) {
            const lastIndex = bag.order[bag.order.length - 1];
            const order = shuffleArray(pool.map((_, idx) => idx));
            if (order.length > 1 && order[0] === lastIndex) {
                const swapWith = 1 + Math.floor(Math.random() * (order.length - 1));
                [order[0], order[swapWith]] = [order[swapWith], order[0]];
            }
            bag = { order, pos: 0 };
        }

        const questionIndex = bag.order[bag.pos];
        bag.pos += 1;
        bags[key] = bag;

        try {
            localStorage.setItem(QUESTION_BAGS_KEY, JSON.stringify(bags));
        } catch (error) {
            // Storage can be unavailable (private mode) — selection still works.
        }

        return pool[questionIndex];
    }

    // Compact synchronous SHA-256 (works on plain HTTP previews too, unlike crypto.subtle).
    function sha256(ascii) {
        function rightRotate(value, amount) {
            return (value >>> amount) | (value << (32 - amount));
        }

        const mathPow = Math.pow;
        const maxWord = mathPow(2, 32);
        let i, j;
        let result = '';
        const words = [];
        const asciiBitLength = ascii.length * 8;
        let hash = (sha256.h = sha256.h || []);
        const k = (sha256.k = sha256.k || []);
        let primeCounter = k.length;
        const isComposite = {};

        for (let candidate = 2; primeCounter < 64; candidate++) {
            if (!isComposite[candidate]) {
                for (i = 0; i < 313; i += candidate) {
                    isComposite[i] = candidate;
                }
                hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
                k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
            }
        }

        ascii += '\x80';
        while ((ascii.length % 64) - 56) ascii += '\x00';
        for (i = 0; i < ascii.length; i++) {
            j = ascii.charCodeAt(i);
            if (j >> 8) return '';
            words[i >> 2] |= j << (((3 - i) % 4) * 8);
        }
        words[words.length] = (asciiBitLength / maxWord) | 0;
        words[words.length] = asciiBitLength;

        for (j = 0; j < words.length;) {
            const w = words.slice(j, (j += 16));
            const oldHash = hash;
            hash = hash.slice(0, 8);

            for (i = 0; i < 64; i++) {
                const w15 = w[i - 15];
                const w2 = w[i - 2];
                const a = hash[0];
                const e = hash[4];
                const temp1 = hash[7] +
                    (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
                    ((e & hash[5]) ^ (~e & hash[6])) +
                    k[i] +
                    (w[i] = i < 16 ? w[i] : (
                        w[i - 16] +
                        (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                        w[i - 7] +
                        (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
                    ) | 0);
                const temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
                    ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
                hash = [(temp1 + temp2) | 0].concat(hash);
                hash[4] = (hash[4] + temp1) | 0;
            }

            for (i = 0; i < 8; i++) {
                hash[i] = (hash[i] + oldHash[i]) | 0;
            }
        }

        for (i = 0; i < 8; i++) {
            for (j = 3; j + 1; j--) {
                const b = (hash[i] >> (j * 8)) & 255;
                result += (b < 16 ? '0' : '') + b.toString(16);
            }
        }
        return result;
    }

    const dom = {
        home: $('home-screen'),
        quiz: $('quiz-screen'),
        verification: $('verification-screen'),
        success: $('success-screen'),
        brandTrigger: $('brand-trigger')
    };

    function showScreen(name) {
        Object.entries(dom).forEach(([key, el]) => {
            if (!el || !el.classList.contains('screen')) return;
            el.classList.toggle('is-active', key === name);
        });
        window.scrollTo(0, 0);
    }

    /* ----------------------------------------------------------------------
       2. Countdown
       ---------------------------------------------------------------------- */

    const daysEl = $('days');
    const hoursEl = $('hours');
    const minutesEl = $('minutes');
    const secondsEl = $('seconds');
    const examDateDisplay = $('exam-date-display');

    (function setExamWindowLabel() {
        const start = new Date(CONFIG.examStart);
        const end = new Date(CONFIG.examEnd);
        const month = start.toLocaleDateString('en-US', { month: 'long' });
        examDateDisplay.textContent = `${month} ${start.getDate()} – ${end.getDate()}, ${end.getFullYear()}`;
    })();

    function updateCountdown() {
        const diff = CONFIG.examStart - Date.now();

        if (diff <= 0) {
            daysEl.textContent = '00';
            hoursEl.textContent = '00';
            minutesEl.textContent = '00';
            secondsEl.textContent = '00';
            return;
        }

        daysEl.textContent = String(Math.floor(diff / 86400000)).padStart(2, '0');
        hoursEl.textContent = String(Math.floor((diff / 3600000) % 24)).padStart(2, '0');
        minutesEl.textContent = String(Math.floor((diff / 60000) % 60)).padStart(2, '0');
        secondsEl.textContent = String(Math.floor((diff / 1000) % 60)).padStart(2, '0');
    }

    updateCountdown();
    window.setInterval(updateCountdown, 1000);

    /* ----------------------------------------------------------------------
       3. Quiz engine
       ---------------------------------------------------------------------- */

    const subjectNameEl = $('subject-name');
    const questionCounterEl = $('question-counter');
    const questionTextEl = $('question-text');
    const optionsContainer = $('options-container');
    const submitBtn = $('submit-btn');
    const submitLabel = $('submit-label');
    const feedbackBanner = $('feedback-banner');
    const quizProgressEl = $('quiz-progress');
    const quizProgressFill = $('quiz-progress-fill');
    const quizStreamLabel = $('quiz-stream-label');
    const scoreValueEl = $('score-value');
    const quizScoreEl = $('quiz-score');
    const backHomeBtn = $('back-home-btn');

    const CHECK_ICON = '<svg class="mark-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.2 4.2L19 6.8"/></svg>';
    const X_ICON = '<svg class="mark-x" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

    let activeDepartment = 'Science';
    let quizQueue = [];
    let currentQuestionIndex = 0;
    let isAnswerChecked = false;
    let answeredCount = 0;
    let correctCount = 0;
    let selectedIndex = null;

    function updateQuizProgress() {
        const total = quizQueue.length || CONFIG.totalQuestions;
        const done = Math.min(total, currentQuestionIndex + 1);
        quizProgressFill.style.width = `${Math.round((done / total) * 100)}%`;
    }

    function updateScoreUI() {
        // Only the number of correct answers is shown — never the total count.
        scoreValueEl.textContent = String(correctCount);
        quizScoreEl.setAttribute('aria-label', `Current score: ${correctCount} correct`);
    }

    function startDepartment(dept) {
        if (!deptSubjects[dept] || !questionBank[dept]) return;

        activeDepartment = dept;
        currentQuestionIndex = 0;
        isAnswerChecked = false;
        answeredCount = 0;
        correctCount = 0;
        selectedIndex = null;
        quizQueue = [];

        // Pick 4 of the 5 core subjects, one random question from each, then shuffle.
        const chosenSubjects = shuffleArray(deptSubjects[dept]).slice(0, CONFIG.totalQuestions);

        chosenSubjects.forEach((subject) => {
            const randomQ = nextQuestionForSubject(dept, subject);
            if (!randomQ) return;
            quizQueue.push({
                subject,
                question: randomQ.question,
                options: randomQ.options,
                correct: randomQ.correct
            });
        });

        quizQueue = shuffleArray(quizQueue).slice(0, CONFIG.totalQuestions);

        quizStreamLabel.textContent = `${dept} track`;
        updateScoreUI();
        loadQuestion();
        showScreen('quiz');
    }

    function loadQuestion() {
        const q = quizQueue[currentQuestionIndex];
        if (!q) {
            showVerification();
            return;
        }

        isAnswerChecked = false;
        selectedIndex = null;

        subjectNameEl.textContent = q.subject;
        questionCounterEl.textContent = `Question ${currentQuestionIndex + 1}`;
        questionTextEl.textContent = q.question;

        feedbackBanner.hidden = true;
        feedbackBanner.className = 'feedback';
        feedbackBanner.innerHTML = '';

        optionsContainer.classList.remove('is-locked');
        optionsContainer.innerHTML = '';

        q.options.forEach((option, idx) => {
            const label = document.createElement('label');
            label.className = 'option';
            label.dataset.index = String(idx);

            const input = document.createElement('input');
            input.type = 'radio';
            input.name = 'answer';
            input.value = String(idx);
            input.addEventListener('change', () => {
                if (isAnswerChecked) return;
                selectedIndex = idx;
                optionsContainer.querySelectorAll('.option').forEach((opt) => opt.classList.remove('is-selected'));
                label.classList.add('is-selected');
                submitBtn.disabled = false;
            });

            const letter = document.createElement('span');
            letter.className = 'option-letter';
            letter.textContent = LETTERS[idx] || String(idx + 1);

            const text = document.createElement('span');
            text.className = 'option-text';
            text.textContent = cleanOptionText(option);

            const mark = document.createElement('span');
            mark.className = 'option-mark';
            mark.setAttribute('aria-hidden', 'true');
            mark.innerHTML = CHECK_ICON + X_ICON;

            label.append(input, letter, text, mark);
            optionsContainer.appendChild(label);
        });

        submitBtn.disabled = true;
        submitBtn.className = 'btn btn-primary';
        submitLabel.textContent = 'Check answer';

        updateQuizProgress();
        updateScoreUI();
    }

    function renderFeedback(isCorrect, answerText) {
        feedbackBanner.hidden = false;
        feedbackBanner.className = `feedback ${isCorrect ? 'is-correct' : 'is-wrong'}`;
        feedbackBanner.innerHTML = '';

        const icon = document.createElement('span');
        icon.className = 'feedback-icon';
        icon.setAttribute('aria-hidden', 'true');
        icon.innerHTML = isCorrect
            ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.2 4.2L19 6.8"/></svg>'
            : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

        const body = document.createElement('div');
        const title = document.createElement('span');
        title.className = 'feedback-title';
        title.textContent = isCorrect ? 'Correct!' : 'Not quite.';
        const detail = document.createElement('span');
        detail.className = 'feedback-text';
        detail.textContent = isCorrect
            ? `The answer is ${answerText}.`
            : `The correct answer is ${answerText}.`;

        body.append(title, detail);
        feedbackBanner.append(icon, body);
    }

    submitBtn.addEventListener('click', () => {
        if (!isAnswerChecked) {
            if (selectedIndex === null) return;

            const q = quizQueue[currentQuestionIndex];
            const labels = optionsContainer.querySelectorAll('.option');
            const isCorrect = selectedIndex === q.correct;

            isAnswerChecked = true;
            logTrafficEvent('QUESTION_ANSWERED');

            optionsContainer.classList.add('is-locked');
            labels.forEach((label, idx) => {
                if (idx === q.correct) label.classList.add('is-correct');
                if (idx === selectedIndex && selectedIndex !== q.correct) label.classList.add('is-wrong');
            });

            if (isCorrect) correctCount++;
            answeredCount++;

            const correctText = `${LETTERS[q.correct]}. ${cleanOptionText(q.options[q.correct])}`;
            renderFeedback(isCorrect, correctText);
            updateScoreUI();

            submitBtn.className = 'btn is-next';
            submitBtn.disabled = false;
            submitLabel.textContent = answeredCount >= quizQueue.length ? 'Unlock full test' : 'Next question';
        } else {
            currentQuestionIndex++;
            if (currentQuestionIndex >= quizQueue.length) {
                showVerification();
            } else {
                loadQuestion();
            }
        }
    });

    backHomeBtn.addEventListener('click', () => {
        showScreen('home');
    });

    document.querySelectorAll('.stream-card').forEach((card) => {
        card.addEventListener('click', () => startDepartment(card.dataset.dept));
    });

    /* ----------------------------------------------------------------------
       4. Share-to-unlock gate
       ----------------------------------------------------------------------
       • 8 shares unlock the test; the 3rd and 6th show the warning dialog.
       • Channel and share actions use WhatsApp deep links on phones
         (whatsapp://channel/CODE and whatsapp://send?text=...). The browser
         shows its "Open in WhatsApp?" prompt; if the user cancels it, the
         matching web URL opens in the browser instead (same fallback logic
         as the reference site). Desktop opens the web URL in a new tab.
       ---------------------------------------------------------------------- */

    const shareBtn = $('share-btn');
    const shareProgress = $('share-progress');
    const shareTrack = $('share-track');
    const shareLabel = $('share-label');
    const progressText = $('progress-text');
    const unlockBtn = $('unlock-btn');
    const warningModal = $('warning-modal');
    const closeModalBtn = $('close-modal-btn');

    const MAX_SHARES = CONFIG.shareTarget;
    const SHARE_WAIT_MS = CONFIG.shareWaitMs;
    const GATE_PROGRESS_KEY = 'jamb2027_share_gate';

    // Keep the share text ASCII-only: WhatsApp's wa.me / api.whatsapp.com
    // redirect mangles emoji and other non-ASCII characters in ?text=..., which
    // can leave the share sheet empty. Bold markup (*text*) is plain ASCII.
    const customMessage = `*JAMB 2027 FREE CBT TEST*\n\n*TEST YOUR BRAIN AND GET READY FOR JAMB 2027*\n\n${CONFIG.websiteURL}`;
    const encodedMessage = encodeURIComponent(customMessage);
    const shareWebURL = `https://api.whatsapp.com/send?text=${encodedMessage}`;

    // The two channels from the original share cycle, kept as-is.
    const CHANNELS = [
        '0029Vb8TtA8EVccNvTRmUI2u',
        '0029Vb8HCZE6rsR1fthNok1P'
    ];

    let shareClicks = 0;
    let isWaiting = false;
    let shareTimer = null;
    let sharePendingUntil = 0;
    // Highest 3/6 warning the user has already dismissed. A warning is due
    // whenever clicks reach a multiple of 3 (below the target) beyond this.
    let warnedClicks = 0;
    let gateUpdatedAt = 0;
    let gateExpiryTimer = null;
    const GATE_TTL_MS = CONFIG.gateTtlMs;

    const MOBILE_RE = /Android|iPhone|iPad|iPod|Mobile/i;
    const ANDROID_CHROMIUM_RE = /Android/i;

    function isMobileDevice() {
        return MOBILE_RE.test(navigator.userAgent);
    }

    // Chrome / Samsung Internet / Edge / Opera on Android understand intent://.
    function usesAndroidIntent() {
        const ua = navigator.userAgent;
        if (!ANDROID_CHROMIUM_RE.test(ua)) return false;
        if (/Firefox|FxiOS/i.test(ua)) return false;
        return /Chrome|Chromium|SamsungBrowser|EdgA|OPR/i.test(ua);
    }

    // intent://whatsapp-target#Intent;...;S.browser_fallback_url=<web>;end
    // launches WhatsApp directly when installed, and lets Chrome follow the
    // fallback URL when it is not. No JS timer means a slow "Open in
    // WhatsApp?" choice can never be hijacked by a fallback navigation.
    function buildWhatsAppIntent(deepHref, webHref) {
        const target = deepHref.replace(/^whatsapp:\/\//, '');
        return `intent://${target}#Intent;scheme=whatsapp;package=com.whatsapp;S.browser_fallback_url=${encodeURIComponent(webHref)};end`;
    }

    // --- Saved progress -----------------------------------------------------
    // The fallback links open in the same tab, so the gate is unloaded while
    // the user joins the channel / shares on WhatsApp. Progress is kept in
    // localStorage so coming Back (or reopening the tab/browser after the phone
    // killed the page) resumes the gate exactly where it stopped. Progress
    // expires one hour after the last share activity, and unlocking the full
    // test clears it immediately so the next visit starts from the beginning.
    function clearGateExpiryTimer() {
        if (gateExpiryTimer) {
            window.clearTimeout(gateExpiryTimer);
            gateExpiryTimer = null;
        }
    }

    function removeGateStorage() {
        try {
            localStorage.removeItem(GATE_PROGRESS_KEY);
        } catch (error) {
            // Ignore storage failures.
        }
        try {
            // Drop any older copy saved by previous builds.
            sessionStorage.removeItem(GATE_PROGRESS_KEY);
        } catch (error) {
            // Ignore storage failures.
        }
    }

    function scheduleGateExpiry(delayMs) {
        clearGateExpiryTimer();
        if (!shareClicks && !isWaiting) return;
        const remaining = Math.max(0, typeof delayMs === 'number'
            ? delayMs
            : gateUpdatedAt + GATE_TTL_MS - Date.now());
        gateExpiryTimer = window.setTimeout(() => {
            gateExpiryTimer = null;
            resetGateProgress();
        }, remaining);
    }

    function saveGateProgress() {
        gateUpdatedAt = Date.now();
        try {
            localStorage.setItem(GATE_PROGRESS_KEY, JSON.stringify({
                clicks: shareClicks,
                pendingUntil: isWaiting ? (sharePendingUntil || (Date.now() + SHARE_WAIT_MS)) : 0,
                warnedClicks: warnedClicks,
                updatedAt: gateUpdatedAt
            }));
        } catch (error) {
            // Private mode / storage disabled — the gate still works in memory.
        }
        scheduleGateExpiry(GATE_TTL_MS);
    }

    function clearGateProgress() {
        removeGateStorage();
        clearGateExpiryTimer();
        sharePendingUntil = 0;
        warnedClicks = 0;
        gateUpdatedAt = 0;
    }

    // Full reset: drop saved + in-memory progress and return the gate to 0/8.
    function resetGateProgress() {
        if (shareTimer) {
            window.clearTimeout(shareTimer);
            shareTimer = null;
        }
        cancelLinkFallback();
        shareClicks = 0;
        isWaiting = false;
        unlockBtn.disabled = true;
        unlockBtn.setAttribute('aria-disabled', 'true');
        clearGateProgress();
        if (warningModal.classList.contains('active')) {
            warningModal.classList.remove('active');
            warningModal.setAttribute('aria-hidden', 'true');
        }
        if (!adminModal.classList.contains('active')) {
            document.body.classList.remove('no-scroll');
        }
        updateShareUI();
    }

    function expireGateIfStale() {
        if (!gateUpdatedAt || (!shareClicks && !isWaiting)) return false;
        if (Date.now() - gateUpdatedAt < GATE_TTL_MS) return false;
        resetGateProgress();
        return true;
    }

    function readGateProgress() {
        try {
            const raw = localStorage.getItem(GATE_PROGRESS_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
            return parsed;
        } catch (error) {
            return null;
        }
    }

    // --- Mobile deep-link hand-off -----------------------------------------
    // Non-Chromium mobile browsers try whatsapp:// first. If the page never
    // goes to the background (the user pressed Cancel on the "Open in
    // WhatsApp?" prompt, or WhatsApp is not installed), open the web fallback
    // URL after the fallback delay. Android Chromium skips this timer and
    // uses intent:// with browser_fallback_url instead (see openWhatsApp).
    const linkFallback = { pending: false, hidden: false, at: 0, href: '', timer: null };

    function cancelLinkFallback() {
        linkFallback.pending = false;
        linkFallback.hidden = false;
        linkFallback.href = '';
        if (linkFallback.timer) {
            window.clearTimeout(linkFallback.timer);
            linkFallback.timer = null;
        }
    }

    function runLinkFallback() {
        if (!linkFallback.pending || document.visibilityState !== 'visible') return;
        if (linkFallback.hidden) {
            cancelLinkFallback();
            return;
        }
        if (Date.now() - linkFallback.at < 1500) return;

        const href = linkFallback.href;
        cancelLinkFallback();
        if (!href) return;

        // The share click that brought the user here is banked before leaving
        // the page so Back resumes at the next share (not from scratch).
        if (isWaiting) {
            if (shareTimer) {
                window.clearTimeout(shareTimer);
                shareTimer = null;
            }
            applyCompletedClick(false);
        }
        window.location.href = href;
    }

    function openWhatsApp(deepHref, webHref) {
        if (!isMobileDevice()) {
            // Desktop: open the regular web URL in a new tab.
            cancelLinkFallback();
            window.open(webHref, '_blank', 'noopener,noreferrer');
            return;
        }

        cancelLinkFallback();

        if (usesAndroidIntent()) {
            try {
                window.location.href = buildWhatsAppIntent(deepHref, webHref);
            } catch (error) {
                window.location.href = webHref;
            }
            return;
        }

        linkFallback.pending = true;
        linkFallback.hidden = false;
        linkFallback.at = Date.now();
        linkFallback.href = webHref;
        linkFallback.timer = window.setTimeout(runLinkFallback, CONFIG.linkFallbackMs);

        try {
            window.location.href = deepHref;
        } catch (error) {
            const href = linkFallback.href;
            cancelLinkFallback();
            if (href) {
                if (isWaiting) {
                    if (shareTimer) {
                        window.clearTimeout(shareTimer);
                        shareTimer = null;
                    }
                    applyCompletedClick(false);
                }
                window.location.href = href;
            }
        }
    }

    function openChannel(index) {
        const code = CHANNELS[index];
        openWhatsApp(`whatsapp://channel/${code}`, `https://whatsapp.com/channel/${code}`);
    }

    function openShare() {
        openWhatsApp(`whatsapp://send?text=${encodedMessage}`, shareWebURL);
    }

    function warningIsDue() {
        return shareClicks > 0
            && shareClicks < MAX_SHARES
            && shareClicks % 3 === 0
            && warnedClicks < shareClicks;
    }

    function presentDueWarning() {
        if (!warningIsDue()) return;
        if (document.visibilityState !== 'visible') return;
        if (adminModal.classList.contains('active')) return;
        if (warningModal.classList.contains('active')) return;
        showWarningModal();
    }

    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden') {
            // WhatsApp opened (page went to the background) — cancel fallback.
            linkFallback.hidden = true;
            linkFallback.pending = false;
            if (linkFallback.timer) {
                window.clearTimeout(linkFallback.timer);
                linkFallback.timer = null;
            }
            return;
        }
        expireGateIfStale();
        runLinkFallback();
        presentDueWarning();
    });
    window.addEventListener('focus', () => {
        expireGateIfStale();
        runLinkFallback();
        presentDueWarning();
    });
    window.addEventListener('pageshow', (event) => {
        // Coming back via browser Back after unlocking: start over from home
        // instead of showing the stale success screen from the back-forward cache.
        if (event.persisted && dom.success.classList.contains('is-active')) {
            resetGateProgress();
            showScreen('home');
            return;
        }
        expireGateIfStale();
        runLinkFallback();
        presentDueWarning();
    });

    // --- Share gate UI ------------------------------------------------------
    function updateShareUI() {
        const done = shareClicks >= MAX_SHARES;

        shareProgress.style.width = `${(shareClicks / MAX_SHARES) * 100}%`;
        shareTrack.setAttribute('aria-valuenow', String(shareClicks));

        if (done) {
            progressText.textContent = 'All done — unlock your full test below.';
            shareLabel.textContent = 'Sharing complete';
        } else {
            if (shareClicks === 0) {
                progressText.textContent = 'Tap share to begin — fill the bar to unlock.';
            } else if (shareClicks >= 5) {
                progressText.textContent = 'Almost there — a few more shares to unlock.';
            } else if (shareClicks >= 3) {
                progressText.textContent = 'Good progress — keep sharing to unlock.';
            } else {
                progressText.textContent = 'Keep sharing — the bar is filling up.';
            }
            shareLabel.textContent = isWaiting ? 'Opening WhatsApp…' : 'Share on WhatsApp';
        }

        shareBtn.classList.toggle('is-waiting', isWaiting && !done);
        shareBtn.classList.toggle('is-complete', done);
        shareBtn.disabled = done;
        shareBtn.setAttribute('aria-disabled', done || isWaiting ? 'true' : 'false');
        shareBtn.setAttribute('aria-busy', isWaiting && !done ? 'true' : 'false');
    }

    function showWarningModal() {
        warningModal.classList.add('active');
        warningModal.setAttribute('aria-hidden', 'false');
        document.body.classList.add('no-scroll');
    }

    function closeWarningModal() {
        if (!warningModal.classList.contains('active')) return;
        warningModal.classList.remove('active');
        warningModal.setAttribute('aria-hidden', 'true');
        if (shareClicks % 3 === 0 && warnedClicks < shareClicks) {
            warnedClicks = shareClicks;
            saveGateProgress();
        }
        if (!adminModal.classList.contains('active')) {
            document.body.classList.remove('no-scroll');
        }
    }

    closeModalBtn.addEventListener('click', closeWarningModal);
    warningModal.addEventListener('click', (event) => {
        if (event.target === warningModal) closeWarningModal();
    });

    function applyCompletedClick(showWarningNow) {
        shareTimer = null;
        isWaiting = false;
        sharePendingUntil = 0;
        shareClicks = Math.min(MAX_SHARES, shareClicks + 1);

        // A warning at 3/6 stays "due" until the user actually dismisses the
        // dialog, so a reload/Back can never skip it.
        if (shareClicks >= MAX_SHARES) {
            unlockBtn.disabled = false;
            unlockBtn.setAttribute('aria-disabled', 'false');
        }

        saveGateProgress();
        updateShareUI();
        if (showWarningNow) presentDueWarning();
    }

    function completeShareClick() {
        applyCompletedClick(true);
    }

    shareBtn.addEventListener('click', () => {
        if (shareClicks >= MAX_SHARES || isWaiting) return;

        isWaiting = true;
        sharePendingUntil = Date.now() + SHARE_WAIT_MS;
        saveGateProgress();
        updateShareUI();
        logTrafficEvent('SHARE_CLICK');

        const actionStep = shareClicks % 4;
        if (actionStep === 0) {
            openChannel(0);
        } else if (actionStep === 1) {
            openShare();
        } else if (actionStep === 2) {
            openChannel(1);
        } else {
            openShare();
        }

        shareTimer = window.setTimeout(completeShareClick, SHARE_WAIT_MS);
    });

    function restoreGateProgress() {
        const saved = readGateProgress();
        if (!saved) return false;

        const clicks = Math.min(MAX_SHARES, Math.max(0, Math.floor(Number(saved.clicks) || 0)));
        const pendingUntil = Number(saved.pendingUntil) || 0;

        let warned = Number(saved.warnedClicks);
        if (!Number.isFinite(warned)) {
            // Builds before warnedClicks stored a boolean `warningDue`.
            warned = saved.warningDue
                ? Math.max(0, Math.floor((clicks - 1) / 3) * 3)
                : Math.floor(clicks / 3) * 3;
        }
        warned = Math.max(0, Math.min(clicks, Math.floor(warned)));

        if (!clicks && !pendingUntil) {
            clearGateProgress();
            return false;
        }

        // Older saves had no timestamp; give them a fresh window from now.
        // Otherwise expire progress that has been idle for an hour or more.
        let savedAt = Number(saved.updatedAt);
        const legacySave = !Number.isFinite(savedAt) || savedAt <= 0;
        if (legacySave) savedAt = Date.now();
        const elapsed = Math.max(0, Date.now() - savedAt);
        if (elapsed >= GATE_TTL_MS) {
            resetGateProgress();
            return false;
        }

        shareClicks = clicks;
        warnedClicks = warned;
        gateUpdatedAt = savedAt;

        if (pendingUntil && shareClicks < MAX_SHARES) {
            // Resume a click that was still waiting when the page unloaded.
            isWaiting = true;
            sharePendingUntil = pendingUntil;
            const remaining = Math.max(0, pendingUntil - Date.now());
            shareTimer = window.setTimeout(completeShareClick, remaining);
        }

        if (shareClicks >= MAX_SHARES) {
            unlockBtn.disabled = false;
            unlockBtn.setAttribute('aria-disabled', 'false');
        }

        if (legacySave) {
            saveGateProgress();
        } else {
            scheduleGateExpiry(GATE_TTL_MS - elapsed);
        }

        return true;
    }

    function completeUnlock() {
        // Clear progress before the success/redirect flow so the next visit
        // (including Back from the full test) starts the task from zero.
        resetGateProgress();
        window.open(CONFIG.telegramURL, '_blank', 'noopener,noreferrer');
        showScreen('success');
        window.setTimeout(() => {
            window.location.href = CONFIG.redirectURL;
        }, 1000);
    }

    unlockBtn.addEventListener('click', () => {
        if (unlockBtn.disabled) return;
        completeUnlock();
    });

    function showVerification() {
        updateShareUI();
        showScreen('verification');
    }

    $('start-full-btn').addEventListener('click', () => {
        window.location.reload();
    });

    /* ----------------------------------------------------------------------
       5. Owner-only analytics
       ----------------------------------------------------------------------
       The panel has no visible launcher on the page. Open it with:
         • 5 quick taps on the JAMB '27 brand mark, or
         • the URL hash #admin, or
         • Ctrl/Cmd + Shift + A
       Then enter the private PIN. The full 32-byte salted hash is compared
       client-side (please note: a static site can never be server-grade
       security — this keeps casual visitors out).
       ---------------------------------------------------------------------- */

    const adminModal = $('admin-modal');
    const adminAuthBox = $('admin-auth-box');
    const adminStatsContent = $('admin-stats-content');
    const adminPinInput = $('admin-pin-input');
    const adminLoginBtn = $('admin-login-btn');
    const adminError = $('admin-error');
    const adminLogBox = $('admin-log-box');
    const adminResetBtn = $('admin-reset-btn');
    const adminCloseBtn = $('admin-close-btn');
    const adminTopCloseBtn = $('admin-top-close');

    let memoryVisitorId = null;
    let failedAttempts = 0;
    let adminLockedUntil = 0;
    let resetArmed = false;
    let resetTimer = null;

    // Shared stats only make sense on the deployed HTTPS site where the
    // /api/traffic serverless function exists; local preview stays local.
    const REMOTE_STATS_ENABLED = location.protocol === 'https:';
    const ADMIN_POLL_MS = 12000;

    let adminPin = '';
    let adminShowingRemote = false;
    let adminStatsRequest = 0;
    let adminStatsTimer = null;

    function getVisitorId() {
        let vid = memoryVisitorId;
        if (!vid) {
            try {
                vid = localStorage.getItem(VISITOR_KEY);
            } catch (err) {
                vid = null;
            }
        }
        if (!vid) {
            vid = 'VIS-' + Math.random().toString(36).substring(2, 8).toUpperCase();
            try {
                localStorage.setItem(VISITOR_KEY, vid);
            } catch (err) {
                // Storage unavailable — keep the ID for this page session only.
            }
            memoryVisitorId = vid;
        }
        return vid;
    }

    function getTrafficData() {
        let parsed = null;
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) parsed = JSON.parse(raw);
        } catch (err) {
            parsed = null;
        }
        if (!parsed || typeof parsed !== 'object') parsed = {};

        return {
            totalVisits: Number(parsed.totalVisits) || 0,
            uniqueVisitors: Array.isArray(parsed.uniqueVisitors) ? parsed.uniqueVisitors : [],
            questionsAnswered: Number(parsed.questionsAnswered) || 0,
            shareClicks: Number(parsed.shareClicks) || 0,
            logs: Array.isArray(parsed.logs) ? parsed.logs : []
        };
    }

    function saveTrafficData(data) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
        } catch (err) {
            // Ignore storage quota / private-mode errors.
        }
    }

    function logTrafficEvent(action) {
        const data = getTrafficData();
        const vid = getVisitorId();

        if (action === 'PAGE_VISIT') {
            data.totalVisits++;
            if (!data.uniqueVisitors.includes(vid)) data.uniqueVisitors.push(vid);
        } else if (action === 'QUESTION_ANSWERED') {
            data.questionsAnswered++;
        } else if (action === 'SHARE_CLICK') {
            data.shareClicks++;
        }

        data.logs.unshift({
            time: new Date().toLocaleString(),
            vid,
            action
        });
        if (data.logs.length > 60) data.logs.length = 60;

        saveTrafficData(data);
        updateAdminUI();
        sendTrafficEvent(action, vid);
    }

    function formatLogTime(rawTime) {
        if (!rawTime) return '';
        const parsed = new Date(rawTime);
        return Number.isNaN(parsed.getTime()) ? String(rawTime) : parsed.toLocaleString();
    }

    function renderAdminStats(stats, remote) {
        $('stat-total-visits').textContent = String(stats.totalVisits || 0);
        $('stat-unique-visits').textContent = String(stats.uniqueVisitors || 0);
        $('stat-questions').textContent = String(stats.questionsAnswered || 0);
        $('stat-shares').textContent = String(stats.shareClicks || 0);

        const sourceEl = $('admin-source');
        if (sourceEl) {
            sourceEl.textContent = remote ? 'All visitors' : 'This device';
            sourceEl.classList.toggle('is-local', !remote);
        }
        const modeNote = $('admin-mode-note');
        if (modeNote) modeNote.hidden = remote;

        const logs = Array.isArray(stats.logs) ? stats.logs : [];
        if (!logs.length) {
            adminLogBox.innerHTML = '<div class="admin-empty">No traffic recorded yet.</div>';
            return;
        }

        adminLogBox.innerHTML = logs.map((log) => {
            const action = log && LOG_LABELS[log.action] ? log.action : 'ACTIVITY';
            const label = LOG_LABELS[action] || 'Activity';
            return `
                <div class="log-item">
                    <div class="log-main">
                        <span class="log-dot" data-action="${escapeHTML(action)}"></span>
                        <span>${escapeHTML(label)}</span>
                        <span class="log-visitor">${escapeHTML(log && log.vid ? log.vid : '—')}</span>
                    </div>
                    <span class="log-time">${escapeHTML(formatLogTime(log && log.time))}</span>
                </div>
            `;
        }).join('');
    }

    function localStats() {
        const data = getTrafficData();
        return {
            totalVisits: data.totalVisits,
            uniqueVisitors: data.uniqueVisitors.length,
            questionsAnswered: data.questionsAnswered,
            shareClicks: data.shareClicks,
            logs: data.logs
        };
    }

    function updateAdminUI() {
        if (adminShowingRemote) return;
        renderAdminStats(localStats(), false);
    }

    function sendTrafficEvent(action, vid) {
        if (!REMOTE_STATS_ENABLED) return;
        try {
            fetch('/api/traffic', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action, vid }),
                keepalive: true
            }).then((response) => {
                if (response.ok && adminModal.classList.contains('active') && adminPin) {
                    refreshAdminStats();
                }
            }).catch(() => {
                // Offline or endpoint unavailable — local stats still work.
            });
        } catch (error) {
            // Ignore network errors; local stats remain the fallback.
        }
    }

    async function refreshAdminStats() {
        if (!adminPin) {
            adminShowingRemote = false;
            updateAdminUI();
            return;
        }

        const requestId = ++adminStatsRequest;
        if (REMOTE_STATS_ENABLED) {
            try {
                const response = await fetch('/api/traffic', {
                    method: 'GET',
                    headers: { 'X-Admin-Pin': adminPin },
                    cache: 'no-store'
                });
                const payload = await response.json().catch(() => null);
                if (requestId !== adminStatsRequest) return;
                if (response.ok && payload && payload.ok && payload.stats) {
                    adminShowingRemote = true;
                    renderAdminStats(payload.stats, true);
                    return;
                }
            } catch (error) {
                // Fall through to the on-device stats.
            }
        }

        if (requestId !== adminStatsRequest) return;
        adminShowingRemote = false;
        renderAdminStats(localStats(), false);
    }

    function stopAdminPolling() {
        if (adminStatsTimer) {
            window.clearInterval(adminStatsTimer);
            adminStatsTimer = null;
        }
    }

    function startAdminPolling() {
        stopAdminPolling();
        adminStatsTimer = window.setInterval(() => {
            if (document.visibilityState === 'visible'
                && adminModal.classList.contains('active')
                && adminAuthBox.classList.contains('hidden')
                && adminPin) {
                refreshAdminStats();
            }
        }, ADMIN_POLL_MS);
    }

    function resetAdminForm() {
        adminPin = '';
        adminShowingRemote = false;
        adminStatsRequest++;
        stopAdminPolling();
        adminAuthBox.classList.remove('hidden');
        adminStatsContent.classList.add('hidden');
        adminPinInput.value = '';
        adminPinInput.classList.remove('shake');
        adminError.textContent = '';
        resetArmed = false;
        adminResetBtn.textContent = 'Reset stats';
        window.clearTimeout(resetTimer);
    }

    function openAdmin() {
        resetAdminForm();
        adminModal.classList.add('active');
        adminModal.setAttribute('aria-hidden', 'false');
        document.body.classList.add('no-scroll');
        window.setTimeout(() => adminPinInput.focus(), 180);
    }

    function closeAdmin() {
        adminModal.classList.remove('active');
        adminModal.setAttribute('aria-hidden', 'true');
        resetAdminForm();
        if (!warningModal.classList.contains('active')) {
            document.body.classList.remove('no-scroll');
        }
        if (window.location.hash === '#admin') {
            history.replaceState(null, '', window.location.pathname + window.location.search);
        }
    }

    function rejectAdminPin(message) {
        adminError.textContent = message;
        adminPinInput.classList.remove('shake');
        void adminPinInput.offsetWidth;
        adminPinInput.classList.add('shake');
    }

    adminAuthBox.addEventListener('submit', (event) => {
        event.preventDefault();

        const lockLeft = adminLockedUntil - Date.now();
        if (lockLeft > 0) {
            rejectAdminPin(`Too many attempts. Try again in ${Math.ceil(lockLeft / 1000)}s.`);
            return;
        }

        const pin = adminPinInput.value.trim();
        if (!pin) {
            rejectAdminPin('Enter your private PIN.');
            return;
        }

        if (sha256(CONFIG.adminSalt + pin) === CONFIG.adminPinHash) {
            failedAttempts = 0;
            adminLockedUntil = 0;
            adminError.textContent = '';
            adminPinInput.value = '';
            adminPin = pin;
            adminShowingRemote = false;
            adminAuthBox.classList.add('hidden');
            adminStatsContent.classList.remove('hidden');
            updateAdminUI();
            refreshAdminStats();
            startAdminPolling();
            window.setTimeout(() => adminCloseBtn.focus(), 100);
            return;
        }

        failedAttempts++;
        adminPinInput.value = '';

        if (failedAttempts >= 5) {
            failedAttempts = 0;
            adminLockedUntil = Date.now() + 30000;
            rejectAdminPin('Too many attempts. Panel locked for 30 seconds.');
        } else {
            const left = 5 - failedAttempts;
            rejectAdminPin(`Incorrect PIN. ${left} attempt${left === 1 ? '' : 's'} left.`);
        }
    });

    adminTopCloseBtn.addEventListener('click', closeAdmin);
    adminCloseBtn.addEventListener('click', closeAdmin);
    adminModal.addEventListener('click', (event) => {
        if (event.target === adminModal) closeAdmin();
    });

    adminResetBtn.addEventListener('click', () => {
        if (!resetArmed) {
            resetArmed = true;
            adminResetBtn.textContent = 'Tap again to reset';
            window.clearTimeout(resetTimer);
            resetTimer = window.setTimeout(() => {
                resetArmed = false;
                adminResetBtn.textContent = 'Reset stats';
            }, 3000);
            return;
        }

        window.clearTimeout(resetTimer);
        resetArmed = false;
        adminResetBtn.textContent = 'Reset stats';
        try {
            localStorage.removeItem(STORAGE_KEY);
        } catch (err) {
            // Ignore storage errors.
        }
        adminShowingRemote = false;
        updateAdminUI();
        if (REMOTE_STATS_ENABLED && adminPin) {
            fetch('/api/traffic', {
                method: 'DELETE',
                headers: { 'X-Admin-Pin': adminPin },
                cache: 'no-store'
            }).catch(() => {}).then(() => {
                if (adminPin) refreshAdminStats();
            });
        }
    });

    // Refresh shared stats when the owner comes back to the tab.
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible'
            && adminModal.classList.contains('active')
            && adminPin) {
            refreshAdminStats();
        }
    });

    // Secret trigger 1: five quick taps on the brand mark in the header.
    let brandTapCount = 0;
    let brandTapTimer = null;

    dom.brandTrigger.addEventListener('click', () => {
        brandTapCount++;
        window.clearTimeout(brandTapTimer);

        if (brandTapCount >= 5) {
            brandTapCount = 0;
            openAdmin();
            return;
        }

        brandTapTimer = window.setTimeout(() => {
            brandTapCount = 0;
        }, 2800);
    });

    // Secret trigger 2: a direct #admin link.
    function handleAdminHash() {
        if (window.location.hash === '#admin') openAdmin();
    }
    window.addEventListener('hashchange', handleAdminHash);

    // Secret trigger 3: Ctrl/Cmd + Shift + A, plus Escape to close dialogs.
    window.addEventListener('keydown', (event) => {
        if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'a') {
            event.preventDefault();
            openAdmin();
            return;
        }
        if (event.key === 'Escape') {
            if (adminModal.classList.contains('active')) {
                closeAdmin();
            } else if (warningModal.classList.contains('active')) {
                closeWarningModal();
            }
        }
    });

    /* ----------------------------------------------------------------------
       6. Init
       ---------------------------------------------------------------------- */

    const restoredGateOnLoad = restoreGateProgress();
    updateShareUI();
    handleAdminHash();
    logTrafficEvent('PAGE_VISIT');

    // Coming back from a fallback link (or refresh) resumes the share gate
    // where the user left off instead of restarting from scratch.
    if (restoredGateOnLoad) {
        showScreen('verification');
        presentDueWarning();
    }

    // Installable Android-friendly PWA (works on HTTPS / localhost; silently skipped elsewhere).
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('./sw.js').catch(() => {
                // Preview over plain HTTP or offline — the app still works normally.
            });
        });
    }
})();
