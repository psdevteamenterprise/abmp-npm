const { isNotValidUrl, MAX_URL_LENGTH } = require('../../public/Utils/personalDetailsUtils');

// ─── Helpers ─────────────────────────────────────────────────────────

const isValid = url => !isNotValidUrl(url);

// ─── Regression: digits in the hostname ──────────────────────────────
// Monday bug 12663709539 - a member could not save the booking link
// https://patty-10439.square.site because the host character class was
// written `[da-z.-]` instead of `[\da-z.-]`, rejecting every domain
// containing a digit.

describe('isNotValidUrl - digits in hostname', () => {
  it('accepts the exact URL from the bug report', () => {
    expect(isValid('https://patty-10439.square.site')).toBe(true);
  });

  it.each([
    'https://my-spa123.com',
    'https://massage4u.net',
    'https://booksy.com/en-us/698924_therapist_health-fitness_119607_city',
    'https://www.genbook.com/bookings/slot/reservation/30241562?bookingSourceId=1000',
    'www.spa2go.com',
    'https://123.example.com',
  ])('accepts %s', url => {
    expect(isValid(url)).toBe(true);
  });
});

describe('isNotValidUrl - case insensitivity', () => {
  it.each(['https://Patty-10439.Square.Site', 'HTTPS://EXAMPLE.COM', 'WWW.Example.Com'])(
    'accepts %s',
    url => {
      expect(isValid(url)).toBe(true);
    }
  );
});

// ─── Guard against regressions in the previously-working cases ───────

describe('isNotValidUrl - previously valid URLs stay valid', () => {
  it.each([
    'https://square.site',
    'https://patty.square.site',
    'http://healinghut.massagetherapy.com',
    'www.example.com',
    'https://example.co.uk',
    'https://example.com/path/to/page',
    'https://example.com?foo=bar',
    'https://example.com#anchor',
  ])('accepts %s', url => {
    expect(isValid(url)).toBe(true);
  });
});

describe('isNotValidUrl - invalid input is still rejected', () => {
  it.each(['not a url', 'example', 'ftp://example.com', 'justtext.c', 'http://'])(
    'rejects %s',
    url => {
      expect(isValid(url)).toBe(false);
    }
  );

  it('treats an empty value as valid because the field is optional', () => {
    expect(isValid('')).toBe(true);
    expect(isValid(undefined)).toBe(true);
    expect(isValid(null)).toBe(true);
  });
});

// ─── Monday 12663709539, second pass ─────────────────────────────────
// Members type the hostname they see in the browser, without a protocol.
// Requiring http:// or www. rejected that and blocked the whole Business &
// Services save. getContactAndBookingData normalises on save, so accepting a
// bare hostname here is what allows https:// to be prepended.

describe('isNotValidUrl - protocol is optional', () => {
  it('accepts the bare hostname from the bug report', () => {
    expect(isValid('patty-10439.square.site')).toBe(true);
  });

  it.each([
    'square.site',
    'massage4u.net',
    'example.co.uk',
    'booksy.com/en-us/698924_therapist_health-fitness',
    'Patty-10439.Square.Site',
    'www.example.com',
  ])('accepts %s without a protocol', url => {
    expect(isValid(url)).toBe(true);
  });

  it('still rejects things that merely look like hostnames', () => {
    expect(isValid('not a url')).toBe(false);
    expect(isValid('example')).toBe(false);
    expect(isValid('justtext.c')).toBe(false);
  });
});

// ─── pac-crew 13630556501: the update page froze on load ─────────────
// The previous pattern ended the path with `([/\w .-]*)*`, a star inside a star.
// A long value that fails near the end made the engine try every split of the
// path: member 832496's stored booking link took 48 s, so the update page never
// finished loading. 53 stored links on ABMP and ASCP had the same effect.

// Exactly what member 832496 saved: the link followed by MassageBook's button HTML.
const MEMBER_832496_BOOKING_URL =
  'https://www.massagebook.com/therapists/movement-now-massage-therapy-st-charles-mo/widget/services?src=external"><img src="http://www.massagebook.com/home/img/getbutton/button-booknow.png" alt="Book Now on MassageBook.com!';

