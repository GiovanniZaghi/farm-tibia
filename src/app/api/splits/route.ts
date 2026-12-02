import { revalidatePath } from "next/cache";
import { getOptionalUser } from "@/lib/auth";
import { saveSplit } from "@/lib/splits";

/**
 * POST com o texto do split no corpo (text/plain). Exige estar logado (cookie de sessão).
 * Em split de PT, ?char=Nome diz qual char é você.
 */
export async function POST(request: Request) {
  const user = await getOptionalUser();
  if (!user) return Response.json({ ok: false, error: "Faça login." }, { status: 401 });
  const text = await request.text();
  const myMember = new URL(request.url).searchParams.get("char");
  const result = await saveSplit(user.id, text, { myMember });
  if (result.ok) revalidatePath("/", "layout");
  return Response.json(result, { status: result.ok ? 201 : 400 });
}
