import { createContext, type ReactNode } from "react";

/**
 * A control the answer sheet shows next to its title (the report flag). The session wraps a card
 * in this with the flag for that answer; sheets outside a session render nothing.
 */
export const AnswerReportContext = createContext<ReactNode>(null);
