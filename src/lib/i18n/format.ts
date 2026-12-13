/** A calendar date in the person's language and the device's timezone, such as "13 dic 2026". */
export function formatDate(isoDate: string, language: string): string {
  return new Intl.DateTimeFormat(language, { dateStyle: 'medium' }).format(new Date(isoDate));
}
