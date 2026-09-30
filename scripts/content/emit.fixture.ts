// Two-unit fixture for emit tests and the generated-file typecheck proof.
import { unitSchema } from "@/contracts/content";

export const twoUnits = [
  {
    unit: 1,
    title: "Hello",
    goal: "Greet people",
    lessons: [
      {
        id: "greet",
        title: "Greetings",
        situation: "Meeting",
        grammar: "<p>g</p>",
        items: [
          { id: "tere", et: "Tere!", en: "Hello!", tags: ["t:greet"], words: ["tere"] },
          { id: "vana", et: "Vana", en: "Old", tags: ["t:greet"], words: [], removed: true },
        ],
        shadow: ["Kuidas läheb?"],
        sound: {
          note: "<p>n</p>",
          pairs: [
            {
              tag: "s:vowels",
              words: [
                { et: "sada", en: "hundred" },
                { et: "Tere!", en: "clash" },
              ],
            },
          ],
        },
      },
    ],
    dialogue: {
      id: "cafe",
      title: "Cafe",
      lines: [
        { who: "Mees", et: "Tere tulemast!", en: "Welcome!" },
        { who: "Naine", et: "Aitäh!", en: "Thanks!" },
      ],
      questions: [{ q: "Who thanks?", options: ["Mees", "Naine"], answer: 1 }],
    },
  },
  {
    unit: 2,
    title: "Food",
    goal: "Order food",
    lessons: [
      {
        id: "order",
        title: "Ordering",
        situation: "Cafe",
        grammar: "<p>g</p>",
        items: [
          {
            id: "leib",
            et: "Leib",
            en: "Bread",
            tags: ["t:food"],
            words: ["leib"],
            alt: ["Sai"],
            strict: true,
            note: "Also sai.",
            cloze: "Leib",
            hint: "bread",
          },
        ],
        shadow: [],
      },
    ],
  },
].map((u) => unitSchema.parse(u));
