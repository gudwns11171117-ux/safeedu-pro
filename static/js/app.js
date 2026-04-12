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
    detailValues: {},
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

// ── Home / Hero ──
function goHome() {
    document.getElementById('hero-section').classList.remove('hidden');
    document.getElementById('search-area').classList.add('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function startSearch() {
    document.getElementById('hero-section').classList.add('hidden');
    document.getElementById('search-area').classList.remove('hidden');
    goToStep(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ── Step Navigation ──
function goToStep(step) {
    document.querySelectorAll('.step-panel').forEach(s => s.classList.add('hidden'));
    const target = document.getElementById(`step-${step}`);
    target.classList.remove('hidden');
    target.style.animation = 'none';
    target.offsetHeight;
    target.style.animation = '';

    const fill = document.getElementById('progress-fill');
    fill.style.width = `${step * 25}%`;

    document.querySelectorAll('.p-step').forEach(s => {
        const sStep = parseInt(s.dataset.step);
        s.classList.remove('active', 'completed');
        if (sStep === step) s.classList.add('active');
        else if (sStep < step) s.classList.add('completed');
    });

    if (step === 1) renderMainCategories();
    if (step === 2) renderStep2();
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

    if (state.selectedMainCategory) {
        showSubCategories(state.selectedMainCategory);
        document.getElementById('btn-step1-next').classList.remove('hidden');
    }
}

function selectMainCategory(id) {
    state.selectedMainCategory = id;
    state.selectedSubCategory = null;
    state.autoConditions = [];
    state.detailValues = {};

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

// ── Step 2: 업체 상세정보 (사원수 + 동적 필드) ──
function renderStep2() {
    renderEmployeeRanges();
    renderDetailFields();
    checkStep2Ready();
}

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
}

function renderDetailFields() {
    const container = document.getElementById('detail-fields-container');
    const cat = state.categories.find(c => c.id === state.selectedMainCategory);
    const fields = cat?.detail_fields || [];

    if (fields.length === 0) {
        container.innerHTML = '';
        return;
    }

    container.innerHTML = `
        <div class="detail-section" style="margin-top: 24px;">
            <div class="detail-section-title">사업장 상세 정보 <span class="detail-optional">(해당 항목만 입력)</span></div>
            <div class="detail-fields-grid">
                ${fields.map(f => renderDetailField(f)).join('')}
            </div>
        </div>
    `;
}

function renderDetailField(field) {
    const val = state.detailValues[field.id] || '';

    if (field.type === 'select') {
        return `
            <div class="detail-field">
                <label class="detail-label">${field.label}</label>
                <select class="detail-input detail-select"
                        onchange="updateDetailValue('${field.id}', this.value)">
                    <option value="">선택하세요</option>
                    ${field.options.map(opt => `
                        <option value="${opt.value}" ${val === opt.value ? 'selected' : ''}>${opt.label}</option>
                    `).join('')}
                </select>
            </div>
        `;
    }

    return `
        <div class="detail-field">
            <label class="detail-label">${field.label}</label>
            <div class="detail-input-wrap">
                <input type="number" class="detail-input"
                       placeholder="${field.placeholder || ''}"
                       value="${val}"
                       min="0"
                       oninput="updateDetailValue('${field.id}', this.value)">
                <span class="detail-unit">${field.unit || ''}</span>
            </div>
        </div>
    `;
}

function updateDetailValue(key, value) {
    if (value === '' || value === undefined) {
        delete state.detailValues[key];
    } else {
        state.detailValues[key] = isNaN(Number(value)) ? value : Number(value);
    }
}

function selectEmployeeCount(value) {
    state.selectedEmployeeCount = value;

    document.querySelectorAll('.employee-card').forEach(card => {
        card.classList.toggle('selected', parseInt(card.dataset.value) === value);
    });

    checkStep2Ready();
}

function checkStep2Ready() {
    if (state.selectedEmployeeCount !== null) {
        document.getElementById('btn-step2-next').classList.remove('hidden');
    }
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
        'high_rise_building': '🏙️',
        'electrical_work': '⚡',
        'high_pressure_gas': '🔥',
        'elevator_facility': '🛗',
        'serious_accident': '⚖️',
    };

    // 상세값에서 자동 추가되는 조건
    const autoFromDetails = [];
    if (state.detailValues.building_floors >= 11) autoFromDetails.push('high_rise_building');
    if (state.detailValues.electrical_capacity >= 75) autoFromDetails.push('electrical_work');
    if (state.detailValues.elevator_count >= 1) autoFromDetails.push('elevator_facility');
    if (state.detailValues.construction_amount >= 1) autoFromDetails.push('construction_site');

    const allAuto = [...new Set([...state.autoConditions, ...autoFromDetails])];

    container.innerHTML = entries.map(([key, cond]) => {
        const isAuto = allAuto.includes(key);
        const isChecked = isAuto || state.selectedConditions.includes(key);
        return `
        <label class="condition-card ${isChecked ? 'checked' : ''}" id="cond-${key}">
            <input type="checkbox" value="${key}"
                ${isChecked ? 'checked' : ''}
                ${isAuto ? 'disabled' : ''}
                onchange="toggleCondition('${key}', this.checked)">
            <div>
                <div class="cond-name">${condIcons[key] || '📋'} ${cond.name}</div>
                <div class="cond-desc">${cond.description}</div>
                ${isAuto ? '<div class="cond-auto">✓ 업종/상세정보에 따라 자동 선택됨</div>' : ''}
            </div>
        </label>
        `;
    }).join('');

    state.selectedConditions = [...new Set([...allAuto, ...state.selectedConditions])];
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
            detail_values: state.detailValues,
        }),
    });

    const data = await res.json();
    renderResults(data);
    goToStep(4);
}

