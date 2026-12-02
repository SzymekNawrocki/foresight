import { useQuery } from "@tanstack/react-query";
import { Link, Outlet } from "@tanstack/react-router";
import { Inbox, type LucideIcon, Radar, Rows3, TriangleAlert, Waypoints } from "lucide-react";
import type { ReactNode } from "react";
import { fetchHealth } from "./api.js";
import { AuthButton } from "./auth-ui.js";
import { freshness } from "./intel.js";
import { useRecent } from "./pages.js";
import { useSession } from "./session.js";
import { useProposals } from "./threads.js";
import { TooltipProvider } from "./ui/tooltip.js";

function LinkStatus() {
  const health = useQuery({ queryKey: ["health"], queryFn: fetchHealth });
  const [text, color] = health.isPending
    ? ["Łącze: sprawdzam", "bg-faint"]
    : health.isError
      ? ["Łącze: zerwane", "bg-critical"]
      : ["Łącze: aktywne", "bg-positive"];
  return (
    <span className="flex items-center gap-1.5">
      <span className={`size-2 rounded-full ${color}`} aria-hidden />
      {text}
    </span>
  );
}

// Shares the "recent" query with the pages, so it costs no extra request.
function Freshness() {
  const recent = useRecent();
  const fresh = recent.data ? freshness(recent.data.events, new Date()) : null;
  if (!fresh) return null;
  return (
    <span className={`flex items-center gap-1.5 ${fresh.stale ? "text-critical" : ""}`}>
      {fresh.stale && <TriangleAlert className="size-4" aria-hidden />}
      {fresh.text}
    </span>
  );
}

// One nav for both sizes: from md a row of tabs in the header, below md a command bar fixed to
// the bottom of the screen, under the thumb. The active tab gets an amber chamfered notch on top.
const navLink = [
  "relative flex items-center gap-2 font-display font-semibold tracking-[0.06em] uppercase text-muted no-underline hover:text-fg hover:no-underline",
  "max-md:h-tabbar max-md:flex-col max-md:justify-center max-md:gap-1 max-md:text-xs",
  "max-md:before:absolute max-md:before:inset-x-5 max-md:before:top-0 max-md:before:h-[3px] max-md:before:[clip-path:polygon(0_0,100%_0,calc(100%-3px)_100%,3px_100%)]",
  "data-[status=active]:text-amber data-[status=active]:hover:text-amber max-md:data-[status=active]:before:bg-amber",
  "md:px-3 md:py-1.5 md:text-lg md:hover:bg-hover",
].join(" ");
const navActive = { className: "md:bg-amber-wash" };

function NavItem({
  to,
  exact,
  icon: Icon,
  children,
}: {
  to: "/" | "/threads" | "/stream" | "/inbox";
  exact?: boolean;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <Link to={to} className={navLink} activeProps={navActive} activeOptions={{ exact: exact ?? false }}>
      <Icon aria-hidden className="size-5 md:hidden" strokeWidth={1.75} />
      {children}
    </Link>
  );
}

// Visible only to the owner; the API checks the token anyway.
function InboxNavItem() {
  const token = useSession();
  const proposals = useProposals(Boolean(token));
  if (!token) return null;
  const count = proposals.data?.proposals.length ?? 0;
  return (
    <NavItem to="/inbox" icon={Inbox}>
      Skrzynka
      {count > 0 && (
        <span className="data bg-amber px-1.5 text-xs leading-5 font-semibold text-bg max-md:absolute max-md:top-1.5 max-md:left-1/2 max-md:ml-1.5 max-md:leading-4">
          {count}
        </span>
      )}
    </NavItem>
  );
}

export function Shell() {
  return (
    <TooltipProvider>
      <div className="mx-auto min-h-screen max-w-7xl px-4 pb-16 max-md:clear-tabbar">
        <header className="flex flex-wrap items-center gap-x-6 gap-y-1.5 border-b border-border py-3 max-md:pt-2 max-md:pb-2.5">
          <Link to="/" className="flex items-center gap-2 no-underline hover:no-underline">
            <span className="size-2.5 rotate-45 bg-amber" aria-hidden />
            <span className="font-display text-xl font-semibold tracking-[0.12em] text-fg">FORESIGHT</span>
          </Link>
          <nav
            aria-label="Główne"
            className="flex gap-1 max-md:fixed max-md:inset-x-0 max-md:bottom-0 max-md:z-30 max-md:grid max-md:auto-cols-fr max-md:grid-flow-col max-md:gap-0 max-md:border-t max-md:border-border-strong max-md:bg-surface max-md:pb-[env(safe-area-inset-bottom)]"
          >
            <NavItem to="/" exact icon={Radar}>
              Radar
            </NavItem>
            <NavItem to="/threads" icon={Waypoints}>
              Wątki
            </NavItem>
            <NavItem to="/stream" icon={Rows3}>
              Strumień
            </NavItem>
            <InboxNavItem />
          </nav>
          <div className="order-last flex w-full flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted max-md:text-xs md:order-none md:ml-auto md:w-auto">
            <LinkStatus />
            <Freshness />
          </div>
          <div className="ml-auto md:ml-0">
            <AuthButton />
          </div>
        </header>

        <main className="pt-6 max-md:pt-5">
          <Outlet />
        </main>

        <footer className="mt-12 flex flex-wrap gap-x-6 gap-y-1 border-t border-border pt-3 text-sm text-muted">
          <span>Analizy generuje AI na podstawie nagłówków; to nie jest porada inwestycyjna.</span>
        </footer>
      </div>
    </TooltipProvider>
  );
}
