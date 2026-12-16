/**
 * True when a failed code request means the code couldn't be sent (provider down, send limits,
 * no network), not a mistake in the form. Then the page offers the site's WhatsApp instead.
 */
export const codeNotSent = (error) => {
  if (error?.__CANCEL__) return false;
  if (!error?.response) return true;
  const status = error.response.status;
  return status >= 500 || status === 429;
};
