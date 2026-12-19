import React from "react";
import { AdminDashboardView } from "@/components/admin/AdminDashboardView";

export default function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <AdminDashboardView />
      {children}
    </>
  );
}
