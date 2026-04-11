// ============================================
// SafeEdu Pro — Application Logic
// ============================================

const state = {
    categories: [],
    conditions: {},
    employeeRanges: [],
    selectedMainCategory: null,
    selectedSubCategory: null,
    selectedEmployeeCount: null,
    selectedConditions: [],
    autoConditions: [],
    lastSearchResults: null,
    lastSearchInfo: null,
};

// ── Initialization ──
document.addEventListener('DOMContentLoaded', async () => {
    await Promise.all([
        loadCategories(),
        loadConditions(),
        loadEmployeeRanges(),
    ]);
});

async function loadCategories() {
    const res = await fetch('/api/categories');
    state.categories = await res.json();
}

async function loadConditions() {
    const res = await fetch('/api/conditions');
    state.conditions = await res.json();
}

async function loadEmployeeRanges() {
    const res = await fetch('/api/employee-ranges');
    state.employeeRanges = await res.json();
}

// ── Hero → Search Transition ──
function startSearch() {
    document.getElementById('hero-section').classList.add('hidden');
    document.getElementById('search-area').classList.remove('hidden');
    goToStep(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ── Step Navigation ──
function goToStep(step) {
    // Hide all steps, show target
    document.querySelectorAll('.step-panel').forEach(s => s.classList.add('hidden'));
    const target = document.getElementById(`step-${step}`);
    target.classList.remove('hidden');
    // Re-trigger animation
    target.style.animation = 'none';
    target.offsetHeight; // force reflow
    target.style.animation = '';

    // Update progress bar
    const fill = document.getElementById('progress-fill');
    fill.style.width = `${step * 25}%`;

    // Update step indicators
    document.querySelectorAll('.p-step').forEach(s => {
        const sStep = parseInt(s.dataset.step);
        s.classList.remove('active', 'completed');
        if (sStep === step) s.classList.add('active');
        else if (sStep < step) s.classList.add('completed');
    });

    // Render content for specific steps
    if (step === 1) renderMainCategories();
    if (step === 2) renderEmployeeRanges();
    if (step === 3) renderConditions();

    window.scrollTo({ top: 200, behavior: 'smooth' });
}

// ── Step 1: Industry Selection ──
function renderMainCategories() {
    const container = document.getElementById('main-categories');
    container.innerHTML = state.categories.map(cat => `
        <div class="select-card ${state.selectedMainCategory === cat.id ? 'selected' : ''}"
             data-id="${cat.id}"
             onclick="selectMainCategory('${cat.id}')">
            ${cat.name}
        </div>
    `).join('');

    // Restore subcategories if already selected
    if (state.selectedMainCategory) {
        showSubCategories(state.selectedMainCategory);
    }
    // Show next button if already selected
    if (state.selectedMainCategory) {
        document.getElementById('btn-step1-next').classList.remove('hidden');
    }
}

function selectMainCategory(id) {
    state.selectedMainCategory = id;
    state.selectedSubCategory = null;
    state.autoConditions = [];

    document.querySelectorAll('#main-categories .select-card').forEach(card => {
        card.classList.toggle('selected', card.dataset.id === id);
    });

    showSubCategories(id);
    document.getElementById('btn-step1-next').classList.remove('hidden');
}

function showSubCategories(mainId) {
    const cat = state.categories.find(c => c.id === mainId);
    const section = document.getElementById('sub-category-section');
    const container = document.getElementById('sub-categories');

    if (cat && cat.subcategories && cat.subcategories.length > 0) {
        container.innerHTML = cat.subcategories.map(sub => `
            <div class="select-card ${state.selectedSubCategory === sub.id ? 'selected' : ''}"
                 data-id="${sub.id}"
                 onclick="selectSubCategory('${sub.id}')">
                ${sub.name}
            </div>
        `).join('');
        section.classList.remove('hidden');
    } else {
        section.classList.add('hidden');
    }
}

function selectSubCategory(id) {
    state.selectedSubCategory = id;

    document.querySelectorAll('#sub-categories .select-card').forEach(card => {
        card.classList.toggle('selected', card.dataset.id === id);
    });

    const cat = state.categories.find(c => c.id === state.selectedMainCategory);
    if (cat) {
        const sub = cat.subcategories.find(s => s.id === id);
        state.autoConditions = sub ? (sub.conditions || []) : [];
    }
}

// ── Step 2: Employee Count ──
function renderEmployeeRanges() {
    const container = document.getElementById('employee-ranges');
    const icons = ['👤', '👥', '🏢', '🏭'];
    container.innerHTML = state.employeeRanges.map((range, i) => `
        <div class="employee-card ${state.selectedEmployeeCount === range.value ? 'selected' : ''}"
             data-value="${range.value}"
             onclick="selectEmployeeCount(${range.value})">
            <div class="emp-number">${icons[i]}</div>
            <div class="emp-label">${range.label}</div>
        </div>
    `).join('');

    if (state.selectedEmployeeCount !== null) {
        document.getElementById('btn-step2-next').classList.remove('hidden');
    }
}

function selectEmployeeCount(value) {
    state.selectedEmployeeCount = value;

    document.querySelectorAll('.employee-card').forEach(card => {
        card.classList.toggle('selected', parseInt(card.dataset.value) === value);
    });

    document.getElementById('btn-step2-next').classList.remove('hidden');
}

// ── Step 3: Conditions ──
function renderConditions() {
    const container = document.getElementById('conditions-list');
    const entries = Object.entries(state.conditions);
    const condIcons = {
        'hazardous_chemical': '🧪',
        'dangerous_goods': '⚠️',
        'construction_site': '🏗️',
        'food_business': '🍽️',
        'medical_facility': '🏥',
        'multi_use': '🏬',
    };

    container.innerHTML = entries.map(([key, cond]) => {
        const isAuto = state.autoConditions.includes(key);
        const isChecked = isAuto || state.selectedConditions.includes(key);
        return `
        <label class="condition-card ${isChecked ? 'checked' : ''}" id="cond-${key}">
            <input type="checkbox" value="${key}"
                ${isChecked ? 'checked' : ''}
                onchange="toggleCondition('${key}', this.checked)">
            <div>
                <div class="cond-name">${condIcons[key] || '📋'} ${cond.name}</div>
                <div class="cond-desc">${cond.description}</div>
                ${isAuto ? '<div class="cond-auto">✓ 선택한 업종에 따라 자동 선택됨</div>' : ''}
            </div>
        </label>
        `;
    }).join('');

    // Initialize selected conditions with auto conditions
    state.selectedConditions = [...new Set([...state.autoConditions, ...state.selectedConditions])];
}

function toggleCondition(key, checked) {
    const card = document.getElementById(`cond-${key}`);
    if (checked) {
        if (!state.selectedConditions.includes(key)) {
            state.selectedConditions.push(key);
        }
        card.classList.add('checked');
    } else {
        state.selectedConditions = state.selectedConditions.filter(c => c !== key);
        card.classList.remove('checked');
    }
}

// ── Search Execution ──
async function doSearch() {
    const industryId = state.selectedSubCategory || state.selectedMainCategory;

    const res = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            industry_id: industryId,
            employee_count: state.selectedEmployeeCount || 1,
            conditions: state.selectedConditions,
        }),
    });

    const data = await res.json();
    renderResults(data);
    goToStep(4);
}

