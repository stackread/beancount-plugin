// Types of two files of `moment-timezone` that the package gives no types for (ticket #491).

/** The code of `moment-timezone` without the data of a zone. */
declare module 'moment-timezone/moment-timezone.js' {
  import moment from 'moment-timezone';
  export default moment;
}

/** The data of all time zones in the packed format. Only a test reads it. */
declare module 'moment-timezone/data/packed/latest.json' {
  const data: { version: string; zones: string[]; links: string[] };
  export default data;
}
