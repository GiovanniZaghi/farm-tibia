import { NewSplitForm } from "@/components/new-split-form";

export default function NovaPage() {
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">Novo loot split</h1>
      <NewSplitForm />
    </div>
  );
}
