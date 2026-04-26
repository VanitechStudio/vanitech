const PINNED_ROOMS_KEY = "pecs.user.pinned_rooms";
const LAST_ROOM_KEY = "pecs.user.last_room";
const LAST_STORAGE_PARENT_KEY = "pecs.user.last_storage_parent";
const SELECTED_WORKSPACE_KEY = "pecs.user.selected_workspace";

interface StoredRoomContext {
  id: string;
  name: string;
}

interface StoredWorkspaceContext {
  id: string;
  name?: string;
  type?: string;
}

function readLocalStorage(key: string) {
  if (typeof window === "undefined") {
    return null;
  }

  return window.localStorage.getItem(key);
}

function writeLocalStorage(key: string, value: string) {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(key, value);
}

export function getPinnedRoomIds() {
  const rawValue = readLocalStorage(PINNED_ROOMS_KEY);

  if (!rawValue) {
    return [];
  }

  try {
    const parsed = JSON.parse(rawValue) as string[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function togglePinnedRoom(roomId: string) {
  const current = new Set(getPinnedRoomIds());

  if (current.has(roomId)) {
    current.delete(roomId);
  } else {
    current.add(roomId);
  }

  writeLocalStorage(PINNED_ROOMS_KEY, JSON.stringify(Array.from(current)));
  return Array.from(current);
}

export function rememberLastRoom(room: StoredRoomContext) {
  writeLocalStorage(LAST_ROOM_KEY, JSON.stringify(room));
}

export function getLastRoom(): StoredRoomContext | null {
  const rawValue = readLocalStorage(LAST_ROOM_KEY);
  if (!rawValue) {
    return null;
  }

  try {
    return JSON.parse(rawValue) as StoredRoomContext;
  } catch {
    return null;
  }
}

export function rememberLastStorageParent(parentId: string | null) {
  if (parentId) {
    writeLocalStorage(LAST_STORAGE_PARENT_KEY, parentId);
    return;
  }

  if (typeof window !== "undefined") {
    window.localStorage.removeItem(LAST_STORAGE_PARENT_KEY);
  }
}

export function getLastStorageParent() {
  return readLocalStorage(LAST_STORAGE_PARENT_KEY);
}

function emitWorkspaceSelectionChanged() {
  if (typeof window === "undefined") {
    return;
  }

  window.dispatchEvent(new Event("pecs:workspace-selection-changed"));
}

export function rememberSelectedWorkspace(workspace: StoredWorkspaceContext) {
  writeLocalStorage(SELECTED_WORKSPACE_KEY, JSON.stringify(workspace));
  emitWorkspaceSelectionChanged();
}

export function getSelectedWorkspace(): StoredWorkspaceContext | null {
  const rawValue = readLocalStorage(SELECTED_WORKSPACE_KEY);
  if (!rawValue) {
    return null;
  }

  try {
    const parsed = JSON.parse(rawValue) as StoredWorkspaceContext;
    if (!parsed?.id || typeof parsed.id !== "string") {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export function getSelectedWorkspaceId() {
  return getSelectedWorkspace()?.id ?? null;
}

export function clearSelectedWorkspace() {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.removeItem(SELECTED_WORKSPACE_KEY);
  emitWorkspaceSelectionChanged();
}
