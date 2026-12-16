const { StatusCodes } = require("http-status-codes");

const VALIDATION_MESSAGE = "Validation Error occurs.";

// `{ field: message }` validation failures, in the shape clients expect.
const rejectForm = (res, formErrors, message = VALIDATION_MESSAGE, statusCode = StatusCodes.BAD_REQUEST) =>
  res.status(statusCode).json({ message, formErrors, status: false });

const hasErrors = (formErrors) => Object.keys(formErrors).length > 0;

// User-supplied text used inside a regular expression, matched literally.
const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

module.exports = { rejectForm, hasErrors, escapeRegex, VALIDATION_MESSAGE };