// ── Results Rendering ──
function renderResults(data) {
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

    // 상세값 요약
    const detailSummary = [];
    if (state.detailValues.construction_amount)
        detailSummary.push(`공사금액 ${state.detailValues.construction_amount}억원`);
    if (state.detailValues.construction_type) {
        const typeMap = {building:'건축', civil:'토목', plant:'플랜트', electrical:'전기·통신', interior:'인테리어', demolition:'해체·철거'};
        detailSummary.push(typeMap[state.detailValues.construction_type] || state.detailValues.construction_type);
    }
    if (state.detailValues.building_floors)
        detailSummary.push(`${state.detailValues.building_floors}층`);
    if (state.detailValues.building_area)
        detailSummary.push(`연면적 ${state.detailValues.building_area}㎡`);
    if (state.detailValues.electrical_capacity)
        detailSummary.push(`전기 ${state.detailValues.electrical_capacity}kW`);
    if (state.detailValues.elevator_count)
        detailSummary.push(`승강기 ${state.detailValues.elevator_count}대`);

    state.lastSearchResults = data.educations;
    state.lastSearchInfo = {
        industry_name: industryName,
        employee_label: empLabel,
        condition_names: condNames,
        detail_summary: detailSummary,
    };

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
                ${detailSummary.length > 0 ? `
                    <div class="summary-conditions" style="margin-top:6px;">
                        ${detailSummary.map(d => `<span class="summary-tag detail-tag">${d}</span>`).join('')}
                    </div>
                ` : ''}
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

    const grouped = {};
    data.educations.forEach(edu => {
        const lawKey = edu.law_short_name || edu.law_name;
        if (!grouped[lawKey]) grouped[lawKey] = { name: edu.law_name, url: edu.law_url, mst: edu.law_mst, items: [] };
        grouped[lawKey].items.push(edu);
    });

    container.innerHTML = Object.entries(grouped).map(([shortName, group]) => `
        <div class="result-group fade-in">
            <div class="result-group-header">
                <span class="law-badge-lg">${shortName}</span>
                <span class="law-full-name">${group.name}</span>
                <a href="${group.url}" target="_blank" class="law-link">법령 전체 보기 ↗</a>
            </div>
            ${group.items.map(edu => renderEducationCard(edu)).join('')}
        </div>
    `).join('');

    // 원문은 사용자가 버튼 클릭 시에만 로드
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
            ${edu.match_reason ? `
                <div class="match-reason">
                    <span class="match-reason-icon">✓</span> ${edu.match_reason}
                </div>
            ` : ''}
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

function autoLoadFirstArticle(educations) {
    if (!educations || educations.length === 0) return;
    const first = educations[0];
    if (first.law_mst && first.article_no) {
        const cardId = `card-${first.id}`;
        setTimeout(() => loadArticle(cardId, first.law_mst, first.article_no), 500);
    }
}

async function loadArticle(cardId, mst, articleNo, retryCount) {
    const panel = document.getElementById(`article-${cardId}`);
    const btn = document.querySelector(`#${cardId} .btn-law-article`);
    const maxRetries = 3;
    if (retryCount === undefined) retryCount = 0;

    // 토글 (이미 성공적으로 로드된 경우에만)
    if (panel.style.display !== 'none' && !panel.dataset.loading) {
        panel.style.display = 'none';
        if (btn) btn.classList.remove('active');
        return;
    }

    if (btn) btn.classList.add('active');
    panel.style.display = 'block';
    panel.dataset.loading = 'true';
    panel.innerHTML = `<div class="article-loading"><span class="loading-spinner"></span> 법제처 API에서 조문을 불러오는 중...${retryCount > 0 ? ` (재시도 ${retryCount}/${maxRetries})` : ''}</div>`;

    try {
        const res = await fetch(`/api/law-article?mst=${mst}&article=${articleNo}`);
        const data = await res.json();

        if (data.error && !data.articles) {
            // 서버 에러 시 자동 재시도
            if (retryCount < maxRetries) {
                await new Promise(r => setTimeout(r, 1000));
                return loadArticle(cardId, mst, articleNo, retryCount + 1);
            }
            delete panel.dataset.loading;
            panel.innerHTML = `<div class="article-error">조문을 불러올 수 없습니다. 잠시 후 다시 시도해주세요.</div>`;
            return;
        }

        delete panel.dataset.loading;

        // 법령 원문 페이지 링크
        const lawPageUrl = `https://www.law.go.kr/법령/${encodeURIComponent(data.law_name)}`;

        let html = `
            <div class="article-header">
                <div class="article-header-top">
                    <div>
                        <div class="article-law-name">${data.law_name}</div>
                        <div class="article-date">시행일: ${formatDate(data.enforcement_date)}</div>
                    </div>
                    <a href="${lawPageUrl}" target="_blank" class="article-link-btn">법령 페이지 열기 ↗</a>
                </div>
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
        // 네트워크 에러 시 자동 재시도
        if (retryCount < maxRetries) {
            await new Promise(r => setTimeout(r, 1500));
            return loadArticle(cardId, mst, articleNo, retryCount + 1);
        }
        delete panel.dataset.loading;
        panel.innerHTML = `<div class="article-error">조문을 불러올 수 없습니다. 잠시 후 다시 시도해주세요.</div>`;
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
