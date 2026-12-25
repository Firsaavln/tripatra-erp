"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Building2,
  Calendar,
  ChevronRight,
  FileSpreadsheet,
  FileText,
  Flame,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Receipt,
  Settings,
  Shield,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { formatTodayId, getCompanyInitials } from "@/lib/format";
import { hasAnyPermission, hasPermission } from "@/lib/permissions";
import type { AuthUser, CompanyBranding } from "@/types/api";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  permissions: string[];
  ready: boolean;
}

interface NavGroup {
  label: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Ikhtisar",
    items: [
      {
        label: "Executive Dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
        permissions: ["dashboard.view"],
        ready: true,
      },
    ],
  },
  {
    label: "Operasional & Tagihan",
    items: [
      {
        label: "Penawaran Harga",
        href: "/quotations",
        icon: FileText,
        permissions: ["quotations.view"],
        ready: true,
      },
      {
        label: "Delivery Order",
        href: "/delivery-orders",
        icon: Truck,
        permissions: ["delivery_orders.view"],
        ready: true,
      },
      {
        label: "Invoice & Piutang",
        href: "/invoices",
        icon: Receipt,
        permissions: ["billing.invoices.view"],
        ready: true,
      },
      {
        label: "Laporan & Export",
        href: "/reports",
        icon: FileSpreadsheet,
        permissions: [
          "reports.sales.view",
          "reports.cashflow.view",
          "reports.ar_aging.view",
          "reports.operations.view",
        ],
        ready: true,
      },
    ],
  },
  {
    label: "Master Data",
    items: [
      {
        label: "Customer",
        href: "/customers",
        icon: Building2,
        permissions: ["master.customers.view"],
        ready: true,
      },
      {
        label: "Produk & Harga BBM",
        href: "/products",
        icon: Flame,
        permissions: ["master.products.view"],
        ready: true,
      },
      {
        label: "Armada & Supir",
        href: "/fleet",
        icon: Users,
        permissions: ["master.fleet.view"],
        ready: true,
      },
      {
        label: "Rekening Bank",
        href: "/bank-accounts",
        icon: Landmark,
        permissions: ["master.banks.view"],
        ready: true,
      },
    ],
  },
  {
    label: "Administrasi",
    items: [
      {
        label: "Profil Perusahaan",
        href: "/settings",
        icon: Settings,
        permissions: ["master.company.manage"],
        ready: true,
      },
      {
        label: "Manajemen User",
        href: "/users",
        icon: Shield,
        permissions: ["governance.users.view", "governance.audit.view"],
        ready: true,
      },
    ],
  },
];

const BREADCRUMB_MAP: Record<string, string[]> = {
  "/dashboard": ["Executive Dashboard"],
  "/customers": ["Master Data", "Customer"],
  "/products": ["Master Data", "Produk & Harga BBM"],
  "/fleet": ["Master Data", "Armada & Supir"],
  "/bank-accounts": ["Master Data", "Rekening Bank"],
  "/quotations": ["Operasional", "Penawaran Harga"],
  "/delivery-orders": ["Operasional", "Delivery Order"],
  "/invoices": ["Operasional", "Invoice & Piutang"],
  "/reports": ["Operasional", "Laporan & Export"],
  "/settings": ["Administrasi", "Profil Perusahaan"],
  "/users": ["Administrasi", "Manajemen User & RBAC"],
};

