# Supabase

이 폴더의 예전 RPC·마이그레이션은 40일 리빌딩에서 더 이상 쓰지 않습니다.
지금 스키마와 SQL은 `drizzle/` 폴더에 있고, 적용 방법은 저장소 최상위 `README.md`의 "운영 DB 준비"를 보세요.

- 앱 서버는 `DATABASE_URL`(Supabase Postgres 주소)로 직접 연결합니다.
- 모든 표에 RLS를 켜고 정책을 두지 않아, 공개 키로는 접근할 수 없습니다.
