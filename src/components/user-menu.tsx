import Link from "next/link";
import { LogOut, User } from "lucide-react";
import { getOptionalUser } from "@/lib/auth";
import { logoutAction } from "@/app/auth-actions";

export async function UserMenu() {
  const user = await getOptionalUser();
  if (!user) {
    return (
      <Link href="/login" className="rounded-md px-3 py-1.5 text-sm font-bold uppercase tracking-wide hover:bg-onPrimary/15">
        Entrar
      </Link>
    );
  }
  return (
    <div className="flex items-center gap-1 border-l border-onPrimary/25 pl-3 dark:border-separator/40">
      <span className="flex items-center gap-1.5 text-sm font-medium">
        <User className="h-4 w-4 opacity-70" />
        {user.username}
      </span>
      <form action={logoutAction}>
        <button
          type="submit"
          title="Sair"
          className="rounded-full p-2 transition hover:bg-onPrimary/15 dark:hover:bg-onSurface/10"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}
