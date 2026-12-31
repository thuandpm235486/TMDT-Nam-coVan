"use client";

import { ChevronDown, LogOut, Menu, ShieldCheck, User, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { Badge } from "@/shared/ui/Badge";
import { BrandLogo } from "@/features/storefront/components/BrandLogo";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/shared/ui/Breadcrumb";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/DropdownMenu";
import { useNavItems } from "../hooks/useNavItems";
import { Sidebar } from "./Sidebar";

export interface AdminShellProps {
  userName: string;
  roleName: string;
  mfaEnabled?: boolean;
  permissions: readonly string[];
  onOpenMfa?: () => void;
  onLogout: () => void;
  children: ReactNode;
}

interface Crumb {
  label: string;
  href?: string;
}

function getBreadcrumbs(pathname: string): Crumb[] {
  if (pathname.startsWith("/admin/warehouses")) {
    return [
      { label: "Kho WMS", href: "/admin/warehouses" },
      { label: "Kho & vị trí kệ" },
    ];
  }
  if (pathname.startsWith("/admin/orders")) {
    return [
      { label: "Bán hàng", href: "/admin/orders" },
      { label: "Đơn hàng" },
    ];
  }
  if (pathname.startsWith("/admin/inventory")) {
    return [
      { label: "Kho WMS", href: "/admin/warehouses" },
      { label: "Tồn kho & Nhập kho" },
    ];
  }
  if (pathname.startsWith("/admin/products")) {
    return [
      { label: "Hàng hóa", href: "/admin/products" },
      { label: "Danh mục & Sản phẩm" },
    ];
  }
  if (pathname.startsWith("/admin/batches")) {
    return [
      { label: "Sản xuất", href: "/admin/batches" },
      { label: "Sản xuất lô & Công thức phôi" },
    ];
  }
  if (pathname.startsWith("/admin/dashboard")) {
    return [{ label: "Tổng quan" }];
  }
  return [{ label: "Hệ thống" }];
}

export function AdminShell({
  userName,
  roleName,
  mfaEnabled,
  permissions,
  onOpenMfa,
  onLogout,
  children,
}: AdminShellProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const items = useNavItems(permissions);
  const crumbs = getBreadcrumbs(pathname);
  useEffect(() => { setMenuOpen(false); }, [pathname]);

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      {menuOpen && <button type="button" aria-label="Đóng menu" onClick={() => setMenuOpen(false)} className="fixed inset-0 z-30 bg-black/40 md:hidden" />}
      <aside id="admin-navigation" className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform md:visible md:static md:h-screen md:shrink-0 md:translate-x-0 ${menuOpen ? "visible translate-x-0" : "invisible -translate-x-full"}`}>
        <div className="flex h-14 items-center gap-2.5 border-b border-slate-200 px-4">
          <BrandLogo className="size-10" />
          <div className="leading-tight">
            <div className="text-sm font-semibold text-slate-900">Mộc Chi Thảo</div>
            <div className="text-[11px] text-slate-500">Quản lý cửa hàng</div>
          </div>
          <button type="button" onClick={() => setMenuOpen(false)} aria-label="Đóng menu" className="ml-auto rounded p-2 text-slate-700 md:hidden"><X className="size-5" /></button>
        </div>
        <Sidebar items={items} currentPath={pathname} />
        <div className="border-t border-slate-200 p-3">
          <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5">
            <div className="leading-tight">
              <div className="text-xs font-semibold text-slate-800">© Mộc Chi Thảo</div>
              <div className="text-[11px] text-slate-500">Quản lý cửa hàng</div>
            </div>
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
          </div>
        </div>
      </aside>
      <div className="flex h-screen min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 sm:px-6">
          <button type="button" onClick={() => setMenuOpen(true)} aria-label="Mở menu" aria-controls="admin-navigation" aria-expanded={menuOpen} className="rounded p-2 text-slate-700 hover:bg-slate-100 md:hidden"><Menu className="size-5" /></button>
          <Breadcrumb>
            <BreadcrumbList>
              {crumbs.map((crumb, index) => {
                const isLast = index === crumbs.length - 1;
                return (
                  <Fragment key={crumb.label}>
                    {index > 0 && <BreadcrumbSeparator />}
                    <BreadcrumbItem>
                      {isLast || !crumb.href ? (
                        <BreadcrumbPage>{crumb.label}</BreadcrumbPage>
                      ) : (
                        <BreadcrumbLink asChild>
                          <Link href={crumb.href}>{crumb.label}</Link>
                        </BreadcrumbLink>
                      )}
                    </BreadcrumbItem>
                  </Fragment>
                );
              })}
            </BreadcrumbList>
          </Breadcrumb>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex items-center gap-2.5 rounded-full border border-slate-200 bg-white py-1 pl-1.5 pr-2.5 text-sm transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-slate-600">
                  <User className="h-3.5 w-3.5" />
                </div>
                <span className="hidden font-medium text-slate-900 sm:inline">{userName}</span>
                <span className="hidden sm:inline"><Badge variant="brand">{roleName}</Badge></span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none text-slate-900">{userName}</p>
                  <p className="text-xs leading-none text-slate-500">{roleName}</p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {onOpenMfa && (
                <DropdownMenuItem onClick={onOpenMfa}>
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span className="flex-1">Bảo mật 2FA</span>
                  <span className="text-[11px] text-slate-500">
                    {mfaEnabled ? "Đã bật" : "Chưa bật"}
                  </span>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onClick={onLogout}
                className="text-red-600 focus:bg-red-50 focus:text-red-700"
              >
                <LogOut className="h-4 w-4" />
                <span>Đăng xuất</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>
        <div className="flex-1 overflow-y-auto">
          <main className="mx-auto w-full max-w-[1400px] p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
