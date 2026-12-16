// Which pages a guest may open without logging in (app/router.jsx): sports (watching with a
// view-only pass). Everything else (games, wallet, promotions, profile) leads to log in.
const SPORTS = /^\/sports(\/|$)/;

export const openToGuests = (to) => {
  const path = String(to ?? "").split("?")[0];
  return SPORTS.test(path);
};

/** Where a link goes: the page itself, or log in for a guest when the page needs an account. */
export const guestTo = (to, isAuthenticated) => (isAuthenticated || openToGuests(to) ? to : "/login");
