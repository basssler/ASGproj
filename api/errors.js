export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function badRequest(message) {
  return new ApiError(400, message);
}

export function forbidden(message) {
  return new ApiError(403, message);
}

export function notFound(message) {
  return new ApiError(404, message);
}
