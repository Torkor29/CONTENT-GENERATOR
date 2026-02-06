// ==================== TRADING CONTENT GENERATOR - MAIN APP ====================

class TradingContentGenerator {
    constructor() {
        this.concepts = {};
        this.news = [];
        this.savedContent = [];
        this.history = [];
        this.selectedConcept = null;
        this.selectedNews = null;
        this.generatedCount = 0;

        this.init();
    }

    async init() {
        await this.loadData();
        this.setupEventListeners();
        this.updateDashboard();
        this.loadSavedContent();
    }

    // ==================== DATA LOADING ====================
    async loadData() {
        try {
            // Charger les concepts
            const conceptsRes = await fetch('/api/concepts');
            this.concepts = await conceptsRes.json();
            
            // Charger les news
            await this.loadNews();
            
            // Charger le calendrier
            await this.loadCalendar();
            
            // Charger les stats
            await this.loadStats();
            
        } catch (error) {
            console.error('Erreur chargement données:', error);
            this.showToast('Erreur de connexion au serveur', 'error');
        }
    }

    async loadNews() {
        try {
            const response = await fetch('/api/news');
            this.news = await response.json();
            this.renderDashboardNews();
            this.renderNewsGrid();
            this.renderNewsSelector();
            document.getElementById('totalNews').textContent = this.news.length;
        } catch (error) {
            console.error('Erreur chargement news:', error);
        }
    }

    async refreshNews() {
        try {
            const response = await fetch('/api/refresh-news', { method: 'POST' });
            const data = await response.json();
            
            if (data.success) {
                await this.loadNews();
                this.showToast(data.message, 'success');
            } else {
                this.showToast('Erreur lors du rafraîchissement', 'error');
            }
        } catch (error) {
            console.error('Erreur refresh news:', error);
            this.showToast('Erreur de connexion', 'error');
        }
    }

    async fetchTrendingTopics() {
        const btn = document.getElementById('fetchTopics');
        const originalContent = btn.innerHTML;
        btn.classList.add('btn-loading');
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> <span>Recherche...</span>';

        try {
            const response = await fetch('/api/fetch-topics');
            const data = await response.json();

            if (data.success) {
                // Mettre à jour les news
                this.news = data.latest_news || [];
                this.renderDashboardNews();
                this.renderNewsGrid();
                this.renderNewsSelector();
                document.getElementById('totalNews').textContent = data.topics_count;

                // Afficher les sujets tendance
                this.renderTrendingTopics(data.trending_subjects);

                this.showToast(data.message, 'success');
            } else {
                this.showToast(data.error || 'Erreur lors de la recherche', 'error');
            }
        } catch (error) {
            console.error('Erreur fetch topics:', error);
            this.showToast('Erreur de connexion', 'error');
        } finally {
            btn.classList.remove('btn-loading');
            btn.innerHTML = originalContent;
        }
    }

    renderTrendingTopics(subjects) {
        const container = document.getElementById('trendingTopics');
        
        if (!subjects || subjects.length === 0) {
            container.innerHTML = '<p class="text-muted">Aucun sujet tendance trouvé</p>';
            return;
        }

        container.innerHTML = subjects.slice(0, 10).map((subject, index) => `
            <div class="trending-item" data-keyword="${subject.keyword}">
                <span class="trending-rank">#${index + 1}</span>
                <span class="trending-keyword">${subject.keyword}</span>
                <span class="trending-count">${subject.count} articles</span>
            </div>
        `).join('');

        // Add click handlers pour générer du contenu sur ce sujet
        container.querySelectorAll('.trending-item').forEach(item => {
            item.addEventListener('click', () => {
                const keyword = item.dataset.keyword;
                this.navigateTo('generator');
                document.querySelector('.source-tab[data-source="custom"]').click();
                document.getElementById('customTopic').value = `Analyse du sujet tendance: ${keyword}`;
                this.showToast(`Sujet "${keyword}" sélectionné`, 'info');
            });
        });
    }

    async loadCalendar() {
        try {
            const response = await fetch('/api/calendar');
            const events = await response.json();
            this.renderCalendarEvents(events);
            this.renderDashboardEvents(events);
            document.getElementById('upcomingEvents').textContent = events.length;
        } catch (error) {
            console.error('Erreur chargement calendrier:', error);
        }
    }

    async loadStats() {
        try {
            const response = await fetch('/api/stats');
            const stats = await response.json();
            document.getElementById('totalConcepts').textContent = stats.totalConcepts;
        } catch (error) {
            console.error('Erreur chargement stats:', error);
        }
    }

