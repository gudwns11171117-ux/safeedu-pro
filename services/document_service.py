import io
import os
from datetime import datetime
from fpdf import FPDF


# ── PDF 생성 ──
class SafeEduPDF(FPDF):
    """한국어 지원 PDF 문서 생성"""

    def __init__(self):
        super().__init__()
        font_path = self._find_korean_font()
        self.add_font('Korean', '', font_path, uni=True)
        self.add_font('Korean', 'B', self._find_korean_font(bold=True), uni=True)

    def _find_korean_font(self, bold=False):
        candidates_regular = [
            'C:/Windows/Fonts/malgun.ttf',
            'C:/Windows/Fonts/NanumGothic.ttf',
            '/usr/share/fonts/truetype/nanum/NanumGothic.ttf',
            '/usr/share/fonts/nanum/NanumGothic.ttf',
        ]
        candidates_bold = [
            'C:/Windows/Fonts/malgunbd.ttf',
            'C:/Windows/Fonts/NanumGothicBold.ttf',
            '/usr/share/fonts/truetype/nanum/NanumGothicBold.ttf',
            '/usr/share/fonts/nanum/NanumGothicBold.ttf',
        ]
        for path in (candidates_bold if bold else candidates_regular):
            if os.path.exists(path):
                return path
        # fallback: regular for bold too
        for path in candidates_regular:
            if os.path.exists(path):
                return path
        raise FileNotFoundError('한글 폰트를 찾을 수 없습니다.')

    def header(self):
        self.set_font('Korean', 'B', 11)
        self.set_text_color(37, 99, 235)
        self.cell(0, 8, 'SafeEdu Pro', align='L')
        self.set_font('Korean', '', 8)
        self.set_text_color(150, 150, 150)
        self.cell(0, 8, f'생성일: {datetime.now().strftime("%Y-%m-%d")}', align='R', new_x='LMARGIN', new_y='NEXT')
        self.set_draw_color(37, 99, 235)
        self.set_line_width(0.5)
        self.line(10, self.get_y(), 200, self.get_y())
        self.ln(4)

    def footer(self):
        self.set_y(-15)
        self.set_font('Korean', '', 7)
        self.set_text_color(150, 150, 150)
        self.cell(0, 10, '본 문서는 참고용이며, 정확한 법령 내용은 국가법령정보센터(law.go.kr)에서 확인하시기 바랍니다.', align='L')
        self.cell(0, 10, f'{self.page_no()}/{{nb}}', align='R')


def generate_pdf(search_info, educations):
    """검색 결과를 PDF로 생성"""
    pdf = SafeEduPDF()
    pdf.alias_nb_pages()
    pdf.add_page()

    # 제목
    pdf.set_font('Korean', 'B', 18)
    pdf.set_text_color(31, 41, 55)
    pdf.cell(0, 12, '업종별 법정 안전교육 분석 보고서', align='C', new_x='LMARGIN', new_y='NEXT')
    pdf.ln(4)

    # 검색 조건 박스
    pdf.set_fill_color(239, 246, 255)
    pdf.set_draw_color(191, 219, 254)
    pdf.rect(10, pdf.get_y(), 190, 28, style='DF')

    y_start = pdf.get_y() + 4
    pdf.set_xy(14, y_start)
    pdf.set_font('Korean', '', 9)
    pdf.set_text_color(100, 100, 100)
    pdf.cell(30, 6, '업종:', new_x='END')
    pdf.set_font('Korean', 'B', 10)
    pdf.set_text_color(31, 41, 55)
    pdf.cell(0, 6, search_info.get('industry_name', ''), new_x='LMARGIN', new_y='NEXT')

    pdf.set_x(14)
    pdf.set_font('Korean', '', 9)
    pdf.set_text_color(100, 100, 100)
    pdf.cell(30, 6, '상시근로자:', new_x='END')
    pdf.set_font('Korean', 'B', 10)
    pdf.set_text_color(31, 41, 55)
    pdf.cell(60, 6, search_info.get('employee_label', ''), new_x='END')

    pdf.set_font('Korean', '', 9)
    pdf.set_text_color(100, 100, 100)
    pdf.cell(30, 6, '해당 교육:', new_x='END')
    pdf.set_font('Korean', 'B', 10)
    pdf.set_text_color(37, 99, 235)
    pdf.cell(0, 6, f'{len(educations)}건', new_x='LMARGIN', new_y='NEXT')

    conditions = search_info.get('condition_names', [])
    if conditions:
        pdf.set_x(14)
        pdf.set_font('Korean', '', 9)
        pdf.set_text_color(100, 100, 100)
        pdf.cell(30, 6, '추가조건:', new_x='END')
        pdf.set_font('Korean', '', 9)
        pdf.set_text_color(31, 41, 55)
        pdf.cell(0, 6, ', '.join(conditions), new_x='LMARGIN', new_y='NEXT')

    pdf.set_y(y_start + 30)

    # 법령별 그룹화
    grouped = {}
    for edu in educations:
        law_key = edu.get('law_short_name', '') or edu.get('law_name', '')
        if law_key not in grouped:
            grouped[law_key] = {'name': edu.get('law_name', ''), 'items': []}
        grouped[law_key]['items'].append(edu)

    for law_short, group in grouped.items():
        # 페이지 넘김 체크
        if pdf.get_y() > 250:
            pdf.add_page()

        # 법령 헤더
        pdf.set_fill_color(37, 99, 235)
        pdf.set_font('Korean', 'B', 10)
        pdf.set_text_color(255, 255, 255)
        pdf.cell(30, 8, f' {law_short}', fill=True, new_x='END')
        pdf.set_font('Korean', '', 9)
        pdf.set_text_color(100, 100, 100)
        pdf.cell(0, 8, f'  {group["name"]}', new_x='LMARGIN', new_y='NEXT')
        pdf.ln(2)

        for edu in group['items']:
            if pdf.get_y() > 245:
                pdf.add_page()

            # 교육명
            pdf.set_font('Korean', 'B', 10)
            pdf.set_text_color(31, 41, 55)
            pdf.cell(0, 7, edu.get('name', ''), new_x='LMARGIN', new_y='NEXT')

            # 테이블
            pdf.set_font('Korean', '', 8)
            col_w = [30, 65, 30, 65]
            row_data = [
                ('교육 대상', edu.get('target', ''), '교육 시간', edu.get('hours', '')),
                ('교육 주기', edu.get('cycle', ''), '법적 근거', edu.get('legal_basis', '')),
            ]

            for row in row_data:
                for i in range(0, 4, 2):
                    pdf.set_fill_color(249, 250, 251)
                    pdf.set_text_color(100, 100, 100)
                    pdf.set_font('Korean', 'B', 7)
                    pdf.cell(col_w[i], 6, f' {row[i]}', fill=True, border=1, new_x='END')
                    pdf.set_text_color(31, 41, 55)
                    pdf.set_font('Korean', '', 8)
                    pdf.cell(col_w[i+1], 6, f' {row[i+1]}', border=1, new_x='END')
                pdf.ln()

            # 과태료
            penalty = edu.get('penalty', '')
            if penalty:
                pdf.set_fill_color(254, 226, 226)
                pdf.set_text_color(220, 38, 38)
                pdf.set_font('Korean', 'B', 7)
                pdf.cell(30, 6, ' 과태료', fill=True, border=1, new_x='END')
                pdf.set_font('Korean', '', 8)
                pdf.cell(160, 6, f' {penalty}', border=1, new_x='LMARGIN', new_y='NEXT')

            # 비고
            notes = edu.get('notes', '')
            if notes:
                pdf.set_font('Korean', '', 7)
                pdf.set_text_color(100, 100, 100)
                pdf.cell(0, 5, f'* {notes}', new_x='LMARGIN', new_y='NEXT')

            pdf.ln(4)

        pdf.ln(2)

    buffer = io.BytesIO()
    pdf.output(buffer)
    buffer.seek(0)
    return buffer


