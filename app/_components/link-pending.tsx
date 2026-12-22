"use client";
// 메뉴를 누른 순간 도는 표시. 화면이 바뀌기 전에도 "눌렸다"는 것을 바로 알려 준다. Link 안에서만 쓴다.
import { useLinkStatus } from "next/link";

export function LinkPending() {
  const { pending } = useLinkStatus();
  return <span aria-hidden="true" className={`link-pending${pending ? " is-on" : ""}`} />;
}
