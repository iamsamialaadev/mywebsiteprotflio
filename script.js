/**
 * Clean Architecture Portfolio Implementation - Final Logic Polish
 * 1. APP_CONFIG (Single Source of Truth)
 * 2. Layout Stability (AOS Sync)
 * 3. Scroll Optimization (requestAnimationFrame)
 */

// --- 1. Global Configuration ---
const APP_CONFIG = {
    GITHUB_USER: 'iamsamialaadev',
    VIMEO_USER: 'iamsamialaa',
    ACTIVATION_OFFSET: 300, // Distance from top to trigger section color
    SCROLL_THRESHOLD: 50,  // Distance to add 'scrolled' class to nav
    LOADER_DELAY: 1000      // Minimum visibility for loader
};

// --- 2. Services Layer ---
const ApiService = {
    async fetchVimeoVideos(username) {
        try {
            const url = `https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(`https://vimeo.com/${username}/videos/rss`)}&t=${Date.now()}`;
            const response = await fetch(url);
            const data = await response.json();
            return data.status === 'ok' ? data.items.map(item => ({
                name: item.title,
                id: item.link.split('/').pop()
            })) : [];
        } catch (e) {
            console.error("Vimeo Service Failure:", e);
            return [];
        }
    },

    async fetchGitHubRepos(username) {
        try {
            const response = await fetch(`https://api.github.com/users/${username}/repos?sort=updated&per_page=6`);
            const data = await response.json();
            return Array.isArray(data) ? data.map(repo => ({
                name: repo.name,
                link: repo.html_url,
                desc: repo.description || '',
                lang: repo.language || 'Code'
            })) : [];
        } catch (e) {
            console.error("GitHub Service Failure:", e);
            return [];
        }
    }
};

const ThemeService = {
    get current() { return localStorage.getItem('theme') || 'system'; },
    set(theme) { localStorage.setItem('theme', theme); },
    isDark(theme) {
        return theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    },
    apply(theme) {
        document.documentElement.classList.toggle('dark', this.isDark(theme));
    }
};

const LangService = {
    get current() { return localStorage.getItem('lang') || 'system'; },
    set(lang) { localStorage.setItem('lang', lang); },
    resolve(langState) {
        if (langState === 'system') return navigator.language.startsWith('ar') ? 'ar' : 'en';
        return langState;
    }
};

