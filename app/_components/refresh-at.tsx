"use client";
// 정해진 때가 되면 화면을 새로 그린다(게임 시간이 열리고 닫힐 때).
import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function RefreshAt({ ms }: { ms: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setTimeout(() => router.refresh(), ms + 500);
    return () => clearTimeout(timer);
  }, [ms, router]);
  return null;
}
