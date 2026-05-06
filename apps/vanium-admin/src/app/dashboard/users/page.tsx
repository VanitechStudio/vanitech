"use client";

import { KeyRound, Plus, RotateCcw, Search, ShieldBan, Trash2, UserCog, UserRoundCheck, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { SectionCard } from "@/components/layout/section-card";
import { EmptyState, ErrorState, TableSkeleton } from "@/components/state/feedback-state";
import { AdminDataTable, AdminTableCell, AdminTableHead, AdminTableRow } from "@/components/tables/admin-data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { clearAuthToken, getLoginRedirectForAuthStatus } from "@/lib/auth";
import { formatBytes, formatDateTime } from "@/lib/format";
import type { UserListItem } from "@/lib/types";
import {
  ApiError,
  getFriendlyAuthError,
  changeAdminUserRole,
  createAdminUser,
  deleteAdminUser,
  getMe,
  isAuthApiError,
  hardDeleteAdminUser,
  listUsers,
  reactivateAdminUser,
  restoreAdminUser,
  resetAdminUserPassword,
  suspendAdminUser,
} from "@/services/api-client";

type UserRole = "user" | "admin" | "master_admin";
type UserStateAction = "suspend" | "reactivate";
type UserFilter = "all" | "active" | "suspended" | "deleted";

interface CreateUserFormState {
  display_name: string;
  email: string;
  password: string;
  role: UserRole;
}

interface ConfirmStateActionModal {
  action: UserStateAction;
  user: UserListItem;
}

interface DeleteUserModalState {
  user: UserListItem;
}

interface RestoreUserModalState {
  user: UserListItem;
}

interface HardDeleteUserModalState {
  user: UserListItem;
}

const INITIAL_CREATE_FORM: CreateUserFormState = {
  display_name: "",
  email: "",
  password: "",
  role: "user",
};

function normalizeRole(role: string | null | undefined): UserRole {
  const normalized = `${role ?? ""}`.trim().toLowerCase();
  if (normalized === "admin" || normalized === "master_admin") {
    return normalized;
  }
  return "user";
}

function formatRoleLabel(role: string | null | undefined) {
  const normalized = normalizeRole(role);
  if (normalized === "master_admin") {
    return "Master Admin";
  }
  if (normalized === "admin") {
    return "Admin";
  }
  return "User";
}

function isSuspended(user: UserListItem) {
  if (isDeleted(user)) {
    return false;
  }
  if (user.is_active === false) {
    return true;
  }
  const normalizedStatus = `${user.status ?? ""}`.trim().toLowerCase();
  return normalizedStatus === "suspended" || normalizedStatus === "inactive";
}

function isDeleted(user: UserListItem) {
  if (user.is_deleted === true) {
    return true;
  }
  const normalizedStatus = `${user.status ?? ""}`.trim().toLowerCase();
  return normalizedStatus === "deleted";
}

function statusBadgeTone(user: UserListItem) {
  if (isDeleted(user)) {
    return "danger" as const;
  }

  if (isSuspended(user)) {
    return "danger" as const;
  }

  const normalizedStatus = `${user.status ?? ""}`.trim().toLowerCase();
  if (normalizedStatus === "active") {
    return "success" as const;
  }

  if (normalizedStatus === "pending_verification") {
    return "warning" as const;
  }

  return "neutral" as const;
}

function normalizeUserStorageUsed(user: UserListItem) {
  return user.storage_used_bytes ?? user.storage_used ?? 0;
}

function buildStatusLabel(user: UserListItem) {
  if (isDeleted(user)) {
    return "deleted";
  }

  if (isSuspended(user)) {
    return "suspended";
  }

  const normalizedStatus = `${user.status ?? ""}`.trim().toLowerCase();
  if (normalizedStatus) {
    return normalizedStatus;
  }
  return "active";
}

export default function UsersPage() {
  const router = useRouter();
  const { toast } = useToast();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<UserFilter>("all");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [users, setUsers] = useState<UserListItem[]>([]);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createForm, setCreateForm] = useState<CreateUserFormState>(INITIAL_CREATE_FORM);
  const [currentUserRole, setCurrentUserRole] = useState<UserRole>("user");
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const [confirmStateAction, setConfirmStateAction] = useState<ConfirmStateActionModal | null>(null);
  const [stateActionSubmitting, setStateActionSubmitting] = useState(false);
  const [deleteModalState, setDeleteModalState] = useState<DeleteUserModalState | null>(null);
  const [deleteConfirmationValue, setDeleteConfirmationValue] = useState("");
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const [restoreModalState, setRestoreModalState] = useState<RestoreUserModalState | null>(null);
  const [restoreSubmitting, setRestoreSubmitting] = useState(false);
  const [hardDeleteModalState, setHardDeleteModalState] = useState<HardDeleteUserModalState | null>(null);
  const [hardDeleteConfirmationValue, setHardDeleteConfirmationValue] = useState("");
  const [hardDeleteSubmitting, setHardDeleteSubmitting] = useState(false);

  const [roleModalUser, setRoleModalUser] = useState<UserListItem | null>(null);
  const [roleSelection, setRoleSelection] = useState<UserRole>("user");
  const [roleSubmitting, setRoleSubmitting] = useState(false);

  const [passwordModalUser, setPasswordModalUser] = useState<UserListItem | null>(null);
  const [resetPasswordValue, setResetPasswordValue] = useState("");
  const [passwordSubmitting, setPasswordSubmitting] = useState(false);

  const canAssignMasterAdmin = currentUserRole === "master_admin";

  const handleUnauthorized = useCallback(
    (cause: unknown) => {
      if (isAuthApiError(cause)) {
        clearAuthToken();
        router.replace(getLoginRedirectForAuthStatus(cause.status));
        return true;
      }
      return false;
    },
    [router],
  );

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const response = await listUsers({
        q: query,
        status: statusFilter === "all" ? undefined : statusFilter,
        includeDeleted: statusFilter === "deleted",
      });
      setUsers(response ?? []);
    } catch (cause) {
      if (handleUnauthorized(cause)) {
        return;
      }

      const description = getFriendlyAuthError(cause);
      setLoadError(description);
      toast({
        title: "Unable to load users",
        description,
        tone: "error",
      });
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, [handleUnauthorized, query, statusFilter, toast]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  useEffect(() => {
    let mounted = true;

    async function loadCurrentProfile() {
      try {
        const me = await getMe();
        if (!mounted) {
          return;
        }
        setCurrentUserRole(normalizeRole(me.role));
        setCurrentUserId(me.id ?? null);
      } catch (cause) {
        if (!mounted) {
          return;
        }
        if (handleUnauthorized(cause)) {
          return;
        }
        setCurrentUserRole("user");
        setCurrentUserId(null);
      } finally {
        // Role bootstrap has no visual loader, but finalize deterministically.
      }
    }

    void loadCurrentProfile();
    return () => {
      mounted = false;
    };
  }, [handleUnauthorized]);

  const filtered = useMemo(() => {
    const lowered = query.trim().toLowerCase();
    if (!lowered) {
      return users;
    }

    return users.filter((user) => {
      return (
        `${user.name ?? ""}`.toLowerCase().includes(lowered) ||
        `${user.email ?? ""}`.toLowerCase().includes(lowered) ||
        `${user.role ?? ""}`.toLowerCase().includes(lowered)
      );
    });
  }, [query, users]);

  function isCurrentUser(user: UserListItem) {
    return Boolean(currentUserId && user.id === currentUserId);
  }

  function canModifyUser(user: UserListItem) {
    const targetRole = normalizeRole(user.role);
    if (targetRole === "master_admin" && !canAssignMasterAdmin) {
      return false;
    }
    return true;
  }

  function canDeleteUser(user: UserListItem) {
    if (currentUserRole !== "master_admin") {
      return false;
    }
    if (isCurrentUser(user)) {
      return false;
    }
    if (normalizeRole(user.role) === "master_admin") {
      return false;
    }
    if (isDeleted(user)) {
      return false;
    }
    return true;
  }

  function canRestoreUser(user: UserListItem) {
    if (!isDeleted(user)) {
      return false;
    }
    if (user.permanently_deleted === true) {
      return false;
    }
    if (!canModifyUser(user)) {
      return false;
    }
    return true;
  }

  function restoreRestriction(user: UserListItem) {
    if (!isDeleted(user)) {
      return "This account is not deleted.";
    }
    if (user.permanently_deleted === true) {
      return "This account was permanently deleted and cannot be restored.";
    }
    if (!canModifyUser(user)) {
      return "Only master admins can manage master admin accounts.";
    }
    return null;
  }

  function canHardDeleteUser(user: UserListItem) {
    if (!isDeleted(user)) {
      return false;
    }
    if (currentUserRole !== "master_admin") {
      return false;
    }
    if (isCurrentUser(user)) {
      return false;
    }
    if (normalizeRole(user.role) === "master_admin") {
      return false;
    }
    return true;
  }

  function hardDeleteRestriction(user: UserListItem) {
    if (!isDeleted(user)) {
      return "Only deleted accounts can be permanently deleted.";
    }
    if (currentUserRole !== "master_admin") {
      return "Only master admins can permanently delete user accounts.";
    }
    if (isCurrentUser(user)) {
      return "You cannot permanently delete your own account.";
    }
    if (normalizeRole(user.role) === "master_admin") {
      return "Master admin accounts cannot be permanently deleted.";
    }
    return null;
  }

  function deleteRestriction(user: UserListItem) {
    if (currentUserRole !== "master_admin") {
      return "Only master admins can delete user accounts.";
    }
    if (isCurrentUser(user)) {
      return "You cannot delete your own account.";
    }
    if (normalizeRole(user.role) === "master_admin") {
      return "Master admin accounts cannot be deleted.";
    }
    if (isDeleted(user)) {
      return "This account has already been deleted.";
    }
    return null;
  }

  function actionRestriction(user: UserListItem) {
    if (!canModifyUser(user)) {
      return "Only master admins can manage master admin accounts.";
    }
    return null;
  }

  function updateCreateForm<Key extends keyof CreateUserFormState>(key: Key, value: CreateUserFormState[Key]) {
    setCreateForm((current) => ({
      ...current,
      [key]: value,
    }));
  }

  async function handleCreateUserSubmit() {
    if (!createForm.display_name.trim() || !createForm.email.trim() || !createForm.password) {
      toast({
        title: "Complete the form",
        description: "Display name, email, and temporary password are required.",
        tone: "default",
      });
      return;
    }

    setCreateSubmitting(true);
    try {
      const selectedRole =
        !canAssignMasterAdmin && createForm.role === "master_admin" ? "user" : createForm.role;

      await createAdminUser({
        display_name: createForm.display_name.trim(),
        email: createForm.email.trim(),
        password: createForm.password,
        role: selectedRole,
      });

      toast({
        title: "User created",
        description: "The new account is verified and can sign in immediately.",
        tone: "success",
      });

      setCreateForm(INITIAL_CREATE_FORM);
      setCreateModalOpen(false);
      await loadUsers();
    } catch (cause) {
      if (handleUnauthorized(cause)) {
        return;
      }

      if (cause instanceof ApiError) {
        toast({
          title: "Unable to create user",
          description: cause.message || "Please review the form values and try again.",
          tone: "error",
        });
      } else {
        toast({
          title: "Unable to create user",
          description: "Please try again.",
          tone: "error",
        });
      }
    } finally {
      setCreateSubmitting(false);
    }
  }

  function openStateActionModal(user: UserListItem) {
    const nextAction: UserStateAction = isSuspended(user) ? "reactivate" : "suspend";
    setConfirmStateAction({ action: nextAction, user });
  }

  async function handleConfirmStateAction() {
    if (!confirmStateAction) {
      return;
    }

    setStateActionSubmitting(true);
    try {
      if (confirmStateAction.action === "suspend") {
        await suspendAdminUser(confirmStateAction.user.id);
        toast({
          title: "User suspended",
          description: "This account can no longer sign in until it is reactivated.",
          tone: "success",
        });
      } else {
        await reactivateAdminUser(confirmStateAction.user.id);
        toast({
          title: "User reactivated",
          description: "This account can sign in again.",
          tone: "success",
        });
      }
      setConfirmStateAction(null);
      await loadUsers();
    } catch (cause) {
      if (handleUnauthorized(cause)) {
        return;
      }

      const description =
        cause instanceof ApiError
          ? cause.message
          : "Please refresh and try again.";
      toast({
        title: confirmStateAction.action === "suspend" ? "Unable to suspend user" : "Unable to reactivate user",
        description,
        tone: "error",
      });
    } finally {
      setStateActionSubmitting(false);
    }
  }

  function openResetPasswordModal(user: UserListItem) {
    setPasswordModalUser(user);
    setResetPasswordValue("");
  }

  async function handleResetPasswordSubmit() {
    if (!passwordModalUser) {
      return;
    }

    const trimmedPassword = resetPasswordValue.trim();
    if (trimmedPassword.length < 8) {
      toast({
        title: "Use a stronger password",
        description: "Temporary password must be at least 8 characters.",
        tone: "default",
      });
      return;
    }

    setPasswordSubmitting(true);
    try {
      await resetAdminUserPassword(passwordModalUser.id, trimmedPassword);
      toast({
        title: "Password reset complete",
        description: "The user can now sign in with the new temporary password.",
        tone: "success",
      });
      setPasswordModalUser(null);
      setResetPasswordValue("");
      await loadUsers();
    } catch (cause) {
      if (handleUnauthorized(cause)) {
        return;
      }

      const description =
        cause instanceof ApiError
          ? cause.message
          : "Please try again.";
      toast({
        title: "Unable to reset password",
        description,
        tone: "error",
      });
    } finally {
      setPasswordSubmitting(false);
    }
  }

  function openRoleModal(user: UserListItem) {
    setRoleModalUser(user);
    setRoleSelection(normalizeRole(user.role));
  }

  async function handleRoleSubmit() {
    if (!roleModalUser) {
      return;
    }

    setRoleSubmitting(true);
    try {
      await changeAdminUserRole(roleModalUser.id, roleSelection);
      toast({
        title: "Role updated",
        description: `Role changed to ${formatRoleLabel(roleSelection)}.`,
        tone: "success",
      });
      setRoleModalUser(null);
      await loadUsers();
    } catch (cause) {
      if (handleUnauthorized(cause)) {
        return;
      }

      const description =
        cause instanceof ApiError
          ? cause.message
          : "Please try again.";
      toast({
        title: "Unable to update role",
        description,
        tone: "error",
      });
    } finally {
      setRoleSubmitting(false);
    }
  }

  function openDeleteUserModal(user: UserListItem) {
    setDeleteModalState({ user });
    setDeleteConfirmationValue("");
  }

  const deleteConfirmationReady = useMemo(() => {
    if (!deleteModalState) {
      return false;
    }
    const entered = deleteConfirmationValue.trim();
    if (!entered) {
      return false;
    }

    if (entered === "DELETE") {
      return true;
    }

    return entered.toLowerCase() === deleteModalState.user.email.toLowerCase();
  }, [deleteConfirmationValue, deleteModalState]);

  async function handleDeleteUserConfirm() {
    if (!deleteModalState) {
      return;
    }

    if (!deleteConfirmationReady) {
      toast({
        title: "Confirmation required",
        description: "Type DELETE or the user email to confirm account deletion.",
        tone: "default",
      });
      return;
    }

    setDeleteSubmitting(true);
    try {
      await deleteAdminUser(deleteModalState.user.id);
      toast({
        title: "User deleted",
        description: "The account has been removed from active access immediately.",
        tone: "success",
      });
      setDeleteModalState(null);
      setDeleteConfirmationValue("");
      await loadUsers();
    } catch (cause) {
      if (handleUnauthorized(cause)) {
        return;
      }

      const description = cause instanceof ApiError ? cause.message : "Please try again.";
      toast({
        title: "Unable to delete user",
        description,
        tone: "error",
      });
    } finally {
      setDeleteSubmitting(false);
    }
  }

  function openRestoreUserModal(user: UserListItem) {
    setRestoreModalState({ user });
  }

  async function handleRestoreUserConfirm() {
    if (!restoreModalState) {
      return;
    }

    setRestoreSubmitting(true);
    try {
      await restoreAdminUser(restoreModalState.user.id);
      toast({
        title: "User restored",
        description: "This account can access the workspace again.",
        tone: "success",
      });
      setRestoreModalState(null);
      await loadUsers();
    } catch (cause) {
      if (handleUnauthorized(cause)) {
        return;
      }

      const description = cause instanceof ApiError ? cause.message : "Please try again.";
      toast({
        title: "Unable to restore user",
        description,
        tone: "error",
      });
    } finally {
      setRestoreSubmitting(false);
    }
  }

  function openHardDeleteUserModal(user: UserListItem) {
    setHardDeleteModalState({ user });
    setHardDeleteConfirmationValue("");
  }

  const hardDeleteConfirmationReady = useMemo(() => {
    if (!hardDeleteModalState) {
      return false;
    }
    return hardDeleteConfirmationValue.trim() === hardDeleteModalState.user.email;
  }, [hardDeleteConfirmationValue, hardDeleteModalState]);

  async function handleHardDeleteUserConfirm() {
    if (!hardDeleteModalState) {
      return;
    }
    if (!hardDeleteConfirmationReady) {
      toast({
        title: "Confirmation required",
        description: "Type the user email exactly to confirm permanent deletion.",
        tone: "default",
      });
      return;
    }

    setHardDeleteSubmitting(true);
    try {
      await hardDeleteAdminUser(hardDeleteModalState.user.id);
      toast({
        title: "User permanently deleted",
        description: "This account can no longer be recovered.",
        tone: "success",
      });
      setHardDeleteModalState(null);
      setHardDeleteConfirmationValue("");
      await loadUsers();
    } catch (cause) {
      if (handleUnauthorized(cause)) {
        return;
      }

      const description = cause instanceof ApiError ? cause.message : "Please try again.";
      toast({
        title: "Unable to permanently delete user",
        description,
        tone: "error",
      });
    } finally {
      setHardDeleteSubmitting(false);
    }
  }

  return (
    <>
      <PageHeader
        actions={(
          <Button className="h-9 rounded-xl px-3" onClick={() => setCreateModalOpen(true)} type="button">
            <Plus className="size-4" />
            Create user
          </Button>
        )}
        badges={[
          { label: "User management", tone: "success" },
          { label: `${users.length} accounts`, tone: "neutral" },
        ]}
        description="Search and manage account access, status, and role assignments in one place."
        meta={[
          { label: "Visible users", value: String(filtered.length) },
          { label: "Active users", value: String(filtered.filter((user) => !isSuspended(user) && !isDeleted(user)).length) },
          { label: "Admins", value: String(filtered.filter((user) => ["admin", "master_admin"].includes(normalizeRole(user.role))).length) },
        ]}
        title="Users"
      />

      <SectionCard
        description="Search by name, email, or role and apply account actions directly from the table."
        title="User directory"
      >
        <div className="space-y-5">
          <div className="rounded-xl border border-orange-400/24 bg-orange-500/12 px-4 py-3 text-sm text-orange-900 dark:text-orange-100">
            Admin-created accounts are verified immediately.
          </div>

          <div className="flex flex-wrap gap-2">
            {([
              { value: "all", label: "All" },
              { value: "active", label: "Active" },
              { value: "suspended", label: "Suspended" },
              { value: "deleted", label: "Deleted" },
            ] as const).map((filterOption) => (
              <Button
                className="h-8 rounded-full px-3 text-xs"
                key={filterOption.value}
                onClick={() => setStatusFilter(filterOption.value)}
                type="button"
                variant={statusFilter === filterOption.value ? "default" : "outline"}
              >
                {filterOption.label}
              </Button>
            ))}
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[var(--text-soft)]" />
            <Input
              className="h-10 rounded-lg bg-black/25 pl-10"
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search users by name, email, or role"
              value={query}
            />
          </div>

          {loadError ? (
            <ErrorState
              actionLabel="Try again"
              description={loadError}
              onAction={() => {
                void loadUsers();
              }}
              title="Unable to load users"
            />
          ) : loading ? (
            <TableSkeleton rows={8} />
          ) : filtered.length === 0 ? (
            <EmptyState
              description="No user records are available yet."
              title="No users to display"
            />
          ) : (
            <AdminDataTable caption={`Showing ${filtered.length} users`}>
              <thead>
                <tr>
                  <AdminTableHead>Display name</AdminTableHead>
                  <AdminTableHead>Email</AdminTableHead>
                  <AdminTableHead>Role</AdminTableHead>
                  <AdminTableHead>Status</AdminTableHead>
                  <AdminTableHead>Storage used</AdminTableHead>
                  <AdminTableHead>Joined</AdminTableHead>
                  <AdminTableHead>Actions</AdminTableHead>
                </tr>
              </thead>
              <tbody>
                {filtered.map((user) => {
                  const suspended = isSuspended(user);
                  const deleted = isDeleted(user);
                  const userIsCurrent = isCurrentUser(user);
                  const canModify = canModifyUser(user);
                  const restriction = actionRestriction(user);
                  const deleteActionRestriction = deleteRestriction(user);
                  const restoreActionRestriction = restoreRestriction(user);
                  const hardDeleteActionRestriction = hardDeleteRestriction(user);
                  const disableStateAction = userIsCurrent || !canModify || deleted;
                  const disableRoleChange = userIsCurrent || !canModify || deleted;
                  const disablePasswordReset = !canModify || deleted;
                  const disableDeleteAction = !canDeleteUser(user);
                  const disableRestoreAction = !canRestoreUser(user);
                  const disableHardDeleteAction = !canHardDeleteUser(user);

                  return (
                    <AdminTableRow key={user.id}>
                      <AdminTableCell className="font-medium">{user.name || "Not available"}</AdminTableCell>
                      <AdminTableCell className="max-w-[260px] break-all text-[var(--text-muted)]">{user.email}</AdminTableCell>
                      <AdminTableCell>{formatRoleLabel(user.role)}</AdminTableCell>
                      <AdminTableCell>
                        <Badge tone={statusBadgeTone(user)}>{buildStatusLabel(user)}</Badge>
                      </AdminTableCell>
                      <AdminTableCell>{formatBytes(normalizeUserStorageUsed(user))}</AdminTableCell>
                      <AdminTableCell>{formatDateTime(user.created_at)}</AdminTableCell>
                      <AdminTableCell className="max-w-[420px]">
                        <div className="space-y-2">
                          <div className="flex min-w-0 flex-wrap gap-2">
                            {deleted ? (
                              <>
                                <Button
                                  className="h-8 rounded-lg px-2.5"
                                  disabled={disableRestoreAction}
                                  onClick={() => openRestoreUserModal(user)}
                                  size="sm"
                                  title={restoreActionRestriction ?? undefined}
                                  type="button"
                                  variant="outline"
                                >
                                  <RotateCcw className="size-3.5" />
                                  Restore user
                                </Button>
                                <Button
                                  className="h-8 rounded-lg px-2.5"
                                  disabled={disableHardDeleteAction}
                                  onClick={() => openHardDeleteUserModal(user)}
                                  size="sm"
                                  title={hardDeleteActionRestriction ?? undefined}
                                  type="button"
                                  variant="destructive"
                                >
                                  <Trash2 className="size-3.5" />
                                  Hard delete
                                </Button>
                              </>
                            ) : (
                              <>
                                <Button
                                  className="h-8 rounded-lg px-2.5"
                                  disabled={disableStateAction}
                                  onClick={() => openStateActionModal(user)}
                                  size="sm"
                                  title={
                                    userIsCurrent
                                      ? "You cannot suspend your own account."
                                      : (restriction ?? undefined)
                                  }
                                  type="button"
                                  variant="outline"
                                >
                                  {suspended ? <UserRoundCheck className="size-3.5" /> : <ShieldBan className="size-3.5" />}
                                  {suspended ? "Reactivate user" : "Suspend user"}
                                </Button>
                                <Button
                                  className="h-8 rounded-lg px-2.5"
                                  disabled={disablePasswordReset}
                                  onClick={() => openResetPasswordModal(user)}
                                  size="sm"
                                  title={restriction ?? undefined}
                                  type="button"
                                  variant="outline"
                                >
                                  <KeyRound className="size-3.5" />
                                  Reset password
                                </Button>
                                <Button
                                  className="h-8 rounded-lg px-2.5"
                                  disabled={disableRoleChange}
                                  onClick={() => openRoleModal(user)}
                                  size="sm"
                                  title={
                                    userIsCurrent
                                      ? "You cannot change your own role."
                                      : (restriction ?? undefined)
                                  }
                                  type="button"
                                  variant="outline"
                                >
                                  <UserCog className="size-3.5" />
                                  Change role
                                </Button>
                              </>
                            )}
                            {currentUserRole === "master_admin" && !deleted ? (
                              <Button
                                className="h-8 rounded-lg px-2.5"
                                disabled={disableDeleteAction}
                                onClick={() => openDeleteUserModal(user)}
                                size="sm"
                                title={deleteActionRestriction ?? undefined}
                                type="button"
                                variant="destructive"
                              >
                                <Trash2 className="size-3.5" />
                                Delete user
                              </Button>
                            ) : null}
                          </div>
                          {restriction ? (
                            <p className="text-xs text-[var(--text-soft)]">{restriction}</p>
                          ) : null}
                          {deleteActionRestriction && currentUserRole === "master_admin" && !deleted ? (
                            <p className="text-xs text-[var(--text-soft)]">{deleteActionRestriction}</p>
                          ) : null}
                          {restoreActionRestriction && deleted ? (
                            <p className="text-xs text-[var(--text-soft)]">{restoreActionRestriction}</p>
                          ) : null}
                          {hardDeleteActionRestriction && deleted ? (
                            <p className="text-xs text-[var(--text-soft)]">{hardDeleteActionRestriction}</p>
                          ) : null}
                          {deleted ? (
                            <p className="text-xs text-[var(--text-soft)]">
                              Deleted accounts lose access immediately and stay in audit history.
                            </p>
                          ) : null}
                          {userIsCurrent ? (
                            <p className="text-xs text-[var(--text-soft)]">Your account cannot be suspended or demoted here.</p>
                          ) : null}
                        </div>
                      </AdminTableCell>
                    </AdminTableRow>
                  );
                })}
              </tbody>
            </AdminDataTable>
          )}
        </div>
      </SectionCard>

      {createModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
          <div className="vanium-glass w-full max-w-xl rounded-[1.5rem] p-6 shadow-[var(--glass-shadow-lg)]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold text-[var(--text-strong)]">Create user</h2>
                <p className="mt-1 text-sm text-[var(--text-subtle)]">
                  Create a personal account that can sign in immediately.
                </p>
              </div>
              <button
                aria-label="Close create user modal"
                className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-[var(--text-soft)] hover:text-[var(--text-main)]"
                onClick={() => {
                  if (createSubmitting) {
                    return;
                  }
                  setCreateModalOpen(false);
                }}
                type="button"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2 sm:col-span-2">
                  <label className="text-sm font-medium text-[var(--text-main)]" htmlFor="create-display-name">
                    Display name
                  </label>
                  <Input
                    id="create-display-name"
                    onChange={(event) => updateCreateForm("display_name", event.target.value)}
                    placeholder="User Name"
                    value={createForm.display_name}
                  />
                </div>

                <div className="space-y-2 sm:col-span-2">
                  <label className="text-sm font-medium text-[var(--text-main)]" htmlFor="create-email">
                    Email
                  </label>
                  <Input
                    id="create-email"
                    onChange={(event) => updateCreateForm("email", event.target.value)}
                    placeholder="user@example.com"
                    type="email"
                    value={createForm.email}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-[var(--text-main)]" htmlFor="create-password">
                    Temporary password
                  </label>
                  <Input
                    id="create-password"
                    onChange={(event) => updateCreateForm("password", event.target.value)}
                    placeholder="At least 8 characters"
                    type="password"
                    value={createForm.password}
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-[var(--text-main)]" htmlFor="create-role">
                    Role
                  </label>
                  <select
                    className="h-10 w-full rounded-2xl border border-input bg-input px-3.5 py-2 text-sm text-foreground outline-none focus-visible:border-ring"
                    id="create-role"
                    onChange={(event) => updateCreateForm("role", event.target.value as UserRole)}
                    value={createForm.role}
                  >
                    <option value="user">User</option>
                    <option value="admin">Admin</option>
                    {canAssignMasterAdmin ? <option value="master_admin">Master Admin</option> : null}
                  </select>
                </div>
              </div>

              <p className="text-sm text-[var(--text-subtle)]">
                Admin-created accounts are verified immediately.
              </p>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <Button
                disabled={createSubmitting}
                onClick={() => setCreateModalOpen(false)}
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
              <Button
                disabled={createSubmitting}
                onClick={() => void handleCreateUserSubmit()}
                type="button"
              >
                {createSubmitting ? "Creating..." : "Create user"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {confirmStateAction ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="vanium-glass w-full max-w-lg rounded-[1.5rem] p-6 shadow-[var(--glass-shadow-lg)]">
            <h2 className="text-xl font-semibold text-[var(--text-strong)]">
              {confirmStateAction.action === "suspend" ? "Suspend user?" : "Reactivate user?"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-[var(--text-subtle)]">
              {confirmStateAction.action === "suspend"
                ? "Suspended users cannot sign in until an admin reactivates their account."
                : "Reactivated users can sign in again and continue working in their workspace."}
            </p>
            <div className="mt-4 rounded-xl border border-white/10 bg-white/6 p-3 text-sm">
              <p className="font-medium text-[var(--text-main)]">{confirmStateAction.user.name || "User account"}</p>
              <p className="text-[var(--text-soft)]">{confirmStateAction.user.email}</p>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <Button
                disabled={stateActionSubmitting}
                onClick={() => setConfirmStateAction(null)}
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
              <Button
                disabled={stateActionSubmitting}
                onClick={() => void handleConfirmStateAction()}
                type="button"
                variant={confirmStateAction.action === "suspend" ? "destructive" : "default"}
              >
                {stateActionSubmitting
                  ? (confirmStateAction.action === "suspend" ? "Suspending..." : "Reactivating...")
                  : (confirmStateAction.action === "suspend" ? "Suspend user" : "Reactivate user")}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {deleteModalState ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="vanium-glass w-full max-w-lg rounded-[1.5rem] p-6 shadow-[var(--glass-shadow-lg)]">
            <h2 className="text-xl font-semibold text-[var(--text-strong)]">Delete user account?</h2>
            <p className="mt-2 text-sm leading-6 text-[var(--text-subtle)]">
              Deleting this account removes sign-in access immediately and this action is recorded in the audit log.
            </p>

            <div className="mt-4 rounded-xl border border-red-300/40 bg-red-500/10 p-3 text-sm">
              <p className="font-medium text-[var(--text-main)]">{deleteModalState.user.name || "User account"}</p>
              <p className="text-[var(--text-soft)]">{deleteModalState.user.email}</p>
            </div>

            <div className="mt-4 space-y-2">
              <label className="text-sm font-medium text-[var(--text-main)]" htmlFor="delete-user-confirmation">
                Type DELETE or the user email to confirm
              </label>
              <Input
                id="delete-user-confirmation"
                onChange={(event) => setDeleteConfirmationValue(event.target.value)}
                placeholder={`DELETE or ${deleteModalState.user.email}`}
                value={deleteConfirmationValue}
              />
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <Button
                disabled={deleteSubmitting}
                onClick={() => setDeleteModalState(null)}
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
              <Button
                disabled={!deleteConfirmationReady || deleteSubmitting}
                onClick={() => void handleDeleteUserConfirm()}
                type="button"
                variant="destructive"
              >
                {deleteSubmitting ? "Deleting..." : "Delete user"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {restoreModalState ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="vanium-glass w-full max-w-lg rounded-[1.5rem] p-6 shadow-[var(--glass-shadow-lg)]">
            <h2 className="text-xl font-semibold text-[var(--text-strong)]">Restore user?</h2>
            <p className="mt-2 text-sm leading-6 text-[var(--text-subtle)]">
              This account will regain access according to its assigned role.
            </p>
            <div className="mt-4 rounded-xl border border-white/10 bg-white/6 p-3 text-sm">
              <p className="font-medium text-[var(--text-main)]">{restoreModalState.user.name || "User account"}</p>
              <p className="text-[var(--text-soft)]">{restoreModalState.user.email}</p>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <Button
                disabled={restoreSubmitting}
                onClick={() => setRestoreModalState(null)}
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
              <Button
                disabled={restoreSubmitting}
                onClick={() => void handleRestoreUserConfirm()}
                type="button"
              >
                {restoreSubmitting ? "Restoring..." : "Restore user"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {hardDeleteModalState ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="vanium-glass w-full max-w-lg rounded-[1.5rem] p-6 shadow-[var(--glass-shadow-lg)]">
            <h2 className="text-xl font-semibold text-[var(--text-strong)]">Permanently delete user?</h2>
            <p className="mt-2 text-sm leading-6 text-[var(--text-subtle)]">
              This action cannot be undone. Permanently deleted accounts cannot be recovered.
            </p>

            <div className="mt-4 rounded-xl border border-red-300/40 bg-red-500/10 p-3 text-sm">
              <p className="font-medium text-[var(--text-main)]">{hardDeleteModalState.user.name || "User account"}</p>
              <p className="text-[var(--text-soft)]">{hardDeleteModalState.user.email}</p>
            </div>

            <div className="mt-4 space-y-2">
              <label className="text-sm font-medium text-[var(--text-main)]" htmlFor="hard-delete-user-confirmation">
                Type the user email exactly to confirm
              </label>
              <Input
                id="hard-delete-user-confirmation"
                onChange={(event) => setHardDeleteConfirmationValue(event.target.value)}
                placeholder={hardDeleteModalState.user.email}
                value={hardDeleteConfirmationValue}
              />
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <Button
                disabled={hardDeleteSubmitting}
                onClick={() => setHardDeleteModalState(null)}
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
              <Button
                disabled={!hardDeleteConfirmationReady || hardDeleteSubmitting}
                onClick={() => void handleHardDeleteUserConfirm()}
                type="button"
                variant="destructive"
              >
                {hardDeleteSubmitting ? "Deleting..." : "Permanently delete"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {passwordModalUser ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="vanium-glass w-full max-w-lg rounded-[1.5rem] p-6 shadow-[var(--glass-shadow-lg)]">
            <h2 className="text-xl font-semibold text-[var(--text-strong)]">Reset password</h2>
            <p className="mt-2 text-sm leading-6 text-[var(--text-subtle)]">
              Set a new temporary password for this account.
            </p>
            <div className="mt-4 space-y-2">
              <label className="text-sm font-medium text-[var(--text-main)]" htmlFor="reset-password-value">
                Temporary password
              </label>
              <Input
                id="reset-password-value"
                onChange={(event) => setResetPasswordValue(event.target.value)}
                placeholder="At least 8 characters"
                type="password"
                value={resetPasswordValue}
              />
            </div>
            <div className="mt-3 rounded-xl border border-white/10 bg-white/6 p-3 text-sm">
              <p className="font-medium text-[var(--text-main)]">{passwordModalUser.name || "User account"}</p>
              <p className="text-[var(--text-soft)]">{passwordModalUser.email}</p>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <Button
                disabled={passwordSubmitting}
                onClick={() => setPasswordModalUser(null)}
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
              <Button
                disabled={passwordSubmitting}
                onClick={() => void handleResetPasswordSubmit()}
                type="button"
              >
                {passwordSubmitting ? "Resetting..." : "Reset password"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {roleModalUser ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="vanium-glass w-full max-w-lg rounded-[1.5rem] p-6 shadow-[var(--glass-shadow-lg)]">
            <h2 className="text-xl font-semibold text-[var(--text-strong)]">Change role</h2>
            <p className="mt-2 text-sm leading-6 text-[var(--text-subtle)]">
              Choose the role level for this account.
            </p>
            <div className="mt-4 space-y-2">
              <label className="text-sm font-medium text-[var(--text-main)]" htmlFor="change-role-value">
                Role
              </label>
              <select
                className="h-10 w-full rounded-2xl border border-input bg-input px-3.5 py-2 text-sm text-foreground outline-none focus-visible:border-ring"
                id="change-role-value"
                onChange={(event) => setRoleSelection(event.target.value as UserRole)}
                value={roleSelection}
              >
                <option value="user">User</option>
                <option value="admin">Admin</option>
                {canAssignMasterAdmin ? <option value="master_admin">Master Admin</option> : null}
              </select>
            </div>
            <div className="mt-3 rounded-xl border border-white/10 bg-white/6 p-3 text-sm">
              <p className="font-medium text-[var(--text-main)]">{roleModalUser.name || "User account"}</p>
              <p className="text-[var(--text-soft)]">{roleModalUser.email}</p>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <Button
                disabled={roleSubmitting}
                onClick={() => setRoleModalUser(null)}
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
              <Button
                disabled={roleSubmitting}
                onClick={() => void handleRoleSubmit()}
                type="button"
              >
                {roleSubmitting ? "Saving..." : "Save role"}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
