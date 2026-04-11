import json
import os

DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'data')


def load_json(filename):
    with open(os.path.join(DATA_DIR, filename), 'r', encoding='utf-8') as f:
        return json.load(f)


def get_categories():
    data = load_json('industry_categories.json')
    return data['categories']


def get_conditions():
    data = load_json('industry_categories.json')
    return data['conditions']


def get_laws():
    data = load_json('education_db.json')
    return {law['id']: law for law in data['laws']}


def search_educations(industry_id, employee_count, conditions, detail_values=None):
    """업종 + 사원수 + 추가조건 + 상세값으로 해당 안전교육 필터링"""
    db = load_json('education_db.json')
    categories = load_json('industry_categories.json')
    laws = {law['id']: law for law in db['laws']}

    if detail_values is None:
        detail_values = {}

    industry_main = None
    industry_sub = None
    for cat in categories['categories']:
        if cat['id'] == industry_id:
            industry_main = cat['id']
            break
        for sub in cat.get('subcategories', []):
            if sub['id'] == industry_id:
                industry_main = cat['id']
                industry_sub = sub
                break
        if industry_main:
            break

    all_conditions = set(conditions)
    if industry_sub and 'conditions' in industry_sub:
        all_conditions.update(industry_sub['conditions'])

    # 상세값에서 자동 조건 추가
    if detail_values.get('building_floors', 0) >= 11:
        all_conditions.add('high_rise_building')
    if detail_values.get('electrical_capacity', 0) >= 75:
        all_conditions.add('electrical_work')
    if detail_values.get('elevator_count', 0) >= 1:
        all_conditions.add('elevator_facility')
    if detail_values.get('construction_amount', 0) >= 1:
        all_conditions.add('construction_site')
    if detail_values.get('construction_amount', 0) >= 50:
        all_conditions.add('construction_50')
    if detail_values.get('construction_amount', 0) >= 120:
        all_conditions.add('construction_120')

    results = []
    for edu in db['educations']:
        match_result = _matches_extended(
            edu, industry_main, employee_count, all_conditions, detail_values
        )
        if not match_result['matched']:
            continue
        law_info = laws.get(edu['law_id'], {})
        results.append({
            **edu,
            'law_name': law_info.get('name', ''),
            'law_short_name': law_info.get('short_name', ''),
            'law_url': law_info.get('law_url', ''),
            'last_checked': law_info.get('last_checked', ''),
            'last_amendment': law_info.get('last_amendment', ''),
            'law_mst': law_info.get('law_mst', ''),
            'article_no': edu.get('article_no', ''),
            'match_reason': match_result.get('reason', ''),
        })

    return results


def _matches_extended(edu, industry_main, employee_count, conditions, detail_values):
    """교육 항목이 주어진 조건에 해당하는지 판단 (상세 수치 포함)"""
    if employee_count < edu.get('min_employees', 0):
        return {'matched': False}

    applicable = edu.get('applicable_industries', [])
    if 'all' not in applicable and industry_main not in applicable:
        return {'matched': False}

    required = set(edu.get('required_conditions', []))
    if required and not required.issubset(conditions):
        return {'matched': False}

    numeric = edu.get('numeric_conditions', {})
    reason = ''

    if 'construction_amount' in numeric:
        amount = detail_values.get('construction_amount', 0)
        con_type = detail_values.get('construction_type', 'building')
        min_val = numeric['construction_amount'].get('min', 0)
        civil_min = numeric['construction_amount'].get('civil_min', min_val)
        threshold = civil_min if con_type == 'civil' else min_val
        if amount < threshold:
            return {'matched': False}
        reason = f"공사금액 {amount}억원 >= {threshold}억원 기준 충족"

    if 'electrical_capacity' in numeric:
        cap = detail_values.get('electrical_capacity', 0)
        min_cap = numeric['electrical_capacity'].get('min', 0)
        if cap < min_cap:
            return {'matched': False}
        reason = f"전기설비 {cap}kW >= {min_cap}kW 기준 충족"

    if 'elevator_count' in numeric:
        count = detail_values.get('elevator_count', 0)
        if count < 1:
            return {'matched': False}
        reason = f"승강기 {count}대 설치"

    return {'matched': True, 'reason': reason}


def get_employee_ranges():
    return [
        {'value': 1, 'label': '5인 미만', 'max': 4},
        {'value': 5, 'label': '5~49인', 'max': 49},
        {'value': 50, 'label': '50~299인', 'max': 299},
        {'value': 300, 'label': '300인 이상', 'max': None},
    ]
