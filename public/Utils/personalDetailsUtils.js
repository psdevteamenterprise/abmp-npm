// handle custom validation for url inputs
function handleOnCustomValidation(element) {
  element.onCustomValidation((value, reject) => {
    if (isNotValidUrl(value)) {
      reject('Please enter a valid URL');
    }
  });
}

// Browsers and link shorteners stop well before this; it bounds the regex's work on
// whatever a member pastes.
const MAX_URL_LENGTH = 2048;

// A space followed by another link: the member put two links in one field.
const SECOND_LINK = /\s(https?:\/\/|www\.)/i;

const URL_PATTERN =
  /^(https?:\/\/)?[\da-z_.-]+\.[a-z.]{2}[\w .-]*(\/[\w .~%!$&'()*+,;=:@/-]*)?(\?[\w .~%!$&'()*+,;=:@/?-]*)?(#[\w .~%!$&'()*+,;=:@/?-]*)?$/i;

// check if url is not valid using regex
function isNotValidUrl(url) {
  // Empty URLs are considered valid (optional field)
  if (!url) return false;

  // The protocol is OPTIONAL. Members routinely type a bare hostname such as
  // "patty-10439.square.site", which is what they see in their browser. getContactAndBookingData
  // runs the value through normalizeExternalUrl on save, so a bare hostname is stored with
  // https:// prepended. (Monday 12663709539.)
  //
  // Host: letters, digits, dots, hyphens and underscores, then a dot and a TLD. Underscores are
  // in real member subdomains (e.g. name_lmt.massagetherapy.com). No "@" anywhere before the
  // first "/", so an email address typed into the field ("name@gmail.com",
  // "http://www.name@site.com") is still rejected.
  //
  // After the first "/", in the query and in the fragment: the characters real booking links
  // use - "~" (massagebook.com/City~Massage~Name), "%" encoding, "+" and "/" in query values,
  // "#/" and "#!/" app routes, "@" (tiktok.com/@name), ":" in a query value, "," and the other
  // URL punctuation. Quotes and angle brackets stay out, so pasted button HTML is rejected.
  //
  // Everything the previous pattern accepted is still accepted (a test checks it), except a
  // second link after a space, which SECOND_LINK rejects. A second link on a new line was
  // never accepted.
  //
  // The pattern must stay free of nested or overlapping repetition. It once ended the path with
  // `([/\w .-]*)*` - a star inside a star. On a long value that fails near the end the engine
  // tried every way of splitting the path: one 221-character value took 48 s. This runs on the
  // update page while it loads, so the page froze and the member saw a blank screen (pac-crew
  // ticket 13630556501). Each part of URL_PATTERN starts at a character the part before it cannot
  // contain ("/", "?", "#"), and `[a-z.]{2}` replaces `{2,}` because the characters after it
  // include every TLD character. That keeps the work roughly linear.
  if (url.length > MAX_URL_LENGTH) return true;
  if (SECOND_LINK.test(url)) return true;

  return !URL_PATTERN.test(url);
}

module.exports = {
  handleOnCustomValidation,
  isNotValidUrl,
  MAX_URL_LENGTH,
};
