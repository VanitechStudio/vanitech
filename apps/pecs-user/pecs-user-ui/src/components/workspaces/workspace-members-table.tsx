import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { RoomMember } from "@/lib/types";

interface WorkspaceMembersTableProps {
  members: RoomMember[];
}

function normalizeWorkspaceRole(role?: string | null) {
  const normalized = `${role ?? "viewer"}`.toLowerCase();
  if (normalized === "owner" || normalized === "admin") {
    return "Owner";
  }
  if (normalized === "editor" || normalized === "approver") {
    return "Editor";
  }
  return "Viewer";
}

export function WorkspaceMembersTable({ members }: WorkspaceMembersTableProps) {
  if (members.length === 0) {
    return <p className="text-sm text-slate-300">No team members yet.</p>;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Member</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Role</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {members.map((member) => (
          <TableRow key={member.id}>
            <TableCell className="font-medium text-white">{member.user.name ?? member.user.email}</TableCell>
            <TableCell>{member.user.email}</TableCell>
            <TableCell>
              <Badge variant="outline">{normalizeWorkspaceRole(member.role)}</Badge>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
