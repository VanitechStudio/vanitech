import axios from "axios";
import { type FormEvent, useState } from "react";
import { toast } from "sonner";

import Card from "../../components/ui/Card";
import Container from "../../components/ui/Container";
import SectionHeader from "../../components/ui/SectionHeader";
import { useUiPreferences } from "../../hooks/useUiPreferences";
import { changePassword } from "../../services/authService";
import {
  type UiDensity,
  type UiFontSize,
  type UiScale,
  type UiSidebarMode,
  type UiTheme,
} from "../../types/ui";

interface Option<T extends string> {
  value: T;
  label: string;
}

interface PreferenceButtonsProps<T extends string> {
  options: Array<Option<T>>;
  value: T;
  onSelect: (value: T) => void;
}

function optionButtonClass(isActive: boolean) {
  return [
    "rounded-lg border px-3 py-2 text-sm font-medium transition-colors",
    isActive
      ? "border-[color:var(--accent)] bg-[color:var(--color-accent-soft)] text-[color:var(--color-text-primary)]"
      : "border-[color:var(--color-border)] bg-[color:var(--color-bg-main)] text-[color:var(--color-text-secondary)] hover:bg-[color:var(--color-bg-hover)] hover:text-[color:var(--color-text-primary)]",
  ].join(" ");
}

function inputClass() {
  return "h-11 w-full rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-main)] px-3 text-sm text-[color:var(--color-text-primary)] outline-none transition-colors placeholder:text-[color:var(--color-text-secondary)] focus:border-[color:var(--accent)]";
}

