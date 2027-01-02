// The definitions of the special terms of the app: one entry for each term and each meaning
// (spec #450, Q5 and Q12c). A tooltip of a column title and a legend of definitions read this
// module. No other file holds the text of a definition of `TERMS` (terms.test.ts checks it).
// No EUI component. All text is German (Austria) (CR-1).
// Rules: H-5 (fewer than 40 words), H-6 (the tooltip starts with the full term; sentence case and
// full punctuation; plain text), V-11 (one word for one thing: the words of the page), V-15 (no
// jargon), Q12e of spec #450 (each definition ends with a period).
//
// To add a term:
// 1. Read the code that computes the value. The definition agrees with it.
// 2. Add one entry for each meaning. A term with two meanings has two entries with the same
//    `term`, for example "Budget".
// 3. Write the definition in the legend form: it starts with an uppercase letter.
//    `tooltipText()` makes the tooltip form from it.

/** One term with one meaning. */
export interface Term {
  /** The term as the page shows it, for example the column title (V-11). */
  term: string;
  /** The definition in the legend form: sentence case, a period at the end, one line (H-6). */
  definition: string;
}

export const TERMS = {
  /** A list or a grid with one row for each category and one month for each value. */
  budgetOfCategory: {
    term: 'Budget',
    definition: 'Der Betrag, den du für eine Kategorie in einem Monat geplant hast.',
  },
  /** The list "Variable Ausgaben laut Budget" (`variableBudget()` of src/report/forecast.ts). */
  budgetOfVariableExpenses: {
    term: 'Budget',
    definition: 'Die Summe der Budgets des Monats für alle Kategorien ohne Dauerauftrag.',
  },
  /** The list "Unterschiede zum Budget" (src/report/differences.ts). */
  spentInMonth: {
    term: 'Ausgegeben',
    definition: 'Die Summe der gebuchten Ausgaben der Kategorie in diesem Monat.',
  },
  /** The list "Unterschiede zum Budget" (src/report/differences.ts). */
  differenceToBudget: {
    term: 'Unterschied',
    definition: 'Ausgegeben minus Budget. Ein Betrag mit „+“ liegt über dem Budget.',
  },
  /** The list "Kommende Zahlungen" (`upcomingPayments()` of src/report/forecast.ts). */
  balanceAfter: {
    term: 'Kontostand danach',
    definition: 'Der erwartete Stand des Girokontos nach dieser Zahlung. Eine bezahlte Zahlung hat keinen Wert.',
  },
  /** The list "Variable Ausgaben laut Budget". */
  alreadySpent: {
    term: 'Schon ausgegeben',
    definition: 'Die gebuchten Ausgaben des Monats in den Kategorien ohne Dauerauftrag, bis heute.',
  },
  /** The list "Variable Ausgaben laut Budget". */
  inForecast: {
    term: 'Im Forecast',
    definition:
      'Das Budget minus die schon gebuchten Ausgaben des Monats. Der Forecast verteilt den Betrag gleichmäßig auf die restlichen Tage.',
  },
  /** The year grid of the tab "Ausgaben": the year column (`spent` of a row, src/report/model.ts). */
  spentInYear: {
    term: 'Ausgegeben',
    definition: 'Die gebuchten Ausgaben der Kategorie in diesem Jahr, bis heute.',
  },
  /** The year grid of the tab "Einnahmen": the year column (`spent` of a row, src/report/model.ts). */
  receivedInYear: {
    term: 'Eingenommen',
    definition: 'Die gebuchten Einnahmen der Kategorie in diesem Jahr, bis heute.',
  },
  /** The year grid: the year column (`budget` of a row, src/report/model.ts). */
  budgetOfYear: {
    term: 'Budget',
    definition: 'Der Betrag, den du für eine Kategorie in diesem Jahr geplant hast.',
  },
  /** The year grid of the tab "Ausgaben" (`expectedYearEnd` of a row, src/report/model.ts). */
  expectedYearEndOfExpenses: {
    term: 'Erwartet bis Jahresende',
    definition:
      'Ausgegeben in den vergangenen Monaten, im laufenden Monat der größere Betrag aus Ausgegeben und Budget, in den restlichen Monaten das Budget.',
  },
  /** The year grid of the tab "Einnahmen" (`expectedYearEnd` of a row, src/report/model.ts). */
  expectedYearEndOfIncome: {
    term: 'Erwartet bis Jahresende',
    definition:
      'Eingenommen in den vergangenen Monaten, im laufenden Monat der größere Betrag aus Eingenommen und Budget, in den restlichen Monaten das Budget.',
  },
  /** The year grid (`difference` of a row, src/report/model.ts). */
  differenceToBudgetOfYear: {
    term: 'Unterschied zum Budget',
    definition: 'Erwartet bis Jahresende minus Budget. Ein Betrag mit „+“ liegt über dem Budget.',
  },
  /**
   * The tables of "Budget › Übersicht" and "Budget › Forecast": the budget of a period
   * (`periodRows()` of src/budget/model.ts, `forecastRows()` of src/budget/forecast.ts). It tells
   * the source of the budget, with and without an active plan (spec #453, D5).
   */
  budgetOfPeriod: {
    term: 'Budget',
    definition:
      'Der Betrag, den das Haushaltsbuch für die Kategorie im Zeitraum vorsieht. Ein freigegebener Plan schreibt ihn ins Haushaltsbuch. Der laufende Monat zählt mit seinem ganzen Budget.',
  },
  /** The table of the expenses of "Budget › Übersicht". */
  spentInPeriod: {
    term: 'Ausgegeben',
    definition: 'Die Summe der gebuchten Ausgaben der Kategorie im Zeitraum.',
  },
  /** The table of the expenses of "Budget › Übersicht" (`restOf()` of src/budget/model.ts). */
  remaining: {
    term: 'Übrig',
    definition:
      'Budget minus Ausgegeben. Ein Betrag mit „−“ heißt: Die Kategorie ist über dem Budget oder hat kein Budget.',
  },
  /** The table of the income of "Budget › Übersicht". */
  receivedInPeriod: {
    term: 'Eingenommen',
    definition: 'Die Summe der gebuchten Einnahmen der Kategorie im Zeitraum.',
  },
  /** The table of the income of "Budget › Übersicht" (`restOf()` of src/budget/model.ts). */
  differenceToBudgetOfIncome: {
    term: 'Unterschied zum Budget',
    definition: 'Eingenommen minus Budget. Ein Betrag mit „+“ liegt über dem Budget.',
  },
  /** The tables of "Budget › Forecast". */
  bookedInPeriod: {
    term: 'Gebucht',
    definition: 'Die Summe der gebuchten Beträge der Kategorie im Zeitraum, bis zur letzten Buchung.',
  },
  /** The tables of "Budget › Forecast" (`forecastRows()` of src/budget/forecast.ts). */
  forecastOfPeriod: {
    term: 'Forecast',
    definition:
      'Gebucht plus die Beträge deines aktiven Plans für die restlichen Monate des Zeitraums. Der laufende Monat zählt mit seinem Budget oder mit dem gebuchten Betrag, wenn dieser höher ist.',
  },
  /**
   * The card "Überschuss" of the page "Kennzahlen" (`periodKeyFigures()` of
   * src/kennzahlen/keyFigures.ts). Only for a card whose subtitle does not define the term.
   */
  surplus: {
    term: 'Überschuss',
    definition: 'Die Einnahmen minus die Ausgaben des Zeitraums.',
  },
  /** The cards of the page "Kennzahlen". */
  savingsRate: {
    term: 'Sparquote',
    definition: 'Der Anteil des Überschusses an den Einnahmen.',
  },
  /** The cards of the page "Kennzahlen". */
  fixedCosts: {
    term: 'Fixkosten',
    definition: 'Der Anteil der Gruppe Fixkosten an den Ausgaben.',
  },
  /** The card of the running month of the page "Kennzahlen" (`budgetDifference()` of src/kennzahlen/keyFigures.ts). */
  budgetDifferenceOfMonth: {
    term: 'Unterschied zum Budget',
    definition:
      'Die erwarteten Ausgaben des Monats minus das Budget. Eine Kategorie zählt mit ihrem Budget oder mit dem gebuchten Betrag, wenn er höher ist.',
  },
  /** The cards of the page "Kennzahlen". */
  debtFreeIn: {
    term: 'Schuldenfrei in',
    definition: 'Die Zeit, bis alle Schulden bezahlt sind, wenn du jeden Monat den Betrag der Karte zahlst.',
  },
  /** The card of the row "Ausblick" of the page "Kennzahlen" (`yearSurplus()` of src/kennzahlen/keyFigures.ts). */
  yearSurplus: {
    term: 'Erwarteter Überschuss bis Jahresende',
    definition:
      'Die Einnahmen minus die Ausgaben des ganzen Jahres. Abgeschlossene Monate zählen mit den gebuchten Beträgen, spätere Monate mit dem Budget. Im laufenden Monat zählt der höhere der beiden Beträge.',
  },
  /** The cards of the page "Kennzahlen". */
  lowestBalance: {
    term: 'Tiefster Kontostand',
    definition: 'Der niedrigste erwartete Stand des Girokontos in den nächsten 6 Monaten.',
  },
  /**
   * The amount column of the tree of the page "Kontenplan" (`accountTree()` of
   * src/konten/accountTree.ts). An account has its balance on the last booked day. A position
   * that is not in euro counts at its last price (spec #456, D7). A category has the sum of its
   * postings in the running year: the page has no period control (spec #459, D13).
   */
  balanceOfAccount: {
    term: 'Saldo',
    definition:
      'Der Stand eines Kontos am letzten gebuchten Tag. Wertpapiere und Fremdwährungen zählen mit ihrem letzten Kurs. Eine Kategorie zeigt die Summe ihrer Buchungen in diesem Jahr.',
  },
  /**
   * The column "Buchungen" of the tree of the page "Kontenplan" (`statsOfNode()` of
   * src/konten/accountStats.ts): the transactions of the row and of each row below it, in all
   * years (spec #459, D13).
   */
  bookingsOfAccount: {
    term: 'Buchungen',
    definition: 'Die Anzahl der Buchungen des Kontos und seiner Unterkonten in allen Jahren.',
  },
  /**
   * The column "Reihenfolge" of the list "Regeln". It tells what `rules.py` does: the most
   * specific kind wins (text before iban before payee), and in one kind the newer rule wins.
   */
  ruleOrder: {
    term: 'Reihenfolge',
    definition:
      'Die Folge, in der das Haushaltsbuch die Regeln prüft. Die erste Regel, die passt, gilt. ' +
      'Notiz kommt vor IBAN, IBAN vor Empfänger. In einer Art gilt die neuere Regel.',
  },
  /**
   * The column "Muster" of the list "Regeln" (`Rule.matches()` of `rules.py`): the IBAN, or the
   * text that the book searches in the payee or in the narration, without regard to case.
   */
  rulePattern: {
    term: 'Muster',
    definition:
      'Der Text, den das Haushaltsbuch in einer neuen Buchung sucht. Groß- und Kleinschreibung machen keinen Unterschied.',
  },
  /** The column "Art" of the list "Regeln": the kinds `iban`, `payee` and `text` of `rules.py`. */
  ruleKind: {
    term: 'Art',
    definition: 'Die Stelle der Buchung, an der das Haushaltsbuch das Muster sucht. Das ist die IBAN, der Empfänger oder die Notiz.',
  },
  /** The column "Wiederholung" of the list "Daueraufträge" (`repetitionText()` of src/app/dauerauftraege.ts). */
  repetition: {
    term: 'Wiederholung',
    definition:
      'Der Abstand, in dem die Zahlung wiederkommt, zum Beispiel „Monatlich“ oder „Jährlich“. „Einmalig“ ist eine Zahlung ohne Wiederholung.',
  },
  /** The tab "Übersicht" of a plan (`usual_month` of the tool: the sum of the months / their number). */
  averageOfCategory: {
    term: 'Durchschnitt',
    definition: 'Die Summe der Kategorie in den letzten vollen Monaten, geteilt durch die Zahl dieser Monate.',
  },
  /** The tab "Übersicht" of a draft (`overview()` of src/plan/proposal.ts). */
  changeOfProposal: {
    term: 'Änderung',
    definition: 'Der Vorschlag minus der Durchschnitt. Ein Betrag mit „+“ bedeutet: Der Vorschlag ist höher.',
  },
  /** The tab "Übersicht" of the page "Aktiver Plan" (`overview()` of src/plan/proposal.ts). */
  changeOfPlan: {
    term: 'Änderung',
    definition: 'Der Plan minus der Durchschnitt. Ein Betrag mit „+“ bedeutet: Der Plan ist höher.',
  },
  /** The table "Konten" of a plan (`accountRows()` of src/plan/proposal.ts). */
  balanceOfPlanAccount: {
    term: 'Saldo',
    definition: 'Der Betrag auf dem Konto am Tag des Standes. Eine Schuld ist ein Betrag mit „−“.',
  },
  /** The tables "Konten" and "Schulden im Plan" of a plan (`interest_rate` of the tool `list_debts`). */
  interestRate: {
    term: 'Zinssatz',
    definition: 'Die Zinsen einer Schuld für ein Jahr, in Prozent der Schuld.',
  },
  /** The table "Konten" of a plan (`minimum_payment` of the tool `list_debts`). */
  minimumPayment: {
    term: 'Mindestrate',
    definition: 'Der Betrag, den du für eine Schuld in jedem Monat mindestens zahlen musst.',
  },
  /** The table "Schulden im Plan" (`interest_total` of a debt of the tool `plan_debt_payoff`). */
  interestInPlan: {
    term: 'Zinsen im Plan',
    definition: 'Die Summe der Zinsen der Schuld vom ersten Monat des Plans bis zur letzten Zahlung.',
  },
} as const satisfies Record<string, Term>;

/** The articles that start a definition. In a tooltip, they are lowercase after the colon. */
const ARTICLES = new Set(['Der', 'Die', 'Das', 'Den', 'Dem', 'Des', 'Ein', 'Eine', 'Einen', 'Einem', 'Einer', 'Eines']);

/**
 * The tooltip text of a term: "<Begriff>: <Definition>" (H-6). An article after the colon starts
 * in lowercase: "Budget: der Betrag, …". Each other first word stays: "Unterschied: Ausgegeben
 * minus Budget." ("Ausgegeben" is a word of the page, V-11).
 */
export function tooltipText({ term, definition }: Term): string {
  const firstWord = definition.split(' ', 1)[0];
  const text = ARTICLES.has(firstWord) ? `${firstWord.toLowerCase()}${definition.slice(firstWord.length)}` : definition;
  return `${term}: ${text}`;
}
