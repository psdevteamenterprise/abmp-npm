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

// check if url is not valid using regex
function isNotValidUrl(url) {
  // Empty URLs are considered valid (optional field)
  if (!url) return false;

  // Handles all TLDs including multi-level, plus paths, query strings and anchors.
  //
  // The protocol is OPTIONAL. Members routinely type a bare hostname such as
  // "patty-10439.square.site", which is what they see in their browser. Requiring
  // http:// or www. rejected that and blocked the whole Business & Services save.
  // getContactAndBookingData already runs the value through normalizeExternalUrl on
  // save, so a bare hostname is stored with https:// prepended - accepting it here
  // is what lets that happen.
  //
  // Dropping the explicit `www.` branch loses nothing: "www.example.com" still
  // matches as host "www.example" plus TLD ".com".
  //
  // The host class is `[\da-z.-]` (digit, letter, dot, hyphen). It once read
  // `[da-z.-]`, which - missing the backslash - matched only a literal "d" plus a-z,
  // so any domain containing a digit was rejected. The `i` flag keeps mixed-case
  // hosts valid; domains are case-insensitive.
  //
  // The pattern must stay free of nested or overlapping repetition. It once ended the
  // path with `([/\w .-]*)*` - a star inside a star - and the TLD with `{2,}` overlapping
  // the path class. On a long value that fails near the end (a member pasted a booking
  // button's HTML after the link) the engine tried every way of splitting the path:
  // one 221-character value took 48 s. This runs on the update page while it loads, so
  // the page froze and the member saw a blank screen (pac-crew ticket 13630556501).
  // `[a-z.]{2}` followed by the path class accepts exactly what `{2,}` did, because the
  // path class contains every TLD character; `([/\w .-]*)*` matches what `[/\w .-]*`
  // does. Same accepted URLs, no exponential case.
  if (url.length > MAX_URL_LENGTH) return true;

  const urlRegex = /^(https?:\/\/)?[\da-z.-]+\.[a-z.]{2}[/\w .-]*(\?[&\w=.-]*)?(#[&\w=.-]*)?\/?$/i;

  return !urlRegex.test(url);
}

module.exports = {
  handleOnCustomValidation,
  isNotValidUrl,
  MAX_URL_LENGTH,
};
