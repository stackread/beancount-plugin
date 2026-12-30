# Use it from your phone

<a id="use-the-plugin-from-your-phone"></a>

**Nobody has tested this way with the plugin yet.** You're out and want to tell Claude about a payment. Claude has a
feature for that, Remote Control: your phone shows a chat that runs on your computer, where your book is. The steps come
from the [documentation of Anthropic](https://code.claude.com/docs/en/remote-control). Try them with a Testbuch first.

You don't want to try it? [Without the phone](#without-the-phone) always works.

<a id="before-you-start"></a>

## What you need

- The plugin in the **Code** tab of the Claude desktop app. Try it there first: type
  [`/beancount:status`](../reference/commands/status.md). If that doesn't work on your computer, it won't work from your
  phone.
- A paid Claude plan. In a Team or Enterprise plan, an owner must first turn on Remote Control.
- The Claude app on your phone, with the same account as on your computer.
- Your computer, on and awake, with the Claude desktop app open. When you quit it, the chat on your phone stops too.
- A [Testbuch](try-the-plugin-with-a-testbuch.md) for your first try.

## Steps

1. On your computer, open the **Code** tab of the Claude desktop app and start a chat with **Local**.
2. Type this into the message box:

   ```text
   /remote-control
   ```

3. On your phone, open the Claude app, tap **Code** and choose the chat from the list.
4. Write what you want in a whole sentence:

   ```text
   Paid 12.40 EUR in cash at the bakery today. Add it to my book.
   ```

5. Read what Claude suggests. Say yes only if it's right.
6. When you're back at your computer, look at the entry in the app.

To disconnect your phone, type `/remote-control` on the computer again.

### Start a new chat from your phone

1. On your computer, open **Settings** in the Claude desktop app, then **Code** (or **Claude Code**).
2. Under **Use Remote Control from your phone and other devices**, choose **Continue and start new sessions**.
3. Add a folder to the list **Folders**, for example the folder of your bank files.
4. On your phone, open the Claude app and tap **Code**. Tap your computer under **Devices**, then choose the folder.

From then on, each new chat in the **Code** tab connects to your phone by itself. To stop that, choose **Off** in step 2.

### What nobody knows yet

- **Does the plugin answer from the phone?** Anthropic says that the tools on your computer stay available. Nobody has
  checked it with this plugin.
- **Do the commands work, for example `/beancount:status`?** Anthropic says that some commands work only on the computer,
  and doesn't mention those of plugins. Write a sentence instead.
- **Can you send a photo of a receipt?** Claude can see a photo from your phone. We don't know if the plugin can keep it
  with the entry.

### What doesn't work on the phone

The app „Haushaltsbuch“ (household book) opens only in the browser of your computer. On the phone, ask Claude for the
numbers in the chat.

### Where your data goes

Your book stays on your computer. But while Remote Control is on, Anthropic stores the whole chat on its servers: your
messages, Claude's answers and what the tools did. So the amounts and names in the chat are there too.
[How it works](../learn.md#location-of-your-data) shows where the plugin keeps your data.

<a id="what-you-can-do-now"></a>
<a id="result"></a>

## Without the phone

Collect what you pay when you're out, and do the rest at your computer:

- **You have a receipt.** Take a photo of it and copy the photo to your computer. Then
  [add the receipt](import-a-receipt.md).
- **You have no receipt.** Write down the amount, the shop and the date. Then
  [tell Claude about the payment](record-a-payment-in-your-own-words.md).

## Example

You buy bread for 12.40 EUR and get no receipt. You write "bakery, 12.40, 3 December, cash" into the notes on your phone.
In the evening, at your computer, you send Claude: "Paid 12.40 EUR in cash at the bakery on 3 December." Claude suggests
the entry, you say yes, and it's in your book.

## If something goes wrong

**I can't find Dispatch any more**

Anthropic [has retired it](https://claude.com/docs/cowork/guide/dispatch). An earlier version of this page used it. Those
steps don't work any more.

## Related features

- [Tell Claude about a payment](record-a-payment-in-your-own-words.md): how to write a payment so that Claude has all it
  needs.
- [Add a receipt](import-a-receipt.md): what a good photo shows.
- [`/beancount:status`](../reference/commands/status.md): see if a new entry is in your book.
