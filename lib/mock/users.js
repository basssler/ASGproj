export const ROLES = [
  "Senator",
  "Committee Chair",
  "Chair of Senate",
  "Pro Tempore",
  "Admin",
  "Public Viewer",
];

export const users = [
  {
    id: "user-senator-maya",
    email: "maya.senator@uark.edu",
    displayName: "Maya Thompson",
    role: "Senator",
    isActive: true,
    createdAt: "2026-05-01T09:00:00.000Z",
    updatedAt: "2026-05-20T09:00:00.000Z",
  },
  {
    id: "user-chair-amara",
    email: "amara.chair@uark.edu",
    displayName: "Amara Reed",
    role: "Committee Chair",
    isActive: true,
    createdAt: "2026-05-01T09:00:00.000Z",
    updatedAt: "2026-05-20T09:00:00.000Z",
  },
  {
    id: "user-luis",
    email: "luis@uark.edu",
    displayName: "Luis Hernandez",
    role: "Chair of Senate",
    isActive: true,
    createdAt: "2026-05-01T09:00:00.000Z",
    updatedAt: "2026-05-20T09:00:00.000Z",
  },
  {
    id: "user-jackson",
    email: "jackson@uark.edu",
    displayName: "Jackson Miller",
    role: "Pro Tempore",
    isActive: true,
    createdAt: "2026-05-01T09:00:00.000Z",
    updatedAt: "2026-05-20T09:00:00.000Z",
  },
  {
    id: "user-admin-elena",
    email: "elena.admin@uark.edu",
    displayName: "Elena Brooks",
    role: "Admin",
    isActive: true,
    createdAt: "2026-05-01T09:00:00.000Z",
    updatedAt: "2026-05-20T09:00:00.000Z",
  },
  {
    id: "user-public",
    email: "public.viewer@example.com",
    displayName: "Public Viewer",
    role: "Public Viewer",
    isActive: true,
    createdAt: "2026-05-01T09:00:00.000Z",
    updatedAt: "2026-05-20T09:00:00.000Z",
  },
  {
    id: "user-inactive-noah",
    email: "noah.inactive@uark.edu",
    displayName: "Noah Davis",
    role: "Senator",
    isActive: false,
    createdAt: "2026-05-01T09:00:00.000Z",
    updatedAt: "2026-05-20T09:00:00.000Z",
  },
];

export function findUserById(userId) {
  return users.find((user) => user.id === userId) || users[0];
}
