# SafeEdu Pro — 업종별 법정 안전교육 검색 시스템

## 프로젝트 개요
- 업종 + 사원수 + 추가조건으로 의무 안전교육을 검색하는 웹앱
- 대기업 납품 가능한 전문가용 UI
- 결과를 PDF/HWPX(한글) 문서로 다운로드 가능
- 논문 연구용으로도 활용 예정

## 기술 스택
- Backend: Python Flask
- Frontend: HTML + CSS + Vanilla JS (SPA 방식)
- Data: JSON 파일 기반 (DB 없음)
- 법령 API: law.go.kr Open API (OC=test)

## 배포
- GitHub: https://github.com/gudwns11171117-ux/safeedu-pro
- 호스팅: Render (무료, push하면 자동 배포)
- 도메인: Render에서 제공하는 URL

## 수정 시 참고
- 교육 데이터 수정: `data/education_db.json`
- 업종 분류 수정: `data/industry_categories.json`
- UI 수정: `templates/index.html`, `static/css/style.css`, `static/js/app.js`
- 검색 로직: `services/search_service.py`
- 문서 생성: `services/document_service.py`
- 법령 API: `services/law_api_service.py`

## 수정 후 배포
```bash
git add .
git commit -m "변경 내용"
git push
```
Render가 자동으로 재배포함 (1~2분)
