/**
 * PyBabe — Main JavaScript ✨
 * Glitter particles, dark mode, chat, typing animation, copy code
 */

(function () {
    'use strict';

    /* ========================
       Glitter Particles
    ======================== */
    function initGlitter() {
        const bg = document.getElementById('glitterBg');
        if (!bg) return;

        const colors = [
            'rgba(251, 199, 228, 0.7)',   // baby pink
            'rgba(216, 180, 254, 0.6)',   // lavender
            'rgba(244, 114, 182, 0.5)',   // hot pink
            'rgba(233, 213, 255, 0.6)',   // light purple
            'rgba(255, 255, 255, 0.8)',   // white sparkle
        ];

        function createParticle() {
            const el = document.createElement('div');
            el.className = 'glitter-particle';
            const size = Math.random() * 4 + 2;
            const color = colors[Math.floor(Math.random() * colors.length)];
            const left = Math.random() * 100;
            const dur = Math.random() * 8 + 6;
            const delay = Math.random() * 4;

            el.style.cssText = `
                left: ${left}%;
                width: ${size}px;
                height: ${size}px;
                background: ${color};
                animation-duration: ${dur}s;
                animation-delay: ${delay}s;
                box-shadow: 0 0 ${size * 2}px ${color};
            `;

            bg.appendChild(el);

            el.addEventListener('animationend', () => {
                el.remove();
                createParticle();
            });
        }

        // Create initial batch
        const count = window.innerWidth < 768 ? 15 : 30;
        for (let i = 0; i < count; i++) {
            createParticle();
        }
    }

    /* ========================
       Dark / Light Mode
    ======================== */
    function initTheme() {
        const saved = localStorage.getItem('pybabe-theme');
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        const theme = saved || (prefersDark ? 'dark' : 'light');
        document.documentElement.setAttribute('data-theme', theme);

        function toggle() {
            const current = document.documentElement.getAttribute('data-theme');
            const next = current === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', next);
            localStorage.setItem('pybabe-theme', next);
        }

        document.querySelectorAll('#themeToggle, #themeToggleMobile').forEach(btn => {
            if (btn) btn.addEventListener('click', toggle);
        });
    }

    /* ========================
       Navbar Scroll
    ======================== */
    function initNavbar() {
        const navbar = document.getElementById('navbar');
        if (!navbar) return;

        let ticking = false;
        window.addEventListener('scroll', () => {
            if (!ticking) {
                requestAnimationFrame(() => {
                    navbar.classList.toggle('scrolled', window.scrollY > 20);
                    ticking = false;
                });
                ticking = true;
            }
        });

        // Mobile menu
        const menuBtn = document.getElementById('mobileMenuBtn');
        const mobileMenu = document.getElementById('mobileMenu');
        if (menuBtn && mobileMenu) {
            menuBtn.addEventListener('click', () => {
                menuBtn.classList.toggle('active');
                mobileMenu.classList.toggle('open');
            });

            // Close menu on link click
            mobileMenu.querySelectorAll('.mobile-link').forEach(link => {
                link.addEventListener('click', () => {
                    menuBtn.classList.remove('active');
                    mobileMenu.classList.remove('open');
                });
            });
        }
    }

    /* ========================
       Scroll Reveal
    ======================== */
    function initScrollReveal() {
        const elements = document.querySelectorAll('[data-animate]');
        if (!elements.length) return;

        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry, i) => {
                    if (entry.isIntersecting) {
                        setTimeout(() => {
                            entry.target.classList.add('visible');
                        }, i * 80);
                        observer.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.15, rootMargin: '0px 0px -40px 0px' }
        );

        elements.forEach(el => observer.observe(el));
    }

    /* ========================
       Chat Functionality
    ======================== */
    function initChat() {
        const form = document.getElementById('chatForm');
        const input = document.getElementById('chatInput');
        const messagesEl = document.getElementById('chatMessages');
        const sendBtn = document.getElementById('sendBtn');
        const charCount = document.getElementById('charCount');
        const clearBtn = document.getElementById('clearChat');

        if (!form || !input || !messagesEl) return;

        let conversationHistory = [];
        let isWaiting = false;

        // Auto-resize textarea
        input.addEventListener('input', () => {
            input.style.height = 'auto';
            input.style.height = Math.min(input.scrollHeight, 120) + 'px';
            sendBtn.disabled = !input.value.trim();
            if (charCount) {
                charCount.textContent = `${input.value.length} / 2000`;
            }
        });

        // Send on Enter (Shift+Enter for new line)
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (!sendBtn.disabled && !isWaiting) {
                    form.dispatchEvent(new Event('submit'));
                }
            }
        });

        // Quick prompts
        document.querySelectorAll('.quick-prompt').forEach(btn => {
            btn.addEventListener('click', () => {
                input.value = btn.dataset.prompt;
                input.dispatchEvent(new Event('input'));
                input.focus();
            });
        });

        // Clear chat
        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                conversationHistory = [];
                messagesEl.innerHTML = '';
                addBotMessage(getWelcomeHTML());
            });
        }

        // Form submit
        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            const question = input.value.trim();
            if (!question || isWaiting) return;

            isWaiting = true;
            input.value = '';
            input.style.height = 'auto';
            sendBtn.disabled = true;
            if (charCount) charCount.textContent = '0 / 2000';

            // Add user message
            addUserMessage(question);
            conversationHistory.push({ role: 'user', content: question });

            // Show typing indicator
            const typingEl = addTypingIndicator();

            try {
                const modelSelect = document.getElementById('modelSelect');
                const selectedModel = modelSelect ? modelSelect.value : 'llama-3.1-8b-instant';

                const response = await fetch('/api/ask', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        question: question,
                        model: selectedModel,
                        history: conversationHistory.slice(-6),
                    }),
                });

                const data = await response.json();

                // Remove typing indicator
                typingEl.remove();

                if (data.status === 'success') {
                    addBotMessage(formatAnswer(data.answer));
                    conversationHistory.push({ role: 'assistant', content: data.answer });
                } else {
                    addBotMessage(
                        `<div class="error-bubble"><p>${escapeHTML(data.error || 'Something went wrong. Please try again!')}</p></div>`
                    );
                }
            } catch (err) {
                typingEl.remove();
                addBotMessage(
                    '<div class="error-bubble"><p>Oops! Could not reach the server. Check your connection and try again 💕</p></div>'
                );
            }

            isWaiting = false;
            sendBtn.disabled = !input.value.trim();
            input.focus();
        });

        /* --- Helper functions --- */

        function addUserMessage(text) {
            const div = document.createElement('div');
            div.className = 'message user-message';
            div.innerHTML = `
                <div class="message-avatar">👤</div>
                <div class="message-content">
                    <div class="message-bubble"><p>${escapeHTML(text)}</p></div>
                    <span class="message-time">${timeNow()}</span>
                </div>
            `;
            messagesEl.appendChild(div);
            scrollToBottom();
        }

        function addBotMessage(html) {
            const div = document.createElement('div');
            div.className = 'message bot-message';
            div.innerHTML = `
                <div class="message-avatar">🐍</div>
                <div class="message-content">
                    <div class="message-bubble">${html}</div>
                    <span class="message-time">${timeNow()}</span>
                </div>
            `;
            messagesEl.appendChild(div);
            addCopyButtons(div);
            scrollToBottom();
        }

        function addTypingIndicator() {
            const div = document.createElement('div');
            div.className = 'message bot-message';
            div.innerHTML = `
                <div class="message-avatar">🐍</div>
                <div class="message-content">
                    <div class="message-bubble typing-indicator">
                        <div class="typing-dot"></div>
                        <div class="typing-dot"></div>
                        <div class="typing-dot"></div>
                    </div>
                </div>
            `;
            messagesEl.appendChild(div);
            scrollToBottom();
            return div;
        }

        function addCopyButtons(container) {
            container.querySelectorAll('pre').forEach(pre => {
                // Ensure there's a code block
                if (!pre.querySelector('code')) return;

                const btn = document.createElement('button');
                btn.className = 'copy-code-btn';
                btn.textContent = 'Copy';
                btn.addEventListener('click', () => {
                    const code = pre.querySelector('code').textContent;
                    navigator.clipboard.writeText(code).then(() => {
                        btn.textContent = 'Copied!';
                        btn.classList.add('copied');
                        setTimeout(() => {
                            btn.textContent = 'Copy';
                            btn.classList.remove('copied');
                        }, 2000);
                    }).catch(() => {
                        // Fallback for older browsers
                        const ta = document.createElement('textarea');
                        ta.value = code;
                        ta.style.position = 'fixed';
                        ta.style.opacity = '0';
                        document.body.appendChild(ta);
                        ta.select();
                        document.execCommand('copy');
                        document.body.removeChild(ta);
                        btn.textContent = 'Copied!';
                        btn.classList.add('copied');
                        setTimeout(() => {
                            btn.textContent = 'Copy';
                            btn.classList.remove('copied');
                        }, 2000);
                    });
                });
                pre.style.position = 'relative';
                pre.appendChild(btn);
            });
        }

        function scrollToBottom() {
            requestAnimationFrame(() => {
                messagesEl.scrollTop = messagesEl.scrollHeight;
            });
        }

        function timeNow() {
            return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        }

        function escapeHTML(str) {
            const div = document.createElement('div');
            div.textContent = str;
            return div.innerHTML;
        }

        function formatAnswer(text) {
            // Convert markdown code blocks to HTML
            let html = text;

            // Triple backtick code blocks
            html = html.replace(/```(\w*)\n?([\s\S]*?)```/g, (_, lang, code) => {
                const langClass = lang ? ` class="language-${lang}"` : '';
                return `<pre><code${langClass}>${escapeHTML(code.trim())}</code></pre>`;
            });

            // Inline code
            html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

            // Bold
            html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

            // Italic
            html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');

            // Line breaks to paragraphs
            html = html.split('\n\n').map(p => {
                p = p.trim();
                if (!p) return '';
                if (p.startsWith('<pre>') || p.startsWith('<div')) return p;
                return `<p>${p.replace(/\n/g, '<br>')}</p>`;
            }).join('');

            return html;
        }

        function getWelcomeHTML() {
            return `
                <p>Hey bestie! 👋✨ I'm <strong>PyBabe</strong>, your Python coding buddy!</p>
                <p>Ask me anything about Python programming and I'll help you out with code examples 💕</p>
                <p class="message-examples">Try asking:</p>
                <div class="quick-prompts">
                    <button class="quick-prompt" data-prompt="How do I print Hello World in Python?">Hello World 🌸</button>
                    <button class="quick-prompt" data-prompt="What are Python variables?">Variables 📦</button>
                    <button class="quick-prompt" data-prompt="How do I write a for loop?">For Loops 🔁</button>
                    <button class="quick-prompt" data-prompt="What are Python lists?">Lists 📋</button>
                </div>
            `;
        }
    }

    /* ========================
       Model Selector
    ======================== */
    function initModelSelector() {
        const select = document.getElementById('modelSelect');
        if (!select) return;

        fetch('/api/models')
            .then(r => r.json())
            .then(data => {
                if (data.models && data.models.length) {
                    select.innerHTML = '';
                    data.models.forEach(m => {
                        const opt = document.createElement('option');
                        opt.value = m.id;
                        opt.textContent = m.name;
                        select.appendChild(opt);
                    });
                    // Restore last selection or use default
                    const saved = localStorage.getItem('pybabe-model');
                    if (saved && data.models.some(m => m.id === saved)) {
                        select.value = saved;
                    } else if (data.default) {
                        select.value = data.default;
                    }
                } else {
                    select.innerHTML = '<option value="llama-3.1-8b-instant">llama-3.1-8b-instant</option>';
                }
            })
            .catch(() => {
                select.innerHTML = '<option value="llama-3.1-8b-instant">llama-3.1-8b-instant</option>';
            });

        select.addEventListener('change', () => {
            localStorage.setItem('pybabe-model', select.value);
        });
    }

    /* ========================
       Initialize Everything
    ======================== */
    document.addEventListener('DOMContentLoaded', () => {
        initGlitter();
        initTheme();
        initNavbar();
        initScrollReveal();
        initModelSelector();
        initChat();
    });
})();
