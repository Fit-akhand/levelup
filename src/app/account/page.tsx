import { notFound } from "next/navigation";
import Account from "@/components/Account";
import { accountsEnabled } from "@/lib/features";

export const metadata = { title: "Account" };

export default function AccountPage() {
  if (!accountsEnabled()) notFound(); // accounts are switched off
  return <Account />;
}
