// Helpers for the list endpoints' shared query-string conventions:
// fromDate/toDate, numericFilters ("amount>=10,bet_amount<50"), sort,
// fields and page/limit.

const OPERATORS = { ">": "$gt", ">=": "$gte", "=": "$eq", "<": "$lt", "<=": "$lte" };
const OPERATOR_PATTERN = /\b(<|>|>=|=|<|<=)\b/g;

const addNumericFilters = (query, numericFilters, allowedFields) => {
  if (!numericFilters) return query;
  const normalized = numericFilters.replace(OPERATOR_PATTERN, (match) => `-${OPERATORS[match]}-`);
  for (const item of normalized.split(",")) {
    const [field, operator, value] = item.split("-");
    if (allowedFields.includes(field)) query[field] = { [operator]: Number(value) };
  }
  return query;
};

// Whole days in server time: fromDate 00:00:00 to toDate 23:59:59.
const createdAtRange = ({ fromDate, toDate }) => {
  if (!fromDate && !toDate) return undefined;
  const range = {};
  if (fromDate) range.$gte = new Date(new Date(fromDate).setHours(0, 0, 0));
  if (toDate) range.$lt = new Date(new Date(toDate).setHours(23, 59, 59));
  return range;
};

const pagination = (query, defaultLimit = 10) => {
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || defaultLimit;
  return { page, limit, skip: (page - 1) * limit };
};

const sortSpec = (sort, fallback) => (sort ? sort.split(",").join(" ") : fallback);
const fieldSpec = (fields) => (fields ? fields.split(",").join(" ") : undefined);

module.exports = { addNumericFilters, createdAtRange, pagination, sortSpec, fieldSpec };