// ── Results Rendering ──
function renderResults(data) {
    // Build summary
    const mainCat = state.categories.find(c => c.id === state.selectedMainCategory);
    let industryName = mainCat ? mainCat.name : '';
    if (state.selectedSubCategory && mainCat) {
        const sub = mainCat.subcategories.find(s => s.id === state.selectedSubCategory);
        if (sub) industryName = `${mainCat.name} > ${sub.name}`;
    }

    const empRange = state.employeeRanges.find(r => r.value === state.selectedEmployeeCount);
    const empLabel = empRange ? empRange.label : '';

    const condNames = state.selectedConditions
        .map(c => state.conditions[c]?.name)
        .filter(Boolean);

    // 다운로드용 데이터 저장
    state.lastSearchResults = data.educations;
    state.lastSearchInfo = {
        industry_name: industryName,
        employee_label: empLabel,
        condition_names: condNames,
    };

    // 다운로드 섹션 표시
    const dlSection = document.getElementById('download-section');
    if (data.count > 0) {
        dlSection.classList.remove('hidden');
    } else {
        dlSection.classList.add('hidden');
    }

    const summaryEl = document.getElementById('search-summary');
    summaryEl.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:16px;">
            <div>
                <div style="font-size:13px; color:var(--gray-500); margin-bottom:4px;">검색 조건</div>
                <div style="font-size:15px; font-weight:700; color:var(--gray-900);">
                    ${industryName} · ${empLabel}
                </div>
                ${condNames.length > 0 ? `
                    <div class="summary-conditions">
                        ${condNames.map(n => `<span class="summary-tag">${n}</span>`).join('')}
                    </div>
                ` : ''}
            </div>
            <div style="text-align:center;">
                <div class="summary-count">${data.count}</div>
                <div class="summary-count-label">해당 교육</div>
            </div>
        </div>
    `;

    // Render results
    const container = document.getElementById('results-container');

    if (data.count === 0) {
        container.innerHTML = `
            <div class="panel-card">
                <div class="empty-state">
                    <div class="empty-icon">📭</div>
                    <div class="empty-title">해당 조건에 맞는 안전교육이 없습니다</div>
                    <div class="empty-desc">5인 미만 사업장은 대부분의 안전보건교육이 면제됩니다.<br>조건을 변경하여 다시 검색해보세요.</div>
                </div>
            </div>
        `;
        return;
    }

    // Group by law
    const grouped = {};
    data.educations.forEach(edu => {
        const lawKey = edu.law_short_name || edu.law_name;
        if (!grouped[lawKey]) grouped[lawKey] = { name: edu.law_name, url: edu.law_url, items: [] };
        grouped[lawKey].items.push(edu);
    });

    container.innerHTML = Object.entries(grouped).map(([shortName, group]) => `
        <div class="result-group fade-in">
            <div class="result-group-header">
                <span class="law-badge-lg">${shortName}</span>
                <span class="law-full-name">${group.name}</span>
                <a href="${group.url}" target="_blank" class="law-link">법령 원문 보기 →</a>
            </div>
            ${group.items.map(edu => renderEducationCard(edu)).join('')}
        </div>
    `).join('');
}

function renderEducationCard(edu) {
    const cardId = `card-${edu.id}`;
    const hasApi = edu.law_mst && edu.article_no;
    return `
        <div class="result-card" id="${cardId}">
            <div class="result-card-header">
                <div class="result-card-title">${edu.name}</div>
                ${edu.penalty ? `<span class="penalty-tag">과태료: ${edu.penalty}</span>` : ''}
            </div>
            <div class="info-grid">
                <div class="info-cell">
                    <div class="info-cell-label">교육 대상</div>
                    <div class="info-cell-value">${edu.target}</div>
                </div>
                <div class="info-cell">
                    <div class="info-cell-label">교육 시간</div>
                    <div class="info-cell-value">${edu.hours}</div>
                </div>
                <div class="info-cell">
                    <div class="info-cell-label">교육 주기</div>
                    <div class="info-cell-value">${edu.cycle}</div>
                </div>
                <div class="info-cell">
                    <div class="info-cell-label">법적 근거</div>
                    <div class="info-cell-value">${edu.legal_basis}</div>
                </div>
            </div>
            ${edu.notes ? `
                <div class="result-note">
                    <span>💡</span>
                    <span>${edu.notes}</span>
                </div>
            ` : ''}
            <div class="result-card-footer">
                <div class="result-meta">마지막 확인일: ${edu.last_checked || '-'}</div>
                <div class="footer-actions">
                    ${hasApi ? `
                        <button class="btn-law-article" onclick="loadArticle('${cardId}', '${edu.law_mst}', '${edu.article_no}')">
                            <span class="btn-law-article-icon">&#x1F4DC;</span> 제${edu.article_no}조 원문 보기
                        </button>
                    ` : ''}
                    <a href="${edu.law_url || '#'}" target="_blank" class="btn-law-link">법령 전체 보기 ↗</a>
                </div>
            </div>
            <div class="article-panel" id="article-${cardId}" style="display:none;"></div>
        </div>
    `;
}

// ── 법령 조문 원문 조회 ──
async function loadArticle(cardId, mst, articleNo) {
    const panel = document.getElementById(`article-${cardId}`);
    const btn = document.querySelector(`#${cardId} .btn-law-article`);

    // 토글
    if (panel.style.display !== 'none') {
        panel.style.display = 'none';
        btn.classList.remove('active');
        return;
    }

    btn.classList.add('active');
    panel.style.display = 'block';
    panel.innerHTML = '<div class="article-loading"><span class="loading-spinner"></span> 법제처 API에서 조문을 불러오는 중...</div>';

    try {
        const res = await fetch(`/api/law-article?mst=${mst}&article=${articleNo}`);
        const data = await res.json();

        if (data.error && !data.articles) {
            panel.innerHTML = `<div class="article-error">${data.error}</div>`;
            return;
        }

        let html = `
            <div class="article-header">
                <div class="article-law-name">${data.law_name}</div>
                <div class="article-date">시행일: ${formatDate(data.enforcement_date)}</div>
                <div class="article-source">출처: 법제처 국가법령정보센터 (law.go.kr) API 실시간 조회</div>
            </div>
        `;

        if (data.articles) {
            data.articles.forEach(art => {
                html += `<div class="article-content">`;
                html += `<div class="article-title-text">제${art.article_no}조(${art.title})</div>`;
                html += `<div class="article-body">${escapeHtml(art.content)}</div>`;
                if (art.paragraphs && art.paragraphs.length > 0) {
                    html += `<div class="article-paragraphs">`;
                    art.paragraphs.forEach(p => {
                        const indent = p.no.startsWith('  ') ? 'paragraph-ho' : 'paragraph-hang';
                        html += `<div class="${indent}">${escapeHtml(p.text)}</div>`;
                    });
                    html += `</div>`;
                }
                html += `</div>`;
            });
        }

        panel.innerHTML = html;
    } catch (e) {
        panel.innerHTML = `<div class="article-error">조문을 불러올 수 없습니다: ${e.message}</div>`;
    }
}

function formatDate(dateStr) {
    if (!dateStr || dateStr.length !== 8) return dateStr || '-';
    return `${dateStr.slice(0,4)}.${dateStr.slice(4,6)}.${dateStr.slice(6,8)}`;
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// ── Document Download ──
async function downloadDocument(format) {
    if (!state.lastSearchResults || !state.lastSearchInfo) return;

    const btn = document.querySelector(`.btn-download.${format}`);
    const originalText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span class="loading-spinner"></span> 생성 중...`;

    try {
        const res = await fetch(`/api/download/${format}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                search_info: state.lastSearchInfo,
                educations: state.lastSearchResults,
            }),
        });

        if (!res.ok) throw new Error('문서 생성 실패');

        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = format === 'pdf'
            ? '안전교육_분석보고서.pdf'
            : '안전교육_분석보고서.hwpx';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    } catch (e) {
        alert('문서 생성에 실패했습니다: ' + e.message);
    } finally {
        btn.disabled = false;
        btn.innerHTML = originalText;
    }
}

