# Let the plugin remember your categories

The same shops are on your bank statement every month. Choose the category for a shop once, and the plugin suggests it
again at the next import. You only decide about the shops that are new.

The plugin does this in two ways:

- **It looks into your book.** Were all earlier payments to this shop in one category? Then it suggests that category.
  You don't have to do anything.
- **It follows your rules.** A rule says, for example: "Tierarzt Muster always goes to Gesundheit". A rule comes before
  the earlier payments, and your own choice in the preview comes before both.

## What you need

- Your book. If you don't have one yet, [Get started](../quick-start/claude-desktop.md) shows you how to make it.
- A new task in **Cowork**, or a session in the **Code** tab. The plugin doesn't run in **Chat**. See
  [Where to work](../quick-start/claude-desktop.md#where-to-work).
- Only want to try it? A [Testbuch](try-the-plugin-with-a-testbuch.md) is enough.

## Steps

### Save rules during an import

1. [Import a bank statement](import-a-bank-statement.md). Claude shows each shop with its category and tells you where the
   category comes from: a rule, earlier payments, or nowhere yet.
2. Tell Claude the category for each shop that has none or a wrong one:

   ```text
   Buchhandlung Beispiel goes to Online-Shopping
   ```

3. Agree to the import. Claude asks once if it should save your choices as rules for the next imports.
4. Answer "yes". Each shop that you gave a category in this import now has a rule.

### Make a rule at any time

1. Tell Claude the shop and the category:

   ```text
   Always put Tierarzt Muster into Gesundheit
   ```

2. Check the rule that Claude shows you, and agree. The rule works from the next import on.

To change a rule, tell Claude the new category for the same shop. To delete it, write:

```text
Remove the rule for Tierarzt Muster
```

### See your rules in the app

1. Type [`/beancount:report`](../reference/commands/report.md) to open the app.
2. In the menu, under „Einstellungen“ (settings), select „Regeln“ (rules).

   [![The page „Regeln“ of the app with four rules. Each row has the text to look for, the kind, the category and the status „Aktiv“.](../images/app-rules.png)](../images/app-rules.png)

   „Muster“ is the text that the plugin looks for. „Art“ tells where it looks: in the name of the shop („Empfänger“), in the
   bank account number („IBAN“) or in the booking text („Notiz“). If two rules fit a payment, the upper one counts.

The app only shows your rules. You add, change and delete them in the chat. You can also ask there: *show my rules*.

## Example

Your December statement has a payment of 85.00 EUR to Tierarzt Muster, a vet that isn't in your book yet. Claude shows
the payment without a category. You write "Tierarzt Muster goes to Gesundheit", agree to the import, and say yes to the
rule. In January, the vet is on your statement again. This time, Claude already suggests „Gesundheit“ and says that it
comes from a rule.

## If something goes wrong

**My old entries still have the old category**

A new rule works for the next imports. It doesn't change entries that are already in your book, and neither Claude nor
the app can change the category of such an entry. You have two ways:

- **For a recent import:** [undo the import](undo-a-change.md) first. Then make your rules and import the same file
  again. If you imported other files after it, undo those first, the newest one first.
- **For a single entry:** ask Claude for a correcting entry. It moves the amount from the old category to the new one. The
  old entry stays in your book.

**Payments through PayPal or Klarna all get the same category**

For your bank, every shop that you pay through such a service looks the same. Make a rule for the booking text:
*put payments with "Spotify" in the booking text into Abos-Mitgliedschaften*. This only works if your bank writes
the name of the shop into the booking text. Are you in the middle of an import? Then ask Claude to read the file again
before you say yes.

**Claude can't save the rule because the category doesn't exist**

A rule needs a category that is in your book. Ask Claude to create the category first, then make the rule.

**A rule has the status „Fehler“ (error) in the app**

The plugin skips this rule, and your imports still work. Point to „Fehler“ to see the reason. Often, the category of the
rule isn't in your book any more, for example after you undid an import. Ask Claude to create the category again, and the
rule works. For any other reason, ask Claude for a new rule for the same shop. The broken one stays in the list, because
Claude can't remove it.

## Related features

- [Import a bank statement](import-a-bank-statement.md): your rules do their work here.
- [Let Claude check your book](let-claude-check-your-book.md): see how your money is spread over the categories.
- [`/beancount:ingest`](../reference/commands/ingest.md): everything about the command for imports.
