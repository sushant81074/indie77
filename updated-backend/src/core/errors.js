const { StatusCodes } = require("http-status-codes");

class AppError extends Error {
  constructor(message, statusCode = StatusCodes.INTERNAL_SERVER_ERROR) {
    super(message);
    this.statusCode = statusCode;
  }
}

class BadRequestError extends AppError {
  constructor(message) {
    super(message, StatusCodes.BAD_REQUEST);
  }
}

class UnauthenticatedError extends AppError {
  // `reason` (e.g. "SESSION_REPLACED") lets the apps say why.
  constructor(message = "Authentication Invalid", reason = null) {
    super(message, StatusCodes.UNAUTHORIZED);
    this.reason = reason;
  }
}

class ForbiddenError extends AppError {
  constructor(message = "Unauthorized to access this route") {
    super(message, StatusCodes.FORBIDDEN);
  }
}

class NotFoundError extends AppError {
  constructor(message) {
    super(message, StatusCodes.NOT_FOUND);
  }
}

module.exports = { AppError, BadRequestError, UnauthenticatedError, ForbiddenError, NotFoundError };
