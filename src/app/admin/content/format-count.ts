const COUNT = new Intl.NumberFormat("en-US");

/** A count with a comma between thousands: 1204 becomes "1,204". */
export function formatCount(n: number): string {
  return COUNT.format(n);
}
