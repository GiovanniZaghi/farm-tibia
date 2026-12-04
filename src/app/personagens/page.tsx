import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { UserRound } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getCharacters } from "@/lib/queries";
import { hours, kk, shortDate } from "@/lib/format";
import { CharacterForm, CharacterKindToggle, CharacterLogin, DeleteCharacterButton } from "@/components/characters";
import { CharKindBadge, PageSkeleton, SectionTitle } from "@/components/ui";

export default function PersonagensPage() {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold">Personagens</h1>
        <p className="text-sm text-onSurface/60">
          Cadastre seus chars para vincular cada split a um deles e filtrar o dashboard por char. Em split de PT, o char da
          party com o mesmo nome é vinculado sozinho. Salve o e-mail e a senha da conta de cada char para copiar com um
          clique quando for trocar de char.
        </p>
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <section className="card h-fit p-4">
          <SectionTitle>Novo personagem</SectionTitle>
          <CharacterForm />
        </section>
        <section className="card p-4 lg:col-span-2">
          <SectionTitle>Seus personagens</SectionTitle>
          <Suspense fallback={<PageSkeleton />}>
            <CharacterList />
          </Suspense>
        </section>
      </div>
    </div>
  );
}

async function CharacterList() {
  await connection();
  const user = await requireUser();
  const chars = await getCharacters(user.id);

  if (chars.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-12 text-center text-sm text-onSurface/60">
        <UserRound className="h-10 w-10 opacity-40" />
        Nenhum personagem ainda. Cadastre o primeiro ao lado.
      </div>
    );
  }

  return (
    <ul className="divide-y divide-separator/30">
      {chars.map((c) => (
        <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/15 font-bold text-primary dark:text-primaryHighlight">
            {c.name.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <Link href={`/?char=${c.id}`} className="truncate font-bold hover:underline">
                {c.name}
              </Link>
              <CharKindBadge kind={c.kind} />
            </div>
            <div className="text-xs text-onSurface/60">
              {c.sessions} split{c.sessions === 1 ? "" : "s"} · {hours(c.minutes)} · lucro{" "}
              <b className={c.share < 0 ? "text-red" : ""}>{kk(c.share)}</b>
              {c.last_hunt && <> · última hunt {shortDate(c.last_hunt)}</>}
            </div>
          </div>
          <CharacterKindToggle id={c.id} kind={c.kind} />
          <Link
            href={`/?char=${c.id}`}
            className="rounded-md px-2 py-1 text-xs font-bold uppercase tracking-wide text-primary hover:bg-primary/10 dark:text-primaryHighlight"
          >
            Dashboard
          </Link>
          <DeleteCharacterButton id={c.id} name={c.name} />
          <CharacterLogin id={c.id} name={c.name} email={c.email} hasPassword={c.has_password} />
        </li>
      ))}
    </ul>
  );
}
