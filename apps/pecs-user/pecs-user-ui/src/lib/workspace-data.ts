import type { AdminUser, AuditLog, EntitySummary, RoomDetail, RoomSummary } from "@/lib/types";

export function filterUserActivity(logs: AuditLog[], userId?: string | null) {
  if (!userId) {
    return logs;
  }

  return logs.filter((log) => log.user_id === userId);
}

export function findCurrentUserSummary(params: {
  entities?: EntitySummary[];
  roomDetail?: RoomDetail | null;
  rooms?: RoomSummary[];
  userId?: string | null;
}): AdminUser | null {
  if (!params.userId) {
    return null;
  }

  for (const entity of params.entities ?? []) {
    if (entity.created_by === params.userId && entity.created_by_user) {
      return entity.created_by_user;
    }
  }

  if (params.roomDetail?.owner_id === params.userId && params.roomDetail.owner) {
    return params.roomDetail.owner;
  }

  for (const room of params.rooms ?? []) {
    if (room.owner_id === params.userId && room.owner) {
      return room.owner;
    }
  }

  return null;
}

export function getSharedRooms(rooms: RoomSummary[]) {
  return rooms.filter((room) => room.current_user_role && !["owner", "admin"].includes(room.current_user_role));
}

export function getRecentEntityMoments(logs: AuditLog[]) {
  const seen = new Set<string>();

  return logs.filter((log) => {
    const key = log.entity_id ?? log.entity_name ?? log.id;

    if (seen.has(key)) {
      return false;
    }

    seen.add(key);
    return Boolean(log.entity_name);
  });
}

export function getFirstRoomWithContent(rooms: RoomSummary[]) {
  return rooms.find((room) => room.entity_count > 0) ?? rooms[0] ?? null;
}
