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


def search_educations(industry_id, employee_count, conditions):
    """업종 + 사원수 + 추가조건으로 해당 안전교육 필터링"""
    db = load_json('education_db.json')
    categories = load_json('industry_categories.json')
    laws = {law['id']: law for law in db['laws']}

    # 업종의 대분류 ID 찾기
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

    # 소분류에 포함된 기본 조건 추가
    all_conditions = set(conditions)
    if industry_sub and 'conditions' in industry_sub:
        all_conditions.update(industry_sub['conditions'])

    results = []
    for edu in db['educations']:
        if not _matches(edu, industry_main, employee_count, all_conditions):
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
        })

    return results


def _matches(edu, industry_main, employee_count, conditions):
    """교육 항목이 주어진 조건에 해당하는지 판단"""
    # 사원수 조건
    if employee_count < edu.get('min_employees', 0):
        return False

    # 업종 조건
    applicable = edu.get('applicable_industries', [])
    if 'all' not in applicable and industry_main not in applicable:
        return False

    # 필수 추가조건 체크
    required = set(edu.get('required_conditions', []))
    if required and not required.issubset(conditions):
        return False

    return True


def get_employee_ranges():
    return [
        {'value': 1, 'label': '5인 미만', 'max': 4},
        {'value': 5, 'label': '5~49인', 'max': 49},
        {'value': 50, 'label': '50~299인', 'max': 299},
        {'value': 300, 'label': '300인 이상', 'max': None},
    ]
