/** 기록에 붙은 사진을 작게 보여 주고, 누르면 크게 연다 */
export function PhotoThumb({ id, large }: { id: string; large?: boolean }) {
  return (
    <a className={`photo-thumb${large ? " photo-thumb--large" : ""}`} href={`/photo/${id}`} target="_blank" rel="noopener noreferrer">
      {/* eslint-disable-next-line @next/next/no-img-element -- 로그인한 사람만 보는 사진이라 이미지 최적화 서버를 거치지 않는다 */}
      <img src={`/photo/${id}`} alt="업무 사진 크게 보기" loading="lazy" />
    </a>
  );
}