# ── HWPX 생성 ──
def _add_hwpx_table(doc, rows_data):
    """Helper: 2열 테이블에 데이터 채우기"""
    num_rows = len(rows_data)
    tbl = doc.add_table(num_rows, 2)
    for r, (label, value) in enumerate(rows_data):
        tbl.set_cell_text(r, 0, label)
        tbl.set_cell_text(r, 1, value)


def generate_hwpx(search_info, educations):
    """검색 결과를 HWPX(한글) 문서로 생성"""
    from hwpx import HwpxDocument

    doc = HwpxDocument.new()

    # 제목
    doc.add_paragraph('업종별 법정 안전교육 분석 보고서')
    doc.add_paragraph('')

    # 검색 조건 요약
    doc.add_paragraph('1. 검색 조건')
    industry = search_info.get('industry_name', '')
    emp = search_info.get('employee_label', '')
    conditions = search_info.get('condition_names', [])

    summary_data = [
        ('항목', '내용'),
        ('업종', industry),
        ('상시근로자 수', emp),
        ('추가 조건', ', '.join(conditions) if conditions else '없음'),
        ('해당 교육 수', f'{len(educations)}건'),
        ('분석일', datetime.now().strftime('%Y년 %m월 %d일')),
    ]
    _add_hwpx_table(doc, summary_data)
    doc.add_paragraph('')

    # 법령별 그룹화
    grouped = {}
    for edu in educations:
        law_key = edu.get('law_short_name', '') or edu.get('law_name', '')
        if law_key not in grouped:
            grouped[law_key] = {'name': edu.get('law_name', ''), 'items': []}
        grouped[law_key]['items'].append(edu)

    # 교육 목록
    doc.add_paragraph('2. 해당 안전교육 목록')
    doc.add_paragraph('')

    section_num = 1
    for law_short, group in grouped.items():
        doc.add_paragraph(f'2-{section_num}. {group["name"]} ({law_short})')

        for edu in group['items']:
            rows = [
                ('항목', '내용'),
                ('교육명', edu.get('name', '')),
                ('교육 대상', edu.get('target', '')),
                ('교육 시간', edu.get('hours', '')),
                ('교육 주기', edu.get('cycle', '')),
                ('법적 근거', edu.get('legal_basis', '')),
            ]

            penalty = edu.get('penalty', '')
            if penalty:
                rows.append(('과태료', penalty))

            notes = edu.get('notes', '')
            if notes:
                rows.append(('비고', notes))

            _add_hwpx_table(doc, rows)
            doc.add_paragraph('')

        section_num += 1

    # 면책 조항
    doc.add_paragraph('3. 유의사항')
    doc.add_paragraph(
        '본 문서의 정보는 참고용이며, 법적 효력이 있는 정보가 아닙니다. '
        '정확한 법령 내용은 국가법령정보센터(www.law.go.kr)에서 반드시 확인하시기 바랍니다. '
        '법령 개정 시 내용이 변경될 수 있습니다.'
    )
    doc.add_paragraph(f'문서 생성일: {datetime.now().strftime("%Y년 %m월 %d일")}')
    doc.add_paragraph('SafeEdu Pro - 업종별 법정 안전교육 검색 시스템')

    buffer = io.BytesIO()
    doc.save_to_stream(buffer)
    buffer.seek(0)
    doc.close()
    return buffer
