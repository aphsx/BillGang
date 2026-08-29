import { ScreenAppBar } from "@/components/ui";
import type { Bill } from "@/lib/types";

export function BillNav({
  bill,
  title,
  backHref = "/",
  action,
}: {
  bill: Bill;
  title: string;
  backHref?: string;
  action?: React.ReactNode;
}) {
  return <ScreenAppBar title={title} backHref={backHref} action={action} billName={bill.name} />;
}
