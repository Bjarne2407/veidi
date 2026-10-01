// Our CSP has no 'unsafe-eval', so Zod's start-up probe (new Function) would be
// reported as a violation in every browser. jitless skips it (audit R19).
import { z } from "zod";

z.config({ jitless: true });
