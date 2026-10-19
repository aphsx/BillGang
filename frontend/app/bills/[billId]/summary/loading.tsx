import { MascotLoading } from "@/components/mascot-loading";
import { SummaryExitBar } from "@/components/static-chrome";

export default function Loading() {
  return (
    <>
      <div className="mx-auto w-full max-w-md px-4 py-8 pb-28">
        <MascotLoading fullScreen={false} />
      </div>
      <SummaryExitBar shareDisabled />
    </>
  );
}
