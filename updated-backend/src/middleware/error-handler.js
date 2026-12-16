const { StatusCodes } = require("http-status-codes");

// Error responses keep the `{ message, status: false }` shape the clients
// read; schema validation failures add `formErrors`.
const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);

  if (err.name === "ValidationError") {
    const formErrors = Object.values(err.errors)
      .map((item) => item.message)
      .join(",");
    return res.status(StatusCodes.BAD_REQUEST).json({ message: "Validation Error occurs.", formErrors, status: false });
  }

  if (err.code === 11000) {
    return res.status(StatusCodes.BAD_REQUEST).json({
      message: `Duplicate value entered for ${Object.keys(err.keyValue)} field, please choose another value`,
      status: false,
    });
  }

  if (err.name === "CastError") {
    return res.status(StatusCodes.NOT_FOUND).json({ message: `No item found with id : ${err.value}`, status: false });
  }

  const statusCode = err.statusCode ?? StatusCodes.INTERNAL_SERVER_ERROR;
  if (statusCode >= 500) console.error(err);
  return res
    .status(statusCode)
    .json({ message: err.message || "Something went wrong try again later", status: false, ...(err.reason ? { code: err.reason } : {}) });
};

const notFound = (req, res) => res.status(StatusCodes.NOT_FOUND).json({ message: "Route does not exist", status: false });

module.exports = { errorHandler, notFound };
