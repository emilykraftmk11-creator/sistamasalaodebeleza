import { notFound } from "next/navigation";

import BeautyManager from "@/components/beauty-manager";

const SECTION_VIEWS = {
  appointments: "appointments",
  attendances: "attendances",
  categories: "categories",
  customers: "customers",
  employees: "employees",
  history: "history",
  services: "services",
  specialties: "specialties",
} as const;

export function generateStaticParams() {
  return Object.keys(SECTION_VIEWS).map((section) => ({ section }));
}

export default async function SectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  const initialView = SECTION_VIEWS[section as keyof typeof SECTION_VIEWS];
  if (!initialView) notFound();

  return <BeautyManager initialView={initialView} />;
}
