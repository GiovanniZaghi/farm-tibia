import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { getCharacters, getLastServiceCharacter, getMyChars } from "@/lib/queries";
import { NewSplitForm } from "@/components/new-split-form";
import { PageSkeleton } from "@/components/ui";

export default function NovaPage() {
  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold">Novo loot split</h1>
        <p className="text-sm text-onSurface/60">
          Hunting Session Analyser vira <b>farm/service</b>; Party Hunt vira <b>farm/pt</b> (divide supplies e lucro).
        </p>
      </div>
      <Suspense fallback={<PageSkeleton />}>
        <Form />
      </Suspense>
    </div>
  );
}

async function Form() {
  await connection();
  const user = await requireUser();
  const [myChars, characters, lastServiceChar] = await Promise.all([
    getMyChars(user.id),
    getCharacters(user.id),
    getLastServiceCharacter(user.id),
  ]);
  return (
    <NewSplitForm
      myChars={myChars}
      username={user.username}
      characters={characters.map(({ id, name, kind }) => ({ id, name, kind }))}
      lastServiceChar={lastServiceChar}
    />
  );
}
