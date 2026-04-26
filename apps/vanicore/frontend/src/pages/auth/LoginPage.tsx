import axios from "axios";
import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import Card from "../../components/ui/Card";
import { setAccessToken } from "../../lib/auth";
import { apiClient } from "../../lib/api";

function extractAccessToken(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }

  const body = payload as Record<string, unknown>;
  const data =
    body.data && typeof body.data === "object"
      ? (body.data as Record<string, unknown>)
      : null;

  const candidates = [
    body.access_token,
    body.accessToken,
    body.token,
    data?.access_token,
    data?.accessToken,
    data?.token,
  ];

  for (const value of candidates) {
    if (typeof value === "string" && value.trim()) {
      return value;
    }
  }

  return null;
}

function resolveLoginErrorMessage(error: unknown) {
  if (axios.isAxiosError(error)) {
    const responseData = error.response?.data;

    if (responseData && typeof responseData === "object") {
      const message = (responseData as Record<string, unknown>).message;

      if (typeof message === "string" && message.trim()) {
        return message;
      }
    }

    if (error.message) {
      return error.message;
    }
  }

  return "Unable to login. Please verify your credentials and try again.";
}

export default function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setErrorMessage("");
    setIsSubmitting(true);

    try {
      const response = await apiClient.post("/api/v1/auth/login", {
        email,
        password,
      });

      const token = extractAccessToken(response.data);

      if (!token) {
        throw new Error("Login succeeded but no access token was returned.");
      }

      setAccessToken(token);
      toast.success("Welcome back to VaniCore.");
      navigate("/dashboard", { replace: true });
    } catch (error) {
      const message = resolveLoginErrorMessage(error);
      setErrorMessage(message);
      toast.error("Login failed.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[color:var(--color-bg-main)] px-[var(--page-padding-x)] py-[var(--page-padding-y)]">
      <Card className="w-full max-w-md p-[var(--card-padding)]">
        <img
          src="/assets/vanicore-logo-horizontal.png"
          alt="VaniCore"
          className="h-10 w-auto"
        />

        <h1 className="mt-6 text-2xl font-semibold text-[color:var(--color-text-primary)]">
          Login
        </h1>
        <p className="mt-2 text-sm text-[color:var(--color-text-secondary)]">
          Sign in to continue to your VaniCore Control Plane workspace.
        </p>

        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-sm font-medium text-[color:var(--color-text-secondary)]"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              autoComplete="email"
              className="h-11 w-full rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-main)] px-3 text-sm text-[color:var(--color-text-primary)] outline-none transition-colors placeholder:text-[color:var(--color-text-secondary)] focus:border-[color:var(--accent)]"
              placeholder="you@company.com"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-sm font-medium text-[color:var(--color-text-secondary)]"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              autoComplete="current-password"
              className="h-11 w-full rounded-lg border border-[color:var(--color-border)] bg-[color:var(--color-bg-main)] px-3 text-sm text-[color:var(--color-text-primary)] outline-none transition-colors placeholder:text-[color:var(--color-text-secondary)] focus:border-[color:var(--accent)]"
              placeholder="Enter your password"
            />
          </div>

          {errorMessage ? (
            <p className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-sm text-rose-300">
              {errorMessage}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-lg bg-[color:var(--accent)] px-4 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-65"
          >
            {isSubmitting ? "Signing In..." : "Sign In"}
          </button>
        </form>
      </Card>
    </main>
  );
}