// --- 3. UI Controller (Alpine.js Orchestrator) ---
function portfolio() {
    return {
        // State
        theme: ThemeService.current,
        langState: LangService.current,
        lang: 'ar',
        dir: 'rtl',
        mobileMenuOpen: false,
        showScrollTop: false,
        formStatus: 'idle',
        activeSection: 'hero',
        loadingVimeo: true,
        loadingGitHub: true,
        vimeoVideos: [],
        githubRepos: [],
        formData: { name: '', email: '', message: '', services: [] },
        ticking: false, // Performance: scroll throttle

        // Computed
        get isDark() { return ThemeService.isDark(this.theme); },
        get t() {
            const source = window.translations || {};
            return source[this.lang] || source['ar'] || {};
        },

        // Actions
        toggleTheme() {
            const options = ['system', 'light', 'dark'];
            this.theme = options[(options.indexOf(this.theme) + 1) % options.length];
            ThemeService.set(this.theme);
            ThemeService.apply(this.theme);
        },

        toggleLang() {
            const options = ['system', 'ar', 'en'];
            this.langState = options[(options.indexOf(this.langState) + 1) % options.length];
            LangService.set(this.langState);
            this.applyLang();
            // --- Logic Polish 2: Sync Layout Changes ---
            this.$nextTick(() => AOS.refresh());
        },

        applyLang() {
            this.lang = LangService.resolve(this.langState);
            this.dir = (this.lang === 'ar') ? 'rtl' : 'ltr';
            document.title = this.t.title || 'Sami Alaa';
        },

        handleImageError(e) {
            e.target.src = 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=800';
            e.target.classList.add('opacity-40');
        },

        async submitForm() {
            if (!this.formData.name || !this.formData.email || !this.formData.message) return;
            const text = this.constructMessage('whatsapp');
            window.open(`https://wa.me/201019598330?text=${encodeURIComponent(text)}`, '_blank');
            this.finalizeForm();
        },

        submitViaEmail() {
            if (!this.formData.name || !this.formData.email || !this.formData.message) return;
            const body = this.constructMessage('email');
            window.open(`mailto:iamsamialaa@gmail.com?subject=Project Inquiry - ${this.formData.name}&body=${encodeURIComponent(body)}`, '_blank');
            this.finalizeForm();
        },

        constructMessage(type) {
            const sText = this.formData.services.length > 0
                ? `\n${this.lang === 'ar' ? 'الخدمات: ' : 'Services: '}${this.formData.services.join(', ')}`
                : '';
            return `${this.lang === 'ar' ? 'مرحباً، أنا ' : 'Hi, I am '}${this.formData.name}\n${this.lang === 'ar' ? 'الإيميل: ' : 'Email: '}${this.formData.email}${sText}\n${this.lang === 'ar' ? 'الرسالة: ' : 'Message: '}${this.formData.message}`;
        },

        finalizeForm() {
            this.formStatus = 'success';
            this.formData = { name: '', email: '', message: '', services: [] };
            setTimeout(() => this.formStatus = 'idle', 5000);
        },

        // --- Logic Polish 3: Optimized Scroll Handling ---
        handleScroll() {
            if (!this.ticking) {
                window.requestAnimationFrame(() => {
                    const y = window.scrollY;
                    this.showScrollTop = y > 500;

                    // Nav Scrolled State
                    const nav = document.getElementById('main-nav');
                    if (nav) nav.classList.toggle('scrolled', y > APP_CONFIG.SCROLL_THRESHOLD);

                    // Progress Bar
                    const progress = document.getElementById("scroll-progress");
                    if (progress) {
                        const height = document.documentElement.scrollHeight - document.documentElement.clientHeight;
                        progress.style.width = (y / height) * 100 + "%";
                    }

                    this.updateActiveSection();
                    this.ticking = false;
                });
                this.ticking = true;
            }
        },

        updateActiveSection() {
            const sections = ['hero', 'about', 'skills', 'portfolio', 'github', 'behance', 'vimeo', 'experience', 'education', 'contact'];

            // Priority: Bottom Detection
            const isAtBottom = (window.innerHeight + window.scrollY) >= (document.body.offsetHeight - 100);
            if (isAtBottom) {
                this.activeSection = 'contact';
                return;
            }

            // Live Precise Detection
            let current = 'hero';
            for (const id of sections) {
                const el = document.getElementById(id);
                if (el) {
                    const rect = el.getBoundingClientRect();
                    if (rect.top <= APP_CONFIG.ACTIVATION_OFFSET) {
                        current = id;
                    }
                }
            }
            this.activeSection = current;
        },

        // Initialization
        init() {
            ThemeService.apply(this.theme);
            this.applyLang();

            // Independent Data Loading using Config
            ApiService.fetchGitHubRepos(APP_CONFIG.GITHUB_USER).then(g => {
                this.githubRepos = g;
                this.loadingGitHub = false;
                this.$nextTick(() => AOS.refresh());
            });

            ApiService.fetchVimeoVideos(APP_CONFIG.VIMEO_USER).then(v => {
                this.vimeoVideos = v;
                this.loadingVimeo = false;
                this.$nextTick(() => AOS.refresh());
            });

            // Loader delay from Config
            const hideLoader = () => {
                setTimeout(() => {
                    const loader = document.getElementById('loader');
                    if (loader) loader.classList.add('hidden');
                }, APP_CONFIG.LOADER_DELAY);
            };
            if (document.readyState === 'complete') hideLoader();
            else window.addEventListener('load', hideLoader);

            window.addEventListener('scroll', () => this.handleScroll(), { passive: true });
            window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
                if (this.theme === 'system') ThemeService.apply('system');
            });

            this.$watch('mobileMenuOpen', value => document.body.style.overflow = value ? 'hidden' : '');

            AOS.init({ duration: 700, once: true, offset: 50, easing: 'ease-out-cubic' });
        }
    };
}
