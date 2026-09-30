import type { ComponentProps } from "react";

type TrustedHtmlProps = Omit<ComponentProps<"div">, "children" | "dangerouslySetInnerHTML"> & {
  /** HTML written by us in content/, never user input. */
  html: string;
};

export function TrustedHtml({ html, ...props }: TrustedHtmlProps) {
  // Grammar and sound notes are written by us in content/, never user input.
  // eslint-disable-next-line @eslint-react/dom-no-dangerously-set-innerhtml
  return <div {...props} dangerouslySetInnerHTML={{ __html: html }} />;
}
