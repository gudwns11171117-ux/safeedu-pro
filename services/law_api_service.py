import os
import json
import requests
import xml.etree.ElementTree as ET
from datetime import datetime

DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'data')
BASE_URL = 'http://www.law.go.kr/DRF'


def get_oc():
    return os.environ.get('LAW_API_OC', 'test')


def search_law(query, display=20):
    """법령 검색 API 호출"""
    try:
        resp = requests.get(f'{BASE_URL}/lawSearch.do', params={
            'OC': get_oc(),
            'target': 'law',
            'type': 'XML',
            'query': query,
            'display': display,
        }, timeout=10)
        resp.raise_for_status()
        return _parse_search_result(resp.text)
    except Exception as e:
        return {'error': str(e), 'results': []}


def _parse_search_result(xml_text):
    root = ET.fromstring(xml_text)
    total = root.findtext('totalCnt', '0')
    results = []
    for item in root.findall('.//law'):
        results.append({
            'name': item.findtext('법령명한글', ''),
            'id': item.findtext('법령ID', ''),
            'mst': item.findtext('법령일련번호', ''),
            'promulgation_date': item.findtext('공포일자', ''),
            'enforcement_date': item.findtext('시행일자', ''),
            'ministry': item.findtext('소관부처명', ''),
            'link': item.findtext('법령상세링크', ''),
        })
    return {'total': int(total), 'results': results}


def get_law_detail(law_id):
    """법령 본문 조회 API"""
    try:
        resp = requests.get(f'{BASE_URL}/lawService.do', params={
            'OC': get_oc(),
            'target': 'law',
            'type': 'XML',
            'ID': law_id,
        }, timeout=10)
        resp.raise_for_status()
        return _parse_law_detail(resp.text)
    except Exception as e:
        return {'error': str(e)}


def _parse_law_detail(xml_text):
    root = ET.fromstring(xml_text)
    return {
        'name': root.findtext('.//법령명_한글', ''),
        'id': root.findtext('.//법령ID', ''),
        'promulgation_date': root.findtext('.//공포일자', ''),
        'enforcement_date': root.findtext('.//시행일자', ''),
        'ministry': root.findtext('.//소관부처', ''),
        'law_type': root.findtext('.//법종구분', ''),
    }


def get_article_text(mst, article_no):
    """특정 법령의 특정 조문 원문을 API로 가져옴 (최대 3회 재시도)"""
    import time
    last_error = ''
    for attempt in range(3):
        try:
            resp = requests.get(f'{BASE_URL}/lawService.do', params={
                'OC': get_oc(),
                'target': 'law',
                'type': 'XML',
                'MST': mst,
            }, timeout=20)
            resp.raise_for_status()
            return _parse_article(resp.text, str(article_no))
        except Exception as e:
            last_error = str(e)
            if attempt < 2:
                time.sleep(1)
    return {'error': last_error, 'text': ''}


def _parse_article(xml_text, article_no):
    """XML에서 특정 조번호의 조문 내용을 추출"""
    root = ET.fromstring(xml_text)
    law_name = root.findtext('.//법령명_한글', '')
    enforcement_date = root.findtext('.//시행일자', '')

    articles = []
    for item in root.findall('.//조문단위'):
        jo_no = item.findtext('조문번호', '').strip()
        jo_type = item.findtext('조문여부', '').strip()
        if jo_no == article_no and jo_type == '조문':
            title = item.findtext('조문제목', '').strip()
            content = item.findtext('조문내용', '').strip()

            # 항 내용도 수집
            paragraphs = []
            for hang in item.findall('.//항'):
                hang_no = hang.findtext('항번호', '').strip()
                hang_content = hang.findtext('항내용', '').strip()
                if hang_content:
                    paragraphs.append({
                        'no': hang_no,
                        'text': hang_content,
                    })
                # 호 내용도 수집
                for ho in hang.findall('.//호'):
                    ho_no = ho.findtext('호번호', '').strip()
                    ho_content = ho.findtext('호내용', '').strip()
                    if ho_content:
                        paragraphs.append({
                            'no': f'  {hang_no}-{ho_no}',
                            'text': ho_content,
                        })

            articles.append({
                'article_no': jo_no,
                'title': title,
                'content': content,
                'paragraphs': paragraphs,
            })

    if not articles:
        return {
            'law_name': law_name,
            'enforcement_date': enforcement_date,
            'error': f'제{article_no}조를 찾을 수 없습니다.',
            'text': '',
        }

    return {
        'law_name': law_name,
        'enforcement_date': enforcement_date,
        'articles': articles,
        'text': articles[0]['content'] if articles else '',
    }


def check_amendments():
    """DB에 저장된 법령들의 개정 여부를 API로 확인"""
    db_path = os.path.join(DATA_DIR, 'education_db.json')
    with open(db_path, 'r', encoding='utf-8') as f:
        db = json.load(f)

    amendment_status = []
    for law in db['laws']:
        api_result = search_law(law['name'], display=1)
        if api_result.get('error'):
            amendment_status.append({
                'law_id': law['id'],
                'law_name': law['name'],
                'status': 'error',
                'message': api_result['error'],
            })
            continue

        if api_result['results']:
            api_law = api_result['results'][0]
            api_date = api_law.get('enforcement_date', '')
            db_date = law.get('last_amendment', '')

            if api_date and db_date and api_date != db_date:
                status = 'amended'
                message = f"개정 감지: DB 기준 {db_date} → API 조회 {api_date}"
            else:
                status = 'current'
                message = '최신 상태'

            amendment_status.append({
                'law_id': law['id'],
                'law_name': law['name'],
                'status': status,
                'message': message,
                'db_date': db_date,
                'api_date': api_date,
            })
        else:
            amendment_status.append({
                'law_id': law['id'],
                'law_name': law['name'],
                'status': 'not_found',
                'message': 'API에서 법령을 찾을 수 없음',
            })

    return amendment_status


def update_last_checked():
    """마지막 확인일을 현재 날짜로 업데이트"""
    db_path = os.path.join(DATA_DIR, 'education_db.json')
    with open(db_path, 'r', encoding='utf-8') as f:
        db = json.load(f)

    today = datetime.now().strftime('%Y-%m-%d')
    for law in db['laws']:
        law['last_checked'] = today

    with open(db_path, 'w', encoding='utf-8') as f:
        json.dump(db, f, ensure_ascii=False, indent=2)

    return today
