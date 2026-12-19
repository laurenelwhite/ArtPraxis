import type { Metadata } from "next";
import { AppShell } from "@/components/shell";
import { AuthProvider } from "@/providers/AuthProvider";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    nocache: true,
  },
};

export default function StudioGroupLayout({ children }: { children: React.ReactNode }) {
  return <AuthProvider><AppShell>{children}</AppShell></AuthProvider>;
}
