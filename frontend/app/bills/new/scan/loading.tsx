import { MascotLoading } from "@/components/mascot-loading";
import { ScreenAppBar } from "@/components/ui";

export default function Loading() {
  return (
    <main className="mx-auto min-h-screen w-full max-w-md bg-bg px-5 pb-8">
      <ScreenAppBar title="Scan Receipt" />
      <MascotLoading fullScreen={false} />
    </main>
  );
}
