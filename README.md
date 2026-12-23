# 미래탐험대 (Future Odyssey)

초등학생이 교실의 실제 직업 활동과 경제생활을 경험하며 자신의 흥미와 핵심역량을 발견하는 진로·경제 시뮬레이션 웹앱입니다.

## 기술 구성

- Next.js 16 (App Router, 서버 컴포넌트·서버 액션), React 19, TypeScript
- DB: Supabase PostgreSQL에 서버가 직접 연결(drizzle-orm + postgres). 브라우저는 DB에 접근하지 않습니다.
- 로컬 개발·테스트: PGlite(이 컴퓨터 안에서 도는 Postgres). 설치할 것 없이 바로 실행됩니다.
- 40일 운영 설계: [docs/REBUILD_PLAN.md](docs/REBUILD_PLAN.md)

## 시작하기

```bash
pnpm install
pnpm dev
```

`DATABASE_URL`이 없으면 `.data/pglite`에 로컬 DB를 만들고 시연용 학급을 넣습니다.

| 역할 | 학급코드 | 이름 | PIN |
|---|---|---|---|
| 선생님 | 603 | 담임 | 1357 |
| 학생(임시 PIN) | 603 | 김민준 / 박서윤 / 이지우 | 3841 / 7152 / 2904 |

로컬 DB를 처음부터 다시 하려면 `.data` 폴더를 지웁니다.

## 환경 변수

| 이름 | 필요한 곳 | 설명 |
|---|---|---|
| `DATABASE_URL` | Vercel(Production·Preview) | Supabase Postgres 주소. 앱은 Transaction pooler(6543) 주소를 권장합니다. **비밀값이므로 저장소에 넣지 않습니다.** |
| `POSTGRES_URL`, `POSTGRES_URL_NON_POOLING` | Vercel | Supabase 연동이 자동으로 넣는 주소. `DATABASE_URL`이 없으면 이 값을 씁니다. |
| `ODYSSEY_TODAY` | 로컬 전용(선택) | `2026-12-21`처럼 넣으면 그 날짜로 가정하고 동작합니다. 운영에서는 무시됩니다. |
| `PGLITE_DIR` | 로컬 전용(선택) | 로컬 DB 폴더 위치 |

이전 버전의 `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`는 더 이상 쓰지 않습니다.

## DB 스키마와 보안

- 스키마: [lib/server/db/schema.ts](lib/server/db/schema.ts), SQL: [drizzle/](drizzle/)
- 새 앱의 표는 모두 `odyssey` 스키마에 있습니다. 예전 앱이 쓰는 `public`의 표와 이름이 같아도 섞이지 않으므로, 같은 Supabase 프로젝트를 그대로 쓸 수 있습니다.
- 모든 표에 RLS를 켜고 정책을 두지 않았습니다. 공개 키(anon)로는 아무것도 읽거나 쓸 수 없고, 서버만 소유자 권한으로 접근합니다.
- 학생은 내부 고유 ID로 구분하고 이름을 키로 쓰지 않습니다.
- PIN은 scrypt 해시로만 `credentials` 표에 저장합니다. 선생님도 PIN을 볼 수 없고 초기화만 할 수 있습니다. 학생은 몇 번 틀려도 잠기지 않고, 선생님 계정만 5번 틀리면 10분 잠깁니다.
- 세션 토큰은 해시만 저장하고, 쿠키는 `HttpOnly`, `SameSite=Strict`, 8시간입니다. 로그아웃하면 서버의 세션도 지웁니다.
- 잠긴 기능은 서버에서 막습니다. 주소를 직접 입력해도 데이터 없이 안내 화면만 보입니다.

## 운영 DB 준비

Vercel에 Supabase 연동이 있으면 `main`과 `rebuild/40-day`를 배포할 때 마이그레이션과 직업 목록이 자동으로 적용됩니다. 다른 브랜치는 DB를 바꾸지 않습니다. 첫 학급과 담임 계정은 미리보기의 `/setup`에서 한 번만 만들 수 있고, 학급이 생기면 이 화면은 닫힙니다. 실제 사이트에서는 항상 닫혀 있습니다.

직접 준비하려면:

```bash
# DATABASE_URL을 이 터미널에만 설정한 뒤
pnpm db:setup                                  # 마이그레이션 + 직업 목록
node scripts/setup-db.ts 603 "6학년 3반" 담임 13572468   # 학급과 담임 계정(처음 한 번)
```

스키마를 바꿨다면 `pnpm db:generate`로 새 SQL을 만들고 다시 `pnpm db:setup`을 실행합니다.

## 검사

```bash
pnpm test        # 규칙(날짜·해금·경제) + 실제 DB 흐름 시나리오
pnpm typecheck
pnpm lint
pnpm build
```
