import type { Metadata } from "next";
import { SecurityPlayground } from "@/components/SecurityPlayground";

export const metadata: Metadata = { title: "Security playground" };

export default function SecurityPage() {
  return <SecurityPlayground />;
}