function SidebarContent({
  user,
  branding,
  pathname,
  collapsed = false,
  onNavigate,
  onLogout,
}: {
  user: AuthUser;
  branding?: CompanyBranding;
  pathname: string;
  collapsed?: boolean;
  onNavigate?: () => void;
  onLogout: () => void;
}) {
  return (
    <div className="flex h-full flex-col bg-white text-slate-700">
      {/* Brand Header */}
      <div
        className={`flex h-16 shrink-0 items-center border-b border-slate-200/80 ${
          collapsed ? "justify-center px-2" : "px-4"
        }`}
      >
        <Link
          href="/dashboard"
          onClick={onNavigate}
          className="flex min-w-0 items-center gap-3"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/logo-icon.png"
            alt="Logo PT. Tripatra Energi Sanjaya"
            className="h-9 w-9 shrink-0 object-contain"
          />

          {!collapsed && (
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-bold tracking-tight text-slate-900">
                Tripatra ERP
              </p>
              <p className="truncate text-[11px] font-medium text-slate-500">
                Fuel &amp; Billing Suite
              </p>
            </div>
          )}
        </Link>
      </div>

      {/* Navigasi Berbasis Permission RBAC */}
      <nav
        aria-label="Navigasi Utama ERP"
        className="erp-scroll flex-1 space-y-5 overflow-y-auto px-3 py-4"
      >
        {NAV_GROUPS.map((group) => {
          const visible = group.items.filter((item) =>
            hasAnyPermission(user, item.permissions)
          );
          if (visible.length === 0) return null;

          return (
            <div key={group.label}>
              {!collapsed ? (
                <p className="mb-1.5 px-2.5 text-[10px] font-bold uppercase tracking-[0.13em] text-slate-400">
                  {group.label}
                </p>
              ) : (
                <div className="mx-auto mb-2 h-px w-6 bg-slate-200" />
              )}

              <ul className="space-y-1">
                {visible.map((item) => {
                  const Icon = item.icon;
                  const isActive =
                    item.ready &&
                    (pathname === item.href || pathname.startsWith(`${item.href}/`));

                  const activeLinkClasses = `group relative flex min-h-10 items-center gap-3 rounded-xl px-2.5 py-2 text-[13px] font-medium transition 3xl:text-sm ${
                    collapsed ? "justify-center" : ""
                  } ${
                    isActive
                      ? "bg-blue-50/90 font-semibold text-blue-700 shadow-[inset_0_0_0_1px_rgba(191,219,254,0.85)]"
                      : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                  }`;

                  const activeIconClasses = `h-[18px] w-[18px] shrink-0 transition-colors ${
                    isActive
                      ? "text-blue-600"
                      : "text-slate-400 group-hover:text-slate-700"
                  }`;

                  if (collapsed) {
                    return (
                      <li key={item.href}>
                        <Tooltip>
                          {item.ready ? (
                            <TooltipTrigger
                              render={
                                <Link
                                  href={item.href}
                                  onClick={onNavigate}
                                  aria-label={item.label}
                                  aria-current={isActive ? "page" : undefined}
                                  className={activeLinkClasses}
                                />
                              }
                            >
                              {isActive && (
                                <span
                                  aria-hidden="true"
                                  className="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-blue-600"
                                />
                              )}
                              <Icon className={activeIconClasses} />
                            </TooltipTrigger>
                          ) : (
                            <TooltipTrigger
                              type="button"
                              aria-disabled="true"
                              aria-label={`${item.label} (Segera)`}
                              className="flex min-h-10 w-full cursor-not-allowed items-center justify-center rounded-xl px-2.5 py-2 text-slate-400"
                            >
                              <Icon className="h-[18px] w-[18px] shrink-0 text-slate-300" />
                            </TooltipTrigger>
                          )}
                          <TooltipContent side="right">
                            {item.label}
                            {!item.ready ? " (Segera)" : ""}
                          </TooltipContent>
                        </Tooltip>
                      </li>
                    );
                  }

                  return (
                    <li key={item.href}>
                      {item.ready ? (
                        <Link
                          href={item.href}
                          onClick={onNavigate}
                          aria-current={isActive ? "page" : undefined}
                          className={activeLinkClasses}
                        >
                          {isActive && (
                            <span
                              aria-hidden="true"
                              className="absolute top-2 bottom-2 left-0 w-1 rounded-r-full bg-blue-600"
                            />
                          )}
                          <Icon className={activeIconClasses} />
                          <span className="truncate">{item.label}</span>
                        </Link>
                      ) : (
                        <span className="flex min-h-10 cursor-not-allowed items-center gap-3 rounded-xl px-2.5 py-2 text-[13px] font-medium text-slate-400 3xl:text-sm">
                          <Icon className="h-[18px] w-[18px] shrink-0 text-slate-300" />
                          <span className="truncate">{item.label}</span>
                          <span className="ml-auto rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
                            Soon
                          </span>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>

      {/* Footer Info & Profil User */}
      <div className="shrink-0 space-y-2.5 border-t border-slate-200/80 p-3">
        {!collapsed && (
          <div className="flex items-center gap-2.5 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-2">
            <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500 ring-4 ring-emerald-500/15" />
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[11px] font-semibold text-slate-700">
                {branding?.city ?? "Pangkalpinang"}
              </p>
              <p className="erp-num truncate text-[10px] text-slate-500">
                PPN Default {branding?.defaultPpnRate ?? 11}%
              </p>
            </div>
          </div>
        )}

        <div
          className={`flex items-center rounded-xl border border-slate-200/80 bg-white p-2 shadow-2xs ${
            collapsed ? "flex-col gap-2" : "gap-2.5"
          }`}
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 text-xs font-bold text-white">
            {getCompanyInitials(user.name)}
          </div>

          {!collapsed && (
            <div className="min-w-0 flex-1 leading-tight">
              <p className="truncate text-xs font-semibold text-slate-900">
                {user.name}
              </p>
              <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                {user.role}
              </p>
            </div>
          )}

          <Tooltip>
            <TooltipTrigger
              type="button"
              onClick={onLogout}
              aria-label="Keluar dari ERP"
              className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
            >
              <LogOut className="h-4 w-4" />
            </TooltipTrigger>
            <TooltipContent side={collapsed ? "right" : "top"}>
              Keluar dari Sistem
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    </div>
  );
}

export function ErpShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const {
    data: user,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["auth-me"],
    queryFn: () => apiFetch<AuthUser>("/auth/me"),
  });

  const { data: branding } = useQuery({
    queryKey: ["public-branding"],
    queryFn: () => apiFetch<CompanyBranding>("/reporting/branding"),
    enabled: Boolean(user),
  });

  useEffect(() => {
    if (isError) {
      router.replace("/login");
    }
  }, [isError, router]);

  const handleLogout = async () => {
    try {
      await apiFetch<void>("/auth/logout", { method: "POST" });
    } finally {
      queryClient.clear();
      toast.success("Sesi berhasil diakhiri.");
      router.replace("/login");
    }
  };

  if (isLoading || !user) {
    return (
      <div className="flex min-h-screen bg-[#F8FAFC]">
        <div className="hidden w-[252px] shrink-0 border-r border-slate-200 bg-white p-4 lg:block">
          <Skeleton className="h-9 w-40 rounded-xl" />
          <div className="mt-8 space-y-2.5">
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
            <Skeleton className="h-10 w-full rounded-xl" />
          </div>
        </div>
        <div className="flex-1 p-4 sm:p-6 lg:p-8">
          <Skeleton className="h-8 w-56 rounded-lg" />
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Skeleton className="h-36 rounded-2xl" />
            <Skeleton className="h-36 rounded-2xl" />
            <Skeleton className="h-36 rounded-2xl" />
            <Skeleton className="h-36 rounded-2xl" />
          </div>
        </div>
      </div>
    );
  }

  const breadcrumbSegments =
    BREADCRUMB_MAP[pathname] ??
    Object.entries(BREADCRUMB_MAP).find(([prefix]) =>
      pathname.startsWith(prefix)
    )?.[1] ?? ["Executive Dashboard"];

  const quickActions: Array<{
    label: string;
    description: string;
    href: string;
    icon: LucideIcon;
    allowed: boolean;
  }> = [
    {
      label: "Penawaran Harga (SPH)",
      description: "Buat surat penawaran BBM baru",
      href: "/quotations",
      icon: FileText,
      allowed: hasPermission(user, "quotations.manage"),
    },
    {
      label: "Delivery Order (DO)",
      description: "Terbitkan surat jalan armada",
      href: "/delivery-orders",
      icon: Truck,
      allowed: hasPermission(user, "delivery_orders.manage"),
    },
    {
      label: "Invoice Tagihan",
      description: "Buat faktur PPN & piutang",
      href: "/invoices",
      icon: Receipt,
      allowed: hasPermission(user, "billing.invoices.manage"),
    },
    {
      label: "Customer Baru",
      description: "Tambah mitra pembeli BBM",
      href: "/customers",
      icon: Building2,
      allowed: hasPermission(user, "master.customers.manage"),
    },
  ].filter((a) => a.allowed);

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {/* Desktop & TV Collapsible Clean White Sidebar */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 border-r border-slate-200/80 bg-white transition-[width] duration-200 ease-out lg:block ${
          collapsed ? "w-[74px]" : "w-[252px] 3xl:w-[280px]"
        }`}
      >
        <SidebarContent
          user={user}
          branding={branding}
          pathname={pathname}
          collapsed={collapsed}
          onLogout={handleLogout}
        />
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Sticky Topbar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:px-6 3xl:px-8">
          <div className="flex min-w-0 items-center gap-2">
            {/* Tombol Drawer untuk Ponsel & Tablet */}
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger
                type="button"
                aria-label="Buka Menu Navigasi"
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </SheetTrigger>
              <SheetContent side="left" className="w-[280px] max-w-[85vw] p-0">
                <SheetTitle className="sr-only">Menu Navigasi Tripatra ERP</SheetTitle>
                <SheetDescription className="sr-only">
                  Navigasi utama modul operasional dan master data ERP.
                </SheetDescription>
                <SidebarContent
                  user={user}
                  branding={branding}
                  pathname={pathname}
                  onNavigate={() => setMobileOpen(false)}
                  onLogout={handleLogout}
                />
              </SheetContent>
            </Sheet>

            {/* Tombol Collapse Sidebar untuk Desktop & TV */}
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCollapsed((prev) => !prev)}
              className="hidden h-9 w-9 rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:inline-flex"
              aria-label={collapsed ? "Perluas Sidebar" : "Perkecil Sidebar"}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-[18px] w-[18px]" />
              ) : (
                <PanelLeftClose className="h-[18px] w-[18px]" />
              )}
            </Button>

            {/* Breadcrumb Terstruktur */}
            <nav
              aria-label="Breadcrumb"
              className="flex min-w-0 items-center gap-1.5 text-xs sm:text-[13px] 3xl:text-sm"
            >
              <Link
                href="/dashboard"
                className="hidden shrink-0 font-medium text-slate-400 transition hover:text-slate-700 sm:inline"
              >
                Tripatra ERP
              </Link>
              {breadcrumbSegments.map((seg, idx) => {
                const isLast = idx === breadcrumbSegments.length - 1;
                return (
                  <span key={seg} className="flex min-w-0 items-center gap-1.5">
                    <ChevronRight
                      className={`h-3.5 w-3.5 shrink-0 text-slate-300 ${
                        idx === 0 ? "hidden sm:inline" : ""
                      }`}
                    />
                    <span
                      className={`truncate ${
                        isLast
                          ? "font-semibold text-slate-900"
                          : "hidden font-medium text-slate-500 md:inline"
                      }`}
                    >
                      {seg}
                    </span>
                  </span>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <span
              suppressHydrationWarning
              className="hidden items-center gap-1.5 rounded-xl border border-slate-200/90 bg-slate-50/75 px-3 py-1.5 text-xs font-medium text-slate-600 md:inline-flex 3xl:text-sm"
            >
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              {formatTodayId()}
            </span>

            {quickActions.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  type="button"
                  className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 text-xs font-semibold text-white shadow-xs transition hover:bg-slate-800 sm:px-3.5 3xl:h-10 3xl:px-4 3xl:text-sm"
                >
                  <Plus className="h-4 w-4" />
                  <span className="hidden sm:inline">Buat Baru</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64 rounded-2xl p-1.5">
                  <p className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Aksi Cepat
                  </p>
                  <DropdownMenuSeparator />
                  {quickActions.map((action) => {
                    const ActionIcon = action.icon;
                    return (
                      <DropdownMenuItem
                        key={action.href}
                        onClick={() => router.push(action.href)}
                        className="flex cursor-pointer items-start gap-2.5 rounded-xl px-2.5 py-2"
                      >
                        <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                          <ActionIcon className="h-3.5 w-3.5" />
                        </div>
                        <div className="min-w-0 leading-tight">
                          <p className="text-xs font-semibold text-slate-900">
                            {action.label}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {action.description}
                          </p>
                        </div>
                      </DropdownMenuItem>
                    );
                  })}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        </header>

        {/* Fluid Workspace Container (Ponsel -> Tablet -> Desktop -> TV 1920px) */}
        <main className="mx-auto w-full max-w-[1920px] flex-1 p-4 sm:p-6 3xl:p-8">
          {children}
        </main>
      </div>
    </div>
  );
}
