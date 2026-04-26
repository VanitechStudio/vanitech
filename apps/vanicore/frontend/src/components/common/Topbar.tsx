import { LogOut } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { clearAccessToken } from "../../lib/auth";
import { useUiPreferences } from "../../hooks/useUiPreferences";
import { getContainerMaxWidth } from "../ui/Container";

interface TopbarProps {
  title: string;
}

export default function Topbar({ title }: TopbarProps) {
  const navigate = useNavigate();
  const { preferences, setTheme } = useUiPreferences();
  const nextTheme = preferences.theme === "dark" ? "light" : "dark";

  const handleLogout = () => {
    clearAccessToken();
    navigate("/login", { replace: true });
  };

  return (
    <header className="sticky top-0 z-20 h-[var(--topbar-height)] border-b border-[color:var(--color-border)] bg-[color:var(--color-bg-main)]/95 px-[var(--page-padding-x)] backdrop-blur">
      <div
        className="mx-auto flex h-full w-full items-center justify-between"
        style={{ maxWidth: getContainerMaxWidth("ultra") }}
      >
        <h1 className="text-xl font-semibold tracking-tight text-[color:var(--color-text-primary)]">
          {title}
        </h1>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTheme(nextTheme)}
            className="rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-card)] px-3 py-2 text-sm font-medium text-[color:var(--color-text-primary)] transition-colors hover:bg-[color:var(--color-bg-hover)]"
          >
            {preferences.theme === "dark" ? "Light" : "Dark"}
          </button>

          <Link
            to="/settings"
            className="rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-card)] px-3 py-2 text-sm font-medium text-[color:var(--color-text-secondary)] transition-colors hover:bg-[color:var(--color-bg-hover)] hover:text-[color:var(--color-text-primary)]"
          >
            Settings
          </Link>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-card)] px-3 py-2 text-sm font-medium text-[color:var(--color-text-secondary)] transition-colors hover:bg-[color:var(--color-bg-hover)] hover:text-[color:var(--color-text-primary)]"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>

          <div className="flex items-center gap-2 rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-card)] px-2.5 py-1.5">
            <img
              src="/assets/vanicore-icon.png"
              alt="VaniCore"
              className="h-7 w-7 rounded-md"
            />
            <span className="text-sm font-semibold text-[color:var(--color-text-primary)]">
              VC
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
