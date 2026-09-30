/** Where a finished session leads: a guest gets the save prompt (skippable), others go home. */
export function afterSessionHref(isGuest: boolean): string {
  return isGuest ? "/save" : "/";
}
