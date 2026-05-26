import { users } from "./mock/users.js";

const STORAGE_KEY = "asg-senate-current-user-id";

export function getCurrentUserId() {
  return localStorage.getItem(STORAGE_KEY) || users[0].id;
}

export function setCurrentUserId(userId) {
  localStorage.setItem(STORAGE_KEY, userId);
}
