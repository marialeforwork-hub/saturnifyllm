// quiz-app.js: khung chung cho mọi đề.
//
// Một đề chỉ cần có:
//   <div id="quiz"></div>
//   <script>const quizData = [ ... ];</script>
//   <script src="quiz-app.js" defer></script>
//
// Mỗi câu trong quizData:
//   id            số câu, không trùng nhau trong một đề
//   passage       đoạn văn (không bắt buộc)
//   question      câu hỏi (đề cũ có thể dùng "text")
//   options       { "A": "...", "B": "..." }; bỏ trống nếu là câu tự điền
//   correctAnswer "A", hoặc giá trị cho câu tự điền. Nhiều đáp án: "7 or -7" (đề cũ có thể dùng "answer")
//   explanation   giải thích (không bắt buộc)
//
// <body data-layout="..."> chọn cách tách chữ cho đề cũ chưa có "passage":
//   notes (câu ghi chú), cross (Text 1 / Text 2), passage (ngăn cách bằng <br>).
(function () {
    'use strict';

    const mount = document.getElementById('quiz');
    if (!mount || typeof quizData === 'undefined') return;

    const embedded = Boolean(window.parent && window.parent !== window);
    const layout = document.body.dataset.layout || '';
    const studentId = sessionStorage.getItem('studentId') || sessionStorage.getItem('studentName') || 'guest';
    const storageKey = `quiz_draft_${studentId}_${document.title}`;
    const LETTERS = 'ABCDEFGH';

    /* ---------- Chuẩn hóa dữ liệu ---------- */

    function normalizeOptions(options) {
        if (Array.isArray(options)) {
            return Object.fromEntries(options.map((option, index) => [
                LETTERS[index], String(option).replace(/^\s*[A-H][.)]\s+/, '')
            ]));
        }
        return options && typeof options === 'object' ? { ...options } : {};
    }

    function normalizeQuestion(data) {
        const question = {
            id: data.id,
            text: data.question ?? data.text ?? '',
            passage: data.passage || '',
            options: normalizeOptions(data.options),
            answer: String(data.correctAnswer ?? data.answer ?? '').trim(),
            explanation: data.explanation || '',
            label: data.group === 'Extra' && data.label ? `[Extra Question ${data.label.slice(1)}] ` : ''
        };

        // Đề Math cũ viết lựa chọn ngay trong "text", mỗi dòng một lựa chọn "A. ..."
        if (data.question === undefined && data.text !== undefined) {
            if (data.type === 'multiple_choice' && !data.options) {
                const lines = [];
                data.text.split('\n').forEach(line => {
                    const match = line.match(/^([A-D])\.\s+(.*)/);
                    if (match) question.options[match[1]] = match[2];
                    else if (line.trim() !== '') lines.push(line);
                });
                question.text = lines.join('<br/><br/>');
            } else {
                question.text = data.text.replace(/\n/g, '<br/>');
            }
        }

        question.isChoice = Object.keys(question.options).length > 0;
        // Câu thiếu lựa chọn thì không thể làm: hiện thông báo và không tính điểm.
        question.isVoid = data.void === true ||
            (data.type === 'multiple_choice' && !question.isChoice) ||
            (question.isChoice && Object.values(question.options).some(value => String(value ?? '').trim() === ''));
        return question;
    }

    const questions = quizData.map(normalizeQuestion);
    const scored = questions.filter(question => !question.isVoid);

    /* ---------- Trình bày câu hỏi ---------- */

    // Escape mọi thứ trừ vài thẻ định dạng đơn giản.
    function safeInline(value) {
        return String(value)
            .replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]))
            .replace(/&lt;(\/?)(b|i|u|em|strong|sup|sub)&gt;/gi, '<$1$2>')
            .replace(/&lt;br\s*\/?&gt;/gi, '<br>');
    }

    function formatNotes(text, prefix) {
        const cleaned = text.replace(/(?:<br\s*\/?>|\s)*Nháp\s*:?/gi, ' ').trim();
        // Một số câu không có lời dẫn "taken the following notes", chỉ gồm các dòng "•" rồi tới câu hỏi.
        const match = cleaned.match(/^([\s\S]*?taken the following notes:\s*)?([\s\S]*?)(\s*\b(?:The student wants to|Which choice)\b[\s\S]*)$/i);
        if (!match || (!match[1] && !match[2].includes('•'))) return prefix + safeInline(cleaned);

        const [, before = '', notes, after] = match;
        let statements;
        if (/<br\s*\/?>|•|\n/i.test(notes)) {
            // Ghi chú đã xuống dòng hoặc có dấu chấm đầu dòng sẵn
            statements = notes.split(/<br\s*\/?>|•|\n/i).map(item => item.trim()).filter(Boolean);
        } else if (typeof Intl.Segmenter === 'function') {
            statements = [...new Intl.Segmenter('en', { granularity: 'sentence' }).segment(notes)]
                .map(item => item.segment.trim()).filter(Boolean);
        } else {
            statements = notes.match(/[^.!?]+(?:[.!?]+|$)/g)?.map(item => item.trim()).filter(Boolean) || [notes.trim()];
        }
        const bullets = statements.map(statement => `<li>${safeInline(statement)}</li>`).join('');
        return `${prefix}${safeInline(before.replace(/(?:<br\s*\/?>|\s)+$/i, ''))}<ul class="research-note-list">${bullets}</ul>${safeInline(after.replace(/^(?:<br\s*\/?>|\s)+/i, ''))}`;
    }

    function splitCrossText(text) {
        const first = /\bText 1 (?=[A-Z“‘"])/.exec(text);
        if (!first) return null;
        const firstContent = first.index + first[0].length;
        const second = /\bText 2 (?=[A-Z“‘"])/.exec(text.slice(firstContent));
        if (!second) return null;

        const secondStart = firstContent + second.index;
        const rest = text.slice(secondStart + second[0].length);
        const promptStart = rest.search(/\s+(?=(?:Based on the (?:texts?|two texts)|Which choice)\b)/);
        return {
            intro: text.slice(0, first.index).trim(),
            text1: text.slice(firstContent, secondStart).trim(),
            text2: (promptStart < 0 ? rest : rest.slice(0, promptStart)).trim(),
            prompt: promptStart < 0 ? '' : rest.slice(promptStart).trim()
        };
    }

    // "Phần giới thiệu <br>Đoạn văn ... Câu hỏi?" hoặc "Giới thiệu <br>Đoạn văn <br>Câu hỏi?"
    function formatInlinePassage(text, prefix) {
        const parts = String(text).split(/\s*<br\s*\/?>\s*/i);
        if (parts.length < 2) return prefix + text;
        const intro = parts[0];
        let passage;
        let ask;
        if (parts.length >= 3) {
            ask = parts.pop();
            passage = parts.slice(1).join('<br>');
        } else {
            const match = parts[1].match(/^(.*)\s((?:According to|Which|Based on|What|How|Why|Using|Given)\b[^?]*\?)$/s);
            passage = match ? match[1] : parts[1];
            ask = match ? match[2] : '';
        }
        return `<div class="q-intro">${prefix}${intro}</div><div class="q-passage">${passage}</div>` +
            (ask ? `<div class="q-ask">${ask}</div>` : '');
    }

    function renderQuestionText(question, number) {
        const prefix = `Câu ${number}: ${question.label}`;
        if (question.passage) {
            return `<div class="question-passage">${question.passage}</div><div class="question-text">${prefix}${question.text}</div>`;
        }
        if (layout === 'cross') {
            const cross = splitCrossText(question.text);
            if (cross) {
                return `<div class="question-passage">
                    ${cross.intro ? `<p class="passage-intro">${cross.intro}</p>` : ''}
                    <section class="passage-section"><h2>Text 1</h2><p>${cross.text1}</p></section>
                    <section class="passage-section"><h2>Text 2</h2><p>${cross.text2}</p></section>
                </div>
                <div class="question-text">${prefix}${cross.prompt}</div>`;
            }
        }
        if (layout === 'notes') return `<div class="question-text">${formatNotes(question.text, prefix)}</div>`;
        if (layout === 'passage') return `<div class="question-text">${formatInlinePassage(question.text, prefix)}</div>`;
        return `<div class="question-text">${prefix}${question.text}</div>`;
    }

    function renderAnswerArea(question) {
        if (question.isVoid) {
            return '<p class="question-void-note">Câu này đang thiếu lựa chọn nên không tính điểm. Em bấm Next để qua câu sau.</p>';
        }
        if (!question.isChoice) {
            return `<div class="answer-entry">
                <input type="text" class="fill-input" id="input-${question.id}" name="question${question.id}" placeholder="Nhập đáp án của bạn..." autocomplete="off" aria-label="Đáp án của em">
                <div id="feedback-${question.id}" class="answer-feedback" aria-live="polite"></div>
            </div>`;
        }
        const items = Object.entries(question.options).map(([key, value]) => `
            <li>
                <label id="label-${question.id}-${key}">
                    <input type="radio" name="question${question.id}" value="${key}">
                    <strong class="answer-letter">${key}.</strong> <span class="answer-content">${value}</span>
                </label>
            </li>`).join('');
        return `<ul class="options">${items}</ul>`;
    }

    // Các nút gốc. quiz-pager.js ẩn chúng đi và dùng thanh công cụ riêng, nhưng vẫn gọi tới các id này.
    function buildControls() {
        const holder = document.createElement('div');
        holder.innerHTML = `
            <div class="question-list-panel" id="questionListPanel"><div class="nav-grid" id="navGrid"></div></div>
            <div class="sticky-footer" id="stickyFooter">
                <div class="stats">Tiến độ:<b id="progressText">0/0</b> &nbsp;|&nbsp; Điểm số:<span id="scoreText">0</span></div>
                <div class="sticky-footer-actions">
                    <button type="button" class="reset-btn" id="resetBtn">🔄 Làm lại từ đầu</button>
                    <button type="button" class="global-check-btn" id="checkBtn">✅ Kiểm tra các câu đã chọn</button>
                </div>
            </div>`;
        document.body.append(...holder.children);
    }

    function buildQuiz() {
        mount.replaceChildren();
        const grid = document.getElementById('navGrid');
        questions.forEach((question, index) => {
            const block = document.createElement('div');
            block.className = 'question-block';
            if (question.isVoid) block.classList.add('question-void');
            block.id = `question-${question.id}`;
            block.dataset.locked = 'false';
            block.innerHTML = renderQuestionText(question, index + 1) + renderAnswerArea(question) +
                (question.explanation ? `<div class="explanation" id="explanation-${question.id}"></div>` : '');
            mount.appendChild(block);

            const button = document.createElement('button');
            button.type = 'button';
            button.id = `nav_btn_${question.id}`;
            button.className = 'nav-grid-btn';
            button.textContent = String(index + 1);
            button.addEventListener('click', () => block.scrollIntoView({ behavior: 'smooth' }));
            grid.appendChild(button);
        });
    }

    /* ---------- Chấm bài ---------- */

    const blockOf = question => document.getElementById(`question-${question.id}`);
    const inputOf = question => document.getElementById(`input-${question.id}`);
    const labelOf = (question, key) => document.getElementById(`label-${question.id}-${key}`);

    function getResponse(question) {
        if (question.isVoid) return '';
        if (question.isChoice) return document.querySelector(`input[name="question${question.id}"]:checked`)?.value || '';
        return inputOf(question)?.value.trim() || '';
    }

    function toNumber(value) {
        const clean = String(value).replace(/\\(?:d?frac)\{([^{}]+)\}\{([^{}]+)\}/g, '$1/$2')
            .replace(/\\[()[\]]/g, '').replace(/[\s$%,]/g, '').replace(/−/g, '-');
        const fraction = clean.match(/^([-+]?\d*\.?\d+)\/(\d*\.?\d+)$/);
        if (fraction) return Number(fraction[2]) ? Number(fraction[1]) / Number(fraction[2]) : NaN;
        return /^[-+]?(\d+\.?\d*|\.\d+)$/.test(clean) ? Number(clean) : NaN;
    }

    // Câu tự điền: chấp nhận mọi cách viết cùng giá trị (4/3, 8/6), nhiều đáp án ("7 or -7"),
    // và số thập phân dài được làm tròn hoặc cắt khi đã điền đủ ô như đề SAT thật (4/3 -> 1.333).
    function isSameAnswer(response, expected) {
        const plain = value => String(value).replace(/\s+/g, '').toLowerCase();
        if (plain(response) === plain(expected)) return true;
        const actual = toNumber(response);
        return String(expected).split(/\s+or\s+|\s*;\s*|\s*,\s+/i).some(option => {
            if (plain(option) === plain(response)) return true;
            const target = toNumber(option);
            if (!Number.isFinite(actual) || !Number.isFinite(target)) return false;
            if (Math.abs(actual - target) <= 1e-9 * Math.max(1, Math.abs(target))) return true;
            const decimals = String(response).trim().match(/^[-+]?\d*\.(\d+)$/);
            const digits = String(response).trim().replace(/^[-+]/, '').length;
            if (!decimals || digits < 5) return false;
            const scale = 10 ** decimals[1].length;
            const shown = Math.round(actual * scale);
            return shown === Math.round(target * scale) || shown === Math.trunc(target * scale);
        });
    }

    let startTime = new Date();
    let score = 0;
    let checkedCount = 0;

    function lockQuestion(question) {
        const block = blockOf(question);
        block.dataset.locked = 'true';
        block.querySelectorAll('.options input, .fill-input').forEach(input => { input.disabled = true; });
    }

    function gradeQuestion(question, response) {
        let isCorrect;
        if (question.isChoice) {
            isCorrect = response.toLowerCase() === question.answer.toLowerCase();
            labelOf(question, response)?.classList.add(isCorrect ? 'correct-answer-label' : 'wrong-answer-label');
            if (!isCorrect) labelOf(question, question.answer.toUpperCase())?.classList.add('correct-answer-label');
        } else {
            isCorrect = isSameAnswer(response, question.answer);
            inputOf(question).classList.add(isCorrect ? 'correct-input' : 'wrong-input');
            const feedback = document.getElementById(`feedback-${question.id}`);
            feedback.replaceChildren();
            const line = document.createElement('span');
            line.className = isCorrect ? 'is-correct' : 'is-wrong';
            line.textContent = isCorrect ? 'Chính xác!' : `Sai rồi. Đáp án đúng: ${question.answer}`;
            feedback.appendChild(line);
        }
        if (isCorrect) score++;
        checkedCount++;

        const explanation = document.getElementById(`explanation-${question.id}`);
        if (explanation) {
            explanation.innerHTML = `<strong>Giải thích:</strong> ${question.explanation}`;
            explanation.style.display = 'block';
            typesetMath([explanation]);
        }
        lockQuestion(question);
    }

    function checkCurrentAnswers() {
        // index.html bật cờ này khi hết giờ hoặc nộp bài thi thử: chấm và khóa cả bài.
        const isFinal = window.__saturnifyFinalSubmit === true;
        window.__saturnifyFinalSubmit = false;

        let checkedAny = false;
        scored.forEach(question => {
            if (blockOf(question).dataset.locked === 'true') return;
            const response = getResponse(question);
            if (response) {
                checkedAny = true;
                gradeQuestion(question, response);
            } else if (isFinal) {
                lockQuestion(question);
            }
        });

        if (!checkedAny && !isFinal) {
            alert(checkedCount ? 'Em chưa làm thêm câu nào để kiểm tra.' : 'Em chưa chọn hoặc nhập đáp án nào để kiểm tra.');
            return;
        }
        updateScoreBoard();
        reportResult();
    }

    function reportResult() {
        const endTime = new Date();
        const seconds = Math.max(0, Math.round((endTime - startTime) / 1000));
        const stamp = date => `${date.toLocaleTimeString('vi-VN')} ${date.toLocaleDateString('vi-VN')}`;
        const answers = {};
        questions.forEach((question, index) => {
            if (!question.isVoid) answers[`Câu ${index + 1}`] = getResponse(question) || 'Bỏ trống';
        });
        const result = {
            id: Date.now(),
            studentName: studentId,
            quizTitle: document.body.dataset.displayTitle || document.title || 'Bài tập SAT',
            score: `${score}/${scored.length}`,
            percentage: `${scored.length ? Math.round((score / scored.length) * 100) : 0}%`,
            answers,
            startTime: stamp(startTime),
            endTime: stamp(endTime),
            duration: `${(seconds / 60).toFixed(1)} phút (${seconds}s)`
        };

        if (embedded) {
            window.parent.postMessage({ type: 'SAT_SUBMIT_RESULT', data: result }, window.location.origin);
            return;
        }
        // Mở file đề trực tiếp, không qua trang chủ: chỉ lưu trên máy.
        try {
            const history = JSON.parse(localStorage.getItem('sat_results') || '[]');
            result.attempt = history.filter(item => item.studentName === studentId && item.quizTitle === result.quizTitle).length + 1;
            history.push(result);
            localStorage.setItem('sat_results', JSON.stringify(history));
        } catch (error) {
            console.warn('Không lưu được lịch sử trên máy này:', error);
        }
        alert(`Đúng ${score}/${scored.length} câu (đã làm ${checkedCount} câu).`);
    }

    function updateScoreBoard() {
        document.getElementById('progressText').textContent = `${checkedCount}/${scored.length}`;
        document.getElementById('scoreText').textContent = String(score);
    }

    if (document.body.hasAttribute('data-section-quiz')) {
        window.__saturnifySectionQuiz = {
            grade(start, end) {
                scored.slice(start, end).forEach(question => {
                    if (blockOf(question).dataset.locked === 'true') return;
                    const response = getResponse(question);
                    if (response) gradeQuestion(question, response);
                    else lockQuestion(question);
                });
                updateScoreBoard();
            },
            unlock(start, end) {
                scored.slice(start, end).forEach(question => {
                    const block = blockOf(question);
                    if (block.dataset.locked !== 'true') return;
                    const response = getResponse(question);
                    if (response) {
                        checkedCount--;
                        if (question.isChoice ? response.toLowerCase() === question.answer.toLowerCase() : isSameAnswer(response, question.answer)) score--;
                    }
                    block.dataset.locked = 'false';
                    block.querySelectorAll('.options input, .fill-input').forEach(input => { input.disabled = false; });
                    block.querySelectorAll('.correct-answer-label, .wrong-answer-label, .correct-input, .wrong-input')
                        .forEach(element => element.classList.remove('correct-answer-label', 'wrong-answer-label', 'correct-input', 'wrong-input'));
                    document.getElementById(`feedback-${question.id}`)?.replaceChildren();
                });
                updateScoreBoard();
            },
            result(start, end, title, routeFinished, report = true) {
                const selected = scored.slice(start, end);
                const answers = {};
                let correct = 0;
                let answered = 0;
                selected.forEach(question => {
                    const response = getResponse(question);
                    const isCorrect = Boolean(response) && (question.isChoice
                        ? response.toLowerCase() === question.answer.toLowerCase()
                        : isSameAnswer(response, question.answer));
                    if (response) answered++;
                    if (isCorrect) correct++;
                    answers[`Câu ${question.id}`] = {
                        questionText: blockOf(question).querySelector('.question-text')?.textContent.trim() || '',
                        userChoice: response || 'Bỏ trống',
                        correctAnswer: question.answer,
                        isCorrect,
                        isAnswered: Boolean(response)
                    };
                });
                const endTime = new Date();
                const stamp = date => `${date.toLocaleTimeString('vi-VN')} ${date.toLocaleDateString('vi-VN')}`;
                const result = {
                    id: Date.now(), quizTitle: title, studentName: studentId,
                    score: correct, total: selected.length, answeredCount: answered,
                    percentage: `${Math.round(correct / selected.length * 100)}%`,
                    answers, routeFinished, sectionOnly: !routeFinished, moduleResult: true,
                    startTime: stamp(startTime), endTime: stamp(endTime),
                    duration: `${Math.max(0, Math.round((endTime - startTime) / 1000))} giây`
                };
                if (!report) return result;
                if (embedded) window.parent.postMessage({ type: 'SAT_SUBMIT_RESULT', data: result }, window.location.origin === 'null' ? '*' : window.location.origin);
                else {
                    const history = JSON.parse(localStorage.getItem('sat_results') || '[]');
                    history.push(result);
                    localStorage.setItem('sat_results', JSON.stringify(history));
                }
                return result;
            }
        };
    }

    function resetQuiz() {
        if (!confirm('Bạn có muốn làm lại từ đầu không?')) return;
        startTime = new Date();
        score = 0;
        checkedCount = 0;
        questions.forEach(question => {
            const block = blockOf(question);
            block.dataset.locked = 'false';
            block.querySelectorAll('.options input').forEach(input => { input.disabled = false; input.checked = false; });
            block.querySelectorAll('.options label').forEach(label => label.classList.remove('correct-answer-label', 'wrong-answer-label'));
            const input = inputOf(question);
            if (input) {
                input.disabled = false;
                input.value = '';
                input.classList.remove('correct-input', 'wrong-input');
            }
            document.getElementById(`feedback-${question.id}`)?.replaceChildren();
            const explanation = document.getElementById(`explanation-${question.id}`);
            if (explanation) explanation.style.display = 'none';
        });
        if (!embedded) localStorage.removeItem(storageKey);
        updateScoreBoard();
    }

    /* ---------- Lưu nháp khi mở file trực tiếp ----------
       Khi chạy trong trang chủ, index.html tự lưu và khôi phục (máy và Cloud). */

    function saveLocalDraft() {
        const draft = {};
        scored.forEach(question => {
            const response = getResponse(question);
            if (response) draft[`question${question.id}`] = response;
        });
        try { localStorage.setItem(storageKey, JSON.stringify(draft)); } catch (error) {}
    }

    function restoreLocalDraft() {
        let draft = null;
        try { draft = JSON.parse(localStorage.getItem(storageKey) || 'null'); } catch (error) {}
        const count = draft ? Object.keys(draft).length : 0;
        if (!count) return;
        if (!confirm(`Em đang làm dở ${count}/${scored.length} câu ở lần trước.\n\nBấm OK để làm tiếp, Cancel để làm lại từ đầu.`)) {
            localStorage.removeItem(storageKey);
            return;
        }
        scored.forEach(question => {
            const value = draft[`question${question.id}`] ?? draft[question.id];
            if (value === undefined) return;
            if (question.isChoice) {
                const radio = [...blockOf(question).querySelectorAll('.options input')].find(input => input.value === String(value));
                if (radio) radio.checked = true;
            } else {
                inputOf(question).value = String(value);
            }
        });
        document.dispatchEvent(new Event('change'));
    }

    /* ---------- Công thức toán ---------- */

    function typesetMath(elements) {
        window.MathJax?.typesetPromise?.(elements).catch(() => {});
    }

    // Đề có \( ... \) mà trang chưa nạp MathJax thì tự nạp. Không dùng $...$ ở đây để khỏi lẫn với tiền đô.
    function loadMathJaxIfNeeded() {
        if (window.MathJax || !/\\\(|\\\[/.test(mount.textContent)) return;
        window.MathJax = { tex: { inlineMath: [['\\(', '\\)']], displayMath: [['\\[', '\\]']] } };
        const script = document.createElement('script');
        script.async = true;
        script.src = 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-mml-chtml.js';
        document.head.appendChild(script);
    }

    /* ---------- Khởi động ---------- */

    buildControls();
    buildQuiz();
    updateScoreBoard();
    document.getElementById('checkBtn').addEventListener('click', checkCurrentAnswers);
    document.getElementById('resetBtn').addEventListener('click', resetQuiz);
    if (!embedded) {
        mount.addEventListener('change', saveLocalDraft);
        mount.addEventListener('input', saveLocalDraft);
        restoreLocalDraft();
    }
    loadMathJaxIfNeeded();
    typesetMath();
})();
