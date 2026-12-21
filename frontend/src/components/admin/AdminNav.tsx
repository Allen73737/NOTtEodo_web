"use client";

import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowLeft,
  Bot,
  Cloud,
  Database,
  LayoutDashboard,
  Menu,
  MessageSquareHeart,
  PackageCheck,
  PanelsTopLeft,
  Scale,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Terminal,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ThemeToggle, ViewToggle } from "@/components/site/Toggles";
import { ADMIN_TABS } from "@/lib/admin-tabs";

const ICONS = { LayoutDashboard, Users, Cloud, Database, Bot, Terminal, MessageSquareHeart, Smartphone, PackageCheck, SlidersHorizontal, Sparkles, Scale, PanelsTopLeft };

export function AdminNav() {
  const path = usePathname();
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const active = navRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!active) return;
    // Keep the active tab centred in the mobile horizontal strip without scrolling the page.
    if (window.matchMedia("(max-width: 860px)").matches) {
      active.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
    }
  }, [path]);

  return (
    <nav ref={navRef} aria-label="Admin" className="admin__nav">
      {ADMIN_TABS.map((t) => {
        const Icon = ICONS[t.icon as keyof typeof ICONS];
        const active = t.href === "/admin" ? path === "/admin" : path?.startsWith(t.href);
        return (
          <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined}>
            <Icon size={15} strokeWidth={1.7} aria-hidden className="cards-only" />
            <span>{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

/** Mobile-only drawer holding all 13 sections, theme/view toggles, and sign out. */
export function AdminMobileMenu({ userEmail }: { userEmail: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [path]);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button type="button" className="btn btn-ghost admin__menu-btn" aria-label="Open admin menu">
          <Menu size={17} strokeWidth={1.8} aria-hidden />
          <span>Menu</span>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="scrim" />
        <Dialog.Content className="drawer admin-drawer" aria-describedby={undefined}>
          <div className="drawer__head">
            <Dialog.Title className="mono-cap" style={{ margin: 0, color: "var(--c-accent)" }}>
              Admin Navigation
            </Dialog.Title>
            <Dialog.Close className="icon-btn" aria-label="Close menu">
              <X size={18} />
            </Dialog.Close>
          </div>

          <nav aria-label="All admin sections" className="admin-drawer__links">
            {ADMIN_TABS.map((t) => {
              const Icon = ICONS[t.icon as keyof typeof ICONS];
              const active = t.href === "/admin" ? path === "/admin" : path?.startsWith(t.href);
              return (
                <Link
                  key={t.href}
                  href={t.href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setOpen(false)}
                >
                  <Icon size={16} strokeWidth={1.7} aria-hidden />
                  <span>{t.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="admin-drawer__foot">
            <div className="admin-drawer__account">
              <p className="mono-cap" style={{ margin: 0, color: "var(--c-text-soft)" }}>
                Signed in
              </p>
              <p className="admin__email">{userEmail}</p>
            </div>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <div className="row" style={{ gap: 6 }}>
                <ViewToggle />
                <ThemeToggle />
              </div>
              <form action="/auth/sign-out" method="post">
                <button className="btn btn-quiet">Sign out</button>
              </form>
            </div>
            <Link href="/" className="btn btn-ghost" onClick={() => setOpen(false)} style={{ width: "100%" }}>
              <ArrowLeft size={15} strokeWidth={1.8} aria-hidden />
              Back to the website
            </Link>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