function PreferenceButtons<T extends string>({
  options,
  value,
  onSelect,
}: PreferenceButtonsProps<T>) {
  return (
    <div className="mt-4 flex flex-wrap gap-2">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={optionButtonClass(option.value === value)}
          onClick={() => onSelect(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

const themeOptions: Array<Option<UiTheme>> = [
  { value: "dark", label: "Dark" },
  { value: "light", label: "Light" },
];

const densityOptions: Array<Option<UiDensity>> = [
  { value: "compact", label: "Compact" },
  { value: "comfortable", label: "Comfortable" },
  { value: "spacious", label: "Spacious" },
];

const fontSizeOptions: Array<Option<UiFontSize>> = [
  { value: "small", label: "Small" },
  { value: "medium", label: "Medium" },
  { value: "large", label: "Large" },
];

const sidebarOptions: Array<Option<UiSidebarMode>> = [
  { value: "expanded", label: "Expanded" },
  { value: "compact", label: "Compact" },
];

const uiScaleOptions: Array<Option<UiScale>> = [
  { value: "90", label: "90%" },
  { value: "100", label: "100%" },
  { value: "110", label: "110%" },
  { value: "120", label: "120%" },
];

function resolveFriendlyError(error: unknown) {
  if (axios.isAxiosError(error)) {
    const responseData = error.response?.data;

    if (responseData && typeof responseData === "object") {
      const detail = (responseData as Record<string, unknown>).detail;
      if (typeof detail === "string" && detail.trim()) {
        return detail;
      }

      const message = (responseData as Record<string, unknown>).message;
      if (typeof message === "string" && message.trim()) {
        return message;
      }
    }
  }

  return "Could not update password right now. Please try again.";
}

export default function SettingsPage() {
  const {
    preferences,
    setTheme,
    setDensity,
    setFontSize,
    setSidebarMode,
    setUiScale,
  } = useUiPreferences();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!currentPassword || !newPassword || !confirmPassword) {
      toast.error("Please fill in all password fields.");
      return;
    }

    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      toast.error("New password and confirm password must match.");
      return;
    }

    setIsChangingPassword(true);

    try {
      await changePassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated successfully.");
    } catch (error) {
      toast.error(resolveFriendlyError(error));
    } finally {
      setIsChangingPassword(false);
    }
  };

  return (
    <Container size="large">
      <div className="space-y-[var(--section-gap)]">
        <SectionHeader
          title="Settings"
          description="Tune interface preferences for daily Control Plane operations."
        />

        <div className="grid gap-[var(--card-gap)] lg:grid-cols-2">
          <Card className="p-[var(--card-padding)]">
            <h2 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
              Theme
            </h2>
            <p className="mt-2 text-sm text-[color:var(--color-text-secondary)]">
              Switch between premium dark mode and clean light mode.
            </p>
            <PreferenceButtons
              options={themeOptions}
              value={preferences.theme}
              onSelect={setTheme}
            />
          </Card>

          <Card className="p-[var(--card-padding)]">
            <h2 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
              Density
            </h2>
            <p className="mt-2 text-sm text-[color:var(--color-text-secondary)]">
              Control spacing scale for compact or breathable workflows.
            </p>
            <PreferenceButtons
              options={densityOptions}
              value={preferences.density}
              onSelect={setDensity}
            />
          </Card>

          <Card className="p-[var(--card-padding)]">
            <h2 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
              Font Size
            </h2>
            <p className="mt-2 text-sm text-[color:var(--color-text-secondary)]">
              Choose small, medium, or large typography for readability.
            </p>
            <PreferenceButtons
              options={fontSizeOptions}
              value={preferences.fontSize}
              onSelect={setFontSize}
            />
          </Card>

          <Card className="p-[var(--card-padding)]">
            <h2 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
              Sidebar Mode
            </h2>
            <p className="mt-2 text-sm text-[color:var(--color-text-secondary)]">
              Choose expanded navigation or compact sidebar footprint.
            </p>
            <PreferenceButtons
              options={sidebarOptions}
              value={preferences.sidebarMode}
              onSelect={setSidebarMode}
            />
          </Card>

          <Card className="p-[var(--card-padding)]">
            <h2 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
              UI Scale
            </h2>
            <p className="mt-2 text-sm text-[color:var(--color-text-secondary)]">
              Scale the full interface instantly from 90% to 120%.
            </p>
            <PreferenceButtons
              options={uiScaleOptions}
              value={preferences.uiScale}
              onSelect={setUiScale}
            />
          </Card>
        </div>

        <Card className="p-[var(--card-padding)]">
          <h2 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
            Account Security
          </h2>
          <p className="mt-2 text-sm text-[color:var(--color-text-secondary)]">
            Update your password to keep your account secure.
          </p>

          <form className="mt-6 space-y-4" onSubmit={handlePasswordSubmit}>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="current-password"
                  className="text-sm font-medium text-[color:var(--color-text-secondary)]"
                >
                  Current Password
                </label>
                <input
                  id="current-password"
                  type="password"
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                  autoComplete="current-password"
                  className={inputClass()}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="new-password"
                  className="text-sm font-medium text-[color:var(--color-text-secondary)]"
                >
                  New Password
                </label>
                <input
                  id="new-password"
                  type="password"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  autoComplete="new-password"
                  minLength={8}
                  className={inputClass()}
                  required
                />
              </div>
            </div>

            <div className="space-y-1.5 md:max-w-[22rem]">
              <label
                htmlFor="confirm-password"
                className="text-sm font-medium text-[color:var(--color-text-secondary)]"
              >
                Confirm Password
              </label>
              <input
                id="confirm-password"
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                autoComplete="new-password"
                minLength={8}
                className={inputClass()}
                required
              />
            </div>

            <button
              type="submit"
              disabled={isChangingPassword}
              className="rounded-lg bg-[color:var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-65"
            >
              {isChangingPassword ? "Updating Password..." : "Update Password"}
            </button>
          </form>
        </Card>

        <Card className="p-[var(--card-padding)]">
          <h2 className="text-lg font-semibold text-[color:var(--color-text-primary)]">
            Current UI Profile
          </h2>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 xl:grid-cols-5">
            <div className="rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-hover)] p-3">
              <dt className="text-[color:var(--color-text-secondary)]">Theme</dt>
              <dd className="mt-1 font-semibold text-[color:var(--color-text-primary)]">
                {preferences.theme}
              </dd>
            </div>
            <div className="rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-hover)] p-3">
              <dt className="text-[color:var(--color-text-secondary)]">Density</dt>
              <dd className="mt-1 font-semibold text-[color:var(--color-text-primary)]">
                {preferences.density}
              </dd>
            </div>
            <div className="rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-hover)] p-3">
              <dt className="text-[color:var(--color-text-secondary)]">Font Size</dt>
              <dd className="mt-1 font-semibold text-[color:var(--color-text-primary)]">
                {preferences.fontSize}
              </dd>
            </div>
            <div className="rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-hover)] p-3">
              <dt className="text-[color:var(--color-text-secondary)]">
                Sidebar Mode
              </dt>
              <dd className="mt-1 font-semibold text-[color:var(--color-text-primary)]">
                {preferences.sidebarMode}
              </dd>
            </div>
            <div className="rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-hover)] p-3">
              <dt className="text-[color:var(--color-text-secondary)]">UI Scale</dt>
              <dd className="mt-1 font-semibold text-[color:var(--color-text-primary)]">
                {preferences.uiScale}%
              </dd>
            </div>
          </dl>
        </Card>
      </div>
    </Container>
  );
}
