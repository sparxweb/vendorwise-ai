"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertTriangle,
  Bot,
  Brain,
  Building2,
  ClipboardList,
  FileText,
  LayoutDashboard,
  Search,
  Settings,
  ShieldCheck,
  Bell,
} from "lucide-react";
import { cn } from "@/lib/utils/format";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/invoices", label: "Invoices", icon: FileText },
  { href: "/purchase-orders", label: "Purchase Orders", icon: ClipboardList },
  { href: "/vendors", label: "Vendors", icon: Building2 },
  { href: "/exceptions", label: "Exception Center", icon: AlertTriangle },
  { href: "/memory", label: "Vendor Memory", icon: Brain },
  { href: "/assistant", label: "AI Assistant", icon: Bot },
  { href: "/settings", label: "Settings", icon: Settings },
];

interface ActiveProfile {
  full_name: string;
  email: string;
  role_label: string;
  initials: string;
  organization_name: string;
  data_mode: "supabase" | "demo";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [profile, setProfile] = useState<ActiveProfile | null>(null);
  const [authRequired, setAuthRequired] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/v1/profile")
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401) {
          setAuthRequired(true);
          return;
        }
        if (res.ok) {
          const data = await res.json();
          if (data?.profile) {
            setProfile(data.profile as ActiveProfile);
          }
        }
      })
      .catch(() => {
        // Non-fatal in shell header
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Left Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-200 px-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-900 text-white">
            <ShieldCheck className="h-4.5 w-4.5" />
          </div>
          <div className="leading-tight">
            <div className="text-sm font-bold tracking-tight text-slate-900">
              VENDORWISE
            </div>
            <div className="text-[10px] font-medium text-slate-500">
              AP Intelligence
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
            <div className="text-[11px] font-semibold text-slate-700">
              Human Control Policy
            </div>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              AI assists investigation only. Payments and final exception resolutions require human approval.
            </p>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Navigation */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 lg:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <div className="hidden rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 sm:block">
              Workspace:{" "}
              <span className="font-semibold text-slate-900">
                {profile?.organization_name ?? (authRequired ? "Sign in required" : "Starkven Demonstration Finance")}
              </span>
            </div>
            {profile?.data_mode === "demo" && (
              <span className="hidden rounded-md border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-sky-800 sm:inline-flex">
                DEMO ENVIRONMENT
              </span>
            )}
            <div className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-4 w-4 text-slate-400" />
              <input
                type="search"
                placeholder="Search invoices, vendors, POs..."
                aria-label="Global search"
                className="h-8 w-64 rounded-md border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/exceptions"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
              aria-label="View exception notifications"
            >
              <Bell className="h-4 w-4" />
            </Link>
            <Link
              href={authRequired ? "/login" : "/settings"}
              className="flex items-center gap-2 border-l border-slate-200 pl-3 hover:opacity-80"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-xs font-semibold text-white">
                {profile?.initials ?? (authRequired ? "—" : "…")}
              </div>
              <div className="hidden text-left leading-tight sm:block">
                <div className="text-xs font-semibold text-slate-900">
                  {profile?.full_name ?? (authRequired ? "Not signed in" : "VENDORWISE Demo Manager")}
                </div>
                <div className="text-[11px] text-slate-500">
                  {profile
                    ? profile.role_label
                    : authRequired
                    ? "Sign in"
                    : "Finance Administrator"}
                </div>
              </div>
            </Link>
          </div>
        </header>

        {/* Mobile Nav Strip */}
        <nav className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-3 py-2 lg:hidden">
          {NAV_ITEMS.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/dashboard" && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium",
                  active ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