const PREVIOUS_PATTERN =
  /^(https?:\/\/)?([\da-z.-]+)\.([a-z.]{2,})([/\w .-]*)*(\?[&\w=.-]*)?(#[&\w=.-]*)?\/?$/i;

// Generous: the old pattern took tens of seconds on these.
const FAST_MS = 200;

const timed = url => {
  const start = Date.now();
  const result = isNotValidUrl(url);
  return { result, ms: Date.now() - start };
};

describe('isNotValidUrl - no catastrophic backtracking', () => {
  it('rejects the booking link that froze member 832496s page, quickly', () => {
    const { result, ms } = timed(MEMBER_832496_BOOKING_URL);
    expect(result).toBe(true);
    expect(ms).toBeLessThan(FAST_MS);
  });

  it.each([
    ['a long path ending in a quote', 'https://example.com/' + 'a/'.repeat(1000) + '"'],
    [
      'several links on separate lines',
      'https://www.facebook.com/x\n\nhttps://www.instagram.com/x',
    ],
    ['a dot-heavy run ending in an invalid character', 'a.'.repeat(1000) + '!'],
    ['dots only', '.'.repeat(MAX_URL_LENGTH - 1) + '!'],
    [
      'host and path runs ending in an invalid character',
      'a.b'.repeat(600) + '/x'.repeat(100) + '"',
    ],
  ])('rejects %s quickly', (_label, url) => {
    const { result, ms } = timed(url);
    expect(result).toBe(true);
    expect(ms).toBeLessThan(FAST_MS);
  });

  it('accepts a long valid link quickly', () => {
    const url = 'https://example.com/' + 'a/'.repeat(900);
    const { result, ms } = timed(url);
    expect(result).toBe(false);
    expect(ms).toBeLessThan(FAST_MS);
  });

  it('rejects anything longer than MAX_URL_LENGTH without running the pattern', () => {
    const url = 'https://example.com/' + 'a'.repeat(MAX_URL_LENGTH);
    expect(isValid(url)).toBe(false);
  });
});

describe('isNotValidUrl - accepts everything the previous pattern accepted', () => {
  // Short strings only: the previous pattern is exponential on long failing input.
  // The one intended exception: a second link after a space is now rejected.
  it('on 50,000 generated strings', () => {
    const alphabet = 'ab1.-/?=&# _"<:htpswcomAZ~%+@!,'.split('');
    let seed = 12345;
    const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const lost = [];
    for (let i = 0; i < 50000; i++) {
      let url = random() < 0.3 ? (random() < 0.5 ? 'https://' : 'http://') : '';
      const length = 1 + Math.floor(random() * 16);
      for (let j = 0; j < length; j++) url += alphabet[Math.floor(random() * alphabet.length)];
      const isSecondLink = /\s(https?:\/\/|www\.)/i.test(url);
      if (PREVIOUS_PATTERN.test(url) && !isSecondLink && !isValid(url)) lost.push(url);
    }
    expect(lost).toEqual([]);
  });
});

// ─── pac-crew 13630556501: real booking links the check used to reject ───
// 59 links stored on ABMP and ASCP are real links the old character set refused,
// so the member could never save Contact & Booking without replacing them.

describe('isNotValidUrl - real link shapes are accepted', () => {
  it.each([
    [
      'a MassageBook profile with ~',
      'https://www.massagebook.com/Denver~Massage~SomeStudio?src=external',
    ],
    [
      'percent-encoding in the query',
      'https://www.instagram.com/somestudio?igsh=abc%3D%3D&utm_source=qr',
    ],
    [
      '+ and / in a query value',
      'https://www.vagaro.com/Users/BusinessWidget.aspx?enc=MMLj+8qi9/eTMk',
    ],
    ['a #/ app route', 'https://somestudio.janeapp.com/#/staff_member/27'],
    ['a #!/ app route', 'https://somestudio.getartichoke.com/#!/about'],
    ['an @ in the path', 'https://www.tiktok.com/@somestudio'],
    [
      'a link inside a query value',
      'http://studio.schedulista.com/?preview_from=https://www.schedulista.com/calendar',
    ],
    [
      'an encoded redirect link',
      'https://l.facebook.com/l.php?u=https%3A%2F%2Fwww.vagaro.com%2Fsomestudio',
    ],
    ['an underscore in the subdomain', 'https://some_studio.massagetherapy.com/home'],
    [
      'a comma in the fragment',
      'https://www.massagebook.com/dashboard#content,/myprofile/overview',
    ],
  ])('accepts %s', (_label, url) => {
    expect(isValid(url)).toBe(true);
  });
});

describe('isNotValidUrl - things that are not one link stay rejected', () => {
  it.each([
    ['an email address', 'name@gmail.com'],
    ['an email address with a protocol', 'http://name@gmail.com'],
    ['an email address with www.', 'http://www.name@studio.com'],
    ['two links on separate lines', 'https://www.facebook.com/x\nhttps://www.instagram.com/x'],
    ['two links separated by a space', 'https://www.facebook.com/x https://studio.as.me/'],
    ['a link then www. after a space', 'https://www.facebook.com/x www.studio.com'],
    ['pasted button HTML', MEMBER_832496_BOOKING_URL],
    ['a link with a sentence after it', 'http://studio.com\r\n\r\nClick "book now" to schedule'],
    ['a malformed protocol', 'http//:studio.fullslate.com/'],
  ])('rejects %s', (_label, url) => {
    expect(isValid(url)).toBe(false);
  });
});