    // ==================== EVENT LISTENERS ====================
    setupEventListeners() {
        // Navigation
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                e.preventDefault();
                this.navigateTo(item.dataset.section);
            });
        });

        // Menu toggle mobile
        document.getElementById('menuToggle').addEventListener('click', () => {
            document.querySelector('.sidebar').classList.toggle('open');
        });

        // Quick Generate button
        document.getElementById('quickGenerate').addEventListener('click', () => {
            this.openModal('quickGenerateModal');
        });

        // Quick generate options
        document.querySelectorAll('.quick-option').forEach(btn => {
            btn.addEventListener('click', () => {
                this.quickGenerate(btn.dataset.quick);
                this.closeModal('quickGenerateModal');
            });
        });

        // Quick actions dashboard
        document.querySelectorAll('.quick-action-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                this.handleQuickAction(btn.dataset.action);
            });
        });

        // Refresh news
        document.getElementById('refreshNews').addEventListener('click', async () => {
            const btn = document.getElementById('refreshNews');
            btn.classList.add('btn-loading');
            btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
            
            await this.refreshNews();
            
            btn.classList.remove('btn-loading');
            btn.innerHTML = '<i class="fas fa-sync-alt"></i>';
        });

        // Fetch trending topics
        document.getElementById('fetchTopics').addEventListener('click', async () => {
            await this.fetchTrendingTopics();
        });

        // Refresh trending
        document.getElementById('refreshTrending')?.addEventListener('click', async () => {
            await this.fetchTrendingTopics();
        });

        // Content type selector
        document.querySelectorAll('input[name="contentType"]').forEach(input => {
            input.addEventListener('change', () => {
                document.querySelectorAll('.type-option').forEach(opt => opt.classList.remove('active'));
                input.parentElement.classList.add('active');
            });
        });

        // Source tabs
        document.querySelectorAll('.source-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                document.querySelectorAll('.source-tab').forEach(t => t.classList.remove('active'));
                document.querySelectorAll('.source-content').forEach(c => c.classList.remove('active'));
                tab.classList.add('active');
                document.getElementById(`${tab.dataset.source}Source`).classList.add('active');
            });
        });

        // Category selector
        document.getElementById('conceptCategory').addEventListener('change', (e) => {
            this.populateConceptSelect(e.target.value);
        });

        // Concept selector
        document.getElementById('conceptSelect').addEventListener('change', (e) => {
            this.selectConcept(e.target.value);
        });

        // Generate button
        document.getElementById('generateBtn').addEventListener('click', () => {
            this.generateContent();
        });

        // Copy content
        document.getElementById('copyContent').addEventListener('click', () => {
            this.copyToClipboard();
        });

        // Save content
        document.getElementById('saveContent').addEventListener('click', () => {
            this.saveContent();
        });

        // Regenerate
        document.getElementById('regenerateContent').addEventListener('click', () => {
            this.generateContent();
        });

        // Download image
        document.getElementById('downloadImage').addEventListener('click', () => {
            this.downloadImage();
        });

        // Image checkbox
        document.getElementById('generateImage').addEventListener('change', (e) => {
            const show = e.target.checked ? 'block' : 'none';
            ['imageStyleGroup', 'imageFormatGroup', 'imageAccountGroup', 'imageInstructionsGroup'].forEach(id => {
                const el = document.getElementById(id);
                if (el) el.style.display = show;
            });
        });

        // Concepts filters
        document.querySelectorAll('.concepts-filters .filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.concepts-filters .filter-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.filterConcepts(btn.dataset.category);
            });
        });

        // Difficulty filter
        document.getElementById('difficultyFilter').addEventListener('change', (e) => {
            this.filterConcepts(
                document.querySelector('.concepts-filters .filter-btn.active').dataset.category,
                e.target.value
            );
        });

        // News filters
        document.querySelectorAll('.news-filters .filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.news-filters .filter-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.filterNews(btn.dataset.category);
            });
        });

        // Library tabs
        document.querySelectorAll('.library-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                document.querySelectorAll('.library-tab').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                this.renderLibrary(tab.dataset.tab);
            });
        });

        // Global search
        document.getElementById('globalSearch').addEventListener('input', 
            this.debounce((e) => this.globalSearch(e.target.value), 300)
        );

        // Modal close buttons
        document.querySelectorAll('.modal-close, .modal-close-btn, .modal-overlay').forEach(el => {
            el.addEventListener('click', (e) => {
                if (e.target === el) {
                    const modal = el.closest('.modal');
                    if (modal) modal.classList.remove('active');
                }
            });
        });

        // Generate from concept modal
        document.getElementById('generateFromConcept').addEventListener('click', () => {
            this.closeModal('conceptModal');
            this.navigateTo('generator');
            // Set the concept in the generator
            if (this.selectedConcept) {
                const category = this.findConceptCategory(this.selectedConcept.id);
                if (category) {
                    document.getElementById('conceptCategory').value = category;
                    this.populateConceptSelect(category);
                    setTimeout(() => {
                        document.getElementById('conceptSelect').value = this.selectedConcept.id;
                        this.updateConceptPreview();
                    }, 100);
                }
            }
        });

        // Initialize
        this.populateConceptSelect('trading_basics');
        this.renderConceptsGrid();
        this.renderTrendingConcepts();
    }

    // ==================== NAVIGATION ====================
    navigateTo(section) {
        // Update nav
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.toggle('active', item.dataset.section === section);
        });

        // Update sections
        document.querySelectorAll('.section').forEach(sec => {
            sec.classList.toggle('active', sec.id === `${section}Section`);
        });

        // Close mobile menu
        document.querySelector('.sidebar').classList.remove('open');
    }

    // ==================== RENDERING ====================
    renderDashboardNews() {
        const container = document.getElementById('dashboardNews');
        if (this.news.length === 0) {
            container.innerHTML = '<p class="text-muted">Aucune actualité disponible</p>';
            return;
        }

        container.innerHTML = this.news.slice(0, 5).map(item => `
            <div class="news-item" data-link="${item.link}">
                <span class="news-badge">${item.category}</span>
                <div class="news-content">
                    <div class="news-title">${this.escapeHtml(item.title)}</div>
                    <div class="news-meta">
                        <span>${item.source}</span>
                        <span>${this.formatDate(item.pubDate)}</span>
                    </div>
                </div>
            </div>
        `).join('');

        // Add click handlers
        container.querySelectorAll('.news-item').forEach((item, index) => {
            item.addEventListener('click', () => {
                this.selectedNews = this.news[index];
                this.navigateTo('generator');
                document.querySelector('.source-tab[data-source="news"]').click();
            });
        });
    }

    renderNewsGrid() {
        const container = document.getElementById('newsGrid');
        if (this.news.length === 0) {
            container.innerHTML = '<p class="text-muted">Aucune actualité disponible</p>';
            return;
        }

        container.innerHTML = this.news.map((item, index) => `
            <div class="news-card" data-category="${item.category}">
                <div class="news-card-header">
                    <span class="news-card-source">${item.source}</span>
                    <span class="news-card-time">${this.formatDate(item.pubDate)}</span>
                </div>
                <h4>${this.escapeHtml(item.title)}</h4>
                <p>${this.escapeHtml(item.description?.slice(0, 150) || '')}...</p>
                <div class="news-card-actions">
                    <button class="btn btn-secondary" onclick="window.open('${item.link}', '_blank')">
                        <i class="fas fa-external-link-alt"></i> Lire
                    </button>
                    <button class="btn btn-primary generate-from-news" data-index="${index}">
                        <i class="fas fa-magic"></i> Analyser
                    </button>
                </div>
            </div>
        `).join('');

        // Add click handlers
        container.querySelectorAll('.generate-from-news').forEach(btn => {
            btn.addEventListener('click', () => {
                this.selectedNews = this.news[parseInt(btn.dataset.index)];
                this.navigateTo('generator');
                document.querySelector('.source-tab[data-source="news"]').click();
                this.highlightSelectedNews();
            });
        });
    }

    renderNewsSelector() {
        const container = document.getElementById('newsSelector');
        if (this.news.length === 0) {
            container.innerHTML = '<p class="text-muted">Aucune actualité disponible</p>';
            return;
        }

        container.innerHTML = this.news.slice(0, 20).map((item, index) => `
            <div class="news-item ${this.selectedNews === item ? 'selected' : ''}" data-index="${index}">
                <span class="news-badge">${item.category}</span>
                <div class="news-content">
                    <div class="news-title">${this.escapeHtml(item.title)}</div>
                    <div class="news-meta">
                        <span>${item.source}</span>
                        <span>${this.formatDate(item.pubDate)}</span>
                    </div>
                </div>
            </div>
        `).join('');

        // Add click handlers
        container.querySelectorAll('.news-item').forEach((item, index) => {
            item.addEventListener('click', () => {
                container.querySelectorAll('.news-item').forEach(i => i.classList.remove('selected'));
                item.classList.add('selected');
                this.selectedNews = this.news[index];
            });
        });
    }

    highlightSelectedNews() {
        if (!this.selectedNews) return;
        const container = document.getElementById('newsSelector');
        const index = this.news.indexOf(this.selectedNews);
        if (index >= 0) {
            container.querySelectorAll('.news-item').forEach((item, i) => {
                item.classList.toggle('selected', i === index);
            });
        }
    }

    renderTrendingConcepts() {
        const container = document.getElementById('trendingConcepts');
        const allConcepts = [
            ...this.concepts.trading_basics || [],
            ...this.concepts.macroeconomics || [],
            ...this.concepts.microeconomics || []
        ];

        // Shuffle and take 10
        const shuffled = allConcepts.sort(() => 0.5 - Math.random()).slice(0, 10);

        container.innerHTML = shuffled.map(c => `
            <span class="concept-chip" data-id="${c.id}">${c.term}</span>
        `).join('');

        container.querySelectorAll('.concept-chip').forEach(chip => {
            chip.addEventListener('click', () => {
                const concept = allConcepts.find(c => c.id === chip.dataset.id);
                if (concept) {
                    this.selectedConcept = concept;
                    this.openConceptModal(concept);
                }
            });
        });
    }

    renderDashboardEvents(events) {
        const container = document.getElementById('dashboardEvents');
        container.innerHTML = events.slice(0, 4).map(event => `
            <div class="event-item ${event.impact}">
                <span class="event-date">${this.formatShortDate(event.date)}</span>
                <span class="event-name">${event.event}</span>
                <span class="event-currency">${event.currency}</span>
            </div>
        `).join('');
    }

    renderCalendarEvents(events) {
        const container = document.getElementById('calendarEvents');
        container.innerHTML = events.map(event => `
            <div class="calendar-event ${event.impact}">
                <span class="calendar-event-date">${this.formatShortDate(event.date)}</span>
                <span class="calendar-event-name">${event.event}</span>
                <span class="calendar-event-impact">${event.impact.toUpperCase()}</span>
                <span class="calendar-event-currency">${event.currency}</span>
            </div>
        `).join('');
    }

    renderConceptsGrid(category = 'all', difficulty = 'all') {
        const container = document.getElementById('conceptsGrid');
        let allConcepts = [];

        if (category === 'all') {
            allConcepts = [
                ...(this.concepts.trading_basics || []).map(c => ({ ...c, sourceCategory: 'trading_basics' })),
                ...(this.concepts.macroeconomics || []).map(c => ({ ...c, sourceCategory: 'macroeconomics' })),
                ...(this.concepts.microeconomics || []).map(c => ({ ...c, sourceCategory: 'microeconomics' }))
            ];
        } else {
            allConcepts = (this.concepts[category] || []).map(c => ({ ...c, sourceCategory: category }));
        }

        if (difficulty !== 'all') {
            allConcepts = allConcepts.filter(c => c.difficulty === difficulty);
        }

        container.innerHTML = allConcepts.map(concept => `
            <div class="concept-card" data-id="${concept.id}" data-category="${concept.sourceCategory}">
                <div class="concept-card-header">
                    <h4>${concept.term}</h4>
                    <span class="difficulty-badge ${concept.difficulty || 'débutant'}">${concept.difficulty || 'débutant'}</span>
                </div>
                <p>${concept.definition}</p>
                <div class="concept-card-footer">
                    <span class="concept-category">${concept.category || ''}</span>
                    <div class="concept-card-actions">
                        <button class="btn btn-icon view-concept" title="Voir détails">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button class="btn btn-icon generate-concept" title="Générer contenu">
                            <i class="fas fa-magic"></i>
                        </button>
                    </div>
                </div>
            </div>
        `).join('');

        // Add click handlers
        container.querySelectorAll('.concept-card').forEach(card => {
            const conceptId = card.dataset.id;
            const categoryKey = card.dataset.category;
            const concept = this.concepts[categoryKey]?.find(c => c.id === conceptId);

            card.querySelector('.view-concept')?.addEventListener('click', (e) => {
                e.stopPropagation();
                if (concept) this.openConceptModal(concept);
            });

            card.querySelector('.generate-concept')?.addEventListener('click', (e) => {
                e.stopPropagation();
                if (concept) {
                    this.selectedConcept = concept;
                    this.navigateTo('generator');
                    document.getElementById('conceptCategory').value = categoryKey;
                    this.populateConceptSelect(categoryKey);
                    setTimeout(() => {
                        document.getElementById('conceptSelect').value = conceptId;
                        this.updateConceptPreview();
                    }, 100);
                }
            });

            card.addEventListener('click', () => {
                if (concept) this.openConceptModal(concept);
            });
        });
    }

    filterConcepts(category, difficulty = document.getElementById('difficultyFilter').value) {
        this.renderConceptsGrid(category, difficulty);
    }

    filterNews(category) {
        const cards = document.querySelectorAll('#newsGrid .news-card');
        cards.forEach(card => {
            if (category === 'all' || card.dataset.category === category) {
                card.style.display = 'block';
            } else {
                card.style.display = 'none';
            }
        });
    }

    populateConceptSelect(category) {
        const select = document.getElementById('conceptSelect');
        const concepts = this.concepts[category] || [];

        select.innerHTML = concepts.map(c => 
            `<option value="${c.id}">${c.term}</option>`
        ).join('');

        if (concepts.length > 0) {
            this.selectConcept(concepts[0].id);
        }
    }

    selectConcept(conceptId) {
        const category = document.getElementById('conceptCategory').value;
        const concepts = this.concepts[category] || [];
        this.selectedConcept = concepts.find(c => c.id === conceptId);
        this.updateConceptPreview();
    }

    updateConceptPreview() {
        const preview = document.getElementById('conceptPreview');
        if (!this.selectedConcept) {
            preview.innerHTML = '<p>Sélectionnez un concept</p>';
            return;
        }

        preview.innerHTML = `
            <h4>${this.selectedConcept.term}</h4>
            <p>${this.selectedConcept.definition}</p>
            <p class="example"><strong>Exemple:</strong> ${this.selectedConcept.example}</p>
        `;
    }

    openConceptModal(concept) {
        this.selectedConcept = concept;
        document.getElementById('conceptModalTitle').textContent = concept.term;
        document.getElementById('conceptModalBody').innerHTML = `
            <div class="concept-detail">
                <div class="concept-detail-header">
                    <span class="difficulty-badge ${concept.difficulty || 'débutant'}">${concept.difficulty || 'débutant'}</span>
                    <span class="concept-category">${concept.category || ''}</span>
                </div>
                <h4>Définition</h4>
                <p>${concept.definition}</p>
                <h4>Exemple</h4>
                <p>${concept.example}</p>
                ${concept.keywords ? `
                    <h4>Mots-clés</h4>
                    <div class="concept-chips">
                        ${concept.keywords.map(k => `<span class="concept-chip">${k}</span>`).join('')}
                    </div>
                ` : ''}
            </div>
        `;
        this.openModal('conceptModal');
    }

    findConceptCategory(conceptId) {
        for (const [key, concepts] of Object.entries(this.concepts)) {
            if (Array.isArray(concepts) && concepts.some(c => c.id === conceptId)) {
                return key;
            }
        }
        return null;
    }

    // ==================== CONTENT GENERATION ====================
    async generateContent() {
        const contentType = document.querySelector('input[name="contentType"]:checked').value;
        const activeSource = document.querySelector('.source-tab.active').dataset.source;
        const tone = document.getElementById('toneSelect').value;
        const language = document.getElementById('languageSelect').value;
        const model = document.getElementById('modelSelect')?.value || 'gemini-1.5-pro';
        const generateImage = document.getElementById('generateImage').checked;
        const imageStyle = document.getElementById('imageStyle').value;
        const imageFormat = document.getElementById('imageFormat')?.value || 'landscape';

        let payload = {
            type: contentType,
            tone: tone,
            language: language,
            model: model
        };

        // Set source data
        const promptInstructions = document.getElementById('promptInstructions')?.value?.trim() || '';
        if (activeSource === 'concept' && this.selectedConcept) {
            payload.concept = this.selectedConcept;
            payload.topic = this.selectedConcept.term;
            payload.customPrompt = promptInstructions;
        } else if (activeSource === 'news' && this.selectedNews) {
            payload.newsItem = this.selectedNews;
            payload.topic = this.selectedNews.title;
            payload.customPrompt = promptInstructions;
        } else if (activeSource === 'custom') {
            payload.topic = document.getElementById('customTopic').value;
            const customDetails = document.getElementById('customPrompt').value?.trim() || '';
            payload.customPrompt = [customDetails, promptInstructions].filter(Boolean).join('\n\n');
        } else {
            payload.customPrompt = promptInstructions;
        }

        if (!payload.topic && !payload.concept && !payload.newsItem) {
            this.showToast('Veuillez sélectionner un sujet', 'error');
            return;
        }

        // Show loading
        const btn = document.getElementById('generateBtn');
        btn.classList.add('btn-loading');
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Génération...';

        try {
            const response = await fetch('/api/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const data = await response.json();

            if (data.success) {
                this.displayGeneratedContent(data.content, contentType);
                this.generatedCount++;
                document.getElementById('generatedCount').textContent = this.generatedCount;
                
                // Add to history
                this.history.unshift({
                    type: contentType,
                    content: data.content,
                    date: new Date().toISOString()
                });

                // Generate image if requested
                if (generateImage) {
                    const topicForImage = payload.topic || this.selectedConcept?.term || this.selectedNews?.title || document.getElementById('customTopic')?.value;
                    const accountHandle = document.getElementById('imageAccountHandle')?.value?.trim() || 'WENBOT_TRADING';
                    const imageInstructions = document.getElementById('imageInstructions')?.value?.trim() || '';
                    await this.generateImage(imageStyle, imageFormat, contentType, topicForImage, accountHandle, imageInstructions);
                }

                // Message selon le mode
                if (data.demo_mode) {
                    this.showToast('Contenu généré (Mode démo)', 'info');
                    if (data.message) {
                        setTimeout(() => this.showToast(data.message, 'info'), 1500);
                    }
                } else {
                    const modelName = data.model ? data.model.replace('gemini-', 'Gemini ').replace('-', ' ') : data.provider;
                    this.showToast(`Contenu généré avec ${modelName}!`, 'success');
                }
            } else {
                this.showToast(data.error || 'Erreur de génération', 'error');
            }
        } catch (error) {
            console.error('Erreur:', error);
            this.showToast('Erreur de connexion', 'error');
        } finally {
            btn.classList.remove('btn-loading');
            btn.innerHTML = '<i class="fas fa-magic"></i> Générer le contenu';
        }
    }

    displayGeneratedContent(content, type) {
        const container = document.getElementById('outputContent');
        document.getElementById('outputMeta').style.display = 'flex';
        
        // Format content based on type
        let formattedContent = content;
        if (type === 'thread') {
            // Split into tweets
            const tweets = content.split(/\n\n+/).filter(t => t.trim());
            formattedContent = tweets.map(tweet => 
                `<div class="tweet">${this.escapeHtml(tweet)}</div>`
            ).join('');
        } else {
            formattedContent = `<div class="output-text">${this.escapeHtml(content).replace(/\n/g, '<br>')}</div>`;
        }

        container.innerHTML = formattedContent;

        // Update counts
        document.getElementById('charCount').textContent = content.length;
        document.getElementById('wordCount').textContent = content.split(/\s+/).length;
    }

    async generateImage(style, format = 'landscape', contentType = '', topicForImage = '', accountHandle = 'WENBOT_TRADING', imageInstructions = '') {
        const imageCard = document.getElementById('imageCard');
        const imagePreview = document.getElementById('imagePreview');
        
        imageCard.style.display = 'block';
        imagePreview.innerHTML = '<div class="loading"><i class="fas fa-spinner fa-spin"></i> Génération de l\'image X/Twitter...</div>';

        try {
            // Pour tweet/thread : texte en anglais sur l'image
            const useEnglish = (contentType === 'tweet' || contentType === 'thread');
            let concept = this.selectedConcept;
            let customTopic = topicForImage || document.getElementById('customTopic')?.value || '';

            if (useEnglish && (concept || customTopic)) {
                try {
                    const translateRes = await fetch('/api/translate-to-english', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            term: concept?.term || customTopic || this.selectedNews?.title,
                            definition: concept?.definition || '',
                            example: concept?.example || '',
                            category: concept?.category || '',
                            difficulty: concept?.difficulty || ''
                        })
                    });
                    const translated = await translateRes.json();
                    concept = concept ? {
                        ...concept,
                        term: translated.term || concept.term,
                        definition: translated.definition || concept.definition,
                        example: translated.example || concept.example,
                        category: translated.category || concept.category,
                        difficulty: translated.difficulty || concept.difficulty
                    } : {
                        term: translated.term || customTopic,
                        definition: translated.definition || '',
                        example: translated.example || '',
                        category: translated.category || '',
                        difficulty: translated.difficulty || ''
                    };
                    if (customTopic && !concept.term) concept.term = translated.term || customTopic;
                } catch (e) {
                    console.warn('Traduction ignorée:', e);
                }
            }

            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            
            // Formats X/Twitter officiels
            const formats = {
                landscape: { width: 1200, height: 675 },   // 16:9 - Recommandé
                square: { width: 1080, height: 1080 },     // 1:1 - Carré
                portrait: { width: 1080, height: 1350 }    // 4:5 - Portrait
            };
            
            const { width, height } = formats[format] || formats.landscape;
            canvas.width = width;
            canvas.height = height;

            // Styles professionnels
            const styles = {
                professional: {
                    bgGradient: ['#0a0a1a', '#1a1a3a'],
                    accent: '#3b82f6',
                    secondary: '#8b5cf6',
                    text: '#ffffff'
                },
                modern: {
                    bgGradient: ['#0f172a', '#1e293b'],
                    accent: '#06b6d4',
                    secondary: '#22d3ee',
                    text: '#ffffff'
                },
                crypto: {
                    bgGradient: ['#0c0c0c', '#1a1a1a'],
                    accent: '#f7931a',
                    secondary: '#ff6b00',
                    text: '#ffffff'
                },
                forex: {
                    bgGradient: ['#0d1b2a', '#1b263b'],
                    accent: '#00d4aa',
                    secondary: '#00f5d4',
                    text: '#ffffff'
                },
                education: {
                    bgGradient: ['#1a1a2e', '#16213e'],
                    accent: '#10b981',
                    secondary: '#34d399',
                    text: '#ffffff'
                },
                dark: {
                    bgGradient: ['#000000', '#111111'],
                    accent: '#ffffff',
                    secondary: '#888888',
                    text: '#ffffff'
                }
            };

            const s = styles[style] || styles.professional;
            if (!concept) concept = this.selectedConcept;
            if (!customTopic) customTopic = document.getElementById('customTopic')?.value || '';
            const isSquare = format === 'square';
            const isPortrait = format === 'portrait';

            // Fond dégradé diagonal
            const gradient = ctx.createLinearGradient(0, 0, width, height);
            gradient.addColorStop(0, s.bgGradient[0]);
            gradient.addColorStop(1, s.bgGradient[1]);
            ctx.fillStyle = gradient;
            ctx.fillRect(0, 0, width, height);

            // Motif grille subtile
            ctx.strokeStyle = 'rgba(255,255,255,0.02)';
            ctx.lineWidth = 1;
            const gridSize = 50;
            for (let i = 0; i < width; i += gridSize) {
                ctx.beginPath();
                ctx.moveTo(i, 0);
                ctx.lineTo(i, height);
                ctx.stroke();
            }
            for (let i = 0; i < height; i += gridSize) {
                ctx.beginPath();
                ctx.moveTo(0, i);
                ctx.lineTo(width, i);
                ctx.stroke();
            }

            // Cercles décoratifs avec dégradé
            const circleGradient = ctx.createRadialGradient(width * 0.85, height * 0.15, 0, width * 0.85, height * 0.15, 250);
            circleGradient.addColorStop(0, s.accent + '20');
            circleGradient.addColorStop(1, 'transparent');
            ctx.fillStyle = circleGradient;
            ctx.beginPath();
            ctx.arc(width * 0.85, height * 0.15, 250, 0, Math.PI * 2);
            ctx.fill();

            const circleGradient2 = ctx.createRadialGradient(width * 0.1, height * 0.9, 0, width * 0.1, height * 0.9, 200);
            circleGradient2.addColorStop(0, s.secondary + '15');
            circleGradient2.addColorStop(1, 'transparent');
            ctx.fillStyle = circleGradient2;
            ctx.beginPath();
            ctx.arc(width * 0.1, height * 0.9, 200, 0, Math.PI * 2);
            ctx.fill();

            // Barre d'accent verticale
            const accentGradient = ctx.createLinearGradient(0, 0, 0, height * 0.3);
            accentGradient.addColorStop(0, s.accent);
            accentGradient.addColorStop(1, s.secondary);
            ctx.fillStyle = accentGradient;
            ctx.fillRect(50, 50, 6, isPortrait ? 150 : 100);

            // Marges adaptatives
            const marginX = 70;
            const marginY = isSquare ? 80 : 60;
            const titleY = isSquare ? 150 : (isPortrait ? 180 : 120);
            const maxTextWidth = width - marginX * 2;

            // Titre principal
            const title = concept?.term || customTopic || 'Trading Education';
            const titleSize = isSquare ? 58 : (isPortrait ? 54 : 48);
            ctx.fillStyle = s.text;
            ctx.font = `bold ${titleSize}px "Segoe UI", Inter, Arial, sans-serif`;
            
            // Wrap title si nécessaire
            const titleLines = this.wrapText(ctx, title.toUpperCase(), maxTextWidth);
            let currentY = titleY;
            titleLines.forEach((line, i) => {
                if (i < 2) { // Max 2 lignes pour le titre
                    ctx.fillText(line, marginX, currentY);
                    currentY += titleSize + 10;
                }
            });

            // Définition
            const defStartY = currentY + 30;
            if (concept?.definition) {
                ctx.font = `400 ${isSquare ? 26 : 24}px "Segoe UI", Inter, Arial, sans-serif`;
                ctx.fillStyle = 'rgba(255,255,255,0.85)';
                
                const defLines = this.wrapText(ctx, concept.definition, maxTextWidth);
                const maxDefLines = isPortrait ? 6 : (isSquare ? 5 : 4);
                defLines.slice(0, maxDefLines).forEach((line, i) => {
                    ctx.fillText(line, marginX, defStartY + i * 36);
                });
            }

            // Exemple avec icône
            const exampleY = isPortrait ? height - 350 : (isSquare ? height - 280 : height - 180);
            if (concept?.example && (isSquare || isPortrait || height > 600)) {
                ctx.fillStyle = s.accent + '30';
                this.roundRect(ctx, marginX - 15, exampleY - 35, maxTextWidth + 30, isPortrait ? 120 : 90, 12);
                ctx.fill();
                
                ctx.font = `italic ${isSquare ? 20 : 18}px "Segoe UI", Inter, Arial, sans-serif`;
                ctx.fillStyle = 'rgba(255,255,255,0.75)';
                const exampleText = '💡 ' + concept.example;
                const exLines = this.wrapText(ctx, exampleText, maxTextWidth - 10);
                exLines.slice(0, isPortrait ? 4 : 2).forEach((line, i) => {
                    ctx.fillText(line, marginX, exampleY + i * 28);
                });
            }

            // Badges en bas
            const badgeY = height - 90;
            let badgeX = marginX;

            // Catégorie badge
            if (concept?.category) {
                ctx.fillStyle = s.accent;
                const catText = concept.category.toUpperCase();
                ctx.font = 'bold 14px "Segoe UI", Inter, Arial, sans-serif';
                const catWidth = ctx.measureText(catText).width + 28;
                this.roundRect(ctx, badgeX, badgeY, catWidth, 32, 16);
                ctx.fill();
                ctx.fillStyle = '#ffffff';
                ctx.fillText(catText, badgeX + 14, badgeY + 21);
                badgeX += catWidth + 12;
            }

            // Difficulté badge (supporte FR et EN)
            if (concept?.difficulty) {
                const diffColors = {
                    'débutant': '#22c55e', 'beginner': '#22c55e',
                    'intermédiaire': '#eab308', 'intermediate': '#eab308',
                    'avancé': '#ef4444', 'advanced': '#ef4444'
                };
                const diffKey = concept.difficulty.toLowerCase();
                ctx.fillStyle = diffColors[diffKey] || s.secondary;
                const diffText = concept.difficulty.toUpperCase();
                ctx.font = 'bold 14px "Segoe UI", Inter, Arial, sans-serif';
                const diffWidth = ctx.measureText(diffText).width + 28;
                this.roundRect(ctx, badgeX, badgeY, diffWidth, 32, 16);
                ctx.fill();
                ctx.fillStyle = '#ffffff';
                ctx.fillText(diffText, badgeX + 14, badgeY + 21);
            }

            // Watermark / Branding en bas à droite
            ctx.fillStyle = 'rgba(255,255,255,0.35)';
            ctx.font = '13px "Segoe UI", Inter, Arial, sans-serif';
            const handle = (accountHandle || 'WENBOT_TRADING').replace(/^@/, '');
            const brandText = '@' + handle;
            const brandWidth = ctx.measureText(brandText).width;
            ctx.fillText(brandText, width - brandWidth - marginX, height - 30);

            // Instructions personnalisées (ligne optionnelle au-dessus du watermark)
            if (imageInstructions) {
                ctx.font = 'italic 12px "Segoe UI", Inter, Arial, sans-serif';
                ctx.fillStyle = 'rgba(255,255,255,0.5)';
                const instLines = this.wrapText(ctx, imageInstructions, maxTextWidth);
                const instY = height - 40;
                instLines.slice(0, 2).forEach((line, i) => {
                    ctx.fillText(line, marginX, instY + i * 18);
                });
            }

            // Ligne d'accent en bas
            const lineGradient = ctx.createLinearGradient(0, 0, width, 0);
            lineGradient.addColorStop(0, s.accent);
            lineGradient.addColorStop(0.5, s.secondary);
            lineGradient.addColorStop(1, s.accent);
            ctx.strokeStyle = lineGradient;
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(0, height - 4);
            ctx.lineTo(width, height - 4);
            ctx.stroke();

            // Convertir en image
            const imageData = canvas.toDataURL('image/png', 1.0);
            imagePreview.innerHTML = `
                <img src="${imageData}" alt="Image X/Twitter" id="generatedImage">
                <div class="image-info">
                    <span><i class="fas fa-ruler-combined"></i> ${width}x${height}px</span>
                    <span><i class="fab fa-x-twitter"></i> Format ${format}</span>
                </div>
            `;
            
            this.showToast(`Image ${width}x${height} générée!`, 'success');

        } catch (error) {
            console.error('Erreur image:', error);
            imagePreview.innerHTML = '<p class="text-muted">Erreur de génération d\'image</p>';
        }
    }

    // Helper pour wrap text
    wrapText(ctx, text, maxWidth) {
        const words = text.split(' ');
        const lines = [];
        let currentLine = '';

        words.forEach(word => {
            const testLine = currentLine + word + ' ';
            const metrics = ctx.measureText(testLine);
            if (metrics.width > maxWidth && currentLine !== '') {
                lines.push(currentLine.trim());
                currentLine = word + ' ';
            } else {
                currentLine = testLine;
            }
        });
        lines.push(currentLine.trim());
        return lines;
    }

    // Helper pour rectangles arrondis
    roundRect(ctx, x, y, width, height, radius) {
        ctx.beginPath();
        ctx.moveTo(x + radius, y);
        ctx.lineTo(x + width - radius, y);
        ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
        ctx.lineTo(x + width, y + height - radius);
        ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
        ctx.lineTo(x + radius, y + height);
        ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
        ctx.lineTo(x, y + radius);
        ctx.quadraticCurveTo(x, y, x + radius, y);
        ctx.closePath();
    }

    // ==================== QUICK ACTIONS ====================
    handleQuickAction(action) {
        this.navigateTo('generator');
        
        switch (action) {
            case 'tweet-concept':
                document.querySelector('input[name="contentType"][value="tweet"]').click();
                document.querySelector('.source-tab[data-source="concept"]').click();
                break;
            case 'thread-education':
                document.querySelector('input[name="contentType"][value="thread"]').click();
                document.querySelector('.source-tab[data-source="concept"]').click();
                break;
            case 'news-analysis':
                document.querySelector('input[name="contentType"][value="analysis"]').click();
                document.querySelector('.source-tab[data-source="news"]').click();
                break;
            case 'article':
                document.querySelector('input[name="contentType"][value="article"]').click();
                break;
        }
    }

    async quickGenerate(type) {
        let payload = { language: 'français' };

        switch (type) {
            case 'random-concept':
                const allConcepts = [
                    ...this.concepts.trading_basics || [],
                    ...this.concepts.macroeconomics || [],
                    ...this.concepts.microeconomics || []
                ];
                const randomConcept = allConcepts[Math.floor(Math.random() * allConcepts.length)];
                payload.type = 'tweet';
                payload.concept = randomConcept;
                break;

            case 'latest-news':
                if (this.news.length > 0) {
                    payload.type = 'analysis';
                    payload.newsItem = this.news[0];
                }
                break;

            case 'daily-tip':
                payload.type = 'tweet';
                payload.customPrompt = 'Génère une astuce de trading du jour, pratique et actionnable';
                break;

            case 'thread-beginner':
                const beginnerConcepts = (this.concepts.trading_basics || []).filter(c => c.difficulty === 'débutant');
                if (beginnerConcepts.length > 0) {
                    payload.type = 'thread';
                    payload.concept = beginnerConcepts[Math.floor(Math.random() * beginnerConcepts.length)];
                }
                break;
        }

        this.navigateTo('generator');
        
        // Show loading
        const outputContent = document.getElementById('outputContent');
        outputContent.innerHTML = '<div class="loading"><i class="fas fa-spinner fa-spin"></i> Génération rapide en cours...</div>';

        try {
            const response = await fetch('/api/generate', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const data = await response.json();
            if (data.success) {
                this.displayGeneratedContent(data.content, payload.type);
                this.generatedCount++;
                document.getElementById('generatedCount').textContent = this.generatedCount;
                this.showToast('Contenu généré!', 'success');
            }
        } catch (error) {
            console.error('Erreur:', error);
            outputContent.innerHTML = '<div class="output-placeholder"><i class="fas fa-exclamation-triangle"></i><p>Erreur de génération</p></div>';
        }
    }

    // ==================== LIBRARY ====================
    loadSavedContent() {
        const saved = localStorage.getItem('savedContent');
        if (saved) {
            this.savedContent = JSON.parse(saved);
        }
    }

    saveContent() {
        const content = document.getElementById('outputContent').textContent;
        if (!content || content.includes('Sélectionnez')) {
            this.showToast('Aucun contenu à sauvegarder', 'error');
            return;
        }

        const contentType = document.querySelector('input[name="contentType"]:checked').value;
        
        this.savedContent.unshift({
            type: contentType,
            content: content,
            date: new Date().toISOString()
        });

        localStorage.setItem('savedContent', JSON.stringify(this.savedContent));
        this.showToast('Contenu sauvegardé!', 'success');
    }

    renderLibrary(tab) {
        const container = document.getElementById('libraryContent');
        const items = tab === 'saved' ? this.savedContent : this.history;

        if (items.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-folder-open"></i>
                    <p>${tab === 'saved' ? 'Aucun contenu sauvegardé' : 'Aucun historique'}</p>
                    <small>${tab === 'saved' ? 'Les contenus que vous sauvegardez apparaîtront ici' : 'Vos générations apparaîtront ici'}</small>
                </div>
            `;
            return;
        }

        container.innerHTML = items.map((item, index) => `
            <div class="saved-item">
                <div class="saved-item-header">
                    <span class="saved-item-type">${item.type}</span>
                    <span class="saved-item-date">${this.formatDate(item.date)}</span>
                </div>
                <div class="saved-item-content">${this.escapeHtml(item.content.slice(0, 300))}${item.content.length > 300 ? '...' : ''}</div>
                <div class="saved-item-actions" style="margin-top: 12px;">
                    <button class="btn btn-secondary btn-sm" onclick="app.copyText('${this.escapeHtml(item.content).replace(/'/g, "\\'")}')">
                        <i class="fas fa-copy"></i> Copier
                    </button>
                    ${tab === 'saved' ? `
                        <button class="btn btn-secondary btn-sm" onclick="app.deleteSaved(${index})">
                            <i class="fas fa-trash"></i> Supprimer
                        </button>
                    ` : ''}
                </div>
            </div>
        `).join('');
    }

    deleteSaved(index) {
        this.savedContent.splice(index, 1);
        localStorage.setItem('savedContent', JSON.stringify(this.savedContent));
        this.renderLibrary('saved');
        this.showToast('Contenu supprimé', 'info');
    }

    // ==================== UTILITIES ====================
    copyToClipboard() {
        const content = document.getElementById('outputContent').textContent;
        if (content && !content.includes('Sélectionnez')) {
            navigator.clipboard.writeText(content);
            this.showToast('Copié dans le presse-papier!', 'success');
        }
    }

    copyText(text) {
        navigator.clipboard.writeText(text);
        this.showToast('Copié!', 'success');
    }

    downloadImage() {
        const img = document.querySelector('#imagePreview img');
        if (img) {
            const link = document.createElement('a');
            link.download = `trading-content-${Date.now()}.png`;
            link.href = img.src;
            link.click();
        }
    }

    async globalSearch(query) {
        if (!query || query.length < 2) return;

        try {
            const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
            const results = await response.json();
            
            if (results.length > 0) {
                // Navigate to concepts and show results
                this.navigateTo('concepts');
                // Filter to show only matching
                const container = document.getElementById('conceptsGrid');
                container.innerHTML = results.map(concept => `
                    <div class="concept-card" data-id="${concept.id}" data-category="${concept.sourceCategory}">
                        <div class="concept-card-header">
                            <h4>${concept.term}</h4>
                            <span class="difficulty-badge ${concept.difficulty || 'débutant'}">${concept.difficulty || 'débutant'}</span>
                        </div>
                        <p>${concept.definition}</p>
                    </div>
                `).join('');
            }
        } catch (error) {
            console.error('Erreur recherche:', error);
        }
    }

    updateDashboard() {
        // Stats are loaded via API
    }

    openModal(modalId) {
        document.getElementById(modalId).classList.add('active');
    }

    closeModal(modalId) {
        document.getElementById(modalId).classList.remove('active');
    }

    showToast(message, type = 'info') {
        const container = document.getElementById('toastContainer');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        const icons = {
            success: 'fa-check-circle',
            error: 'fa-exclamation-circle',
            info: 'fa-info-circle'
        };

        toast.innerHTML = `
            <i class="fas ${icons[type] || icons.info}"></i>
            <span>${message}</span>
        `;

        container.appendChild(toast);

        setTimeout(() => {
            toast.style.animation = 'toastSlide 0.3s ease reverse';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    formatDate(dateStr) {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        const now = new Date();
        const diff = now - date;
        
        if (diff < 60000) return 'À l\'instant';
        if (diff < 3600000) return `Il y a ${Math.floor(diff / 60000)} min`;
        if (diff < 86400000) return `Il y a ${Math.floor(diff / 3600000)}h`;
        
        return date.toLocaleDateString('fr-FR', {
            day: 'numeric',
            month: 'short'
        });
    }

    formatShortDate(dateStr) {
        const date = new Date(dateStr);
        return date.toLocaleDateString('fr-FR', {
            weekday: 'short',
            day: 'numeric',
            month: 'short'
        });
    }

    escapeHtml(text) {
        if (!text) return '';
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }
}

// Initialize app
const app = new TradingContentGenerator();
