const pad = (value, size) => String(value).padStart(size, "0");

/**
 * Lottery period numbers: the date plus a per-type daily sequence
 * (20250101001, 20250101002, ...), continuing from the type's latest
 * round today.
 */
const nextPeriod = async (Room, roomType) => {
  const today = new Date();
  const date = `${today.getFullYear()}${pad(today.getMonth() + 1, 2)}${pad(today.getDate(), 2)}`;
  const startOfDay = new Date(today);
  startOfDay.setHours(0, 0, 0, 0);
  const latest = await Room.findOne({ room_type: roomType, createdAt: { $gte: startOfDay } }).sort({ createdAt: -1 });
  const sequence = latest?.room_period && !isNaN(latest.room_period) ? parseInt(latest.room_period.slice(8), 10) + 1 : 1;
  return `${date}${pad(sequence, 3)}`;
};

module.exports = { nextPeriod };
