export type UserRole =
  | "Senator"
  | "Committee Chair"
  | "Chair of Senate"
  | "Pro Tempore"
  | "Admin"
  | "Public Viewer";

export interface User {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}
