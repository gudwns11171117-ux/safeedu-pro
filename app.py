import os
from flask import Flask, render_template, request, jsonify, send_file
from dotenv import load_dotenv

load_dotenv()

app = Flask(__name__)
app.secret_key = os.environ.get('FLASK_SECRET_KEY', 'dev-secret-key')

from services.search_service import (
    get_categories, get_conditions, search_educations, get_employee_ranges
)
from services.law_api_service import check_amendments, search_law, get_article_text
from services.document_service import generate_pdf, generate_hwpx


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/api/categories')
def api_categories():
    return jsonify(get_categories())


@app.route('/api/conditions')
def api_conditions():
    return jsonify(get_conditions())


@app.route('/api/employee-ranges')
def api_employee_ranges():
    return jsonify(get_employee_ranges())


@app.route('/api/search', methods=['POST'])
def api_search():
    data = request.get_json()
    industry_id = data.get('industry_id', '')
    employee_count = data.get('employee_count', 1)
    conditions = data.get('conditions', [])

    detail_values = data.get('detail_values', {})

    results = search_educations(industry_id, employee_count, conditions, detail_values)
    return jsonify({
        'count': len(results),
        'educations': results,
    })


@app.route('/api/check-amendments')
def api_check_amendments():
    status = check_amendments()
    return jsonify(status)


@app.route('/api/law-search')
def api_law_search():
    query = request.args.get('q', '')
    if not query:
        return jsonify({'error': '검색어를 입력해주세요'}), 400
    return jsonify(search_law(query))



@app.route('/api/law-article')
def api_law_article():
    """법령 조문 원문 조회 API"""
    mst = request.args.get('mst', '')
    article_no = request.args.get('article', '')
    if not mst or not article_no:
        return jsonify({'error': 'mst와 article 파라미터가 필요합니다'}), 400
    result = get_article_text(mst, article_no)
    return jsonify(result)


@app.route('/api/download/pdf', methods=['POST'])
def api_download_pdf():
    data = request.get_json()
    search_info = data.get('search_info', {})
    educations = data.get('educations', [])
    buffer = generate_pdf(search_info, educations)
    return send_file(
        buffer,
        mimetype='application/pdf',
        as_attachment=True,
        download_name='안전교육_분석보고서.pdf',
    )


@app.route('/api/download/hwpx', methods=['POST'])
def api_download_hwpx():
    data = request.get_json()
    search_info = data.get('search_info', {})
    educations = data.get('educations', [])
    buffer = generate_hwpx(search_info, educations)
    return send_file(
        buffer,
        mimetype='application/vnd.hancom.hwpx',
        as_attachment=True,
        download_name='안전교육_분석보고서.hwpx',
    )


if __name__ == '__main__':
    debug = os.environ.get('FLASK_DEBUG', 'true').lower() == 'true'
    app.run(host='0.0.0.0', port=5000, debug=debug)
