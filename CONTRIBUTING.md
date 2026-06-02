# 기여 가이드

## 커밋 메시지 컨벤션 (Conventional Commits)

```
<type>(<scope>): <subject>

<body>

<footer>
```

- **subject**: 50자 이내, 명령형, 마침표 없음
- **body**: 무엇을·왜 바꿨는지 (한 줄 72자)
- **footer**: `Closes #123`, Breaking change 등

### type

| type | 의미 |
|------|------|
| `feat` | 새 기능 |
| `fix` | 버그 수정 |
| `refactor` | 동작 변경 없는 구조 개선 |
| `perf` | 성능 개선 |
| `docs` | 문서만 변경 |
| `style` | 포맷팅 (동작 무관) |
| `test` | 테스트 추가/수정 |
| `build` | 빌드/의존성 변경 |
| `chore` | 기타 설정·잡일 |

### scope (예시)

`engine` · `personas` · `layout` · `wiring` · `shell` · `docs` · `build`

### 커밋 템플릿 등록

```bash
git config commit.template .gitmessage
```

## 브랜치 전략

- 기본 브랜치: `main`
- 작업 브랜치: `<type>/<요약>` (예: `refactor/lego-architecture`)
- `main` 직접 커밋 금지 — 브랜치 → PR → 머지

## PR / 이슈

- PR은 `.github/PULL_REQUEST_TEMPLATE.md` 양식을 따른다.
- 이슈는 `.github/ISSUE_TEMPLATE/` 의 버그/기능 템플릿을 사용한다.
- 머지 전 `npm run build` (타입 체크 포함) 통과 필수.

## 검증

테스트 프레임워크는 없다. 변경은 `npm run build`(타입 체크)와 dev 서버 동작으로 확인한다.
