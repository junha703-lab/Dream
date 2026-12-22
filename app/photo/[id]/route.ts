// 업무 사진. 로그인한 사람 가운데 볼 수 있는 사람에게만 보낸다(주소를 알아도 남은 볼 수 없다).
import { currentUser } from "@/lib/server/session.ts";
import { readPhoto } from "@/lib/server/services/photos.ts";
import { getTeacher } from "@/lib/server/services/teacher.ts";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const [{ id }, user] = await Promise.all([params, currentUser()]);
  const teacher = user?.role === "teacher" ? await getTeacher(user.db, user.userId) : null;
  const viewer = teacher ? { role: "teacher" as const, classId: teacher.classId } : user?.role === "student" ? { role: "student" as const, id: user.userId } : null;
  const data = user && viewer ? await readPhoto(user.db, viewer, id) : null;
  if (!data) return new Response("사진을 볼 수 없어요.", { status: 404 });
  return new Response(new Uint8Array(data), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=600", Vary: "Cookie", "X-Content-Type-Options": "nosniff" } });
}
