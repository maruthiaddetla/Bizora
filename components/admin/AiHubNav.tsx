import Link from "next/link";

const links = [
  { href: "/admin/ai", label: "Overview" },
  { href: "/admin/ai/discovery", label: "AI Business Discovery" },
  { href: "/admin/ai/social", label: "AI Social Media" },
  { href: "/admin/ai/calendar", label: "Content Calendar" },
  { href: "/admin/ai/activity", label: "AI Activity & Audit Logs" },
  { href: "/admin/ai/settings", label: "AI Settings & Integrations" },
];

export function AiHubNav({ currentPath }: { currentPath: string }) {
  return (
    <nav
      aria-label="AI Hub"
      className="flex flex-wrap gap-2 border-b border-border pb-4"
    >
      {links.map((link) => {
        const active =
          link.href === "/admin/ai"
            ? currentPath === "/admin/ai"
            : currentPath === link.href || currentPath.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
              active
                ? "bg-primary text-white"
                : "bg-white text-muted ring-1 ring-border hover:text-foreground"
            }`}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
