(function () {
    'use strict';

    const sections = [
        { title: 'Reading and Writing · Module 1', start: 0, end: 27, minutes: 32 },
        { title: 'Reading and Writing · Module 2', start: 27, end: 54, minutes: 32 },
        { title: 'Math · Module 1', start: 54, end: 76, minutes: 35 },
        { title: 'Math · Module 2', start: 76, end: 98, minutes: 35 }
    ];

    function init() {
        const pager = window.__saturnifyPager;
        const quiz = window.__saturnifySectionQuiz;
        if (!pager || !quiz) throw new Error('Không tải được chức năng chia phần của đề.');

        const blocks = [...document.querySelectorAll('.question-block')];
        if (blocks.length !== 98) throw new Error('Đề cần đủ 98 câu để chia phần.');
        const studentId = sessionStorage.getItem('studentId') || sessionStorage.getItem('studentName') || 'guest';
        const displayTitle = document.body.dataset.displayTitle || document.title;
        const storageKey = `quiz_timer_${studentId}_${document.title}`;
        let state;
        try {
            const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
            if (saved && (!Array.isArray(saved.remaining) || !Array.isArray(saved.completed) ||
                saved.remaining.some((value, index) => value != null &&
                    (!sections[index] || !Number.isFinite(value) || value < 0 || value > sections[index].minutes * 60)) ||
                saved.completed.some(value => value != null && typeof value !== 'boolean'))) {
                throw new Error('Dữ liệu thời gian không hợp lệ.');
            }
            state = saved || { remaining: [], completed: [], reported: false };
        } catch (error) {
            console.error('Không thể đọc thời gian từng phần:', error);
            alert('Không thể đọc thời gian đã lưu. Vui lòng kiểm tra dữ liệu trình duyệt trước khi tiếp tục.');
            return;
        }

        let storageErrorShown = false;
        const save = () => {
            try {
                localStorage.setItem(storageKey, JSON.stringify(state));
            } catch (error) {
                console.error('Không thể lưu thời gian từng phần:', error);
                if (!storageErrorShown) alert('Không thể lưu thời gian từng phần trên thiết bị này.');
                storageErrorShown = true;
            }
        };
        const setup = document.createElement('div');
        setup.className = 'section-setup';
        setup.innerHTML = '<div class="section-setup-card"><h1></h1><div class="section-setup-buttons"></div></div>';
        const heading = setup.querySelector('h1');
        const buttons = setup.querySelector('.section-setup-buttons');
        const timer = document.createElement('div');
        timer.className = 'section-timer';
        timer.setAttribute('role', 'timer');
        timer.setAttribute('aria-label', 'Thời gian còn lại của phần này');
        timer.hidden = true;
        pager.header.querySelector('.qp-reset-btn').setAttribute('aria-label', 'Làm lại');
        pager.header.insertBefore(timer, pager.header.querySelector('.qp-topbar'));
        document.body.appendChild(setup);
        const quizInterface = [document.querySelector('.container'), pager.header, document.querySelector('.qp-footer')];

        let mode = '';
        let active = 0;
        let checked = false;
        let deadline = 0;
        let timerId = null;
        let resultSent = false;

        function button(label, action, primary = false) {
            const element = document.createElement('button');
            element.type = 'button';
            element.textContent = label;
            if (primary) element.className = 'section-primary';
            element.addEventListener('click', action);
            buttons.appendChild(element);
            return element;
        }

        function showSetup(title) {
            stopTimer();
            window.__saturnifyPauseQuestionTime?.();
            heading.textContent = title;
            buttons.replaceChildren();
            setup.hidden = false;
            quizInterface.forEach(element => { element.inert = true; });
        }

        function showModes() {
            showSetup(displayTitle);
            button('Làm full', startFull, true).focus();
            button('Làm từng phần', showSections);
        }

        function showSections() {
            showSetup('Chọn phần muốn làm');
            sections.forEach((section, index) => {
                button(`${section.title} · ${section.end - section.start} câu`, () => startSection(index));
            });
            button('Quay lại', showModes);
            buttons.firstElementChild.focus();
        }

        function startFull() {
            mode = 'full';
            resultSent = Boolean(state.reported);
            sections.forEach((section, index) => {
                quiz.unlock(section.start, section.end);
                if (state.completed[index]) quiz.grade(section.start, section.end);
            });
            const next = sections.findIndex((_, index) => !state.completed[index]);
            if (next === -1) return finishFull();
            openSection(next);
        }

        function startSection(index) {
            mode = 'section';
            resultSent = false;
            const section = sections[index];
            quiz.unlock(section.start, section.end);
            openSection(index);
        }

        function openSection(index, review = false) {
            stopTimer();
            active = index;
            checked = review;
            const section = sections[index];
            pager.setRange(section.start, section.end, section.title);
            pager.checkButton.textContent = '✓ Kiểm tra phần';
            setup.hidden = true;
            quizInterface.forEach(element => { element.inert = false; });
            if (mode === 'full' && !review) startTimer();
        }

        function renderTimer(seconds) {
            const minutes = Math.floor(seconds / 60);
            timer.textContent = `⏱ ${minutes}:${String(seconds % 60).padStart(2, '0')}`;
            timer.classList.toggle('is-low', seconds <= 300);
        }

        function updateTimer() {
            const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
            if (state.remaining[active] !== remaining) {
                state.remaining[active] = remaining;
                save();
            }
            renderTimer(remaining);
            return remaining;
        }

        function startTimer() {
            const seconds = state.remaining[active] ?? sections[active].minutes * 60;
            deadline = Date.now() + seconds * 1000;
            timer.hidden = false;
            renderTimer(seconds);
            timerId = window.setInterval(() => {
                if (updateTimer() === 0) finishSection(true);
            }, 250);
            if (seconds === 0) finishSection(true);
        }

        function stopTimer() {
            if (timerId !== null) {
                clearInterval(timerId);
                timerId = null;
                updateTimer();
            }
            timer.hidden = true;
        }

        function finishSection(timedOut) {
            if (checked) return;
            const section = sections[active];
            if (!timedOut) {
                const missing = blocks.slice(section.start, section.end).findIndex(block =>
                    !block.querySelector('input[type="radio"]:checked') &&
                    ![...block.querySelectorAll('input[type="text"], input[type="number"]')].some(input => input.value.trim())
                );
                if (missing !== -1) {
                    pager.goTo(section.start + missing);
                    window.__saturnifyShowToast('Hãy trả lời hết câu hỏi trong phần này trước khi tiếp tục.');
                    return;
                }
            }
            stopTimer();
            quiz.grade(section.start, section.end);
            checked = true;
            if (mode === 'full') {
                state.completed[active] = true;
                save();
            }
            pager.refresh();
            window.__saturnifyPauseQuestionTime?.();
            pager.checkButton.textContent = mode === 'full' && active < sections.length - 1
                ? 'Sang phần tiếp theo' : 'Xem kết quả';
            window.__saturnifyShowToast(timedOut ? 'Hết giờ! Phần này đã được chấm và khóa.' : 'Đã chấm phần này.');
        }

        function finishFull() {
            const result = quiz.result(0, 98, displayTitle, true, !resultSent);
            if (!setup.hidden) openSection(sections.length - 1, true);
            checked = true;
            window.__saturnifyPauseQuestionTime?.();
            pager.checkButton.textContent = 'Quay về chọn chế độ';
            window.__saturnifyShowToast(`Kết quả bài full: ${result.score}/${result.total}`);
            if (!resultSent) {
                state.reported = true;
                save();
                resultSent = true;
            }
        }

        window.__saturnifySectionCheck = () => {
            if (!checked) return finishSection(false);
            if (resultSent) return mode === 'full' ? showModes() : showSections();
            if (mode === 'full') {
                const next = sections.findIndex((_, index) => index > active && !state.completed[index]);
                if (next !== -1) openSection(next);
                else finishFull();
            } else {
                const section = sections[active];
                const result = quiz.result(section.start, section.end, `${displayTitle} — ${section.title}`, false, !resultSent);
                resultSent = true;
                pager.checkButton.textContent = 'Chọn phần khác';
                window.__saturnifyShowToast(`Kết quả: ${result.score}/${result.total}`);
            }
        };

        const resetPager = window.__saturnifyOnQuizReset;
        window.__saturnifyOnQuizReset = options => {
            stopTimer();
            state = { remaining: [], completed: [], reported: false };
            localStorage.removeItem(storageKey);
            resetPager?.(options);
            showModes();
        };
        window.addEventListener('pagehide', stopTimer);
        showModes();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
    else init();
})();
